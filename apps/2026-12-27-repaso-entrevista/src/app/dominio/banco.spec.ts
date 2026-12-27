import { BANCO } from './banco';
import { TEMAS } from './tarjeta';

describe('banco de preguntas', () => {
  it('no repite id ni pregunta', () => {
    expect(new Set(BANCO.map((t) => t.id)).size).toBe(BANCO.length);
    expect(new Set(BANCO.map((t) => t.pregunta)).size).toBe(BANCO.length);
  });

  it.each(TEMAS)('tiene al menos 4 preguntas de $nombre', ({ id }) => {
    expect(BANCO.filter((t) => t.tema === id).length).toBeGreaterThanOrEqual(4);
  });

  it('cada pregunta tiene 3 o 4 puntos distintos', () => {
    for (const t of BANCO) {
      expect([3, 4], t.id).toContain(t.puntos.length);
      expect(new Set(t.puntos).size, t.id).toBe(t.puntos.length);
    }
  });
});
