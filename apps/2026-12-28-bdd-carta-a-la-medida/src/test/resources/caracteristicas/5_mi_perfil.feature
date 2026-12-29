# language: es
Característica: Conservar mi perfil
  Como persona que se postula a varias vacantes
  quiero escribir mi perfil una sola vez
  para cambiar solo la vacante en cada postulación.

  @humo
  Escenario: El perfil sigue ahí al volver y la vacante no
    Dado que abro la aplicación
    Y que mi perfil es:
      | Nombre      | Laura Ejemplo |
      | Habilidades | Java, Git     |
    Y pego la vacante "Java"
    Cuando recargo la página
    Entonces el campo "Nombre" contiene "Laura Ejemplo"
    Y el campo "Habilidades" contiene "Java, Git"
    Y el campo "Texto de la vacante" contiene ""

  Esquema del escenario: Avisar un dato mal escrito en <campo>
    Dado que abro la aplicación
    Cuando escribo "<valor>" en "<campo>"
    Y salgo del campo "<campo>"
    Entonces el campo "<campo>" se marca como inválido con el mensaje "<mensaje>"

    Ejemplos:
      | campo                 | valor        | mensaje                                   |
      | Nombre                |              | Escribe tu nombre para firmar la carta.   |
      | Años de experiencia   | 61           | Usa un número entre 0 y 60.               |
      | Correo                | laura@       | Revisa el correo.                         |
      | Portafolio o LinkedIn | linkedin.com | Debe empezar por http:// o https://.      |

  Esquema del escenario: Un perfil guardado y dañado no impide usar la app: <caso>
    Dado que el perfil guardado en el navegador es "<contenido>"
    Entonces el campo "Nombre" contiene ""
    Cuando escribo "Laura" en "Nombre"
    Entonces la carta termina en "Laura"

    Ejemplos:
      | caso              | contenido        |
      | JSON cortado      | {                |
      | otro tipo de dato | [1, 2]           |
      | campo numérico    | {\"nombre\": 5}  |

  Esquema del escenario: El ejemplo no reemplaza un perfil que solo tiene <campo>
    Dado que abro la aplicación
    Cuando escribo "<valor>" en "<campo>"
    Y pulso "Cargar ejemplo"
    Entonces veo el mensaje "Ejemplo cargado."
    Y el campo "<campo>" contiene "<valor>"
    Y el campo "Empresa" contiene "Empresa Ficticia S.A.S."

    Ejemplos:
      | campo    | valor         |
      | Nombre   | Carlos Prueba |
      | Teléfono | 311 111 1111  |

  Escenario: Cargar el ejemplo usando solo el teclado
    Dado que abro la aplicación
    Cuando uso solo el teclado para llegar a "Cargar ejemplo" y pulsarlo
    Entonces veo el mensaje "Ejemplo cargado."
    Y mi cobertura es del 76 %

  @celular
  Escenario: Usar la app en un celular angosto
    Dado que abro la aplicación
    Cuando pulso "Cargar ejemplo"
    Entonces mi cobertura es del 76 %
    Y la página cabe a lo ancho de la pantalla
