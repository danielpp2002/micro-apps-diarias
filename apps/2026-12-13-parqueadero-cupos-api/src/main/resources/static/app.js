'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const placaHtml = (p, grande = false) => `<span class="placa${grande ? ' grande' : ''}">${esc(p)}</span>`;
const fecha = f => f ? new Date(f + 'T00:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const PLACA = /^([A-Z]{3}\d{3}|[A-Z]{3}\d{2}[A-Z])$/;
const limpiarPlaca = v => v.toUpperCase().replace(/[^A-Z0-9]/g, '');

let config = { consultaRunt: 'https://www.runt.gov.co', consultaSimit: 'https://www.fcm.org.co/simit/', reglas: null };

async function api(url, opciones = {}) {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opciones });
  if (r.status === 204) return null;
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error || 'Error ' + r.status);
  return datos;
}

let toastTimer;
function toast(texto, error = false) {
  const t = $('#toast');
  t.textContent = texto;
  t.className = 'visible' + (error ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.className = '', 3200);
}

function datosForm(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'number') o[el.name] = el.value === '' ? null : Number(el.value);
    else o[el.name] = el.value.trim() === '' ? null : el.value.trim();
  }
  return o;
}

/* ---------------- Cambio de modo ---------------- */
function cambiarModo(modo) {
  $$('.modo button').forEach(b => b.classList.toggle('activo', b.dataset.modo === modo));
  $('#modo-pedir').hidden = modo !== 'pedir';
  $('#modo-admin').hidden = modo !== 'admin';
  if (modo === 'admin') abrirVista($('.menu button.activo').dataset.vista);
  history.replaceState(null, '', modo === 'admin' ? '#admin' : '#');
  window.scrollTo(0, 0);
}
$$('.modo button').forEach(b => b.onclick = () => cambiarModo(b.dataset.modo));

/* ================= PEDIR CUPO ================= */
const pedirForm = $('#pedir-form');
let pasoActual = 1;

function irPaso(n) {
  pasoActual = n;
  $$('.paso').forEach(p => p.classList.toggle('activo', +p.dataset.paso === n));
  $$('.pasos li').forEach((li, i) => {
    li.classList.toggle('activo', i + 1 === n);
    li.classList.toggle('hecho', i + 1 < n);
  });
  $('.pasos').hidden = n === 4;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function validarPaso(n) {
  const f = pedirForm.elements;
  const errores = [];
  const marcar = (el, malo) => { el.classList.toggle('invalido', malo); if (malo) errores.push(el); };
  if (n === 1) {
    marcar(f.placa, !PLACA.test(limpiarPlaca(f.placa.value)));
    marcar(f.cedula, !/^\d{5,10}$/.test(f.cedula.value.trim()));
    marcar(f.nombre, f.nombre.value.trim().length < 3);
  }
  if (n === 2 && !config.consultaAutomatica && !f.soatVence.value) {
    $('#p-manual').open = true;
    marcar(f.soatVence, true);
  }
  if (errores.length) {
    errores[0].focus();
    const mensajes = { placa: 'Revisa la placa: ABC123 para carro o ABC12D para moto', cedula: 'La cédula debe tener solo números (5 a 10)', nombre: 'Escribe tu nombre', soatVence: 'Pega el resultado del RUNT o escribe la fecha en que vence el SOAT' };
    toast(mensajes[errores[0].name], true);
    return false;
  }
  return true;
}

$$('[data-ir]', pedirForm).forEach(b => b.onclick = () => {
  const destino = +b.dataset.ir;
  if (destino > pasoActual && !validarPaso(pasoActual)) return;
  if (destino === 2) {
    $('#c-placa').textContent = limpiarPlaca(pedirForm.elements.placa.value);
    $('#c-cedula').textContent = pedirForm.elements.cedula.value.trim();
  }
  irPaso(destino);
});

pedirForm.elements.placa.addEventListener('input', e => {
  const v = limpiarPlaca(e.target.value);
  e.target.value = v;
  e.target.classList.remove('invalido');
  const prev = $('#p-preview');
  prev.hidden = !PLACA.test(v);
  prev.innerHTML = PLACA.test(v) ? placaHtml(v, true) : '';
});
pedirForm.elements.cedula.addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, ''); });

// ---- Leer el texto pegado del RUNT ----
const hoyIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function tarjetaLeida(l) {
  const d = l.datos;
  const fila = (k, v) => v ? `<div class="fila-dato"><span>${k}</span><b>${esc(v)}</b></div>` : '';
  return `<div class="leido"><b class="titulo">✓ Datos leídos del RUNT</b>
    ${fila('Vehículo', [d.marca, d.linea, d.modelo].filter(Boolean).join(' '))}
    ${fila('Color', d.color)}
    ${fila('SOAT vence', d.soatVence && fecha(d.soatVence))}
    ${fila('Técnico-mecánica vence', d.tecnomecanicaVence && fecha(d.tecnomecanicaVence))}
    ${l.avisos.map(a => `<p>${esc(a)}</p>`).join('')}</div>`;
}

// ---- Ayudante RUNT (userscript): abre el RUNT con los datos y recibe el resultado ----
const ORIGEN_RUNT = 'https://portalpublico.runt.gov.co';
const ayudanteActivo = () => document.documentElement.dataset.cupoyaAyudante === '1';
function mostrarAyudante() {
  $('#ayudante-ok').hidden = !ayudanteActivo();
  $('#ayudante-no').hidden = ayudanteActivo();
  $('.ayuda').hidden = ayudanteActivo();
}
window.addEventListener('cupoya-ayudante', mostrarAyudante);

function abrirRunt(placa, documento, tipoDocumento = 'CC') {
  const pedido = encodeURIComponent(JSON.stringify({ placa, documento, tipoDocumento, origen: location.origin }));
  const ventana = window.open(config.consultaRunt, 'cupoya:' + pedido);
  if (!ventana) toast('Permite las ventanas emergentes para abrir el RUNT', true);
}
$('#abrir-runt').onclick = () => abrirRunt(limpiarPlaca(pedirForm.elements.placa.value), pedirForm.elements.cedula.value.trim());

window.addEventListener('message', e => {
  if (e.origin !== ORIGEN_RUNT || !e.data || e.data.tipo !== 'cupoya-runt' || typeof e.data.texto !== 'string') return;
  if (!$('#modo-pedir').hidden && pasoActual === 2) {
    $('#p-texto').value = e.data.texto;
    leerTextoPedir();
    toast('Datos recibidos del RUNT');
  } else if (placaActual && e.data.placa === placaActual) {
    $('#v-texto').value = e.data.texto;
    $('#v-leer').click();
  }
  window.focus();
});

let lecturaTimer;
$('#p-texto').addEventListener('input', () => {
  clearTimeout(lecturaTimer);
  lecturaTimer = setTimeout(leerTextoPedir, 400);
});
async function leerTextoPedir() {
  const texto = $('#p-texto').value;
  const caja = $('#p-leido');
  if (!texto.trim()) { caja.innerHTML = ''; return; }
  try {
    const l = await api('/api/runt/leer-texto', { method: 'POST', body: JSON.stringify({ placa: limpiarPlaca(pedirForm.elements.placa.value), texto }) });
    caja.innerHTML = tarjetaLeida(l);
    if (l.datos.soatVence) pedirForm.elements.soatVence.value = l.datos.soatVence;
    if (l.datos.tecnomecanicaVence) pedirForm.elements.tecnomecanicaVence.value = l.datos.tecnomecanicaVence;
    if (!l.datos.soatVence) $('#p-manual').open = true;
  } catch (err) {
    caja.innerHTML = `<div class="leido" style="background:var(--mal-claro);border-color:#f3c3bf"><b class="titulo" style="color:var(--mal)">${esc(err.message)}</b></div>`;
  }
}

$$('.chip-copiar').forEach(b => b.onclick = async () => {
  const valor = b.querySelector('b').textContent;
  try { await navigator.clipboard.writeText(valor); } catch { /* sin permiso: igual se ve el valor */ }
  b.classList.add('copiado');
  b.querySelector('i').textContent = 'Copiado ✓';
  setTimeout(() => { b.classList.remove('copiado'); b.querySelector('i').textContent = 'Copiar'; }, 2000);
});

$$('[data-paso-num]').forEach(b => b.onclick = () => {
  const input = pedirForm.elements[b.dataset.para];
  const v = Math.min(+input.max, Math.max(+input.min, +input.value + +b.dataset.pasoNum));
  input.value = v;
  actualizarPuntos();
});
pedirForm.addEventListener('change', actualizarPuntos);

function actualizarPuntos() {
  const r = config.reglas;
  if (!r) return;
  const f = pedirForm.elements;
  let p = 0;
  if (f.discapacidad.checked) p += r.discapacidad;
  if (f.movilidadReducida.checked) p += r.movilidadReducida;
  if (f.jornadaCompleta.checked) p += r.jornadaCompleta;
  p += Math.min(Math.max(+f.ocupantes.value - 1, 0), r.maxOcupantesAdicionales) * r.porOcupanteAdicional;
  p += Math.min(Math.max(+f.antiguedadAnios.value, 0), r.maxAniosAntiguedad) * r.porAnioAntiguedad;
  $('#p-puntos').textContent = p;
}

pedirForm.onsubmit = async e => {
  e.preventDefault();
  if (!pedirForm.elements.autorizaTratamientoDatos.checked) {
    toast('Debes autorizar el tratamiento de tus datos', true);
    return;
  }
  const boton = e.submitter || $('button[type=submit]', pedirForm);
  boton.disabled = true;
  const textoBoton = boton.textContent;
  if (config.consultaAutomatica) boton.textContent = 'Consultando el RUNT…';
  try {
    const datos = datosForm(pedirForm);
    datos.placa = limpiarPlaca(datos.placa);
    const r = await api('/api/autoservicio/solicitudes', { method: 'POST', body: JSON.stringify(datos) });
    const pendiente = r.estado === 'PENDIENTE_VERIFICACION';
    $('#p-resultado').innerHTML = `
      ${placaHtml(r.placa, true)}
      <div class="resumen">
        <p>Estado: <span class="estado ${pendiente ? 'aviso' : 'ok'}">${pendiente ? 'Pendiente de verificación' : 'Datos verificados'}</span></p>
        <p>Puntaje: <b>${r.puntaje}</b>${r.motivos.length ? ' · ' + r.motivos.map(esc).join(' · ') : ''}</p>
        ${r.alertas.filter(a => !a.startsWith('Datos sin verificar')).map(a => `<p class="estado aviso">${esc(a)}</p>`).join('')}
        <p class="sub" style="margin:10px 0 0">${pendiente
          ? 'El parqueadero revisará tus datos en el RUNT. Después entrarás a la asignación de cupos según tu puntaje.'
          : (config.consultaAutomatica ? 'Verificamos tu vehículo en el RUNT.' : 'Tu vehículo ya estaba verificado.') + ' Entrarás en la próxima asignación de cupos.'}</p>
      </div>`;
    irPaso(4);
  } catch (err) {
    toast(err.message, true);
  } finally {
    boton.disabled = false;
    boton.textContent = textoBoton;
  }
};

$('#p-otra').onclick = () => {
  pedirForm.reset();
  $('#p-leido').innerHTML = '';
  $('#p-preview').hidden = true;
  actualizarPuntos();
  irPaso(1);
};

/* ================= ADMINISTRAR ================= */
const cargadores = { resumen: cargarResumen, verificar: cargarPendientes, solicitudes: cargarSolicitudes, cupos: cargarCupos, asignacion: cargarUltima };

function abrirVista(nombre) {
  $$('.menu button').forEach(b => b.classList.toggle('activo', b.dataset.vista === nombre));
  $$('.vista').forEach(v => v.classList.toggle('activo', v.id === 'v-' + nombre));
  cargadores[nombre]?.().catch(err => toast(err.message, true));
  actualizarBadge();
}
$$('.menu button').forEach(b => b.onclick = () => { abrirVista(b.dataset.vista); window.scrollTo(0, 0); });
$$('[data-saltar]').forEach(b => b.onclick = () => abrirVista(b.dataset.saltar));

async function actualizarBadge() {
  try {
    const p = await api('/api/vehiculos/pendientes');
    const badge = $('#badge-pend');
    badge.hidden = p.length === 0;
    badge.textContent = p.length;
  } catch { /* no bloquea */ }
}

/* ---- Resumen ---- */
async function cargarResumen() {
  const [cupos, sols, pend] = await Promise.all([api('/api/cupos'), api('/api/solicitudes'), api('/api/vehiculos/pendientes')]);
  let ultima = null;
  try { ultima = await api('/api/asignaciones/ultima'); } catch { /* aún no hay */ }
  const usados = ultima ? ultima.asignados.length : 0;
  const pct = cupos.length ? Math.round(usados * 100 / cupos.length) : 0;
  $('#kpis').innerHTML = `
    <div class="kpi"><small>Cupos</small><b>${cupos.length}</b><small>${cupos.filter(c => c.preferencial).length} preferenciales · ${cupos.filter(c => c.tipo === 'MOTO').length} de moto</small></div>
    <div class="kpi"><small>Solicitudes</small><b>${sols.length}</b><small>${sols.filter(s => s.jornadaCompleta).length} de jornada completa</small></div>
    <div class="kpi"><small>Por verificar</small><b>${pend.length}</b><small>desde el celular</small></div>
    <div class="kpi"><small>Ocupación</small><b>${ultima ? pct + '%' : '—'}</b><div class="barra-uso"><i style="width:${pct}%"></i></div></div>`;
}

/* ---- Verificar ---- */
async function cargarPendientes() {
  const lista = await api('/api/vehiculos/pendientes');
  $('#lista-pend').innerHTML = lista.map(c => {
    const v = c.vehiculo;
    return `<div class="item">
      ${placaHtml(c.placa)}
      <div>
        <div class="quien">${esc(v.propietarioNombre) || 'Sin nombre'}</div>
        <div class="meta">Cédula ${esc(v.propietarioDocumento) || '—'} · SOAT ${fecha(v.soatVence)} · Técnico-mecánica ${v.tecnomecanicaVence ? fecha(v.tecnomecanicaVence) : 'exenta'}</div>
        <div class="motivos">${c.alertas.filter(a => !a.startsWith('Datos sin verificar')).map(a => `<span>${esc(a)}</span>`).join('')}</div>
      </div>
      <div class="lado">
        <a class="btn sec peq" href="${esc(c.consultaRunt)}" target="_blank" rel="noopener">RUNT ↗</a>
        <button class="btn prim peq" data-verificar="${esc(c.placa)}">Confirmar</button>
      </div>
    </div>`;
  }).join('') || '<p class="vacio">No hay solicitudes pendientes de verificar. ✓</p>';
  $$('[data-verificar]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    await api(`/api/vehiculos/${b.dataset.verificar}/verificar`, { method: 'POST' });
    toast(`${b.dataset.verificar} verificado`);
    cargarPendientes();
    actualizarBadge();
  });
}

/* ---- Solicitudes ---- */
async function cargarSolicitudes() {
  const lista = await api('/api/solicitudes');
  $('#lista-sol').innerHTML = lista.map(s => `<div class="item">
      ${placaHtml(s.placa)}
      <div>
        <div class="quien">${esc(s.solicitanteNombre)} ${s.vehiculoVerificado ? '' : '<span class="estado aviso">Por verificar</span>'}</div>
        <div class="meta">Doc. ${esc(s.solicitanteDocumento)} · ${new Date(s.fechaSolicitud).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}</div>
        <div class="motivos">${s.motivos.map(m => `<span>${esc(m)}</span>`).join('') || '<span>Sin beneficios</span>'}</div>
      </div>
      <div class="lado">
        <div class="puntaje">${s.puntaje}<small>puntos</small></div>
        <button class="btn peligro peq" data-quitar="${s.id}">Quitar</button>
      </div>
    </div>`).join('') || '<p class="vacio">Aún no hay solicitudes.</p>';
  $$('[data-quitar]').forEach(b => b.onclick = async () => {
    await api('/api/solicitudes/' + b.dataset.quitar, { method: 'DELETE' });
    toast('Solicitud eliminada');
    cargarSolicitudes();
  });
}
$('#btn-nueva').onclick = () => { $('#s-form').hidden = !$('#s-form').hidden; };
$('#s-form').onsubmit = async e => {
  e.preventDefault();
  try {
    await api('/api/solicitudes', { method: 'POST', body: JSON.stringify(datosForm(e.target)) });
    e.target.reset();
    e.target.hidden = true;
    toast('Solicitud registrada');
    cargarSolicitudes();
  } catch (err) { toast(err.message, true); }
};

/* ---- Cupos ---- */
async function cargarCupos() {
  const [cupos, ultima] = await Promise.all([api('/api/cupos'), api('/api/asignaciones/ultima').catch(() => null)]);
  const ocupante = Object.fromEntries((ultima?.asignados || []).map(a => [a.cupo, a.placa]));
  $('#mapa').innerHTML = cupos.map(c => {
    const clase = c.preferencial ? 'pref' : c.tipo === 'MOTO' ? 'moto' : 'carro';
    const etiqueta = c.preferencial ? '♿ Preferencial' : c.tipo === 'MOTO' ? 'Moto' : 'Carro';
    return `<div class="espacio ${clase}">
      <button title="Eliminar ${esc(c.codigo)}" data-borrar="${esc(c.codigo)}">×</button>
      <b>${esc(c.codigo)}</b>
      ${ocupante[c.codigo] ? placaHtml(ocupante[c.codigo]) : '<small>Libre</small>'}
      <small>${etiqueta}</small>
    </div>`;
  }).join('') || '<p class="vacio" style="grid-column:1/-1">Crea los cupos de tu parqueadero.</p>';
  $$('[data-borrar]').forEach(b => b.onclick = async () => {
    await api('/api/cupos/' + encodeURIComponent(b.dataset.borrar), { method: 'DELETE' });
    cargarCupos();
  });
}
$('#l-crear').onclick = async () => {
  try {
    const nuevos = await api('/api/cupos/lote', { method: 'POST', body: JSON.stringify({
      preferencialesCarro: +$('#l-pref').value, carros: +$('#l-carros').value, motos: +$('#l-motos').value }) });
    toast(`${nuevos.length} cupos creados`);
    cargarCupos();
  } catch (err) { toast(err.message, true); }
};

/* ---- Asignación ---- */
function pintarResultado(r) {
  const item = (placa, titulo, meta, lado, motivos = []) => `<div class="item">
      ${placaHtml(placa)}
      <div><div class="quien">${titulo}</div><div class="meta">${meta}</div>
        ${motivos.length ? `<div class="motivos">${motivos.map(m => `<span>${esc(m)}</span>`).join('')}</div>` : ''}</div>
      <div class="lado">${lado}</div>
    </div>`;
  $('#a-resultado').innerHTML = `
    <div class="grupo"><h2>Asignados <span class="estado ok">${r.asignados.length}</span></h2>
      <div class="lista">${r.asignados.map(a => item(a.placa, esc(a.solicitante),
        `Cupo <b>${esc(a.cupo)}</b>${a.preferencial ? ' · ♿ preferencial' : ''}`,
        `<div class="puntaje">${a.puntaje}<small>puntos</small></div>`, a.motivos)).join('') || '<p class="vacio">Nadie recibió cupo.</p>'}</div></div>
    <div class="grupo"><h2>Lista de espera <span class="estado info">${r.listaEspera.length}</span></h2>
      <div class="lista">${r.listaEspera.map(e => item(e.placa, esc(e.solicitante), `Posición <b>#${e.posicion}</b>`,
        `<div class="puntaje">${e.puntaje}<small>puntos</small></div>`, e.motivos)).join('') || '<p class="vacio">Nadie en espera.</p>'}</div></div>
    <div class="grupo"><h2>No elegibles <span class="estado mal">${r.noElegibles.length}</span></h2>
      <div class="lista">${r.noElegibles.map(n => item(n.placa, esc(n.solicitante), `<span class="estado mal">${esc(n.razon)}</span>`, '')).join('') || '<p class="vacio">Todas las solicitudes cumplen los requisitos.</p>'}</div></div>
    <p class="sub" style="margin-top:18px">Cupos libres: ${r.cuposLibres.map(esc).join(', ') || 'ninguno'} · Calculado ${new Date(r.ejecutadaEn).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}</p>`;
}
async function cargarUltima() {
  try { pintarResultado(await api('/api/asignaciones/ultima')); } catch { /* aún no hay */ }
}
$('#a-ejecutar').onclick = async () => {
  pintarResultado(await api('/api/asignaciones', { method: 'POST' }));
  toast('Asignación lista');
};

/* ---- Consultar placa ---- */
let placaActual = null;
async function consultar(placa) {
  try {
    const c = await api('/api/vehiculos/' + encodeURIComponent(placa));
    placaActual = c.placa;
    const v = c.vehiculo;
    $('#c-resultado').innerHTML = `<div class="tarjeta">
        <div class="titulo-fila" style="margin:0">${placaHtml(c.placa, true)}
          <span class="estado ${c.registrado ? (v.verificadoEnRunt ? 'ok' : 'aviso') : 'info'}">${c.registrado ? (v.verificadoEnRunt ? 'Verificado ' + fecha(v.verificadoEnRunt) : 'Sin verificar') : 'No registrado'} · ${esc(c.tipo)}</span></div>
        ${v ? `<div class="ficha">
          <div><small>Vehículo</small>${esc(v.marca) || '—'} ${esc(v.linea)} ${esc(v.modelo)}</div>
          <div><small>Color · servicio</small>${esc(v.color) || '—'} · ${esc(v.servicio) || '—'}</div>
          <div><small>Propietario</small>${esc(v.propietarioNombre) || '—'}</div>
          <div><small>SOAT</small>${fecha(v.soatVence)}</div>
          <div><small>Técnico-mecánica</small>${v.tecnomecanicaVence ? fecha(v.tecnomecanicaVence) : 'Exenta o sin dato'}</div>
        </div>` : ''}
        <ul class="alertas">${c.alertas.map(a => `<li>${esc(a)}</li>`).join('') || '<li class="ok">Todo al día.</li>'}</ul>
        <div class="fila-btns">
          <button type="button" class="btn sec peq" id="c-abrir-runt">Verificar en RUNT ↗</button>
          <a class="btn sec peq" href="${esc(c.consultaSimit)}" target="_blank" rel="noopener">Multas en SIMIT ↗</a>
        </div>
      </div>`;
    $('#c-abrir-runt').onclick = () => abrirRunt(c.placa, v?.propietarioDocumento || prompt('Documento del propietario') || '');
    const f = $('#v-form');
    f.reset();
    f.hidden = false;
    $('#v-texto').value = '';
    $('#c-auto').hidden = !config.consultaAutomatica;
    $('#v-titulo').textContent = (c.registrado ? 'Actualizar ' : 'Registrar ') + c.placa;
    if (v) for (const el of f.elements) {
      if (!el.name || v[el.name] == null) continue;
      if (el.type === 'checkbox') el.checked = v[el.name]; else el.value = v[el.name];
    }
  } catch (err) { toast(err.message, true); }
}
$('#c-form').onsubmit = e => { e.preventDefault(); consultar(limpiarPlaca($('#c-placa-in').value)); };

$('#v-leer').onclick = async () => {
  try {
    const l = await api('/api/runt/leer-texto', { method: 'POST', body: JSON.stringify({ placa: placaActual, texto: $('#v-texto').value }) });
    const f = $('#v-form').elements;
    const d = l.datos;
    for (const [campo, valor] of Object.entries({ marca: d.marca, linea: d.linea, modelo: d.modelo, color: d.color,
      soatVence: d.soatVence, tecnomecanicaVence: d.tecnomecanicaVence })) {
      if (valor != null) f[campo].value = valor;
    }
    if (d.servicio) {
      const opcion = [...f.servicio.options].find(o => o.value.toLowerCase().startsWith(d.servicio.toLowerCase().slice(0, 5)));
      if (opcion) f.servicio.value = opcion.value;
    }
    f.verificadoEnRunt.value = hoyIso();
    toast(l.avisos.length ? l.avisos[0] : 'Datos leídos. Revisa y guarda.', l.avisos.length > 0);
  } catch (err) { toast(err.message, true); }
};

$('#c-auto').onsubmit = async e => {
  e.preventDefault();
  if (!placaActual) { toast('Primero consulta una placa', true); return; }
  const boton = $('button[type=submit]', e.target);
  boton.disabled = true;
  boton.textContent = 'Consultando…';
  try {
    await api(`/api/vehiculos/${placaActual}/consulta-runt`, { method: 'POST', body: JSON.stringify(datosForm(e.target)) });
    toast('Datos traídos del RUNT');
    consultar(placaActual);
    actualizarBadge();
  } catch (err) { toast(err.message, true); }
  finally { boton.disabled = false; boton.textContent = 'Consultar RUNT'; }
};
$('#v-form').onsubmit = async e => {
  e.preventDefault();
  try {
    await api('/api/vehiculos/' + placaActual, { method: 'PUT', body: JSON.stringify({ placa: placaActual, ...datosForm(e.target) }) });
    toast('Vehículo guardado');
    consultar(placaActual);
    actualizarBadge();
  } catch (err) { toast(err.message, true); }
};

/* ---------------- Inicio ---------------- */
(async () => {
  try { config = await api('/api/autoservicio/config'); } catch { /* valores por defecto */ }
  mostrarAyudante();
  $('#runt-auto').hidden = !config.consultaAutomatica;
  $('#runt-manual').hidden = !!config.consultaAutomatica;
  if (config.consultaAutomatica) $('.pasos li:nth-child(2)').lastChild.textContent = 'RUNT auto';
  actualizarPuntos();
  if (location.hash === '#admin') cambiarModo('admin');
  actualizarBadge();
})();
window.addEventListener('hashchange', () => cambiarModo(location.hash === '#admin' ? 'admin' : 'pedir'));
