import { diaDeLaSemana, diaYMes, fechaLarga } from './fechas';
import type { Guardia } from './guardias';
import { textoPuntos } from './textos';

const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

interface Props {
  guardias: Guardia[];
  originales: Guardia[];
  enCurso: string;
  elegida: string | null;
  alElegir: (fecha: string) => void;
}

export function Calendario({ guardias, originales, enCurso, elegida, alElegir }: Props) {
  return (
    <section aria-labelledby="t-calendario" className="calendario">
      <h2 id="t-calendario">Guardias</h2>
      <div className="semana" aria-hidden="true">
        {DIAS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <ol className="dias">
        {guardias.map((g, i) => {
          const cambiada = g.persona !== originales[i]!.persona;
          const detalles = [
            fechaLarga(g.fecha),
            g.festivo,
            g.persona ?? 'sin cubrir',
            textoPuntos(g.puntos),
            cambiada && 'cambiada',
            g.fecha === enCurso && 'en curso',
          ];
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
                aria-label={detalles.filter(Boolean).join(', ')}
                onClick={() => alElegir(g.fecha)}
              >
                <span className="fecha">
                  <span className="nombre-dia">{DIAS[diaDeLaSemana(g.fecha) - 1]} </span>
                  {diaYMes(g.fecha)}
                </span>
                <strong>{g.persona ?? 'Sin cubrir'}</strong>
                <span className="nota">
                  {cambiada ? '⇄ ' : ''}
                  {g.festivo ?? textoPuntos(g.puntos)}
                </span>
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
