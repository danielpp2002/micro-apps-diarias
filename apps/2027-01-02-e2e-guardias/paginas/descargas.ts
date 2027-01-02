import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

/**
 * Guarda lo que se descargue al hacer `accion`, con el nombre que le puso la app, y devuelve la ruta.
 * Va a una carpeta temporal y no a la de la prueba: esa lleva el título, y Chromium no lee rutas con tildes
 * cuando el sistema no tiene un idioma configurado.
 */
export async function descargar(pagina: Page, accion: () => Promise<void>): Promise<string> {
  const [descarga] = await Promise.all([pagina.waitForEvent('download'), accion()]);
  const ruta = join(mkdtempSync(join(tmpdir(), 'guardias-')), descarga.suggestedFilename());
  await descarga.saveAs(ruta);
  return ruta;
}
