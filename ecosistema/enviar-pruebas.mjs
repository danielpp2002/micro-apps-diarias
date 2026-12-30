#!/usr/bin/env node
// Corre las pruebas de una app de Java del repo y guarda el resultado en Pruebas inestables.
// Uso, con el ecosistema encendido: node ecosistema/enviar-pruebas.mjs pico-placa
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const { apps } = JSON.parse(readFileSync(join(AQUI, 'catalogo.json'), 'utf8'));
const carpeta = (a) => join(AQUI, '..', 'apps', a.carpeta);
const conMaven = apps.filter((a) => existsSync(join(carpeta(a), 'pom.xml')));
const app = conMaven.find((a) => a.id === process.argv[2]);
if (!app) {
  console.error(`Indica una app: ${conMaven.map((a) => a.id).join(', ')}`);
  process.exit(1);
}

const cwd = carpeta(app);
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
// Con cambios sin guardar, el commit no describe lo que se probó y daría falsas pruebas inestables.
if (git('status', '--porcelain', '--', '.')) {
  console.error('Hay cambios sin commit en esa app. Haz commit y vuelve a intentarlo.');
  process.exit(1);
}

const reportes = join(cwd, 'target', 'surefire-reports');
rmSync(reportes, { recursive: true, force: true });
const pruebas = spawnSync('mvn', ['-B', 'test'], { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
const archivos = existsSync(reportes) ? readdirSync(reportes).filter((f) => f.endsWith('.xml')) : [];
if (archivos.length === 0) {
  console.error('Maven no dejó reportes: revisa si la app compila.');
  process.exit(1);
}

const cuerpo = new FormData();
cuerpo.set('commit', git('rev-parse', 'HEAD'));
cuerpo.set('rama', git('rev-parse', '--abbrev-ref', 'HEAD'));
for (const f of archivos) cuerpo.append('archivos', new Blob([readFileSync(join(reportes, f))]), f);

const puerta = apps.find((a) => a.id === 'puerta').puerto;
const url = `http://localhost:${puerta}/apps/inestables/`;
const r = await fetch(`${url}api/proyectos/${app.id}/ejecuciones`, { method: 'POST', body: cuerpo }).catch(() => null);
if (!r?.ok) {
  console.error(r ? `No se guardó (${r.status}): ${await r.text()}` : 'El ecosistema está apagado. Enciéndelo con: node ecosistema/iniciar.mjs');
  process.exit(1);
}
console.log(`\n${archivos.length} reportes de ${app.nombre} guardados. Míralos en ${url}`);
process.exit(pruebas.status ?? 1);
