import { useEffect, useState } from 'react';
import './App.css';
import { integrar, ofertaRecibida } from './ecosistema';
import {
  MAX_OFERTAS,
  NOMBRES_CONTRATO,
  PARAMETROS_2026,
  compararOfertas,
  formatoCOP,
  validarOferta,
  type Oferta,
  type ResultadoComparado,
  type TipoContrato,
} from './ofertas';

export const CLAVE_ALMACENAMIENTO = 'comparador-ofertas:v1';

let contador = 0;
function nuevoId(): string {
  contador += 1;
  return `oferta-${Date.now().toString(36)}-${contador}`;
}

function ofertaVacia(numero: number): Oferta {
  return {
    id: nuevoId(),
    nombre: `Oferta ${numero}`,
    contrato: 'laboral',
    salario: 2_500_000,
    diasPresenciales: 3,
    costoTransporteDia: 6_400,
    beneficios: 0,
  };
}

function ofertasGuardadas(): Oferta[] | null {
  try {
    const guardado = localStorage.getItem(CLAVE_ALMACENAMIENTO);
    if (guardado) {
      const datos: unknown = JSON.parse(guardado);
      if (Array.isArray(datos) && datos.length > 0 && datos.length <= MAX_OFERTAS) {
        return datos as Oferta[];
      }
    }
  } catch {
    // Datos dañados: se empieza de cero.
  }
  return null;
}

/** Lo guardado más la oferta que envíe otra app. Los ejemplos solo salen si no hay nada de eso. */
function estadoInicial(): { ofertas: Oferta[]; aviso: string } {
  const guardadas = ofertasGuardadas();
  const recibida = ofertaRecibida(location.search);
  if (recibida) {
    const { ofertas, cabe } = integrar(guardadas ?? [], recibida, () => ofertaVacia(1));
    return {
      ofertas,
      aviso: cabe
        ? `Recibida la oferta de ${recibida.nombre}. Revisa el contrato, el salario y el transporte.`
        : `No cabe la oferta de ${recibida.nombre}: quita una y vuelve a enviarla.`,
    };
  }
  return {
    ofertas: guardadas ?? [
      ofertaVacia(1),
      { ...ofertaVacia(2), contrato: 'servicios', salario: 3_200_000, diasPresenciales: 0 },
    ],
    aviso: '',
  };
}

type CampoNumerico = 'salario' | 'diasPresenciales' | 'costoTransporteDia' | 'beneficios';

const CAMPOS_NUMERICOS: { campo: CampoNumerico; etiqueta: string; paso: number }[] = [
  { campo: 'salario', etiqueta: 'Salario u honorarios mensuales', paso: 50_000 },
  { campo: 'diasPresenciales', etiqueta: 'Días presenciales por semana', paso: 1 },
  { campo: 'costoTransporteDia', etiqueta: 'Transporte por día (ida y vuelta)', paso: 100 },
  { campo: 'beneficios', etiqueta: 'Beneficios mensuales no salariales', paso: 10_000 },
];

const FILAS: { titulo: string; valor: (r: ResultadoComparado) => string }[] = [
  { titulo: 'Contrato', valor: (r) => NOMBRES_CONTRATO[r.oferta.contrato] },
  { titulo: 'Salario u honorarios', valor: (r) => formatoCOP(r.oferta.salario) },
  { titulo: 'Auxilio de transporte', valor: (r) => formatoCOP(r.auxilioTransporte) },
  { titulo: 'Salud, pensión, solidaridad y ARL', valor: (r) => `− ${formatoCOP(r.deducciones)}` },
  { titulo: 'Neto mensual en mano', valor: (r) => formatoCOP(r.netoMensual) },
  { titulo: 'Costo de transporte al mes', valor: (r) => `− ${formatoCOP(r.costoTransporteMensual)}` },
  { titulo: 'Prima + cesantías + intereses al año', valor: (r) => formatoCOP(r.prima + r.cesantias + r.interesesCesantias) },
  { titulo: 'Vacaciones pagadas (días hábiles)', valor: (r) => String(r.diasVacaciones) },
  { titulo: 'Ingreso anual real', valor: (r) => formatoCOP(r.ingresoAnual) },
  { titulo: 'Equivalente mensual', valor: (r) => formatoCOP(r.equivalenteMensual) },
  {
    titulo: 'Diferencia con la mejor',
    valor: (r) =>
      r.puesto === 1 ? '—'
      : Math.round(r.diferenciaConMejor) === 0 ? 'Empate'
      : `− ${formatoCOP(-r.diferenciaConMejor)} al año`,
  },
];

export default function App() {
  const [inicial] = useState(estadoInicial);
  const [ofertas, setOfertas] = useState<Oferta[]>(inicial.ofertas);

  // Ya integrada, la oferta se quita de la dirección para no repetirla al recargar.
  useEffect(() => {
    if (inicial.aviso) history.replaceState(history.state, '', location.pathname);
  }, [inicial]);

  useEffect(() => {
    localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(ofertas));
  }, [ofertas]);

  const actualizar = (id: string, cambios: Partial<Oferta>) =>
    setOfertas((actuales) => actuales.map((o) => (o.id === id ? { ...o, ...cambios } : o)));

  const agregar = () =>
    setOfertas((actuales) =>
      actuales.length >= MAX_OFERTAS ? actuales : [...actuales, ofertaVacia(actuales.length + 1)],
    );

  const quitar = (id: string) => setOfertas((actuales) => actuales.filter((o) => o.id !== id));

  const resultados = compararOfertas(ofertas);
  const mejor = resultados[0];

  return (
    <main>
      <h1>Comparador de ofertas de empleo</h1>
      <p className="intro">
        Compara hasta {MAX_OFERTAS} ofertas por lo que de verdad te queda al año: aportes a seguridad
        social, auxilio de transporte, prestaciones y lo que gastas yendo a la oficina. Valores de{' '}
        {PARAMETROS_2026.anio} (mínimo {formatoCOP(PARAMETROS_2026.smmlv)}).
      </p>

      {inicial.aviso && <p className="aviso">{inicial.aviso}</p>}

      <div className="ofertas">
        {ofertas.map((o, indice) => {
          const errores = validarOferta(o);
          return (
            <fieldset key={o.id} className="oferta">
              <legend>Oferta {indice + 1}</legend>
              <label>
                Nombre
                <input
                  aria-label={`Nombre de la oferta ${indice + 1}`}
                  value={o.nombre}
                  onChange={(e) => actualizar(o.id, { nombre: e.target.value })}
                />
              </label>
              <label>
                Tipo de contrato
                <select
                  aria-label={`Tipo de contrato de la oferta ${indice + 1}`}
                  value={o.contrato}
                  onChange={(e) => actualizar(o.id, { contrato: e.target.value as TipoContrato })}
                >
                  {Object.entries(NOMBRES_CONTRATO).map(([valor, nombre]) => (
                    <option key={valor} value={valor}>
                      {nombre}
                    </option>
                  ))}
                </select>
              </label>
              {CAMPOS_NUMERICOS.map(({ campo, etiqueta, paso }) => (
                <label key={campo}>
                  {etiqueta}
                  <input
                    aria-label={`${etiqueta} de la oferta ${indice + 1}`}
                    type="number"
                    min={0}
                    step={paso}
                    value={Number.isNaN(o[campo]) ? '' : o[campo]}
                    onChange={(e) => actualizar(o.id, { [campo]: e.target.valueAsNumber })}
                  />
                </label>
              ))}
              {errores.length > 0 && (
                <ul className="errores" role="alert" aria-label={`Errores de la oferta ${indice + 1}`}>
                  {errores.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              )}
              {ofertas.length > 1 && (
                <button type="button" className="secundario" onClick={() => quitar(o.id)}>
                  Quitar oferta {indice + 1}
                </button>
              )}
            </fieldset>
          );
        })}
      </div>

      <button type="button" onClick={agregar} disabled={ofertas.length >= MAX_OFERTAS}>
        Agregar oferta
      </button>

      {mejor && (
        <p className="ganadora" role="status">
          La mejor opción es <strong>{mejor.oferta.nombre}</strong>: te deja{' '}
          {formatoCOP(mejor.ingresoAnual)} al año, unos {formatoCOP(mejor.equivalenteMensual)} al mes.
        </p>
      )}

      {resultados.length > 0 && (
        <div className="tabla">
          <table>
            <caption>Comparación ordenada de mejor a peor</caption>
            <thead>
              <tr>
                <th scope="col">Concepto</th>
                {resultados.map((r) => (
                  <th key={r.oferta.id} scope="col" className={r.puesto === 1 ? 'mejor' : undefined}>
                    {r.puesto}. {r.oferta.nombre}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FILAS.map((fila) => (
                <tr key={fila.titulo}>
                  <th scope="row">{fila.titulo}</th>
                  {resultados.map((r) => (
                    <td key={r.oferta.id} className={r.puesto === 1 ? 'mejor' : undefined}>
                      {fila.valor(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <footer>
        Estimación informativa: no incluye retención en la fuente, aportes voluntarios ni beneficios
        que no se pagan en dinero. El contratista se calcula con ARL de riesgo I y sobre el 40 % de
        los honorarios.
      </footer>
    </main>
  );
}
