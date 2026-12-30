// Barra común que la puerta agrega a cada app. Vive en un shadow DOM para no mezclar estilos.
(async () => {
  const actual = /^\/apps\/([^/]+)\//.exec(location.pathname)?.[1];
  if (!actual) return;

  const anfitrion = document.createElement('div');
  const raiz = anfitrion.attachShadow({ mode: 'open' });
  raiz.innerHTML = `
    <style>
      nav { display: flex; align-items: center; gap: .75rem; padding: .5rem 1rem;
            background: #16302b; color: #fff; font: 14px/1.4 system-ui, sans-serif; }
      a { color: #fff; font-weight: 600; }
      label { margin-left: auto; display: flex; align-items: center; gap: .5rem; }
      select { font: inherit; padding: .25rem .4rem; border-radius: 4px; border: 0; max-width: 55vw; }
      :focus-visible { outline: 2px solid #ffd166; outline-offset: 2px; }
    </style>
    <nav aria-label="Ecosistema">
      <a href="/">Centro</a>
      <label>Ir a <select></select></label>
    </nav>`;
  document.body.prepend(anfitrion);

  const lista = raiz.querySelector('select');
  try {
    const apps = await (await fetch('/ecosistema/catalogo')).json();
    for (const app of apps.filter((a) => a.ruta)) {
      lista.add(new Option(app.nombre, app.ruta, false, app.id === actual));
    }
    lista.addEventListener('change', () => location.assign(lista.value));
  } catch {
    lista.parentElement.remove();
  }
})();
