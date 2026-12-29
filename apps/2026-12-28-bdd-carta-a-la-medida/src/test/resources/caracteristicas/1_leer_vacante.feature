# language: es
Característica: Leer lo que pide una vacante
  Como persona que busca trabajo
  quiero que la app separe lo obligatorio de lo deseable
  para saber en qué fijarme sin leer la oferta tres veces.

  Antecedentes:
    Dado que abro la aplicación

  @humo
  Escenario: Una vacante con secciones de requisitos y deseables
    Cuando pego la vacante:
      """
      Requisitos:
      - Java y Spring Boot
      - SQL Server

      Deseables:
      - Docker

      Herramientas:
      - Git
      """
    Entonces me falta "Java, Spring Boot, SQL Server, Git, Docker deseable"

  Esquema del escenario: Reconocer lo deseable aunque venga en la misma línea: <caso>
    Cuando pego la vacante "<vacante>"
    Entonces me falta "<requisitos>"

    Ejemplos:
      | caso                  | vacante                               | requisitos                     |
      | entre paréntesis      | Java, SQL y Docker (deseable)         | Java, SQL, Docker deseable     |
      | en medio de la frase  | Java y SQL, deseable AWS              | Java, SQL, AWS deseable        |
      | al final de la frase  | Java. Docker es un plus               | Java, Docker deseable          |
      | pedido de dos maneras | Docker es un plus. Manejo de Docker   | Docker                         |

  Esquema del escenario: No confundir tecnologías de nombre parecido: <vacante>
    Cuando pego la vacante "<vacante>"
    Entonces me falta "<requisitos>"

    Ejemplos:
      | vacante                          | requisitos   |
      | Experiencia en JavaScript        | JavaScript   |
      | Bases de datos SQL Server        | SQL Server   |
      | Apps en React Native             | React Native |
      | ReactJS, React.js y React        | React        |
      | C#/.NET                          | C#, .NET     |

  Esquema del escenario: Entender los años de experiencia: <vacante>
    Cuando pego la vacante "<vacante>"
    Entonces la app indica "<indicación>"

    Ejemplos:
      | vacante                                | indicación                     |
      | Mínimo 2 años de experiencia           | Pide 2 años de experiencia.    |
      | Java con 1,5 años de experiencia       | Pide 1,5 años de experiencia.  |
      | Experiencia de dos (2) años            | Pide 2 años de experiencia.    |
      | Experiencia mínima de 6 meses          | Pide 6 meses de experiencia.   |
      | Experiencia de 1 a 3 años en desarrollo | Pide 1 año de experiencia.    |

  Escenario: Los años de la empresa no son un requisito
    Cuando pego la vacante "Somos una empresa con 20 años de experiencia. Buscamos Java"
    Entonces me falta "Java"
    Y la app no menciona años de experiencia

  Escenario: Una vacante sin tecnologías conocidas no inventa un puntaje
    Cuando pego la vacante "Buscamos a alguien con ganas de aprender"
    Entonces no se muestra ningún porcentaje
