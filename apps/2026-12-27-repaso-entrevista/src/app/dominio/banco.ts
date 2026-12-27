import { Tarjeta } from './tarjeta';

/** Preguntas frecuentes en entrevistas junior. El id nunca se cambia: une la pregunta con su historial. */
export const BANCO: readonly Tarjeta[] = [
  {
    id: 'java-equals-hashcode',
    tema: 'java',
    pregunta: '¿Por qué hay que sobrescribir equals y hashCode juntos?',
    puntos: [
      'Dos objetos iguales según equals deben tener el mismo hashCode',
      'HashMap y HashSet usan hashCode para ubicar el elemento y equals para confirmarlo',
      'Si solo se sobrescribe equals, el objeto puede "perderse" dentro de un HashSet',
    ],
  },
  {
    id: 'java-inyeccion',
    tema: 'java',
    pregunta:
      '¿Qué es la inyección de dependencias en Spring y por qué se prefiere por constructor?',
    puntos: [
      'El contenedor crea los objetos (beans) y entrega sus dependencias',
      'Reduce el acoplamiento: la clase no construye lo que usa',
      'Por constructor los campos pueden ser final y quedan completos desde el inicio',
      'Facilita las pruebas: se pasa un doble sin levantar Spring',
    ],
  },
  {
    id: 'java-excepciones',
    tema: 'java',
    pregunta: '¿Qué diferencia hay entre excepciones checked y unchecked?',
    puntos: [
      'Las checked se deben capturar o declarar con throws; lo exige el compilador',
      'Las unchecked heredan de RuntimeException',
      'Ejemplos: IOException es checked y NullPointerException es unchecked',
      'Por defecto, @Transactional revierte con unchecked pero no con checked',
    ],
  },
  {
    id: 'java-jpa-n1',
    tema: 'java',
    pregunta: '¿Qué es el problema N+1 en JPA y cómo se resuelve?',
    puntos: [
      'Una consulta trae la lista y luego se hace otra por cada elemento',
      'Aparece al recorrer relaciones que no se cargaron con la consulta inicial',
      'Se detecta revisando el SQL que se genera',
      'Se resuelve con JOIN FETCH, @EntityGraph o una proyección DTO',
    ],
  },
  {
    id: 'dotnet-ciclos',
    tema: 'dotnet',
    pregunta: '¿Qué diferencia hay entre AddSingleton, AddScoped y AddTransient?',
    puntos: [
      'Singleton: una sola instancia para toda la aplicación',
      'Scoped: una instancia por petición HTTP',
      'Transient: una instancia nueva cada vez que se pide',
      'Un singleton no debe depender de un scoped, como el DbContext',
    ],
  },
  {
    id: 'dotnet-async',
    tema: 'dotnet',
    pregunta: '¿Para qué sirve async/await y qué pasa si usas .Result?',
    puntos: [
      'Libera el hilo mientras se espera una operación de entrada y salida',
      'No vuelve más rápida la operación: permite atender más peticiones',
      '.Result bloquea el hilo y puede causar interbloqueos o agotar el pool',
      'Conviene usar async en toda la cadena de llamadas',
    ],
  },
  {
    id: 'dotnet-iqueryable',
    tema: 'dotnet',
    pregunta: '¿Qué diferencia hay entre IEnumerable e IQueryable en Entity Framework?',
    puntos: [
      'IQueryable traduce la consulta a SQL y filtra en la base de datos',
      'IEnumerable filtra en memoria, después de traer los datos',
      'La consulta se ejecuta al enumerarla o con métodos como ToListAsync',
    ],
  },
  {
    id: 'dotnet-valor-referencia',
    tema: 'dotnet',
    pregunta: '¿Qué diferencia hay entre class, struct y record en C#?',
    puntos: [
      'class es un tipo por referencia: al asignar se copia la referencia',
      'struct es un tipo por valor: al asignar se copia el contenido',
      'record compara por el valor de sus propiedades',
      'record permite copiar con cambios usando with, útil para DTO inmutables',
    ],
  },
  {
    id: 'angular-signals',
    tema: 'angular',
    pregunta: '¿Qué son los signals y en qué se diferencian de un Observable?',
    puntos: [
      'Un signal guarda un valor actual que se lee de forma síncrona',
      'computed deriva valores y solo recalcula si cambia lo que lee',
      'Un Observable representa valores en el tiempo y requiere suscribirse',
      'toSignal y toObservable permiten pasar de uno a otro',
    ],
  },
  {
    id: 'angular-suscripciones',
    tema: 'angular',
    pregunta: '¿Cómo evitas fugas de memoria con las suscripciones de RxJS?',
    puntos: [
      'Cancelar la suscripción cuando se destruye el componente',
      'El pipe async se suscribe y cancela solo',
      'takeUntilDestroyed cancela al destruirse el contexto',
      'Las peticiones de HttpClient terminan solas al responder',
    ],
  },
  {
    id: 'angular-formularios',
    tema: 'angular',
    pregunta: '¿Cuándo usarías formularios reactivos en vez de formularios por plantilla?',
    puntos: [
      'En los reactivos el modelo se define en TypeScript; en los otros, en el HTML',
      'Convienen con campos dinámicos o validaciones que cruzan campos',
      'Se pueden probar sin renderizar la plantilla',
      'Los de plantilla bastan para formularios pequeños',
    ],
  },
  {
    id: 'angular-interceptores',
    tema: 'angular',
    pregunta: '¿Qué es un interceptor y para qué lo usarías?',
    puntos: [
      'Es una función que intercepta las peticiones y respuestas de HttpClient',
      'Sirve para agregar el token de autenticación en un solo lugar',
      'También para manejar errores comunes, como un 401',
      'La petición es inmutable: se clona para modificarla',
    ],
  },
  {
    id: 'react-useeffect',
    tema: 'react',
    pregunta: '¿Para qué sirve useEffect y qué hace su arreglo de dependencias?',
    puntos: [
      'Sincroniza el componente con algo externo: red, suscripciones o DOM',
      'Se vuelve a ejecutar cuando cambia alguna dependencia',
      'Con arreglo vacío corre al montar; sin arreglo, después de cada render',
      'La función que retorna limpia el efecto anterior',
    ],
  },
  {
    id: 'react-keys',
    tema: 'react',
    pregunta: '¿Por qué React pide una key en las listas y por qué no usar el índice?',
    puntos: [
      'La key identifica cada elemento entre un render y otro',
      'Con el índice, al reordenar o borrar, el estado queda en el elemento equivocado',
      'Debe ser estable y única entre hermanos, como el id del dato',
    ],
  },
  {
    id: 'react-estado',
    tema: 'react',
    pregunta: '¿Qué diferencia hay entre props y estado, y qué es "elevar el estado"?',
    puntos: [
      'Las props llegan del padre y son de solo lectura',
      'El estado pertenece al componente y al cambiar provoca un render',
      'Elevar el estado es moverlo al ancestro común de quienes lo comparten',
      'El estado no se modifica directamente: se reemplaza',
    ],
  },
  {
    id: 'react-memo',
    tema: 'react',
    pregunta: '¿Cuándo usarías useMemo, useCallback o React.memo?',
    puntos: [
      'useMemo guarda un resultado y useCallback guarda una función',
      'React.memo evita un render si las props no cambiaron',
      'Se usan cuando se midió un problema, no por costumbre',
    ],
  },
  {
    id: 'sql-joins',
    tema: 'sql',
    pregunta: '¿Qué diferencia hay entre INNER JOIN y LEFT JOIN?',
    puntos: [
      'INNER JOIN trae solo las filas que coinciden en ambas tablas',
      'LEFT JOIN trae todas las de la izquierda, con NULL donde no hay pareja',
      'Una condición sobre la tabla derecha en el WHERE convierte el LEFT en INNER',
    ],
  },
  {
    id: 'sql-indices',
    tema: 'sql',
    pregunta: '¿Qué es un índice y qué desventajas tiene?',
    puntos: [
      'Es una estructura ordenada que evita recorrer toda la tabla',
      'Conviene en columnas usadas para filtrar, unir u ordenar',
      'Hace más lentas las escrituras y ocupa espacio',
      'El plan de ejecución muestra si realmente se usa',
    ],
  },
  {
    id: 'sql-transacciones',
    tema: 'sql',
    pregunta: '¿Qué es una transacción y qué significa ACID?',
    puntos: [
      'Un grupo de operaciones que se confirma completo o se revierte completo',
      'Atomicidad y consistencia: todo o nada, sin romper las reglas de los datos',
      'Aislamiento: las transacciones simultáneas no se estorban',
      'Durabilidad: lo confirmado sobrevive a una falla',
    ],
  },
  {
    id: 'sql-having',
    tema: 'sql',
    pregunta: '¿Qué diferencia hay entre WHERE y HAVING?',
    puntos: [
      'WHERE filtra filas antes de agrupar',
      'HAVING filtra grupos después del GROUP BY',
      'Las funciones de agregación como COUNT van en HAVING, no en WHERE',
    ],
  },
  {
    id: 'web-idempotencia',
    tema: 'web',
    pregunta: '¿Qué métodos HTTP son idempotentes y por qué importa?',
    puntos: [
      'Idempotente: repetir la petición deja el servidor en el mismo estado',
      'GET, PUT y DELETE lo son; POST no',
      'Importa porque se puede reintentar sin duplicar, por ejemplo, un pago',
    ],
  },
  {
    id: 'web-codigos',
    tema: 'web',
    pregunta: '¿Qué códigos de estado devolverías en una API REST de creación de usuarios?',
    puntos: [
      '201 al crear, con la ubicación del recurso',
      '400 si los datos no son válidos',
      '401 sin autenticación y 403 sin permiso',
      '409 si el usuario ya existe',
    ],
  },
  {
    id: 'web-jwt',
    tema: 'web',
    pregunta: '¿Cómo funciona la autenticación con JWT?',
    puntos: [
      'El servidor firma un token al iniciar sesión y el cliente lo envía en cada petición',
      'Tiene encabezado, contenido y firma',
      'El contenido va codificado, no cifrado: no se guardan secretos ahí',
      'Debe vencer pronto porque es difícil de revocar',
    ],
  },
  {
    id: 'web-git-rebase',
    tema: 'web',
    pregunta: '¿Qué diferencia hay entre git merge y git rebase?',
    puntos: [
      'merge une las ramas y conserva la historia tal como ocurrió',
      'rebase vuelve a aplicar tus commits sobre otra base y deja una historia lineal',
      'rebase crea commits nuevos, así que no se usa en ramas compartidas',
    ],
  },
  {
    id: 'qa-piramide',
    tema: 'qa',
    pregunta: '¿Qué es la pirámide de pruebas?',
    puntos: [
      'Muchas unitarias, menos de integración y pocas de extremo a extremo',
      'Hacia arriba son más lentas, costosas y frágiles',
      'Cada nivel encuentra errores distintos: no se reemplazan',
    ],
  },
  {
    id: 'qa-tecnicas',
    tema: 'qa',
    pregunta: '¿Cómo diseñas los casos de prueba de un campo de edad que acepta de 18 a 65?',
    puntos: [
      'Particiones: menor que 18, entre 18 y 65, mayor que 65',
      'Valores límite: 17, 18, 65 y 66',
      'Entradas no válidas: vacío, letras, decimales y negativos',
      'Confirmar con negocio lo que el requisito no dice',
    ],
  },
  {
    id: 'qa-reporte',
    tema: 'qa',
    pregunta: '¿Qué debe tener un buen reporte de defecto?',
    puntos: [
      'Pasos para reproducirlo, con los datos usados',
      'Resultado esperado y resultado obtenido',
      'Ambiente y versión',
      'Evidencia, severidad e impacto',
    ],
  },
  {
    id: 'qa-inestables',
    tema: 'qa',
    pregunta: 'Una prueba automatizada falla a veces sí y a veces no. ¿Qué haces?',
    puntos: [
      'Buscar la causa: esperas fijas, datos compartidos, orden o reloj',
      'Cambiar pausas fijas por esperas a una condición',
      'Aislar los datos para que cada prueba sea independiente',
      'No taparla con reintentos: puede ser un defecto real del producto',
    ],
  },
  {
    id: 'personal-presentacion',
    tema: 'personal',
    pregunta: 'Háblame de ti.',
    puntos: [
      'Quién soy hoy y en qué me especializo',
      'Un logro o proyecto concreto con su resultado',
      'Por qué me interesa esta vacante',
      'En menos de dos minutos, sin repetir la hoja de vida',
    ],
  },
  {
    id: 'personal-error',
    tema: 'personal',
    pregunta: 'Cuéntame de un error que cometiste y cómo lo manejaste.',
    puntos: [
      'La situación y mi responsabilidad en ella',
      'Lo que hice para corregirlo y a quién avisé',
      'El resultado',
      'Lo que cambié para que no se repitiera',
    ],
  },
  {
    id: 'personal-no-se',
    tema: 'personal',
    pregunta: 'Te piden usar una tecnología que no conoces. ¿Qué haces?',
    puntos: [
      'Reconocer con honestidad lo que no sé',
      'Relacionarla con algo que sí manejo',
      'Un ejemplo real de algo que aprendí rápido',
      'Cómo la aprendería: documentación, prueba pequeña y preguntas al equipo',
    ],
  },
  {
    id: 'personal-preguntas',
    tema: 'personal',
    pregunta: '¿Tienes alguna pregunta para nosotros?',
    puntos: [
      'Cómo es un día normal del equipo y cómo reparten el trabajo',
      'Qué se espera de la persona en los primeros tres meses',
      'Cómo revisan código y prueban antes de publicar',
      'Cuáles son los siguientes pasos del proceso',
    ],
  },
];
