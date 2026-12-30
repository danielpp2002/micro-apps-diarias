import { useEffect, useState } from 'react';
import { catalogo, estado, type AppCatalogo, type EstadoApp } from './apis';

const REPO = 'https://github.com/danielpp2002/micro-apps-diarias/tree/main/apps/';
const GRUPOS: Record<string, string> = {
  empleo: 'Buscar empleo',
  dinero: 'Dinero y contrato',
  diario: 'Día a día',
  calidad: 'Calidad de software',
};

export function Catalogo() {
  const [apps, setApps] = useState<AppCatalogo[]>([]);
  const [estados, setEstados] = useState<Record<string, EstadoApp>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    catalogo().then(setApps, (e: Error) => setError(e.message));
    estado().then(
      (lista) => setEstados(Object.fromEntries(lista.map((e) => [e.id, e]))),
      () => undefined, // Sin estado, el catálogo sigue sirviendo.
    );
  }, []);

  const grupos = [...new Set(apps.map((a) => a.grupo))];
  return (
    <section aria-labelledby="t-apps">
      <h2 id="t-apps">Todas las apps</h2>
      {error && <p role="alert">{error}</p>}
      {grupos.map((g) => (
        <div key={g} className="grupo">
          <h3>{GRUPOS[g] ?? g}</h3>
          <ul>
            {apps.filter((a) => a.grupo === g).map((a) => {
              const e = estados[a.id];
              return (
                <li key={a.id}>
                  <a href={a.ruta ?? REPO + a.carpeta}>{a.nombre}</a>
                  <span>{a.descripcion}</span>
                  <small>
                    {a.tecnologia}
                    {!a.ruta && ' · código en GitHub'}
                    {e && !e.disponible && <strong> · {e.detalle}</strong>}
                  </small>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
