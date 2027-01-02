import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CLAVE, EJEMPLO } from './almacen';
import { RUTA_PLANES } from './api';
import App from './App';

const montar = (ahora = '2026-12-30T10:00:00-05:00') => {
  render(<App ahora={() => Date.parse(ahora)} />);
  return userEvent.setup();
};
/** Por su contenido: jsdom no aplica el CSS y al calcular el nombre junta las palabras. El nombre real lo prueba e2e-guardias. */
const dia = (nombre: RegExp) => {
  const lista = screen.getByRole('region', { name: 'Guardias' });
  const [boton, ...otros] = within(lista).getAllByRole('button').filter((b) => nombre.test(b.textContent!.replace('⇄ ', '')));
  expect(boton, `día ${nombre}`).toBeDefined();
  expect(otros).toHaveLength(0);
  return boton!;
};
const fila = (persona: string) => within(screen.getByRole('row', { name: new RegExp(`^${persona}`) }));
const responder = (cuerpo: unknown, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(cuerpo), { status }));
const abrirFormulario = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByText('Hacer otro plan'));

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('Calendario', () => {
  it('abre con un plan de ejemplo y describe cada día', () => {
    montar();
    expect(dia(/^viernes 1 de ene, Marta, Año Nuevo, 3 puntos$/)).toBeInTheDocument();
    expect(localStorage.getItem(CLAVE)).toBeNull();
  });

  it('dice quién está de guardia, contando la hora de cambio', () => {
    montar('2027-01-10T07:30:00-05:00');
    expect(screen.getByText(/De guardia ahora/)).toHaveTextContent('Ana');
    expect(dia(/sábado 9 de ene.*en curso/)).toBeInTheDocument();
  });
});

describe('Cambiar una guardia', () => {
  it('intercambia, actualiza el calendario y arma el mensaje', async () => {
    const user = montar();
    await user.click(dia(/^domingo 10 de ene/));
    expect(screen.getByRole('heading', { name: 'Luis no puede el domingo 10 de enero' })).toHaveFocus();

    const primera = screen.getAllByRole('button', { name: /, por su / })[0]!;
    const [, recibe, otra] = /^(\w+), por su (.+ de enero)/.exec(primera.textContent!)!;
    await user.click(primera);

    expect(dia(new RegExp(`^domingo 10 de ene, ${recibe}, .*cambiada`))).toBeInTheDocument();
    expect(dia(new RegExp(`^${otra!.replace('enero', 'ene')}.*, Luis, .*cambiada`))).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Listo');
    expect(screen.getByRole('status')).toHaveFocus();
    expect(screen.getByLabelText('Mensaje para el equipo')).toHaveValue(
      `Cambios de guardia de Mesa de ayuda:\n- ${recibe} toma la guardia del domingo 10 de enero y Luis la del ${otra}.\nCada guardia empieza a las 08:00 y dura 24 horas.`,
    );
  });

  it('explica por qué alguien no puede tomarla', async () => {
    const user = montar();
    await user.click(dia(/^domingo 3 de ene/));
    expect(screen.getByText('Ana no está ese día (vacaciones).')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Ana/ })).not.toBeInTheDocument();
  });

  it('muestra el resto de intercambios solo si se piden', async () => {
    const user = montar();
    await user.click(dia(/^martes 19 de ene/));
    expect(screen.getAllByRole('button', { name: /, por su / })).toHaveLength(4);
    await user.click(screen.getByRole('button', { name: /^Ver los \d+ intercambios/ }));
    expect(screen.getAllByRole('button', { name: /, por su / }).length).toBeGreaterThan(4);
  });

  it('al tomar una guardia sin devolver otra, el saldo cambia y se puede deshacer', async () => {
    const user = montar();
    expect(fila('Luis').getAllByText('+0,9')).toHaveLength(2);
    await user.click(dia(/^domingo 31 de ene/));
    const seccion = screen.getByRole('heading', { name: 'O que la tome, sin devolver otra' }).nextElementSibling;
    await user.click(within(seccion as HTMLElement).getByRole('button', { name: /^Ana/ }));
    expect(fila('Luis').getByText('-2,1')).toBeInTheDocument();
    expect(fila('Ana').getByText('+2,91')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Deshacer el último' }));
    expect(fila('Luis').getAllByText('+0,9')).toHaveLength(2);
    expect(screen.getByText(/Ninguno todavía/)).toBeInTheDocument();
  });

  it('recuerda los cambios al volver', async () => {
    const user = montar();
    await user.click(dia(/^martes 12 de ene/));
    await user.click(screen.getAllByRole('button', { name: /, por su / })[0]!);
    cleanup();
    montar();
    expect(dia(/^martes 12 de ene.*cambiada/)).toBeInTheDocument();
  });

  it.each([
    ['texto que no es JSON', '{'],
    ['un plan sin guardias', JSON.stringify({ ...EJEMPLO, guardias: [] })],
    ['un cambio nulo', JSON.stringify({ ...EJEMPLO, cambios: [null] })],
    [
      'un cambio de otro plan',
      JSON.stringify({ ...EJEMPLO, cambios: [{ fecha: '2027-01-01', cede: 'Ana', recibe: 'Luis', aCambioDe: null }] }),
    ],
  ])('con %s guardado, vuelve al ejemplo', (_, guardado) => {
    localStorage.setItem(CLAVE, guardado);
    montar();
    expect(dia(/^viernes 1 de ene, Marta, Año Nuevo, 3 puntos$/)).toBeInTheDocument();
  });
});

describe('Hacer otro plan', () => {
  const PLAN = {
    guardias: [
      { fecha: '2027-02-01', tipo: 'HABIL', festivo: null, puntos: 1, persona: 'Ana' },
      { fecha: '2027-02-02', tipo: 'HABIL', festivo: null, puntos: 1, persona: null },
    ],
  };

  it('prepara el siguiente con los saldos y lo pide a la API', async () => {
    const fetch = responder(PLAN);
    const user = montar();
    await user.click(screen.getByRole('button', { name: 'Preparar el plan siguiente' }));
    expect(screen.getByLabelText('Desde')).toHaveValue('2027-02-01');
    await user.click(screen.getByRole('button', { name: 'Planificar' }));

    expect(await screen.findByText(/Días sin cubrir: 1/)).toBeInTheDocument();
    const [ruta, opciones] = fetch.mock.calls[0]!;
    expect(ruta).toBe(RUTA_PLANES);
    const cuerpo = JSON.parse(String(opciones!.body));
    expect(cuerpo.inicio).toBe('2027-02-01');
    expect(cuerpo.personas[1]).toEqual({ nombre: 'Luis', ausencias: [], saldoPrevio: 0.9, ultimaGuardia: '2027-01-31' });

    await user.click(dia(/^martes 2 de feb, Sin cubrir/));
    expect(screen.getByRole('heading', { name: 'Cubrir el martes 2 de febrero' })).toBeInTheDocument();
  });

  it('agrega personas y ausencias, y quita espacios de los nombres', async () => {
    const fetch = responder(PLAN);
    const user = montar();
    await abrirFormulario(user);
    await user.click(screen.getByRole('button', { name: 'Agregar persona' }));
    const nueva = within(screen.getByRole('group', { name: 'Persona 5' }));
    await user.type(nueva.getByLabelText('Nombre'), ' Sara ');
    await user.click(nueva.getByRole('button', { name: 'Agregar ausencia' }));
    await user.click(screen.getByRole('button', { name: 'Quitar a Jorge' }));
    await user.click(screen.getByRole('button', { name: 'Planificar' }));
    await screen.findByText(/Plan listo/);
    const { personas } = JSON.parse(String(fetch.mock.calls[0]![1]!.body));
    expect(personas.map((p: { nombre: string }) => p.nombre)).toEqual(['Ana', 'Luis', 'Marta', 'Sara']);
    expect(personas[3].ausencias).toEqual([{ desde: '2027-01-01', hasta: '2027-01-01', motivo: 'vacaciones' }]);
  });

  it.each([
    ['por campo', { errores: ['equipo: es obligatorio', 'fin: es obligatorio'] }, 400, 'equipo: es obligatorio. fin: es obligatorio'],
    ['generales', { detail: 'El plan admite máximo 92 días' }, 400, 'El plan admite máximo 92 días'],
    ['de una API apagada', { title: 'La app no responde' }, 502, /API de turnos de soporte no responde/],
    ['de una respuesta sin guardias', {}, 200, /API de turnos de soporte no responde/],
  ])('muestra los errores %s sin perder el plan actual', async (_, cuerpo, status, texto) => {
    responder(cuerpo, status);
    const user = montar();
    await abrirFormulario(user);
    await user.click(screen.getByRole('button', { name: 'Planificar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(texto);
    expect(dia(/^viernes 1 de ene, Marta, Año Nuevo/)).toBeInTheDocument();
  });

  it('avisa si no hay conexión', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const user = montar();
    await abrirFormulario(user);
    await user.click(screen.getByRole('button', { name: 'Planificar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('no responde');
  });
});
