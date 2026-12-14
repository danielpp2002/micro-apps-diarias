import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

const limpiar = (t: string | null) => (t ?? '').replace(/\s/g, ' ');

async function escribir(etiqueta: RegExp, valor: string) {
  const campo = screen.getByLabelText(etiqueta);
  await userEvent.clear(campo);
  if (valor) await userEvent.type(campo, valor);
}

describe('<App />', () => {
  it('muestra la simulación inicial con 36 cuotas', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Simulador de crédito' })).toBeInTheDocument();
    expect(screen.getByText('Tabla de amortización (36 cuotas)')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(37);
  });

  it('recalcula la cuota al cambiar monto, tasa y plazo', async () => {
    render(<App />);
    await escribir(/monto/i, '1200000');
    await escribir(/tasa efectiva/i, '0');
    await escribir(/plazo/i, '12');
    expect(limpiar(screen.getByTestId('primera-cuota').textContent)).toBe('$ 100.000');
    expect(limpiar(screen.getByTestId('total-intereses').textContent)).toBe('$ 0');
    expect(screen.getByText('Tabla de amortización (12 cuotas)')).toBeInTheDocument();
  });

  it('cambia a abono constante y la primera cuota incluye más interés', async () => {
    render(<App />);
    await escribir(/monto/i, '1200000');
    await escribir(/tasa efectiva/i, '12.682503');
    await escribir(/plazo/i, '12');
    await userEvent.selectOptions(screen.getByLabelText(/modalidad/i), 'abono-constante');
    expect(limpiar(screen.getByTestId('primera-cuota').textContent)).toBe('$ 112.000');
  });

  it('muestra el ahorro cuando hay abono extra', async () => {
    render(<App />);
    expect(screen.queryByTestId('ahorro')).not.toBeInTheDocument();
    await escribir(/abono extra/i, '300000');
    expect(screen.getByTestId('ahorro')).toHaveTextContent(/terminas en \d+ meses en lugar de 36 y ahorras/);
  });

  it('muestra errores y oculta la tabla con datos inválidos', async () => {
    render(<App />);
    await escribir(/plazo/i, '');
    expect(screen.getByRole('alert')).toHaveTextContent('El plazo debe ser un número entero');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
