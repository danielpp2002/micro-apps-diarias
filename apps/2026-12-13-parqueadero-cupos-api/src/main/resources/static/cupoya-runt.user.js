// ==UserScript==
// @name         CupoYa · Ayudante RUNT
// @namespace    https://github.com/danielpp2002/micro-apps-diarias
// @version      1.0.0
// @description  Llena placa y documento en la consulta ciudadana del RUNT, espera a que TÚ resuelvas el captcha y devuelve el resultado a CupoYa.
// @match        https://portalpublico.runt.gov.co/*
// @match        http://localhost/*
// @match        http://127.0.0.1/*
// @include      /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?\/.*$/
// @grant        none
// @run-at       document-idle
// ==/UserScript==

/*
 * Cómo funciona (sin saltarse nada):
 * 1. CupoYa abre la consulta del RUNT en una ventana nueva y le pasa placa y documento en window.name.
 * 2. Este script los escribe en el formulario. La persona resuelve el captcha y pulsa Consultar.
 * 3. Cuando aparece el resultado, el script copia el texto de la página y se lo envía a CupoYa,
 *    que lo lee y llena la solicitud.
 */
(function () {
  'use strict';

  const PREFIJO = 'cupoya:';
  const ORIGEN_RUNT = 'https://portalpublico.runt.gov.co';

  // ---------- En CupoYa: avisar que el ayudante está instalado ----------
  if (location.origin !== ORIGEN_RUNT) {
    if (document.querySelector('meta[name="cupoya"]')) {
      document.documentElement.dataset.cupoyaAyudante = '1';
      window.dispatchEvent(new Event('cupoya-ayudante'));
    }
    return;
  }

  // ---------- En el RUNT ----------
  let pedido = null;
  try {
    if (window.name && window.name.startsWith(PREFIJO)) {
      pedido = JSON.parse(decodeURIComponent(window.name.slice(PREFIJO.length)));
    }
  } catch (e) { /* nombre de ventana ajeno */ }
  if (!pedido || !pedido.placa) return;

  const banner = document.createElement('div');
  banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;padding:12px 16px;' +
    'font:600 15px system-ui,sans-serif;color:#fff;background:#1f3fbf;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.25)';
  const avisar = (texto, color) => {
    banner.textContent = texto;
    if (color) banner.style.background = color;
    if (!banner.isConnected) document.body.appendChild(banner);
  };
  avisar('CupoYa: llenando placa ' + pedido.placa + '… luego resuelve el captcha y pulsa Consultar.');

  const normalizar = s => (s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  function textoAsociado(el) {
    const partes = [el.name, el.id, el.placeholder, el.getAttribute('formcontrolname'), el.getAttribute('aria-label')];
    if (el.id) {
      const label = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
      if (label) partes.push(label.textContent);
    }
    const envoltura = el.closest('mat-form-field, .form-group, .p-field, .field, label, div');
    if (envoltura) partes.push(envoltura.textContent.slice(0, 120));
    return normalizar(partes.filter(Boolean).join(' '));
  }

  function escribir(input, valor) {
    if (!input || input.value === valor) return !!input;
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set;
    setter.call(input, valor);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new Event('blur', { bubbles: true }));
    return true;
  }

  function elegirOpcion(select, buscar) {
    if (!select) return;
    const opcion = [...select.options].find(o => buscar.some(b => normalizar(o.textContent).includes(b)));
    if (opcion && select.value !== opcion.value) {
      select.value = opcion.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  const tipos = { CC: ['cedula de ciudadania', 'ciudadania', 'c.c'], CE: ['extranjeria'], NIT: ['nit'], PA: ['pasaporte'], PPT: ['proteccion temporal', 'ppt'] };

  function llenar() {
    const visibles = [...document.querySelectorAll('input, select')]
      .filter(el => el.offsetParent !== null && el.type !== 'hidden' && el.type !== 'checkbox' && el.type !== 'radio');
    const inputs = visibles.filter(el => el.tagName === 'INPUT');
    const selects = visibles.filter(el => el.tagName === 'SELECT');

    elegirOpcion(selects.find(s => textoAsociado(s).includes('consultar por')), ['placa y propietario', 'placa']);
    elegirOpcion(selects.find(s => textoAsociado(s).includes('procedencia')), ['nacional']);
    elegirOpcion(selects.find(s => textoAsociado(s).includes('tipo') && textoAsociado(s).includes('document')),
      tipos[pedido.tipoDocumento || 'CC'] || tipos.CC);

    const placa = inputs.find(i => textoAsociado(i).includes('placa') && !textoAsociado(i).includes('captcha'));
    const doc = inputs.find(i => i !== placa && /document|identificacion|propietario/.test(textoAsociado(i))
      && !textoAsociado(i).includes('captcha'));
    const okPlaca = escribir(placa, pedido.placa);
    const okDoc = pedido.documento ? escribir(doc, pedido.documento) : true;
    return okPlaca && okDoc;
  }

  function hayResultado() {
    const t = normalizar(document.body.innerText);
    return t.includes(normalizar(pedido.placa)) && t.includes('marca') && (t.includes('soat') || t.includes('linea'))
      && !t.includes('ingrese el captcha');
  }

  let llenado = false;
  let enviado = false;
  const inicio = Date.now();
  const timer = setInterval(() => {
    if (Date.now() - inicio > 10 * 60 * 1000) { clearInterval(timer); return; }
    if (!llenado && llenar()) {
      llenado = true;
      avisar('✓ CupoYa llenó la placa y el documento. Resuelve el captcha y pulsa Consultar.', '#12805c');
    }
    if (llenado && !enviado && hayResultado()) {
      // Espera un momento a que cargue todo el resultado (pestañas de SOAT y RTM)
      enviado = true;
      setTimeout(enviar, 2500);
    }
  }, 700);

  function enviar() {
    const texto = document.body.innerText;
    const mensaje = { tipo: 'cupoya-runt', placa: pedido.placa, texto };
    if (window.opener) {
      window.opener.postMessage(mensaje, pedido.origen || '*');
      avisar('✓ Datos enviados a CupoYa. Esta ventana se cerrará.', '#12805c');
      setTimeout(() => window.close(), 1800);
    } else {
      navigator.clipboard?.writeText(texto).catch(() => {});
      avisar('✓ Resultado copiado. Vuelve a CupoYa y pégalo.', '#12805c');
    }
  }
})();
