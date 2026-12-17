// Servidor estático mínimo (sin dependencias) para la compilación del tablero.
// Las rutas que no son archivos devuelven index.html, como espera una SPA.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(raiz, '..', '2026-12-16-tablero-postulaciones', 'dist', 'tablero-postulaciones', 'browser');
const PUERTO = Number(process.env.PUERTO ?? 4310);

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

async function esArchivo(ruta) {
  try {
    return (await stat(ruta)).isFile();
  } catch {
    return false;
  }
}

createServer(async (req, res) => {
  const ruta = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  // normalize + join evita salir de la carpeta con "../".
  const candidato = join(DIST, normalize(ruta).replace(/^([/\\])+/, ''));
  const archivo = candidato.startsWith(DIST) && (await esArchivo(candidato)) ? candidato : join(DIST, 'index.html');
  try {
    const contenido = await readFile(archivo);
    res.writeHead(200, { 'Content-Type': TIPOS[extname(archivo)] ?? 'application/octet-stream' });
    res.end(contenido);
  } catch {
    res.writeHead(500).end('No se encontró la compilación. Ejecuta: npm run preparar');
  }
}).listen(PUERTO, '127.0.0.1', () => {
  console.log(`Tablero servido en http://127.0.0.1:${PUERTO}`);
});
