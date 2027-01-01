import contrato from '../../../contrato/atenciones.json';
import { Atencion, SIN_APUNTES } from './atencion';
import { nombreArchivo, paraNomina } from './nomina';
import { deLocal } from './tiempo';

const atencion = (inicio: string, fin: string): Atencion => ({
  ...SIN_APUNTES,
  motivo: 'Dato interno',
  nota: 'Clave del servidor',
  id: inicio,
  inicio: deLocal(inicio)!,
  fin: deLocal(fin)!,
});

describe('paraNomina', () => {
  it('genera el archivo que el ecosistema le envía de verdad a la API de pagos', () => {
    const archivo = paraNomina('Ana', [
      atencion('2027-01-01T02:10', '2027-01-01T03:10'),
      atencion('2027-01-01T20:00', '2027-01-01T20:30'),
    ]);
    // Igualdad exacta: tampoco pueden salir el motivo ni las notas.
    expect(archivo).toEqual(contrato);
  });
});

describe('nombreArchivo', () => {
  const periodo = { desde: '2026-12-26', hasta: '2027-01-01' };
  it.each([
    ['María  Peña', 'atenciones-maria-pena-2026-12-26-a-2027-01-01.json'],
    ['../../x', 'atenciones-x-2026-12-26-a-2027-01-01.json'],
    ['李', 'atenciones-2026-12-26-a-2027-01-01.json'],
  ])('%j', (persona, esperado) => expect(nombreArchivo(persona, periodo)).toBe(esperado));
});
