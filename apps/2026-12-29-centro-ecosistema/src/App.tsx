import { useEffect, useState } from 'react';
import './App.css';
import { Catalogo } from './Catalogo';
import { Carro, Cierre } from './Consultas';
import { contar, fechaLocal, resumir } from './dia';

export default function App() {
  const [resumen, setResumen] = useState(() => resumir(localStorage, fechaLocal(new Date())));

  // Al volver de otra app, o si otra pestaña cambió algo, el resumen se vuelve a leer.
  useEffect(() => {
    const releer = () => setResumen(resumir(localStorage, fechaLocal(new Date())));
    window.addEventListener('storage', releer);
    window.addEventListener('pageshow', releer);
    document.addEventListener('visibilitychange', releer);
    return () => {
      window.removeEventListener('storage', releer);
      window.removeEventListener('pageshow', releer);
      document.removeEventListener('visibilitychange', releer);
    };
  }, []);

  const { postulaciones, pendientes } = resumen;
  return (
    <main>
      <header>
        <h1>Tu día</h1>
        <p>
          {postulaciones.total === 0
            ? 'Empieza por tu primera postulación.'
            : `${contar(postulaciones.total, 'postulación', 'postulaciones')}, ${contar(postulaciones.activas, 'activa', 'activas')} y ${postulaciones.ofertas} con oferta.`}
        </p>
      </header>

      <section aria-label="Pendientes">
        {pendientes.length === 0 ? (
          <p>No tienes nada pendiente hoy.</p>
        ) : (
          <ul className="pendientes">
            {pendientes.map((p) => (
              <li key={p.id}>
                <span>{p.texto}</span>
                <a href={p.enlace}>{p.accion}</a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="consultas">
        <Carro />
        <Cierre />
      </div>

      <Catalogo />
    </main>
  );
}
