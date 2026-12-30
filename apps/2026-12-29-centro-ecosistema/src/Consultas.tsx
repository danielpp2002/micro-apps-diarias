import { useEffect, useState, type FormEvent } from 'react';
import {
  calcularCierre,
  ciudades,
  consultarCarro,
  type CierreContrato,
  type Ciudad,
  type ConsultaCarro,
  type DatosContrato,
} from './apis';

const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

/** Ejecuta una consulta desde un formulario y guarda su resultado, su error y si va en curso. */
function useConsulta<T>(consultar: (datos: FormData) => Promise<T>) {
  const [estado, setEstado] = useState<{ resultado?: T; error?: string; cargando: boolean }>({ cargando: false });
  const enviar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    setEstado({ cargando: true });
    try {
      setEstado({ resultado: await consultar(datos), cargando: false });
    } catch (e) {
      setEstado({ error: (e as Error).message, cargando: false });
    }
  };
  return { ...estado, enviar };
}

export function Carro() {
  const [opciones, setOpciones] = useState<Ciudad[]>([]);
  const [errorCiudades, setErrorCiudades] = useState('');
  const { resultado, error, cargando, enviar } = useConsulta<ConsultaCarro>((d) =>
    consultarCarro(String(d.get('ciudad')), String(d.get('placa'))),
  );

  useEffect(() => {
    ciudades().then(setOpciones, (e: Error) => setErrorCiudades(e.message));
  }, []);

  return (
    <section aria-labelledby="t-carro">
      <h2 id="t-carro">¿Puedo sacar el carro?</h2>
      <form onSubmit={enviar}>
        <label>
          Ciudad
          <select name="ciudad" required>
            {opciones.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </label>
        <label>
          Placa
          <input name="placa" required maxLength={10} autoComplete="off" placeholder="ABC123" />
        </label>
        <button disabled={cargando || opciones.length === 0}>Consultar</button>
      </form>
      {(error || errorCiudades) && <p role="alert">{error || errorCiudades}</p>}
      {resultado && (
        <p role="status" className={resultado.puedeCircular ? 'si' : 'no'}>
          {resultado.mensaje.replace(/[^.!?]$/, '$&.')}
          {resultado.proximaRestriccion && ` Próxima restricción: ${resultado.proximaRestriccion}.`}
        </p>
      )}
    </section>
  );
}

export function Cierre() {
  const [motivo, setMotivo] = useState<DatosContrato['motivo']>('renuncia');
  const [tipo, setTipo] = useState<DatosContrato['tipoContrato']>('Indefinido');
  const despido = motivo !== 'renuncia';
  const { resultado, error, cargando, enviar } = useConsulta<CierreContrato>((d) =>
    calcularCierre({
      fechaIngreso: String(d.get('ingreso')),
      fechaRetiro: String(d.get('retiro')),
      salarioMensual: Number(d.get('salario')),
      tipoContrato: tipo,
      fechaFinPactada: String(d.get('fin') ?? ''),
      motivo,
    }),
  );

  return (
    <section aria-labelledby="t-cierre">
      <h2 id="t-cierre">¿Cuánto recibo si termina mi contrato?</h2>
      <form onSubmit={enviar}>
        <label>Ingreso <input type="date" name="ingreso" required /></label>
        <label>Retiro <input type="date" name="retiro" required /></label>
        <label>
          Salario mensual
          <input type="number" name="salario" required min={1} step="any" inputMode="numeric" />
        </label>
        <label>
          Motivo
          <select value={motivo} onChange={(e) => setMotivo(e.target.value as DatosContrato['motivo'])}>
            <option value="renuncia">Renuncia</option>
            <option value="despido-sin-justa-causa">Despido sin justa causa</option>
          </select>
        </label>
        {despido && (
          <label>
            Contrato
            <select value={tipo} onChange={(e) => setTipo(e.target.value as DatosContrato['tipoContrato'])}>
              <option value="Indefinido">Indefinido</option>
              <option value="TerminoFijo">Término fijo</option>
              <option value="ObraLabor">Obra o labor</option>
            </select>
          </label>
        )}
        {despido && tipo !== 'Indefinido' && (
          <label>Fin pactado <input type="date" name="fin" required /></label>
        )}
        <button disabled={cargando}>Calcular</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {resultado?.errores.map((e) => <p role="alert" key={e}>{e}</p>)}
      {resultado && resultado.partes.length > 0 && (
        <table>
          <caption>{resultado.errores.length > 0 ? 'Cálculo incompleto' : 'Lo que recibirías'}</caption>
          <tbody>
            {resultado.partes.map((p) => (
              <tr key={p.concepto}>
                <th scope="row">{p.concepto}</th>
                <td>{pesos.format(p.valor)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{resultado.errores.length > 0 ? 'Subtotal' : 'Total'}</th>
              <td>{pesos.format(resultado.total)}</td>
            </tr>
          </tfoot>
        </table>
      )}
      <p className="nota">
        Estimación antes de descuentos. No incluye el salario pendiente ni lo que ya te hayan pagado de prima o
        cesantías.
      </p>
    </section>
  );
}
