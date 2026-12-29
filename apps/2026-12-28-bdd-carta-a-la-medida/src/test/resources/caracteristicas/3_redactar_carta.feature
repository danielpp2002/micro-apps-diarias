# language: es
Característica: Redactar una carta honesta
  Como persona que busca trabajo
  quiero una carta hecha para cada vacante
  para postularme rápido sin prometer lo que no sé.

  Antecedentes:
    Dado que abro la aplicación
    Y que mi perfil es:
      | Nombre              | Laura Ejemplo              |
      | Tu perfil es...     | desarrollo web junior      |
      | Años de experiencia | 1                          |
      | Correo              | laura@example.com          |
      | Habilidades         | Java, SQL                  |
    Y mis logros son:
      """
      Hice una API REST en Java
      Armé un panel en Angular
      """

  @humo
  Escenario: La carta formal completa
    Cuando pego la vacante "Java, SQL, Angular y Kubernetes"
    Y escribo "Desarrollador Java" en "Cargo"
    Y escribo "Acme" en "Empresa"
    Entonces la carta es:
      """
      Respetado equipo de selección de Acme:

      Me dirijo a ustedes para presentar mi postulación a la vacante de Desarrollador Java en Acme. Mi perfil es desarrollo web junior, con 1 año de experiencia.

      De los requisitos de la vacante, cuento con conocimientos en Java, SQL y Angular.

      Algunos ejemplos de mi trabajo:
      - Hice una API REST en Java.
      - Armé un panel en Angular.

      Agradezco su tiempo y quedo a su disposición para ampliar esta información en una entrevista.

      Atentamente,
      Laura Ejemplo
      laura@example.com
      """

  Esquema del escenario: En tono <tono>, la carta nunca afirma lo que no sé
    Cuando pego la vacante "Java y Kubernetes"
    Y elijo el tono "<tono>"
    Entonces la carta empieza por "<saludo>"
    Y la carta dice "Java"
    Y la carta no dice "Kubernetes"

    Ejemplos:
      | tono         | saludo                         |
      | Formal       | Respetado equipo de selección: |
      | Cercano      | Hola, equipo:                  |
      | Correo breve | Hola, equipo:                  |

  Escenario: El correo breve usa un solo ejemplo
    Cuando pego la vacante "Java y Angular"
    Y elijo el tono "Correo breve"
    Entonces la carta dice "Un ejemplo de mi trabajo: Hice una API REST en Java."
    Y la carta no dice "Armé un panel"

  Escenario: Saludar por su nombre a la persona de contacto
    Cuando escribo "Marta Ruiz" en "Persona de contacto (opcional)"
    Entonces la carta empieza por "Reciba un cordial saludo, Marta Ruiz:"

  Escenario: Unos años de experiencia inválidos no llegan a la carta
    Cuando escribo "-3" en "Años de experiencia"
    Entonces la carta no dice "de experiencia"

  Escenario: Reconocer con franqueza solo lo obligatorio que me falta
    Cuando pego la vacante "Java y Kubernetes. AWS es un plus"
    Y pido reconocer los requisitos que me faltan
    Entonces la carta dice "Aún no tengo experiencia con Kubernetes, y tengo toda la disposición para aprenderlo."
    Y la carta no dice "AWS"
