import { useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { cargar, guardar, type Tablero } from './almacen';
import { planificar } from './api';
import { Calendario } from './Calendario';
import { fechaLarga, guardiaEnCurso } from './fechas';
import { FormularioPlan } from './FormularioPlan';
import { aplicar, opciones, resumir, siguientePlan, type Cambio, type Solicitud } from './guardias';
import { generarIcs } from './ics';
import { PanelCambio } from './PanelCambio';
import { describir, mensaje, nombreArchivo, textoSaldo } from './textos';

function descargar(nombre: string, contenido: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/calendar;charset=utf-8' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  URL.revokeObjectURL(url);
}

export default function App({ ahora = Date.now }: { ahora?: () => number }) {
  const [tablero, setTablero] = useState<Tablero>(cargar);
  const [elegida, setElegida] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const [quien, setQuien] = useState('');
  /** Lo que muestra el formulario. Cambia al preparar el plan siguiente. */
  const [borrador, setBorrador] = useState<{ solicitud: Solicitud; abierto: boolean; version: number }>(() => ({
    solicitud: tablero.solicitud,
    abierto: false,
    version: 0,
  }));
  const mostrarFormulario = (nueva: Solicitud, abierto: boolean) =>
    setBorrador((b) => ({ solicitud: nueva, abierto, version: b.version + 1 }));
  const refAviso = useRef<HTMLParagraphElement>(null);

  const { solicitud, cambios } = tablero;
  const guardias = useMemo(() => cambios.reduce(aplicar, tablero.guardias), [tablero.guardias, cambios]);
  const enCurso = guardiaEnCurso(ahora(), solicitud.horaCambio);
  const actual = guardias.find((g) => g.fecha === enCurso);
  const resumen = resumir(solicitud, guardias);
  const original = resumir(solicitud, tablero.guardias);
  const guardiaElegida = guardias.find((g) => g.fecha === elegida);
  const alternativas = useMemo(
    () => (elegida ? opciones(solicitud, guardias, elegida, enCurso) : []),
    [solicitud, guardias, elegida, enCurso],
  );

  // Solo se guarda lo que la persona hizo: el ejemplo no ocupa el almacenamiento hasta que lo cambie.
  const inicial = useRef(tablero);
  useEffect(() => {
    if (tablero !== inicial.current) guardar(tablero);
  }, [tablero]);

  const terminar = (siguiente: Tablero, texto: string) => {
    setTablero(siguiente);
    setElegida(null);
    setAviso(texto);
    refAviso.current?.focus();
  };

  const cambiar = (cambio: Cambio) =>
    terminar({ ...tablero, cambios: [...cambios, cambio] }, `Listo: ${describir(cambio)}`);

  const deshacer = () => {
    const ultimo = cambios.at(-1)!;
    terminar({ ...tablero, cambios: cambios.slice(0, -1) }, `Se deshizo: ${describir(ultimo)}`);
  };

  const crearPlan = async (nueva: Solicitud) => {
    const plan = await planificar(nueva);
    mostrarFormulario(nueva, false);
    setQuien('');
    const sinCubrir = plan.filter((g) => g.persona === null).length;
    terminar(
      { solicitud: nueva, guardias: plan, cambios: [] },
      sinCubrir === 0
        ? 'Plan listo. Todos los días quedaron cubiertos.'
        : `Plan listo. Días sin cubrir: ${sinCubrir}. Elige uno para buscar quién puede.`,
    );
  };

  const texto = mensaje(solicitud.equipo, solicitud.horaCambio, cambios);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setAviso('Mensaje copiado.');
    } catch {
      setAviso('No se pudo copiar. Selecciona el mensaje y cópialo a mano.');
    }
  };

  return (
    <main>
      <header>
        <h1>Cambio de guardia</h1>
        <p>
          Cuando alguien no puede con su guardia, elige el día y mira con quién cambiarla sin romper el
          descanso ni cargar a los mismos de siempre.
        </p>
        <p className="turno">
          {actual ? (
            <>
              De guardia ahora: <strong>{actual.persona ?? 'nadie'}</strong>
            </>
          ) : (
            <>
              {solicitud.equipo}: del {fechaLarga(solicitud.inicio)} al {fechaLarga(solicitud.fin)}
            </>
          )}
        </p>
      </header>

      <p ref={refAviso} tabIndex={-1} role="status" className="aviso">
        {aviso}
      </p>

      <div className="tablero">
        <Calendario
          guardias={guardias}
          originales={tablero.guardias}
          enCurso={enCurso}
          elegida={elegida}
          alElegir={(fecha) => {
            setElegida(fecha);
            setAviso('');
          }}
        />
        {guardiaElegida ? (
          <PanelCambio
            key={guardiaElegida.fecha}
            guardia={guardiaElegida}
            alternativas={alternativas}
            alCambiar={cambiar}
            alCerrar={() => setElegida(null)}
          />
        ) : (
          <section className="panel" aria-labelledby="t-cambios">
            <h2 id="t-cambios">Cambios hechos</h2>
            {cambios.length === 0 ? (
              <p>Ninguno todavía. Elige una guardia del calendario para cambiarla.</p>
            ) : (
              <>
                <ol className="historial">
                  {cambios.map((c, i) => (
                    <li key={i}>{describir(c)}</li>
                  ))}
                </ol>
                <button type="button" className="secundario" onClick={deshacer}>
                  Deshacer el último
                </button>
                <label>
                  Mensaje para el equipo
                  <textarea readOnly rows={5} value={texto} />
                </label>
                <button type="button" onClick={copiar}>
                  Copiar mensaje
                </button>
              </>
            )}
          </section>
        )}
      </div>

      <section aria-labelledby="t-saldos">
        <h2 id="t-saldos">Saldos</h2>
        <p>
          Puntos hechos de más (+) o de menos (−) según los días que cada persona estuvo disponible. Lo ideal
          es que queden cerca de cero.
        </p>
        <div className="desplazable" tabIndex={0} role="region" aria-label="Tabla de saldos">
          <table>
            <thead>
              <tr>
                <th scope="col">Persona</th>
                <th scope="col">Guardias</th>
                <th scope="col">Puntos</th>
                <th scope="col">Le tocaban</th>
                <th scope="col">Saldo</th>
                <th scope="col">Antes de los cambios</th>
              </tr>
            </thead>
            <tbody>
              {resumen.map((r, i) => (
                <tr key={r.persona}>
                  <th scope="row">{r.persona}</th>
                  <td>{r.guardias}</td>
                  <td>{r.puntos}</td>
                  <td>{r.cuota.toLocaleString('es-CO', { maximumFractionDigits: 1 })}</td>
                  <td>
                    <strong>{textoSaldo(r.saldo)}</strong>
                  </td>
                  <td>{textoSaldo(original[i]!.saldo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="acciones">
          <label>
            Calendario de
            <select value={quien} onChange={(e) => setQuien(e.target.value)}>
              <option value="">Todo el equipo</option>
              {solicitud.personas.map((p) => (
                <option key={p.nombre}>{p.nombre}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() =>
              descargar(
                nombreArchivo(quien, solicitud.inicio, solicitud.fin),
                generarIcs(solicitud.equipo, solicitud.horaCambio, guardias, quien, ahora()),
              )
            }
          >
            Descargar .ics
          </button>
          <button
            type="button"
            className="secundario"
            onClick={() => mostrarFormulario(siguientePlan(solicitud, guardias), true)}
          >
            Preparar el plan siguiente
          </button>
        </div>
      </section>

      <FormularioPlan
        key={borrador.version}
        inicial={borrador.solicitud}
        abierto={borrador.abierto}
        cambiosPorPerder={cambios.length}
        alPlanificar={crearPlan}
      />
    </main>
  );
}
