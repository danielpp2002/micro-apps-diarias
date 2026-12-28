# language: es
@defecto-conocido
Característica: Defectos abiertos
  Cada escenario describe el comportamiento correcto, que la app todavía no cumple.
  El detalle de cada uno está en HALLAZGOS.md.

  Antecedentes:
    Dado que abro la aplicación

  Escenario: H-01 Leer años de experiencia con decimales
    Cuando pego la vacante "Java con 1,5 años de experiencia"
    Entonces la app indica "Pide 1,5 años de experiencia."

  Escenario: H-02 No escribir en la carta unos años de experiencia inválidos
    Cuando escribo "-3" en "Años de experiencia"
    Entonces la carta no dice "de experiencia"

  Escenario: H-03 El ejemplo no borra datos de un perfil a medio llenar
    Dado que mi perfil es:
      | Teléfono | 311 111 1111 |
    Cuando pulso "Cargar ejemplo"
    Entonces el campo "Teléfono" contiene "311 111 1111"
