#!/usr/bin/env node
// Compila lo que haga falta y enciende todo el ecosistema. Uso en ecosistema/README.md.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { verificar } from './verificar.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(AQUI);
const SALIDA = join(AQUI, '.salida');
const WINDOWS = process.platform === 'win32';
const EN_PARALELO = 3;

const procesos = [];
let cerrando = false;

const { values: opciones } = parseArgs({
  options: {
    solo: { type: 'string' },
    compilar: { type: 'boolean', default: false },
    verificar: { type: 'boolean', default: false },
    ayuda: { type: 'boolean', default: false },
  },
});
if (opciones.ayuda) {
  console.log(`node ecosistema/iniciar.mjs [opciones]

  --solo a,b     Solo esas apps (ids de catalogo.json), más la puerta y el centro
  --compilar     Compila y termina, sin encender nada
  --verificar    Enciende todo, comprueba que funcione en conjunto y termina`);
  process.exit(0);
}

const { apps: todas } = JSON.parse(readFileSync(join(AQUI, 'catalogo.json'), 'utf8'));
const apps = elegir(todas.filter((a) => a.compilacion !== 'ninguna'), opciones.solo);

/** Programas que necesita cada tipo de compilación. */
const NECESITA = { vite: ['npm'], angular: ['npm'], maven: ['java', 'mvn'], dotnet: ['dotnet'] };
const INSTALAR = {
  npm: 'Node.js 22 (https://nodejs.org)',
  java: 'JDK 17 o superior (https://adoptium.net)',
  mvn: 'Maven (https://maven.apache.org)',
  dotnet: 'SDK de .NET 8 o superior (https://dotnet.microsoft.com)',
};

const COMPILAR = {
  async vite(app, carpeta, destino) {
    await instalarNpm(app, carpeta);
    const base = app.id === 'centro' ? '/' : `/apps/${app.id}/`;
    await ejecutar(app, 'npx', ['vite', 'build', '--base', base, '--outDir', aRelativa(carpeta, destino), '--emptyOutDir'], carpeta);
  },
  async angular(app, carpeta, destino) {
    await instalarNpm(app, carpeta);
    const temporal = join(SALIDA, 'angular', app.id);
    await ejecutar(app, 'npx', ['ng', 'build', '--base-href', `/apps/${app.id}/`, '--output-path', aRelativa(carpeta, temporal)], carpeta);
    rmSync(destino, { recursive: true, force: true });
    cpSync(join(temporal, 'browser'), destino, { recursive: true });
  },
  async maven(app, carpeta, destino) {
    await ejecutar(app, 'mvn', ['-B', '-q', '-DskipTests', 'package'], carpeta);
    const jar = readdirSync(join(carpeta, 'target')).find((f) => f.endsWith('.jar'));
    if (!jar) throw new Error('Maven no generó el .jar');
    mkdirSync(destino, { recursive: true });
    cpSync(join(carpeta, 'target', jar), join(destino, 'app.jar'));
  },
  async dotnet(app, carpeta, destino) {
    const proyecto = proyectoDotnet(carpeta);
    await ejecutar(app, 'dotnet', ['publish', aRelativa(carpeta, proyecto.ruta), '-c', 'Release', '-o', aRelativa(carpeta, destino)], carpeta);
  },
};

process.on('SIGINT', () => cerrar(0));
process.on('SIGTERM', () => cerrar(0));

const disponibles = revisarProgramas(apps);
await compilarTodo(disponibles);
if (opciones.compilar) process.exit(process.exitCode ?? 0);
await encender(disponibles.filter((a) => !a.fallo));

function elegir(candidatas, solo) {
  if (!solo) return candidatas;
  const ids = solo.split(',').map((s) => s.trim()).filter(Boolean);
  const desconocidas = ids.filter((id) => !candidatas.some((a) => a.id === id));
  if (desconocidas.length > 0) {
    salirCon(`No conozco: ${desconocidas.join(', ')}. Opciones: ${candidatas.map((a) => a.id).join(', ')}`);
  }
  return candidatas.filter((a) => a.tipo === 'nucleo' || ids.includes(a.id));
}

/** Sin un programa se omiten solo las apps que lo usan. La puerta es indispensable. */
function revisarProgramas(lista) {
  const programas = [...new Set(lista.flatMap((a) => NECESITA[a.compilacion]))];
  const faltan = new Set(programas.filter((p) => !existePrograma(p)));
  for (const p of faltan) console.warn(`Falta ${p}: instala ${INSTALAR[p]}`);
  const quedan = lista.filter((a) => !NECESITA[a.compilacion].some((p) => faltan.has(p)));
  if (!quedan.some((a) => a.id === 'puerta')) salirCon('Sin .NET no se puede encender la puerta de entrada.');
  const omitidas = lista.filter((a) => !quedan.includes(a));
  if (omitidas.length > 0) console.warn(`Se omiten: ${omitidas.map((a) => a.nombre).join(', ')}\n`);
  return quedan;
}

function existePrograma(programa) {
  const argumento = programa === 'java' ? '-version' : '--version';
  return spawnSync(programa, [argumento], { stdio: 'ignore', shell: WINDOWS }).status === 0;
}

async function compilarTodo(lista) {
  mkdirSync(join(SALIDA, 'logs'), { recursive: true });
  const cola = lista.filter((a) => !alDia(a));
  if (cola.length > 0) console.log(`Compilando ${cola.length} apps. La primera vez tarda unos minutos.`);
  await Promise.all(
    Array.from({ length: EN_PARALELO }, async () => {
      for (let app = cola.shift(); app; app = cola.shift()) {
        const inicio = Date.now();
        try {
          await COMPILAR[app.compilacion](app, carpetaDe(app), destinoDe(app));
          writeFileSync(marcaDe(app), '');
          console.log(`  ✓ ${app.nombre} (${Math.round((Date.now() - inicio) / 1000)} s)`);
        } catch (e) {
          if (cerrando) return;
          app.fallo = true;
          process.exitCode = 1;
          console.error(`  ✗ ${app.nombre}: ${e.message}. Detalle en ${aRelativa(process.cwd(), logDe(app))}`);
        }
      }
    }),
  );
  if (lista.some((a) => a.id === 'puerta' && a.fallo)) salirCon('Sin la puerta no se puede continuar.');
}

async function encender(lista) {
  const puerta = lista.find((a) => a.id === 'puerta');
  const url = `http://localhost:${puerta.puerto}`;
  for (const app of lista.filter((a) => a.puerto)) {
    if (await responde(`http://127.0.0.1:${app.puerto}/`)) {
      salirCon(`El puerto ${app.puerto} (${app.nombre}) ya está en uso. ¿Quedó otro ecosistema encendido?`);
    }
    iniciarProceso(app);
  }

  const esperadas = lista.filter((a) => a.puerto);
  const listas = await Promise.all(esperadas.map((a) => esperar(a)));
  esperadas.forEach((a, i) => {
    if (!listas[i]) console.error(`  ✗ ${a.nombre} no encendió. Detalle en ${aRelativa(process.cwd(), logDe(a))}`);
  });
  if (!listas[esperadas.indexOf(puerta)]) return cerrar(1);

  if (opciones.verificar) {
    const correcto = await verificar(url, lista).catch((e) => {
      console.error(e);
      return false;
    });
    return cerrar(correcto && listas.every(Boolean) && !process.exitCode ? 0 : 1);
  }
  console.log(`\nEcosistema encendido: ${url}\nCtrl+C para apagarlo.`);
}

function iniciarProceso(app) {
  const destino = destinoDe(app);
  const url = `http://127.0.0.1:${app.puerto}`;
  const [programa, args] =
    app.compilacion === 'maven'
      ? ['java', ['-jar', join(destino, 'app.jar'), `--server.port=${app.puerto}`, '--server.address=127.0.0.1']]
      : ['dotnet', [join(destino, `${proyectoDotnet(carpetaDe(app)).nombre}.dll`), '--contentRoot', destino]];
  const entorno = {
    ...process.env,
    // Solo en este computador: ninguna app tiene autenticación.
    ASPNETCORE_URLS: app.id === 'puerta' ? `http://localhost:${app.puerto}` : url,
    DOTNET_ROLL_FORWARD: 'LatestMajor',
    ...(app.id === 'puerta' && {
      Ecosistema__Catalogo: join(AQUI, 'catalogo.json'),
      Ecosistema__Web: join(SALIDA, 'web'),
    }),
  };
  const proceso = spawn(programa, args, { cwd: carpetaDe(app), env: entorno, stdio: ['ignore', 'pipe', 'pipe'] });
  const log = createWriteStream(logDe(app), { flags: 'a' });
  proceso.stdout.pipe(log, { end: false });
  proceso.stderr.pipe(log, { end: false });
  proceso.on('error', (e) => log.write(`${e}\n`));
  proceso.on('exit', (codigo) => {
    app.termino = true;
    if (!cerrando) console.error(`${app.nombre} se apagó (código ${codigo}). Detalle en ${aRelativa(process.cwd(), logDe(app))}`);
  });
  procesos.push(proceso);
}

async function esperar(app, limiteMs = 60_000) {
  const limite = Date.now() + limiteMs;
  while (Date.now() < limite && !app.termino) {
    if (await responde(`http://${app.id === 'puerta' ? 'localhost' : '127.0.0.1'}:${app.puerto}/`)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function responde(url) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

function cerrar(codigo) {
  if (cerrando) return;
  cerrando = true;
  for (const p of procesos) p.kill();
  const vivos = procesos.filter((p) => p.exitCode === null && p.signalCode === null);
  Promise.race([
    Promise.all(vivos.map((p) => new Promise((r) => p.once('exit', r)))),
    new Promise((r) => setTimeout(r, 8000)),
  ]).then(() => process.exit(codigo));
}

async function instalarNpm(app, carpeta) {
  const instalado = join(carpeta, 'node_modules', '.package-lock.json');
  if (existsSync(instalado) && statSync(instalado).mtimeMs >= statSync(join(carpeta, 'package-lock.json')).mtimeMs) return;
  await ejecutar(app, 'npm', ['ci', '--no-audit', '--no-fund'], carpeta);
}

function ejecutar(app, programa, args, cwd) {
  return new Promise((resolver, rechazar) => {
    const log = createWriteStream(logDe(app), { flags: 'a' });
    log.write(`\n> ${programa} ${args.join(' ')}\n`);
    // En Windows npm, npx y mvn son .cmd y necesitan una terminal. Los argumentos son fijos y sin espacios.
    const p = spawn(programa, args, { cwd, shell: WINDOWS, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NG_CLI_ANALYTICS: 'false' } });
    p.stdout.pipe(log, { end: false });
    p.stderr.pipe(log, { end: false });
    p.on('error', rechazar);
    p.on('close', (codigo) => {
      log.end();
      codigo === 0 ? resolver() : rechazar(new Error(`${programa} terminó con código ${codigo}`));
    });
  });
}

/** Una app está al día si nada de su carpeta cambió después de compilarla. */
function alDia(app) {
  if (!existsSync(marcaDe(app)) || !existsSync(destinoDe(app))) return false;
  return ultimoCambio(carpetaDe(app)) <= statSync(marcaDe(app)).mtimeMs;
}

function ultimoCambio(carpeta) {
  const generadas = new Set(['node_modules', 'dist', 'target', 'bin', 'obj', '.angular', 'datos', 'coverage']);
  let ultimo = 0;
  for (const e of readdirSync(carpeta, { withFileTypes: true })) {
    if (generadas.has(e.name)) continue;
    const ruta = join(carpeta, e.name);
    ultimo = Math.max(ultimo, statSync(ruta).mtimeMs, e.isDirectory() ? ultimoCambio(ruta) : 0);
  }
  return ultimo;
}

function proyectoDotnet(carpeta) {
  const src = join(carpeta, 'src');
  const nombre = readdirSync(src).find((d) => existsSync(join(src, d, `${d}.csproj`)));
  return { nombre, ruta: join(src, nombre, `${nombre}.csproj`) };
}

function carpetaDe(app) { return join(REPO, 'apps', app.carpeta); }
function destinoDe(app) { return join(SALIDA, app.puerto ? 'servicios' : 'web', app.id); }
function marcaDe(app) { return join(SALIDA, `${app.id}.compilada`); }
function logDe(app) { return join(SALIDA, 'logs', `${app.id}.log`); }
function aRelativa(desde, hasta) { return relative(desde, hasta).replaceAll('\\', '/'); }
function salirCon(mensaje) {
  console.error(mensaje);
  cerrando = true;
  for (const p of procesos) p.kill();
  process.exit(1);
}
