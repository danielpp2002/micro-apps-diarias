import {
  PARAMETROS_2026,
  calcularOferta,
  compararOfertas,
  formatoCOP,
  porcentajeSolidaridad,
  validarOferta,
  type Oferta,
} from './ofertas';

const SMMLV = PARAMETROS_2026.smmlv;

function oferta(cambios: Partial<Oferta> = {}): Oferta {
  return {
    id: 'a',
    nombre: 'Oferta',
    contrato: 'laboral',
    salario: 2_500_000,
    diasPresenciales: 0,
    costoTransporteDia: 0,
    beneficios: 0,
    ...cambios,
  };
}

describe('porcentajeSolidaridad', () => {
  it.each([
    [3.99, 0],
    [4, 0.01],
    [15.99, 0.01],
    [16, 0.012],
    [17.5, 0.014],
    [19.99, 0.018],
    [20, 0.02],
    [25, 0.02],
  ])('con %s mínimos cobra %s', (salarios, esperado) => {
    expect(porcentajeSolidaridad(salarios * SMMLV, SMMLV)).toBeCloseTo(esperado, 10);
  });
});

describe('calcularOferta: contrato laboral', () => {
  it('descuenta 4 % de salud y 4 % de pensión y paga auxilio hasta 2 mínimos', () => {
    const r = calcularOferta(oferta());
    expect(r.salud).toBe(100_000);
    expect(r.pension).toBe(100_000);
    expect(r.solidaridad).toBe(0);
    expect(r.arl).toBe(0);
    expect(r.auxilioTransporte).toBe(249_095);
    expect(r.netoMensual).toBe(2_549_095);
  });

  it('incluye el auxilio de transporte en la base de prima y cesantías', () => {
    const r = calcularOferta(oferta());
    expect(r.prima).toBe(2_749_095);
    expect(r.cesantias).toBe(2_749_095);
    expect(r.interesesCesantias).toBeCloseTo(329_891.4, 4);
    expect(r.diasVacaciones).toBe(15);
  });

  it('resta el transporte de los días presenciales al ingreso anual', () => {
    const r = calcularOferta(oferta({ diasPresenciales: 3, costoTransporteDia: 6_400 }));
    expect(r.costoTransporteMensual).toBeCloseTo(83_200, 6);
    expect(r.ingresoAnual).toBeCloseTo(35_418_821.4, 4);
    expect(r.equivalenteMensual).toBeCloseTo(35_418_821.4 / 12, 4);
  });

  it('no paga auxilio por encima de 2 mínimos', () => {
    expect(calcularOferta(oferta({ salario: 2 * SMMLV + 1 })).auxilioTransporte).toBe(0);
    expect(calcularOferta(oferta({ salario: 2 * SMMLV })).auxilioTransporte).toBe(249_095);
  });

  it('cobra fondo de solidaridad desde 4 mínimos', () => {
    const r = calcularOferta(oferta({ salario: 8_000_000 }));
    expect(r.solidaridad).toBe(80_000);
    expect(r.deducciones).toBe(720_000);
  });

  it('limita la base de cotización a 25 mínimos', () => {
    const r = calcularOferta(oferta({ salario: 50_000_000 }));
    expect(r.ibc).toBe(25 * SMMLV);
    expect(r.solidaridad).toBeCloseTo(25 * SMMLV * 0.02, 6);
  });

  it('suma los beneficios no salariales al neto sin tocar las prestaciones', () => {
    const r = calcularOferta(oferta({ beneficios: 200_000 }));
    expect(r.netoMensual).toBe(2_749_095);
    expect(r.prima).toBe(2_749_095);
  });
});

describe('calcularOferta: salario integral', () => {
  it('cotiza sobre el 70 % y no tiene prestaciones ni auxilio', () => {
    const salario = 13 * SMMLV;
    const r = calcularOferta(oferta({ contrato: 'integral', salario }));
    expect(r.ibc).toBeCloseTo(salario * 0.7, 6);
    expect(r.salud).toBeCloseTo(salario * 0.7 * 0.04, 6);
    expect(r.solidaridad).toBeCloseTo(salario * 0.7 * 0.01, 6);
    expect(r.auxilioTransporte).toBe(0);
    expect(r.prima + r.cesantias + r.interesesCesantias).toBe(0);
    expect(r.diasVacaciones).toBe(15);
  });
});

describe('calcularOferta: prestación de servicios', () => {
  it('cotiza salud 12,5 %, pensión 16 % y ARL riesgo I sobre el 40 % de los honorarios', () => {
    const r = calcularOferta(oferta({ contrato: 'servicios', salario: 10_000_000 }));
    expect(r.ibc).toBe(4_000_000);
    expect(r.salud).toBe(500_000);
    expect(r.pension).toBe(640_000);
    expect(r.arl).toBeCloseTo(20_880, 6);
    expect(r.deducciones).toBeCloseTo(1_160_880, 6);
    expect(r.prima + r.cesantias).toBe(0);
    expect(r.diasVacaciones).toBe(0);
  });

  it('usa como base mínima un salario mínimo', () => {
    const r = calcularOferta(oferta({ contrato: 'servicios', salario: 4_000_000 }));
    expect(r.ibc).toBe(SMMLV);
    expect(r.salud).toBeCloseTo(SMMLV * 0.125, 6);
  });
});

describe('validarOferta', () => {
  it('acepta una oferta correcta', () => {
    expect(validarOferta(oferta())).toEqual([]);
  });

  it('rechaza salario laboral por debajo del mínimo', () => {
    expect(validarOferta(oferta({ salario: 1_000_000 }))[0]).toMatch(/menos del mínimo/);
  });

  it('exige 13 mínimos para salario integral', () => {
    expect(validarOferta(oferta({ contrato: 'integral', salario: 12 * SMMLV }))[0]).toMatch(/13 mínimos/);
  });

  it('permite honorarios bajos en prestación de servicios', () => {
    expect(validarOferta(oferta({ contrato: 'servicios', salario: 900_000 }))).toEqual([]);
  });

  it('valida nombre, días, transporte y beneficios', () => {
    const errores = validarOferta(
      oferta({ nombre: ' ', diasPresenciales: 8, costoTransporteDia: -1, beneficios: Number.NaN }),
    );
    expect(errores).toHaveLength(4);
  });

  it('rechaza salario vacío', () => {
    expect(validarOferta(oferta({ salario: Number.NaN }))).toContain('El salario debe ser mayor que cero.');
  });
});

describe('compararOfertas', () => {
  it('ordena por ingreso anual y calcula la diferencia con la mejor', () => {
    const resultados = compararOfertas([
      oferta({ id: 'servicios', contrato: 'servicios', salario: 3_000_000 }),
      oferta({ id: 'laboral', salario: 2_500_000 }),
    ]);
    expect(resultados.map((r) => r.oferta.id)).toEqual(['laboral', 'servicios']);
    expect(resultados[0].puesto).toBe(1);
    expect(resultados[0].diferenciaConMejor).toBe(0);
    expect(resultados[1].diferenciaConMejor).toBeLessThan(0);
  });

  it('deja por fuera las ofertas inválidas', () => {
    const resultados = compararOfertas([oferta({ id: 'mala', salario: 0 }), oferta({ id: 'buena' })]);
    expect(resultados).toHaveLength(1);
    expect(resultados[0].oferta.id).toBe('buena');
  });

  it('el transporte puede cambiar la ganadora', () => {
    const presencial = oferta({ id: 'presencial', salario: 2_600_000, diasPresenciales: 5, costoTransporteDia: 12_000 });
    const remota = oferta({ id: 'remota', salario: 2_500_000 });
    expect(compararOfertas([presencial, remota])[0].oferta.id).toBe('remota');
  });
});

describe('formatoCOP', () => {
  it('formatea pesos sin decimales', () => {
    expect(formatoCOP(1_750_905)).toBe('$ 1.750.905');
  });

  it('no muestra -0', () => {
    expect(formatoCOP(-0.2)).toBe('$ 0');
  });
});
