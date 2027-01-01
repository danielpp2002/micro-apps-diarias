import { enlaceA } from './ecosistema';

it('enlaza a la otra app detrás de la puerta', () => {
  expect(enlaceA('pago-guardias', '/apps/bitacora/')).toBe('/apps/pago-guardias/');
});

it('sin el ecosistema no hay enlace', () => {
  expect(enlaceA('pago-guardias', '/')).toBeNull();
});
