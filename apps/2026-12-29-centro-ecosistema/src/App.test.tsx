import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { CLAVES } from './dia';

type Respuesta = [codigo: number, cuerpo: unknown];
let respuestas: Record<string, Respuesta>;
let pedidos: { ruta: string; cuerpo: Record<string, unknown> | null }[];

const app = (id: string, extra = {}) => ({
  id, nombre: `App ${id}`, grupo: 'empleo', tecnologia: 'T', descripcion: 'D', carpeta: `c-${id}`, ruta: `/apps/${id}/`, ...extra,
});

beforeEach(() => {
  localStorage.clear();
  pedidos = [];
  respuestas = {
    '/ecosistema/catalogo': [200, [app('tablero'), app('turnos', { grupo: 'diario' }), app('suite', { ruta: null, grupo: 'calidad' })]],
    '/ecosistema/estado': [200, [{ id: 'tablero', disponible: true, detalle: 'Lista' }, { id: 'turnos', disponible: false, detalle: 'Apagada' }]],
    '/apps/pico-placa/api/ciudades': [200, [{ id: 'bogota', nombre: 'Bogotá' }]],
  };
  vi.stubGlobal('fetch', async (ruta: string, opciones?: RequestInit) => {
    pedidos.push({ ruta, cuerpo: opciones?.body ? JSON.parse(String(opciones.body)) : null });
    const r = respuestas[ruta.split('?')[0]!];
    if (!r) throw new TypeError('Failed to fetch');
    return new Response(JSON.stringify(r[1]), { status: r[0] });
  });
});
afterEach(() => vi.unstubAllGlobals());

async function abrir() {
  render(<App />);
  await screen.findByRole('option', { name: 'Bogotá' });
  await screen.findByText('App tablero');
}

describe('catálogo', () => {
  it('agrupa las apps, marca las apagadas y lleva las suites al código', async () => {
    await abrir();
    expect(screen.getByRole('link', { name: 'App tablero' })).toHaveAttribute('href', '/apps/tablero/');
    expect(screen.getByRole('link', { name: 'App suite' }).getAttribute('href')).toMatch(/github\.com.*c-suite$/);
    expect(await screen.findByText(/Apagada/)).toBeInTheDocument();
    expect(screen.queryByText(/Lista/)).not.toBeInTheDocument();
  });

  it('sin estado sigue mostrando las apps', async () => {
    delete respuestas['/ecosistema/estado'];
    await abrir();
    expect(screen.getByRole('link', { name: 'App turnos' })).toBeInTheDocument();
  });
});

describe('tu día', () => {
  it('se actualiza al volver de otra app', async () => {
    await abrir();
    expect(screen.getByText('Aún no hay postulaciones en tu tablero.')).toBeInTheDocument();
    localStorage.setItem(CLAVES.tablero, JSON.stringify([{ empresa: 'Acme', etapa: 'postulado', actualizada: '2099-01-01' }]));
    act(() => void window.dispatchEvent(new Event('pageshow')));
    expect(screen.queryByText('Aún no hay postulaciones en tu tablero.')).not.toBeInTheDocument();
    expect(screen.getByText('1 postulación, 1 activa y 0 con oferta.')).toBeInTheDocument();
  });
});

describe('¿puedo sacar el carro?', () => {
  const consultar = async (placa: string) => {
    const panel = screen.getByRole('region', { name: '¿Puedo sacar el carro?' });
    await userEvent.type(within(panel).getByLabelText('Placa'), placa);
    await userEvent.click(within(panel).getByRole('button'));
    return panel;
  };

  it('valida la placa y después consulta la restricción', async () => {
    respuestas['/apps/validador/api/validar/placa/abc123'] = [200, { valido: true, mensaje: '' }];
    respuestas['/apps/pico-placa/api/pico-placa'] = [200, { puedeCircular: false, mensaje: 'No puedes circular.', proximaRestriccion: '2026-12-31' }];
    await abrir();
    await consultar('abc123');
    expect(await screen.findByRole('status')).toHaveTextContent('No puedes circular. Próxima restricción: 2026-12-31.');
    expect(pedidos.at(-1)!.ruta).toBe('/apps/pico-placa/api/pico-placa?ciudad=bogota&placa=abc123');
  });

  it('con una placa inválida no consulta la restricción', async () => {
    respuestas['/apps/validador/api/validar/placa/1'] = [200, { valido: false, mensaje: 'Formato de placa desconocido' }];
    await abrir();
    await consultar('1');
    expect(await screen.findByRole('alert')).toHaveTextContent('Formato de placa desconocido');
    expect(pedidos.some((p) => p.ruta.includes('/api/pico-placa?'))).toBe(false);
  });

  it('si la API está apagada muestra cómo encenderla', async () => {
    respuestas['/apps/validador/api/validar/placa/abc123'] = [502, { title: 'Validador CO está apagada', detail: 'Enciéndela con: X' }];
    await abrir();
    await consultar('abc123');
    expect(await screen.findByRole('alert')).toHaveTextContent('Validador CO está apagada. Enciéndela con: X');
  });
});

describe('cierre de contrato', () => {
  const PRESTACIONES = '/apps/prestaciones/api/liquidaciones';
  const INDEMNIZACION = '/apps/indemnizacion/api/indemnizaciones';

  beforeEach(() => {
    respuestas[PRESTACIONES] = [200, { conceptos: [{ concepto: 'Cesantías', valor: 1000 }, { concepto: 'Prima', valor: 500 }] }];
    respuestas[INDEMNIZACION] = [200, { valor: 2000 }];
  });

  async function calcular(motivo: string, contrato?: string) {
    await abrir();
    const panel = screen.getByRole('region', { name: /termina mi contrato/ });
    fireEvent.change(within(panel).getByLabelText('Ingreso'), { target: { value: '2025-01-01' } });
    fireEvent.change(within(panel).getByLabelText('Retiro'), { target: { value: '2026-06-30' } });
    await userEvent.type(within(panel).getByLabelText('Salario mensual'), '3000000');
    await userEvent.selectOptions(within(panel).getByLabelText('Motivo'), motivo);
    if (contrato) {
      await userEvent.selectOptions(within(panel).getByLabelText('Contrato'), contrato);
      fireEvent.change(within(panel).getByLabelText('Fin pactado'), { target: { value: '2026-12-31' } });
    }
    await userEvent.click(within(panel).getByRole('button'));
    const tabla = await within(panel).findByRole('table');
    return { panel, total: () => tabla.querySelector('tfoot td')!.textContent!.replace(/\D/g, '') };
  }

  it('por renuncia solo suma prestaciones', async () => {
    const { total } = await calcular('Renuncia');
    expect(total()).toBe('1500');
    expect(pedidos.some((p) => p.ruta === INDEMNIZACION)).toBe(false);
  });

  it('por despido suma la indemnización y envía el fin pactado', async () => {
    const { total } = await calcular('Despido sin justa causa', 'Término fijo');
    expect(total()).toBe('3500');
    expect(pedidos.find((p) => p.ruta === INDEMNIZACION)!.cuerpo).toEqual({
      tipoContrato: 'TerminoFijo', fechaIngreso: '2025-01-01', fechaTerminacion: '2026-06-30',
      salarioMensual: 3000000, fechaFinPactada: '2026-12-31',
    });
  });

  it('si una API falla, muestra lo demás como subtotal incompleto', async () => {
    respuestas[INDEMNIZACION] = [400, { title: 'x', errors: { fechaIngreso: ['Fecha fuera de rango.'] } }];
    const { panel, total } = await calcular('Despido sin justa causa');
    expect(within(panel).getByRole('alert')).toHaveTextContent('Fecha fuera de rango.');
    expect(within(panel).getByText('Cálculo incompleto')).toBeInTheDocument();
    expect(within(panel).getByText('Subtotal')).toBeInTheDocument();
    expect(total()).toBe('1500');
  });
});
