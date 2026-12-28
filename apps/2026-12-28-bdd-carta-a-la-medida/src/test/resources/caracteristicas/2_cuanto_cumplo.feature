# language: es
Característica: Saber cuánto cumplo
  Como persona que busca trabajo
  quiero comparar la vacante con mi perfil
  para decidir si me postulo y qué estudiar primero.

  Antecedentes:
    Dado que abro la aplicación

  Regla: Lo obligatorio vale el doble que lo deseable

    Esquema del escenario: Cobertura de "Java y Angular. Docker es un plus" con <habilidades>
      Dado que mi perfil es:
        | Habilidades | <habilidades> |
      Cuando pego la vacante "Java y Angular. Docker es un plus"
      Entonces mi cobertura es del <cobertura> %

      Ejemplos:
        | habilidades           | cobertura |
        | Java, Angular, Docker | 100       |
        | Java, Angular         | 80        |
        | Java, Docker          | 60        |
        | Java                  | 40        |
        | Docker                | 20        |
        | Python                | 0         |

  Regla: Los logros también respaldan habilidades

    @humo
    Escenario: Una tecnología nombrada solo en un logro cuenta como cumplida
      Dado que mi perfil es:
        | Habilidades | Java |
      Y mis logros son:
        """
        Construí en Angular el panel de pedidos
        """
      Cuando pego la vacante "Java, Angular y Kubernetes"
      Entonces cumplo "Java, Angular"
      Y me falta "Kubernetes"
      Y mi cobertura es del 67 %

  Regla: La app avisa si tengo menos experiencia de la pedida

    Esquema del escenario: Con <años> años frente a una vacante que pide 2
      Dado que mi perfil es:
        | Años de experiencia | <años> |
      Cuando pego la vacante "Java con 2 años de experiencia"
      Entonces la app indica "<indicación>"

      Ejemplos:
        | años | indicación                                             |
        | 1.5  | Pide 2 años de experiencia. Tienes menos de lo pedido. |
        | 2    | Pide 2 años de experiencia.                            |
        | 3    | Pide 2 años de experiencia.                            |
