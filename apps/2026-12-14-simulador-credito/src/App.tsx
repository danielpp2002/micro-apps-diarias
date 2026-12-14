import { useState } from 'react';
import {
  formatearPesos,
  type Modalidad,
  type ParametrosCredito,
  simularCredito,
  tablaACsv,
  validarParametros,
} from './credito';
import './App.css';

const INICIAL: ParametrosCredito = {
  monto: 20_000_000,
  tasaEA: 24,
  plazoMeses: 36,
  modalidad: 'cuota-fija',
  abonoExtraMensual: 0,
};

function descargarCsv(contenido: string) {
  const blob = new Blob(['﻿' + contenido], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = 'tabla-amortizacion.csv';
  enlace.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [params, setParams] = useState<ParametrosCredito>(INICIAL);

  const errores = validarParametros(params);
  const resultado = errores.length === 0 ? simularCredito(params) : null;
  const sinAbono =
    resultado && (params.abonoExtraMensual ?? 0) > 0 ? simularCredito({ ...params, abonoExtraMensual: 0 }) : null;

  const cambiarNumero = (campo: keyof ParametrosCredito) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setParams((p) => ({ ...p, [campo]: e.target.value === '' ? NaN : Number(e.target.value) }));

  return (
    <main>
      <h1>Simulador de crédito</h1>
      <p className="intro">
        Calcula la cuota mensual y la tabla de amortización de un préstamo a partir de la tasa efectiva anual, como la
        publican los bancos en Colombia.
      </p>

      <form onSubmit={(e) => e.preventDefault()}>
        <label>
          Monto del préstamo (COP)
          <input type="number" min={0} step={100000} value={Number.isNaN(params.monto) ? '' : params.monto} onChange={cambiarNumero('monto')} />
        </label>
        <label>
          Tasa efectiva anual (%)
          <input type="number" min={0} step={0.01} value={Number.isNaN(params.tasaEA) ? '' : params.tasaEA} onChange={cambiarNumero('tasaEA')} />
        </label>
        <label>
          Plazo (meses)
          <input type="number" min={1} step={1} value={Number.isNaN(params.plazoMeses) ? '' : params.plazoMeses} onChange={cambiarNumero('plazoMeses')} />
        </label>
        <label>
          Modalidad
          <select
            value={params.modalidad}
            onChange={(e) => setParams((p) => ({ ...p, modalidad: e.target.value as Modalidad }))}
          >
            <option value="cuota-fija">Cuota fija (sistema francés)</option>
            <option value="abono-constante">Abono constante a capital</option>
          </select>
        </label>
        <label>
          Abono extra mensual a capital (COP)
          <input
            type="number"
            min={0}
            step={50000}
            value={Number.isNaN(params.abonoExtraMensual) ? '' : params.abonoExtraMensual}
            onChange={cambiarNumero('abonoExtraMensual')}
          />
        </label>
      </form>

      {errores.length > 0 && (
        <ul role="alert" className="errores">
          {errores.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      {resultado && (
        <>
          <section aria-label="Resumen" className="resumen">
            <div>
              <span>Primera cuota</span>
              <strong data-testid="primera-cuota">{formatearPesos(resultado.primeraCuota)}</strong>
            </div>
            <div>
              <span>Tasa mensual</span>
              <strong data-testid="tasa-mensual">{(resultado.tasaMensual * 100).toFixed(4)} % M.V.</strong>
            </div>
            <div>
              <span>Total intereses</span>
              <strong data-testid="total-intereses">{formatearPesos(resultado.totalIntereses)}</strong>
            </div>
            <div>
              <span>Total pagado</span>
              <strong data-testid="total-pagado">{formatearPesos(resultado.totalPagado)}</strong>
            </div>
          </section>

          {sinAbono && (
            <p className="ahorro" data-testid="ahorro">
              Con el abono extra terminas en {resultado.mesesReales} meses en lugar de {sinAbono.mesesReales} y ahorras{' '}
              {formatearPesos(sinAbono.totalIntereses - resultado.totalIntereses)} en intereses.
            </p>
          )}

          <button type="button" onClick={() => descargarCsv(tablaACsv(resultado.filas))}>
            Descargar tabla en CSV
          </button>

          <table>
            <caption>Tabla de amortización ({resultado.mesesReales} cuotas)</caption>
            <thead>
              <tr>
                <th>Mes</th>
                <th>Saldo inicial</th>
                <th>Interés</th>
                <th>Abono a capital</th>
                <th>Abono extra</th>
                <th>Cuota</th>
                <th>Saldo final</th>
              </tr>
            </thead>
            <tbody>
              {resultado.filas.map((f) => (
                <tr key={f.mes}>
                  <td>{f.mes}</td>
                  <td>{formatearPesos(f.saldoInicial)}</td>
                  <td>{formatearPesos(f.interes)}</td>
                  <td>{formatearPesos(f.abonoCapital)}</td>
                  <td>{formatearPesos(f.abonoExtra)}</td>
                  <td>{formatearPesos(f.cuota)}</td>
                  <td>{formatearPesos(f.saldoFinal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <footer>
        Simulación informativa: no incluye seguros, comisiones ni el 4x1000. Verifica que la tasa no supere la tasa de
        usura vigente certificada por la Superintendencia Financiera.
      </footer>
    </main>
  );
}
