import type { ReactNode } from 'react';
import { diaDeLaSemana, diaYMes } from './fechas';
import type { Guardia } from './guardias';
import { textoPuntos } from './textos';

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

interface Props {
  guardias: Guardia[];
  originales: Guardia[];
  enCurso: string;
  elegida: string | null;
  alElegir: (fecha: string) => void;
}

/**
 * Lo que se ve de otra forma (colores, flechas) y el lector de pantalla necesita oír. El nombre del botón es su
 * contenido y no un aria-label, para que coincida con lo visible al manejar la página con la voz (WCAG 2.5.3).
 */
const Oculto = ({ children }: { children: ReactNode }) => <span className="oculto">{children}</span>;

export function Calendario({ guardias, originales, enCurso, elegida, alElegir }: Props) {
  return (
    <section aria-labelledby="t-calendario" className="calendario">
      <h2 id="t-calendario">Guardias</h2>
      <div className="semana" aria-hidden="true">
        {DIAS.map((d) => (
          <span key={d}>{d.slice(0, 3)}</span>
        ))}
      </div>
      <ol className="dias">
        {guardias.map((g, i) => {
          const cambiada = g.persona !== originales[i]!.persona;
          const nombreDia = DIAS[diaDeLaSemana(g.fecha) - 1];
          const clases = [
            'dia',
            g.tipo.toLowerCase(),
            g.persona === null && 'sin-cubrir',
            g.fecha < enCurso && 'pasada',
            g.fecha === enCurso && 'en-curso',
          ];
          return (
            <li key={g.fecha} style={i === 0 ? { gridColumnStart: diaDeLaSemana(g.fecha) } : undefined}>
              <button
                type="button"
                className={clases.filter(Boolean).join(' ')}
                aria-pressed={g.fecha === elegida}
                onClick={() => alElegir(g.fecha)}
              >
                <span className="fecha">
                  <span className="nombre-dia">{nombreDia} </span>
                  {diaYMes(g.fecha)}
                </span>
                <Oculto>, </Oculto>
                <strong>{g.persona ?? 'Sin cubrir'}</strong>
                <Oculto>, </Oculto>
                <span className="nota">
                  {cambiada && <span aria-hidden="true">⇄ </span>}
                  {g.festivo ?? textoPuntos(g.puntos)}
                </span>
                <Oculto>
                  {g.festivo && `, ${textoPuntos(g.puntos)}`}
                  {cambiada && ', cambiada'}
                  {g.fecha === enCurso && ', en curso'}
                </Oculto>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="leyenda">
        <span className="sabado">Sábado</span>
        <span className="domingo_festivo">Domingo o festivo</span>
        <span>⇄ Cambiada</span>
      </p>
    </section>
  );
}
