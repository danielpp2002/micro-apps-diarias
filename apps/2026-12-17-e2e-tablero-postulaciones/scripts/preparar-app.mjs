// Compila el tablero de postulaciones (la app bajo prueba) si todavía no está compilado.
// Uso: node scripts/preparar-app.mjs [--forzar]
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
export const APP = join(raiz, '..', '2026-12-16-tablero-postulaciones');
export const DIST = join(APP, 'dist', 'tablero-postulaciones', 'browser');

const forzar = process.argv.includes('--forzar');
const correr = (comando) => execSync(comando, { cwd: APP, stdio: 'inherit' });

if (!existsSync(join(APP, 'node_modules'))) {
  console.log('Instalando dependencias del tablero...');
  correr('npm ci --no-audit --no-fund');
}
if (forzar || !existsSync(join(DIST, 'index.html'))) {
  console.log('Compilando el tablero...');
  correr('npm run build');
} else {
  console.log(`Usando la compilación existente en ${DIST} (usa --forzar para recompilar).`);
}
