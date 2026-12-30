import { useEffect, useRef, useState } from 'react';
import { fechaLarga } from './fechas';
import type { Cambio, Guardia, Opcion } from './guardias';
import { textoPuntos, textoSaldo } from './textos';

const A_LA_VISTA = 4;

interface Props {
  guardia: Guardia;
  alternativas: Opcion[];
  alCambiar: (cambio: Cambio) => void;
  alCerrar: () => void;
}

export function PanelCambio({ guardia, alternativas, alCambiar, alCerrar }: Props) {
  const [verTodos, setVerTodos] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  // En pantallas angostas el panel queda debajo del calendario: el foco lleva hasta él.
  useEffect(() => titulo.current?.focus(), []);

  const posibles = alternativas.filter((o) => o.impedimentos.length === 0);
  const intercambios = posibles.filter((o) => o.cambio.aCambioDe !== null);
  const reemplazos = posibles.filter((o) => o.cambio.aCambioDe === null);
  const bloqueados = alternativas.filter((o) => o.cambio.aCambioDe === null && o.impedimentos.length > 0);
  const lista = (opciones: Opcion[]) => (
    <ul className="opciones">
      {opciones.map((o) => (
        <li key={`${o.cambio.recibe}-${o.cambio.aCambioDe}`}>
          <button type="button" className="opcion" onClick={() => alCambiar(o.cambio)}>
            <strong>
              {o.cambio.aCambioDe
                ? `${o.cambio.recibe}, por su ${fechaLarga(o.cambio.aCambioDe)}`
                : o.cambio.recibe}
            </strong>
            <span>
              {o.efecto < 0 ? 'Equilibra más al equipo' : o.efecto > 0 ? 'Desequilibra al equipo' : 'No mueve los saldos'}
              {o.efecto !== 0 && `: ${o.saldos.map((s) => `${s.persona} ${textoSaldo(s.saldo)}`).join(', ')}`}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <section className="panel" aria-labelledby="t-panel">
      <h2 id="t-panel" ref={titulo} tabIndex={-1}>
        {guardia.persona ? `${guardia.persona} no puede el ` : 'Cubrir el '}
        {fechaLarga(guardia.fecha)}
      </h2>
      <p>
        {guardia.festivo && `${guardia.festivo}. `}Esta guardia vale {textoPuntos(guardia.puntos)}.
      </p>

      {guardia.persona && (
        <>
          <h3>Intercambiar con</h3>
          {intercambios.length === 0 ? (
            <p>Ningún intercambio respeta las ausencias y el descanso.</p>
          ) : (
            lista(verTodos ? intercambios : intercambios.slice(0, A_LA_VISTA))
          )}
          {!verTodos && intercambios.length > A_LA_VISTA && (
            <button type="button" className="secundario" onClick={() => setVerTodos(true)}>
              Ver los {intercambios.length} intercambios
            </button>
          )}
        </>
      )}

      <h3>{guardia.persona ? 'O que la tome, sin devolver otra' : 'Quién puede'}</h3>
      {reemplazos.length === 0 ? <p>Nadie puede tomarla ese día.</p> : lista(reemplazos)}

      {bloqueados.length > 0 && (
        <>
          <h3>No pueden tomarla así</h3>
          <ul>
            {bloqueados.map((o) => (
              <li key={o.cambio.recibe}>{o.impedimentos.join('. ')}.</li>
            ))}
          </ul>
        </>
      )}
      <button type="button" className="secundario" onClick={alCerrar}>
        Cerrar
      </button>
    </section>
  );
}
