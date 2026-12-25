import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { CLAVE_ALMACENAMIENTO } from './almacen';

const LUNES = Date.parse('2027-01-18T15:00:00Z');
const montar = (ahora = LUNES) => render(<App ahora={() => ahora} />);
const serie = () => screen.getByRole('table', { name: 'Hora local de cada reunión' });
const campo = (nombre: string) => screen.getByLabelText(nombre);

beforeEach(() => localStorage.clear());

describe('App', () => {
  it('sugiere tres horarios y deja elegida la mejor', () => {
    montar();
    const sugerencias = within(screen.getByRole('list', { name: 'Horarios sugeridos' })).getAllByRole('button');
    expect(sugerencias).toHaveLength(3);
    expect(sugerencias.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    expect(sugerencias[0]).toHaveTextContent('en Bogotá');
  });

  it('en fin de semana propone el lunes siguiente', () => {
    montar(Date.parse('2027-01-16T15:00:00Z'));
    expect(campo('Primera fecha')).toHaveValue('2027-01-18');
  });

  it('elegir una sugerencia cambia la serie', async () => {
    montar();
    const segunda = within(screen.getByRole('list', { name: 'Horarios sugeridos' })).getAllByRole('button')[1]!;
    const hora = segunda.textContent!.slice(0, 5);
    await userEvent.click(segunda);
    expect(segunda).toHaveAttribute('aria-pressed', 'true');
    expect(within(serie()).getAllByRole('row')[1]).toHaveTextContent(hora);
    expect(screen.getByRole('option', { name: `Siempre a las ${hora}` })).toBeInTheDocument();
  });

  it('elegir una hora manual marca los puntos de cada persona', async () => {
    montar();
    await userEvent.selectOptions(campo('Hora de inicio'), screen.getByRole('option', { name: /^15:00 · / }));
    const primera = within(serie()).getAllByRole('row')[1]!;
    expect(primera).toHaveTextContent('21:00');
    expect(primera).toHaveTextContent('01:30 (mar 19 ene)');
    expect(primera).toHaveTextContent('hora de dormir');
  });

  it.each(['07:30', '15:00'])('el mapa resalta la hora elegida (%s)', async (hora) => {
    montar();
    const opcion = screen.getByRole('option', { name: new RegExp(`^${hora} · `) });
    await userEvent.selectOptions(campo('Hora de inicio'), opcion);
    const mapa = screen.getByRole('table', { name: /si la reunión empieza a esa hora/ });
    const resaltadas = mapa.querySelectorAll('td.activo');
    expect(resaltadas).toHaveLength(3);
    expect(resaltadas[0]).toHaveTextContent(hora);
  });

  it('avisa el cambio de hora de Madrid cuando la serie lo cruza', async () => {
    montar();
    expect(screen.getByText(/Desde el lun 29 mar, Líder técnico/)).toHaveTextContent('pasa de UTC+1 a UTC+2');
    await userEvent.selectOptions(campo('Semanas'), '4');
    expect(screen.queryByText(/Ojo con los cambios/)).not.toBeInTheDocument();
  });

  it('pide corregir una jornada inválida y se recupera', () => {
    montar();
    fireEvent.change(campo('Salida de la persona 1'), { target: { value: '07:00' } });
    expect(screen.getByRole('alert')).toHaveTextContent('La jornada debe terminar después de empezar.');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    fireEvent.change(campo('Salida de la persona 1'), { target: { value: '17:00' } });
    expect(serie()).toBeInTheDocument();
  });

  it('borrar una hora o la fecha no rompe la app', () => {
    montar();
    fireEvent.change(campo('Entrada de la persona 2'), { target: { value: '' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Completa la jornada.');
    fireEvent.change(campo('Entrada de la persona 2'), { target: { value: '09:00' } });
    fireEvent.change(campo('Primera fecha'), { target: { value: '' } });
    expect(screen.getByRole('status')).toHaveTextContent('Corrige los datos');
  });

  it('agrega hasta ocho personas y permite quitarlas', async () => {
    montar();
    const agregar = screen.getByRole('button', { name: 'Agregar persona' });
    for (let i = 0; i < 5; i += 1) await userEvent.click(agregar);
    expect(agregar).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Quitar a QA' }));
    expect(agregar).toBeEnabled();
    expect(within(serie()).queryByRole('columnheader', { name: 'QA' })).not.toBeInTheDocument();
  });

  it('recuerda el equipo al volver a abrir', async () => {
    const { unmount } = montar();
    await userEvent.clear(campo('Nombre de la persona 1'));
    await userEvent.type(campo('Nombre de la persona 1'), 'Laura');
    unmount();
    montar();
    expect(campo('Nombre de la persona 1')).toHaveValue('Laura');
  });

  it.each(['{roto', '[]', '[{"id":"x"}]', '[{"id":"x","nombre":"X","zona":"Marte/Base","inicio":1,"fin":2}]'])(
    'con datos guardados inválidos (%s) usa el equipo de ejemplo',
    (guardado) => {
      localStorage.setItem(CLAVE_ALMACENAMIENTO, guardado);
      montar();
      expect(campo('Nombre de la persona 1')).toHaveValue('Yo');
    },
  );

  it('descarga la serie en iCalendar con el título escrito', async () => {
    let archivo: Blob | undefined;
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => {
      archivo = b as Blob;
      return 'blob:prueba';
    });
    URL.revokeObjectURL = vi.fn();
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    montar();
    await userEvent.clear(campo('Título'));
    await userEvent.type(campo('Título'), 'Daily');
    await userEvent.selectOptions(campo('Semanas'), '4');
    await userEvent.click(screen.getByRole('button', { name: 'Descargar .ics' }));
    expect(clic).toHaveBeenCalledOnce();
    const texto = await new Promise<string>((listo) => {
      const lector = new FileReader();
      lector.onload = () => listo(String(lector.result));
      lector.readAsText(archivo!);
    });
    expect(texto.match(/SUMMARY:Daily/g)).toHaveLength(4);
    clic.mockRestore();
  });
});
