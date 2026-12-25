import { useEffect, useMemo, useState } from 'react';
import './App.css';
import { cargarEquipo, guardarEquipo } from './almacen';
import { generarIcs } from './calendario';
import {
  DURACIONES,
  MAX_PARTICIPANTES,
  NOMBRES_ESTADO,
  cambiosDeHora,
  horariosDelDia,
  mejoresHorarios,
  planificarSemanas,
  validarParticipante,
  type Estado,
  type Horario,
  type Modo,
  type Participante,
} from './reuniones';
import {
  ZONAS,
  formatoDesfase,
  formatoFecha,
  formatoHora,
  horaLocal,
  nombreCiudad,
  sumarDias,
} from './zonas';

const SIMBOLOS: Record<Estado, string> = { laboral: '✓', borde: '~', fuera: '!', noche: '☾' };
const ESTADOS = Object.keys(SIMBOLOS) as Estado[];
const OPCIONES_SEMANAS = [4, 8, 12, 26];

/** Hoy, o el lunes siguiente si es fin de semana. */
function proximoDiaLaboral(ahora: number, zona: string): string {
  const { fecha, diaSemana } = horaLocal(ahora, zona);
  return sumarDias(fecha, diaSemana === 6 ? 2 : diaSemana === 0 ? 1 : 0);
}

function minutosDesdeTexto(texto: string): number {
  const [h, m] = texto.split(':').map(Number);
  return h === undefined || m === undefined ? NaN : h * 60 + m;
}

const textoPuntos = (n: number) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

function descargar(nombre: string, contenido: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/calendar;charset=utf-8' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}

export default function App({ ahora = Date.now }: { ahora?: () => number }) {
  const [equipo, setEquipo] = useState<Participante[]>(cargarEquipo);
  const [titulo, setTitulo] = useState('Reunión de equipo');
  const [fecha, setFecha] = useState(() => proximoDiaLaboral(ahora(), equipo[0]!.zona));
  const [duracion, setDuracion] = useState(60);
  const [elegido, setElegido] = useState<number | null>(null);
  const [modo, setModo] = useState<Modo>('fija');
  const [cantidadSemanas, setCantidadSemanas] = useState(12);

  useEffect(() => guardarEquipo(equipo), [equipo]);

  const completo = fecha !== '' && equipo.every((p) => validarParticipante(p).length === 0);
  const organiza = equipo[0]!;

  const horarios = useMemo(
    () => (completo ? horariosDelDia(equipo, fecha, duracion) : []),
    [completo, equipo, fecha, duracion],
  );
  const mejores = useMemo(() => mejoresHorarios(horarios, duracion), [horarios, duracion]);

  const minutosDe = (h: Horario) => h.asistencias[0]!.local.minutos;
  // Si la hora elegida no existe ese día (cambio de reloj), se vuelve a la mejor sugerencia.
  const actual = horarios.find((h) => minutosDe(h) === elegido) ?? mejores[0];
  // El mapa muestra una columna por hora, alineada con la elegida para que siempre se vea resaltada.
  const paridad = actual ? horarios.indexOf(actual) % 2 : 0;
  const minutosActuales = actual ? minutosDe(actual) : 0;

  const plan = useMemo(
    () =>
      completo
        ? planificarSemanas(equipo, fecha, duracion, cantidadSemanas, modo, minutosActuales)
        : null,
    [completo, equipo, fecha, duracion, cantidadSemanas, modo, minutosActuales],
  );
  const cambios = plan ? cambiosDeHora(plan.semanas) : [];

  const actualizar = (id: string, datos: Partial<Participante>) =>
    setEquipo((lista) => lista.map((p) => (p.id === id ? { ...p, ...datos } : p)));

  const agregar = () =>
    setEquipo((lista) => [
      ...lista,
      {
        id: crypto.randomUUID(),
        nombre: `Persona ${lista.length + 1}`,
        zona: 'America/New_York',
        inicio: 540,
        fin: 1020,
      },
    ]);

  return (
    <main>
      <h1>Reunión justa</h1>
      <p className="intro">
        Encuentra a qué hora reunir a un equipo repartido por el mundo sin que siempre madrugue o
        trasnoche la misma persona.
      </p>

      <section aria-labelledby="t-equipo">
        <h2 id="t-equipo">Equipo</h2>
        <div className="equipo">
          {equipo.map((p, i) => {
            const errores = validarParticipante(p);
            const n = i + 1;
            return (
              <fieldset key={p.id}>
                <legend>{i === 0 ? 'Organiza' : `Persona ${n}`}</legend>
                <label>
                  Nombre
                  <input
                    aria-label={`Nombre de la persona ${n}`}
                    value={p.nombre}
                    onChange={(e) => actualizar(p.id, { nombre: e.target.value })}
                  />
                </label>
                <label>
                  Ciudad
                  <select
                    aria-label={`Ciudad de la persona ${n}`}
                    value={p.zona}
                    onChange={(e) => actualizar(p.id, { zona: e.target.value })}
                  >
                    {ZONAS.map((z) => (
                      <option key={z.zona} value={z.zona}>
                        {z.ciudad}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="jornada">
                  {(['inicio', 'fin'] as const).map((campo) => (
                    <label key={campo}>
                      {campo === 'inicio' ? 'Entra' : 'Sale'}
                      <input
                        type="time"
                        aria-label={`${campo === 'inicio' ? 'Entrada' : 'Salida'} de la persona ${n}`}
                        value={Number.isFinite(p[campo]) ? formatoHora(p[campo]) : ''}
                        onChange={(e) => actualizar(p.id, { [campo]: minutosDesdeTexto(e.target.value) })}
                      />
                    </label>
                  ))}
                </div>
                {errores.length > 0 && (
                  <p className="error" role="alert">
                    {errores.join(' ')}
                  </p>
                )}
                {equipo.length > 1 && (
                  <button
                    type="button"
                    className="secundario"
                    aria-label={`Quitar a ${p.nombre || `la persona ${n}`}`}
                    onClick={() => setEquipo((lista) => lista.filter((x) => x.id !== p.id))}
                  >
                    Quitar
                  </button>
                )}
              </fieldset>
            );
          })}
        </div>
        <button type="button" onClick={agregar} disabled={equipo.length >= MAX_PARTICIPANTES}>
          Agregar persona
        </button>
      </section>

      <section aria-labelledby="t-reunion">
        <h2 id="t-reunion">Reunión</h2>
        <div className="opciones">
          <label>
            Título
            <input value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </label>
          <label>
            Primera fecha
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </label>
          <label>
            Duración
            <select value={duracion} onChange={(e) => setDuracion(Number(e.target.value))}>
              {DURACIONES.map((d) => (
                <option key={d} value={d}>
                  {d} minutos
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {!completo || !actual || !plan ? (
        <p className="aviso" role="status">
          Corrige los datos marcados para calcular los horarios.
        </p>
      ) : (
        <>
          <section aria-labelledby="t-mejores">
            <h2 id="t-mejores">Mejores horarios</h2>
            <ul className="mejores" aria-label="Horarios sugeridos">
              {mejores.map((h) => (
                <li key={h.instante}>
                  <button
                    type="button"
                    className="sugerencia"
                    aria-pressed={h.instante === actual.instante}
                    onClick={() => setElegido(minutosDe(h))}
                  >
                    <strong>
                      {formatoHora(minutosDe(h))} en {nombreCiudad(organiza.zona)}
                    </strong>
                    <span>{h.total === 0 ? 'Todos en jornada' : `${textoPuntos(h.total)} de molestia`}</span>
                    {h.asistencias.map((a) => (
                      <span key={a.participante.id}>
                        {a.participante.nombre}: {formatoHora(a.local.minutos)}, {NOMBRES_ESTADO[a.estado]}
                      </span>
                    ))}
                  </button>
                </li>
              ))}
            </ul>

            <label className="hora">
              O elige otra hora de inicio ({nombreCiudad(organiza.zona)})
              <select
                aria-label="Hora de inicio"
                value={actual.instante}
                onChange={(e) =>
                  setElegido(minutosDe(horarios.find((h) => h.instante === Number(e.target.value))!))
                }
              >
                {horarios.map((h) => (
                  <option key={h.instante} value={h.instante}>
                    {formatoHora(minutosDe(h))} · {textoPuntos(h.total)}
                  </option>
                ))}
              </select>
            </label>

            <div className="desplazable" tabIndex={0} role="region" aria-label="Mapa del día">
              <table className="mapa">
                <caption>Hora local de cada persona si la reunión empieza a esa hora</caption>
                <tbody>
                  {equipo.map((p, i) => (
                    <tr key={p.id}>
                      <th scope="row">{p.nombre}</th>
                      {horarios
                        .filter((_, k) => k % 2 === paridad)
                        .map((h) => {
                          const a = h.asistencias[i]!;
                          const activo = h.instante === actual.instante;
                          return (
                            <td
                              key={h.instante}
                              className={`${a.estado}${activo ? ' activo' : ''}`}
                              title={`${formatoFecha(a.local.fecha)}, ${NOMBRES_ESTADO[a.estado]}`}
                            >
                              {formatoHora(a.local.minutos)}
                              <span aria-hidden="true">{SIMBOLOS[a.estado]}</span>
                              <span className="solo-lector"> {NOMBRES_ESTADO[a.estado]}</span>
                            </td>
                          );
                        })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="leyenda">
              {ESTADOS.map((e) => (
                <span key={e} className={e}>
                  {SIMBOLOS[e]} {NOMBRES_ESTADO[e]}
                </span>
              ))}
            </p>
          </section>

          <section aria-labelledby="t-serie">
            <h2 id="t-serie">Serie semanal</h2>
            <div className="opciones">
              <label>
                Hora de la serie
                <select value={modo} onChange={(e) => setModo(e.target.value as Modo)}>
                  <option value="fija">Siempre a las {formatoHora(minutosActuales)}</option>
                  <option value="rotativa">Rotar para repartir la molestia</option>
                </select>
              </label>
              <label>
                Semanas
                <select
                  value={cantidadSemanas}
                  onChange={(e) => setCantidadSemanas(Number(e.target.value))}
                >
                  {OPCIONES_SEMANAS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() =>
                  descargar(
                    'reunion-justa.ics',
                    generarIcs(titulo.trim() || 'Reunión de equipo', plan.semanas, duracion, ahora()),
                  )
                }
              >
                Descargar .ics
              </button>
            </div>

            {cambios.length > 0 && (
              <div className="aviso" role="status">
                <p>Ojo con los cambios de hora durante la serie:</p>
                <ul>
                  {cambios.map((c) => (
                    <li key={`${c.participante.id}-${c.fecha}`}>
                      Desde el {formatoFecha(c.fecha)}, {c.participante.nombre} (
                      {nombreCiudad(c.participante.zona)}) pasa de {formatoDesfase(c.antes)} a{' '}
                      {formatoDesfase(c.despues)}.
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="desplazable" tabIndex={0} role="region" aria-label="Detalle de la serie">
              <table className="serie">
                <caption>Hora local de cada reunión</caption>
                <thead>
                  <tr>
                    <th scope="col">Fecha</th>
                    {equipo.map((p) => (
                      <th key={p.id} scope="col">
                        {p.nombre}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {plan.semanas.map((s) => (
                    <tr key={s.instante}>
                      <th scope="row">{formatoFecha(s.asistencias[0]!.local.fecha)}</th>
                      {s.asistencias.map((a) => (
                        <td key={a.participante.id} className={a.estado}>
                          {formatoHora(a.local.minutos)}
                          {a.local.fecha !== s.asistencias[0]!.local.fecha &&
                            ` (${formatoFecha(a.local.fecha)})`}
                          <span aria-hidden="true"> {SIMBOLOS[a.estado]}</span>
                          <span className="solo-lector"> {NOMBRES_ESTADO[a.estado]}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Molestia acumulada</th>
                    {equipo.map((p) => (
                      <td key={p.id}>{textoPuntos(plan.acumulado[p.id]!)}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}

      <footer>
        Puntos por cada cuarto de hora: 0 en jornada, 1 hasta dos horas antes o después, 2 en tiempo
        libre o fin de semana y 4 entre las 22:00 y las 7:00. No tiene en cuenta festivos.
      </footer>
    </main>
  );
}
