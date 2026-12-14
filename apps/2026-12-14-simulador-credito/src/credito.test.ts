import {
  cuotaFija,
  eaDesdeTasaMensual,
  formatearPesos,
  simularCredito,
  tablaACsv,
  tasaMensualDesdeEA,
  validarParametros,
} from './credito';

// 1 % mensual equivale a 12,682503 % efectivo anual.
const EA_1_POR_CIENTO_MV = eaDesdeTasaMensual(0.01);

describe('conversión de tasas', () => {
  it('convierte 12,6825 % E.A. en 1 % mensual', () => {
    expect(EA_1_POR_CIENTO_MV).toBeCloseTo(12.682503, 5);
    expect(tasaMensualDesdeEA(EA_1_POR_CIENTO_MV)).toBeCloseTo(0.01, 10);
  });

  it('una tasa de 0 % da tasa mensual 0', () => {
    expect(tasaMensualDesdeEA(0)).toBe(0);
  });
});

describe('cuotaFija', () => {
  it('calcula la cuota del sistema francés (1.000.000 al 1 % mensual en 12 meses)', () => {
    expect(cuotaFija(1_000_000, 0.01, 12)).toBeCloseTo(88_848.79, 2);
  });

  it('sin intereses divide el monto en partes iguales', () => {
    expect(cuotaFija(1_200_000, 0, 12)).toBe(100_000);
  });
});

describe('validarParametros', () => {
  const base = { monto: 1_000_000, tasaEA: 20, plazoMeses: 12, modalidad: 'cuota-fija' as const };

  it('acepta parámetros válidos', () => {
    expect(validarParametros(base)).toEqual([]);
  });

  it.each([
    [{ monto: 0 }, 'monto'],
    [{ tasaEA: -1 }, 'tasa'],
    [{ tasaEA: 250 }, 'tasa'],
    [{ plazoMeses: 0 }, 'plazo'],
    [{ plazoMeses: 12.5 }, 'plazo'],
    [{ abonoExtraMensual: -5 }, 'abono'],
    [{ monto: NaN }, 'monto'],
  ])('rechaza %o', (cambio, palabra) => {
    const errores = validarParametros({ ...base, ...cambio });
    expect(errores).toHaveLength(1);
    expect(errores[0].toLowerCase()).toContain(palabra);
  });

  it('simularCredito lanza error con parámetros inválidos', () => {
    expect(() => simularCredito({ ...base, monto: -1 })).toThrow(/monto/);
  });
});

describe('simularCredito con cuota fija', () => {
  const r = simularCredito({ monto: 1_000_000, tasaEA: EA_1_POR_CIENTO_MV, plazoMeses: 12, modalidad: 'cuota-fija' });

  it('genera una fila por mes y termina en saldo cero', () => {
    expect(r.filas).toHaveLength(12);
    expect(r.mesesReales).toBe(12);
    expect(r.filas.at(-1)!.saldoFinal).toBe(0);
  });

  it('todas las cuotas son iguales', () => {
    for (const f of r.filas) expect(f.cuota).toBeCloseTo(88_848.79, 1);
  });

  it('el primer interés es el 1 % del saldo', () => {
    expect(r.filas[0].interes).toBeCloseTo(10_000, 6);
    expect(r.filas[0].abonoCapital).toBeCloseTo(78_848.79, 1);
  });

  it('los abonos a capital suman el monto y el total pagado = monto + intereses', () => {
    const capital = r.filas.reduce((s, f) => s + f.abonoCapital, 0);
    expect(capital).toBeCloseTo(1_000_000, 4);
    expect(r.totalPagado).toBeCloseTo(1_000_000 + r.totalIntereses, 4);
    expect(r.totalIntereses).toBeCloseTo(66_185.46, 1);
  });

  it('cada saldo inicial es el saldo final del mes anterior', () => {
    for (let i = 1; i < r.filas.length; i++) {
      expect(r.filas[i].saldoInicial).toBeCloseTo(r.filas[i - 1].saldoFinal, 6);
    }
  });
});

describe('simularCredito con abono constante a capital', () => {
  const r = simularCredito({ monto: 1_200_000, tasaEA: EA_1_POR_CIENTO_MV, plazoMeses: 12, modalidad: 'abono-constante' });

  it('abona lo mismo a capital cada mes y la cuota baja', () => {
    for (const f of r.filas) expect(f.abonoCapital).toBeCloseTo(100_000, 6);
    expect(r.filas[0].cuota).toBeCloseTo(112_000, 6);
    expect(r.filas[11].cuota).toBeCloseTo(101_000, 6);
  });

  it('paga menos intereses que la cuota fija con el mismo crédito', () => {
    const fija = simularCredito({ monto: 1_200_000, tasaEA: EA_1_POR_CIENTO_MV, plazoMeses: 12, modalidad: 'cuota-fija' });
    expect(r.totalIntereses).toBeCloseTo(78_000, 4);
    expect(r.totalIntereses).toBeLessThan(fija.totalIntereses);
  });
});

describe('abono extra mensual', () => {
  const base = { monto: 10_000_000, tasaEA: 24, plazoMeses: 36, modalidad: 'cuota-fija' as const };

  it('reduce el plazo y los intereses', () => {
    const sin = simularCredito(base);
    const con = simularCredito({ ...base, abonoExtraMensual: 200_000 });
    expect(con.mesesReales).toBeLessThan(sin.mesesReales);
    expect(con.totalIntereses).toBeLessThan(sin.totalIntereses);
    expect(con.filas.at(-1)!.saldoFinal).toBe(0);
  });

  it('nunca abona más que el saldo pendiente', () => {
    const r = simularCredito({ ...base, abonoExtraMensual: 50_000_000 });
    expect(r.mesesReales).toBe(1);
    expect(r.filas[0].abonoCapital + r.filas[0].abonoExtra).toBeCloseTo(10_000_000, 6);
    for (const f of r.filas) expect(f.saldoFinal).toBeGreaterThanOrEqual(0);
  });
});

describe('tablaACsv', () => {
  it('usa punto y coma y redondea a pesos', () => {
    const r = simularCredito({ monto: 1_000_000, tasaEA: EA_1_POR_CIENTO_MV, plazoMeses: 12, modalidad: 'cuota-fija' });
    const lineas = tablaACsv(r.filas).split('\n');
    expect(lineas).toHaveLength(13);
    expect(lineas[0]).toBe('Mes;Saldo inicial;Interés;Abono a capital;Abono extra;Cuota;Saldo final');
    expect(lineas[1]).toBe('1;1000000;10000;78849;0;88849;921151');
  });
});

describe('formatearPesos', () => {
  it('formatea en pesos colombianos sin decimales', () => {
    expect(formatearPesos(1_234_567.6).replace(/\s/g, ' ')).toBe('$ 1.234.568');
  });
});
