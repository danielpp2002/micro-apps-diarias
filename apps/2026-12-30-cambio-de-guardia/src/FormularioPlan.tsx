import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Persona, Solicitud } from './guardias';
import { textoSaldo } from './textos';

const MAX_PERSONAS = 15;

interface Props {
  inicial: Solicitud;
  abierto: boolean;
  cambiosPorPerder: number;
  alPlanificar: (solicitud: Solicitud) => Promise<void>;
}

export function FormularioPlan({ inicial, abierto, cambiosPorPerder, alPlanificar }: Props) {
  const [datos, setDatos] = useState(inicial);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const titulo = useRef<HTMLElement>(null);
  // Al abrirse desde otro botón, el foco lleva hasta aquí.
  useEffect(() => {
    if (abierto) titulo.current?.focus();
  }, [abierto]);

  const cambiar = (parte: Partial<Solicitud>) => setDatos((d) => ({ ...d, ...parte }));
  const cambiarPersona = (i: number, parte: Partial<Persona>) =>
    setDatos((d) => ({ ...d, personas: d.personas.map((p, k) => (k === i ? { ...p, ...parte } : p)) }));
  const cambiarAusencia = (i: number, j: number, parte: Partial<Persona['ausencias'][number]>) =>
    cambiarPersona(i, {
      ausencias: datos.personas[i]!.ausencias.map((a, k) => (k === j ? { ...a, ...parte } : a)),
    });

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    setError('');
    setEnviando(true);
    try {
      // La API devuelve los nombres sin espacios a los lados: deben coincidir con los de aquí.
      await alPlanificar({
        ...datos,
        equipo: datos.equipo.trim(),
        personas: datos.personas.map((p) => ({ ...p, nombre: p.nombre.trim() })),
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <details className="formulario" open={abierto}>
      <summary ref={titulo}>Hacer otro plan</summary>
      <form onSubmit={enviar} aria-label="Hacer otro plan">
        <div className="campos">
          <label>
            Equipo
            <input required maxLength={60} value={datos.equipo} onChange={(e) => cambiar({ equipo: e.target.value })} />
          </label>
          <label>
            Desde
            <input type="date" required value={datos.inicio} onChange={(e) => cambiar({ inicio: e.target.value })} />
          </label>
          <label>
            Hasta
            <input
              type="date"
              required
              min={datos.inicio}
              value={datos.fin}
              onChange={(e) => cambiar({ fin: e.target.value })}
            />
          </label>
          <label>
            Cambio de turno
            <input
              type="time"
              required
              value={datos.horaCambio}
              onChange={(e) => cambiar({ horaCambio: e.target.value })}
            />
          </label>
          <label>
            Días de descanso
            <select value={datos.descansoDias} onChange={(e) => cambiar({ descansoDias: Number(e.target.value) })}>
              {[0, 1, 2, 3].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="personas">
          {datos.personas.map((p, i) => (
            <fieldset key={i}>
              <legend>Persona {i + 1}</legend>
              <label>
                Nombre
                <input
                  required
                  maxLength={60}
                  value={p.nombre}
                  onChange={(e) => cambiarPersona(i, { nombre: e.target.value })}
                />
              </label>
              {p.saldoPrevio !== 0 && <p>Viene con saldo {textoSaldo(p.saldoPrevio)}.</p>}
              {p.ausencias.map((a, j) => (
                <div key={j} className="ausencia" role="group" aria-label={`Ausencia ${j + 1}`}>
                  <label>
                    No está desde
                    <input
                      type="date"
                      required
                      value={a.desde}
                      onChange={(e) => cambiarAusencia(i, j, { desde: e.target.value })}
                    />
                  </label>
                  <label>
                    Hasta
                    <input
                      type="date"
                      required
                      min={a.desde}
                      value={a.hasta}
                      onChange={(e) => cambiarAusencia(i, j, { hasta: e.target.value })}
                    />
                  </label>
                  <label>
                    Motivo
                    <input
                      required
                      maxLength={80}
                      value={a.motivo}
                      onChange={(e) => cambiarAusencia(i, j, { motivo: e.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className="secundario"
                    onClick={() => cambiarPersona(i, { ausencias: p.ausencias.filter((_, k) => k !== j) })}
                  >
                    Quitar ausencia
                  </button>
                </div>
              ))}
              <div className="acciones">
                <button
                  type="button"
                  className="secundario"
                  onClick={() =>
                    cambiarPersona(i, {
                      ausencias: [...p.ausencias, { desde: datos.inicio, hasta: datos.inicio, motivo: 'vacaciones' }],
                    })
                  }
                >
                  Agregar ausencia
                </button>
                {datos.personas.length > 1 && (
                  <button
                    type="button"
                    className="secundario"
                    aria-label={`Quitar a ${p.nombre || `la persona ${i + 1}`}`}
                    onClick={() => cambiar({ personas: datos.personas.filter((_, k) => k !== i) })}
                  >
                    Quitar
                  </button>
                )}
              </div>
            </fieldset>
          ))}
        </div>

        {cambiosPorPerder > 0 && <p className="alerta">El plan nuevo reemplaza al actual y sus cambios.</p>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="acciones">
          <button
            type="button"
            className="secundario"
            disabled={datos.personas.length >= MAX_PERSONAS}
            onClick={() =>
              cambiar({
                personas: [...datos.personas, { nombre: '', ausencias: [], saldoPrevio: 0, ultimaGuardia: null }],
              })
            }
          >
            Agregar persona
          </button>
          <button disabled={enviando}>{enviando ? 'Planificando…' : 'Planificar'}</button>
        </div>
      </form>
    </details>
  );
}
