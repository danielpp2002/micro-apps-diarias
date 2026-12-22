import { Destino, Perfil } from './carta';

/** Datos ficticios para probar la app sin escribir nada. */
export const PERFIL_EJEMPLO: Perfil = {
  nombre: 'Laura Ejemplo',
  titulo: 'desarrollo full stack junior',
  correo: 'laura@example.com',
  telefono: '300 000 0000',
  enlace: 'https://example.com/portafolio',
  anios: 1,
  habilidades: 'C#, .NET, Angular, TypeScript, SQL Server, Git, Scrum',
  logros: [
    'Desarrollé una API REST en .NET para el control de inventario de tres bodegas',
    'Construí en Angular el panel de pedidos que reemplazó una hoja de cálculo compartida',
    'Escribí pruebas unitarias con xUnit para el módulo de facturación',
    'Diseñé reportes en SQL Server para el área comercial',
  ].join('\n'),
};

export const DESTINO_EJEMPLO: Destino = {
  empresa: 'Empresa Ficticia S.A.S.',
  cargo: 'Desarrollador/a .NET Junior',
  contacto: '',
};

export const VACANTE_EJEMPLO = `Buscamos Desarrollador/a .NET Junior en Bogotá, modalidad híbrida.

Requisitos:
- Mínimo 1 año de experiencia en desarrollo web
- C#, .NET Core y Entity Framework
- Angular y TypeScript
- SQL Server
- Consumo y creación de API REST

Deseables:
- Docker y Azure
- Pruebas unitarias

Enviar hoja de vida a seleccion@example.com`;
