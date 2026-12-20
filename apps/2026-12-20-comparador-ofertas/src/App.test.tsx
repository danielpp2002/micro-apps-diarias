import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App, { CLAVE_ALMACENAMIENTO } from './App';

beforeEach(() => localStorage.clear());

async function escribir(etiqueta: string, valor: string) {
  const campo = screen.getByLabelText(etiqueta);
  await userEvent.clear(campo);
  if (valor) await userEvent.type(campo, valor);
}

describe('App', () => {
  it('arranca con dos ofertas y muestra la comparación', () => {
    render(<App />);
    expect(screen.getAllByRole('group')).toHaveLength(2);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('La mejor opción es');
  });

  it('declara ganadora la oferta que deja más dinero al año', async () => {
    render(<App />);
    await escribir('Nombre de la oferta 2', 'Banco');
    await escribir('Salario u honorarios mensuales de la oferta 2', '4000000');
    expect(screen.getByRole('status')).toHaveTextContent('La mejor opción es Banco');
    const encabezados = screen.getAllByRole('columnheader').map((th) => th.textContent);
    expect(encabezados).toEqual(['Concepto', '1. Banco', '2. Oferta 1']);
  });

  it('el costo de ir a la oficina puede hacer ganar a la oferta remota', async () => {
    render(<App />);
    await escribir('Nombre de la oferta 1', 'Presencial');
    await escribir('Salario u honorarios mensuales de la oferta 1', '2600000');
    await escribir('Días presenciales por semana de la oferta 1', '5');
    await escribir('Transporte por día (ida y vuelta) de la oferta 1', '12000');
    await escribir('Nombre de la oferta 2', 'Remota');
    await userEvent.selectOptions(screen.getByLabelText('Tipo de contrato de la oferta 2'), 'laboral');
    await escribir('Salario u honorarios mensuales de la oferta 2', '2500000');
    await escribir('Días presenciales por semana de la oferta 2', '0');
    expect(screen.getByRole('status')).toHaveTextContent('La mejor opción es Remota');
  });

  it('marca empate cuando dos ofertas dejan lo mismo', async () => {
    render(<App />);
    await userEvent.selectOptions(screen.getByLabelText('Tipo de contrato de la oferta 2'), 'laboral');
    await escribir('Salario u honorarios mensuales de la oferta 2', '2500000');
    await escribir('Días presenciales por semana de la oferta 2', '3');
    expect(screen.getByRole('row', { name: /Diferencia con la mejor/ })).toHaveTextContent('Empate');
  });

  it('muestra errores y saca de la tabla la oferta inválida', async () => {
    render(<App />);
    await userEvent.selectOptions(screen.getByLabelText('Tipo de contrato de la oferta 1'), 'integral');
    const errores = screen.getByRole('alert', { name: 'Errores de la oferta 1' });
    expect(errores).toHaveTextContent('13 mínimos');
    expect(screen.getAllByRole('columnheader')).toHaveLength(2);
  });

  it('muestra los aportes del contratista en la tabla', async () => {
    render(<App />);
    await userEvent.selectOptions(screen.getByLabelText('Tipo de contrato de la oferta 1'), 'servicios');
    await escribir('Salario u honorarios mensuales de la oferta 1', '10000000');
    const fila = screen.getByRole('row', { name: /Salud, pensión/ });
    expect(within(fila).getAllByRole('cell').map((c) => c.textContent)).toContain('− $ 1.160.880');
  });

  it('agrega hasta cuatro ofertas y permite quitarlas', async () => {
    render(<App />);
    const agregar = screen.getByRole('button', { name: 'Agregar oferta' });
    await userEvent.click(agregar);
    await userEvent.click(agregar);
    expect(screen.getAllByRole('group')).toHaveLength(4);
    expect(agregar).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Quitar oferta 4' }));
    expect(screen.getAllByRole('group')).toHaveLength(3);
    expect(agregar).toBeEnabled();
  });

  it('no deja quitar la última oferta', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: 'Quitar oferta 2' }));
    expect(screen.queryByRole('button', { name: /Quitar oferta/ })).not.toBeInTheDocument();
  });

  it('guarda las ofertas en el navegador y las recupera', async () => {
    const { unmount } = render(<App />);
    await escribir('Nombre de la oferta 1', 'Fintech');
    unmount();
    expect(localStorage.getItem(CLAVE_ALMACENAMIENTO)).toContain('Fintech');
    render(<App />);
    expect(screen.getByLabelText('Nombre de la oferta 1')).toHaveValue('Fintech');
  });

  it('ignora datos guardados dañados', () => {
    localStorage.setItem(CLAVE_ALMACENAMIENTO, '{no es json');
    render(<App />);
    expect(screen.getAllByRole('group')).toHaveLength(2);
  });
});
