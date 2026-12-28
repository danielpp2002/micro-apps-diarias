# language: es
Característica: Ajustar la carta y enviarla
  Como persona que busca trabajo
  quiero retocar la carta y llevarla a mi correo
  para que suene a mí y no perder tiempo copiando datos.

  Antecedentes:
    Dado que abro la aplicación
    Y pulso "Cargar ejemplo"

  Regla: Lo que escribo a mano manda sobre lo generado

    @humo
    Escenario: Cambiar el formulario no borra mi edición
      Cuando agrego " P. D.: Vivo cerca." al final de la carta
      Y escribo "Otra Empresa" en "Empresa"
      Entonces la carta termina en " P. D.: Vivo cerca."
      Y la carta no dice "Otra Empresa"
      Y la app ofrece volver a la versión generada

    Escenario: Volver a la versión generada
      Cuando agrego " P. D.: Vivo cerca." al final de la carta
      Y escribo "Otra Empresa" en "Empresa"
      Y pulso "Volver a la generada"
      Entonces la carta dice "Otra Empresa"
      Y la carta no dice "Vivo cerca"
      Y la app oculta volver a la versión generada

  Regla: La carta sale completa de la app

    Escenario: Copiar la carta editada
      Dado que el navegador permite copiar al portapapeles
      Cuando agrego " ¡Gracias!" al final de la carta
      Y pulso "Copiar carta"
      Entonces veo el mensaje "Carta copiada."
      Y el portapapeles tiene la misma carta que veo

    Escenario: Avisar si el navegador no deja copiar
      Dado que el navegador bloquea copiar al portapapeles
      Cuando pulso "Copiar carta"
      Entonces veo el mensaje "No se pudo copiar. Selecciona el texto y cópialo a mano."

    Escenario: Abrir el correo con todo listo
      Entonces el correo va dirigido a "seleccion@example.com" con asunto "Postulación - Desarrollador/a .NET Junior - Laura Ejemplo"
      Y el cuerpo del correo es la carta que veo

    Escenario: Los símbolos no rompen el correo
      Cuando escribo "Dev C# & C++ ¿50%?" en "Cargo"
      Y agrego " A+B=C & más" al final de la carta
      Entonces el correo va dirigido a "seleccion@example.com" con asunto "Postulación - Dev C# & C++ ¿50%? - Laura Ejemplo"
      Y el cuerpo del correo es la carta que veo
