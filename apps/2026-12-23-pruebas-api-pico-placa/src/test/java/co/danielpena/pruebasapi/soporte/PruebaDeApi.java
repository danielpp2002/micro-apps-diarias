package co.danielpena.pruebasapi.soporte;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import org.junit.jupiter.api.extension.ExtendWith;

/** Marca una clase de pruebas que necesita la API arriba. Todas comparten la misma instancia. */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@ExtendWith(ExtensionApi.class)
public @interface PruebaDeApi {
}
