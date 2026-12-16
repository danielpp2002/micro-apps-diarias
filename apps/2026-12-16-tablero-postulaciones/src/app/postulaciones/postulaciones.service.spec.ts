import { TestBed } from '@angular/core/testing';
import { Postulacion } from './modelo';
import { CLAVE_ALMACENAMIENTO, HOY, PostulacionesService } from './postulaciones.service';

describe('PostulacionesService', () => {
  let hoy: string;

  function crearServicio(): PostulacionesService {
    TestBed.configureTestingModule({ providers: [{ provide: HOY, useValue: () => hoy }] });
    return TestBed.inject(PostulacionesService);
  }

  const datos = {
    empresa: '  Acme  ',
    cargo: 'Desarrollador Java Junior',
    modalidad: 'hibrido' as const,
    salario: 3_000_000,
    enlace: '',
    fechaPostulacion: '2026-12-01',
  };

  beforeEach(() => {
    localStorage.clear();
    hoy = '2026-12-16';
  });

  it('agrega en la etapa Postulado, limpia espacios y guarda en localStorage', () => {
    const servicio = crearServicio();
    const nueva = servicio.agregar(datos);

    expect(nueva).toMatchObject({
      empresa: 'Acme',
      etapa: 'postulado',
      enlace: null,
      actualizada: '2026-12-01',
    });
    expect(servicio.postulaciones()).toEqual([nueva]);
    expect(JSON.parse(localStorage.getItem(CLAVE_ALMACENAMIENTO)!)).toEqual([nueva]);
  });

  it('recupera el tablero guardado al iniciar e ignora registros dañados', () => {
    const guardada: Postulacion = {
      id: 'x',
      empresa: 'Globant',
      cargo: 'QA',
      modalidad: 'remoto',
      salario: null,
      enlace: null,
      fechaPostulacion: '2026-12-10',
      etapa: 'entrevista',
      actualizada: '2026-12-12',
    };
    localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify([guardada, { basura: true }]));

    expect(crearServicio().postulaciones()).toEqual([guardada]);
  });

  it('arranca vacío si localStorage tiene un JSON corrupto', () => {
    localStorage.setItem(CLAVE_ALMACENAMIENTO, '{no es json');
    expect(crearServicio().postulaciones()).toEqual([]);
  });

  it('al mover cambia la etapa y la fecha de actualización a hoy', () => {
    const servicio = crearServicio();
    const { id } = servicio.agregar(datos);

    servicio.mover(id, 'prueba-tecnica');

    expect(servicio.postulaciones()[0]).toMatchObject({
      etapa: 'prueba-tecnica',
      actualizada: '2026-12-16',
    });
  });

  it('soltar en la misma etapa no reinicia el contador de seguimiento', () => {
    const servicio = crearServicio();
    const { id } = servicio.agregar(datos);

    servicio.mover(id, 'postulado');

    expect(servicio.postulaciones()[0].actualizada).toBe('2026-12-01');
    expect(servicio.estadisticas().pendientesSeguimiento).toBe(1);
  });

  it('elimina una postulación', () => {
    const servicio = crearServicio();
    const { id } = servicio.agregar(datos);
    servicio.agregar({ ...datos, empresa: 'Otra' });

    servicio.eliminar(id);

    expect(servicio.postulaciones().map((p) => p.empresa)).toEqual(['Otra']);
  });

  it('exporta e importa un respaldo sin perder datos', () => {
    const origen = crearServicio();
    origen.agregar(datos);
    const respaldo = origen.exportar();

    origen.eliminar(origen.postulaciones()[0].id);
    expect(origen.importar(respaldo)).toBe(1);
    expect(origen.exportar()).toBe(respaldo);
  });

  it('no toca el tablero si el respaldo es inválido', () => {
    const servicio = crearServicio();
    servicio.agregar(datos);

    expect(() => servicio.importar('hola')).toThrow('no es un JSON válido');
    expect(() => servicio.importar('[{"id": 1}]')).toThrow('formato de un respaldo');
    expect(servicio.postulaciones()).toHaveLength(1);
  });
});
