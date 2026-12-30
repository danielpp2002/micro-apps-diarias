import { render, screen } from '@testing-library/react';
import App, { CLAVE_ALMACENAMIENTO } from './App';
import { ofertaRecibida } from './ecosistema';
import type { Oferta } from './ofertas';

const oferta = (nombre: string): Oferta => ({
  id: nombre, nombre, contrato: 'laboral', salario: 3_000_000, diasPresenciales: 2, costoTransporteDia: 6_400, beneficios: 100,
});
const guardar = (...nombres: string[]) => localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(nombres.map(oferta)));
const guardadas = () => JSON.parse(localStorage.getItem(CLAVE_ALMACENAMIENTO)!) as Oferta[];
const abrir = (consulta: string) => {
  history.replaceState(null, '', `/apps/comparador/${consulta}`);
  return render(<App />);
};

beforeEach(() => localStorage.clear());
afterEach(() => history.replaceState(null, '', '/'));

it.each([
  ['', null],
  ['?salario=5', null],
  ['?nombre=Acme', { nombre: 'Acme' }],
  ['?nombre=Acme&salario=4000000&dias=0', { nombre: 'Acme', salario: 4_000_000, diasPresenciales: 0 }],
  ['?nombre=Acme&salario=-1&dias=9', { nombre: 'Acme' }],
])('interpreta "%s"', (consulta, esperado) => expect(ofertaRecibida(consulta)).toEqual(esperado));

it('la primera oferta recibida reemplaza los ejemplos', () => {
  abrir('?nombre=Acme&salario=4000000&dias=0');
  expect(guardadas()).toMatchObject([{ nombre: 'Acme', salario: 4_000_000, diasPresenciales: 0 }]);
  expect(screen.getByText(/Recibida la oferta de Acme/)).toBeInTheDocument();
  expect(location.search).toBe('');
});

it('se suma a las guardadas y al recargar no se repite', () => {
  guardar('Banco');
  abrir('?nombre=Acme').unmount();
  render(<App />);
  expect(guardadas().map((o) => o.nombre)).toEqual(['Banco', 'Acme']);
});

it('si ya existe, la actualiza y conserva lo demás', () => {
  guardar('Banco', 'ACME');
  abrir('?nombre=Acme&salario=5000000');
  expect(guardadas()[1]).toMatchObject({ nombre: 'Acme', salario: 5_000_000, beneficios: 100, diasPresenciales: 2 });
  expect(guardadas()).toHaveLength(2);
});

it('si no cabe, avisa y no reemplaza ninguna', () => {
  guardar('A', 'B', 'C', 'D');
  abrir('?nombre=Acme');
  expect(guardadas().map((o) => o.nombre)).toEqual(['A', 'B', 'C', 'D']);
  expect(screen.getByText(/No cabe la oferta de Acme/)).toBeInTheDocument();
});
