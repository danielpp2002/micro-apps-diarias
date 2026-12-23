package co.danielpena.pruebasapi.soporte;

import org.junit.jupiter.api.extension.BeforeAllCallback;
import org.junit.jupiter.api.extension.ExtensionContext;
import org.junit.jupiter.api.extension.ExtensionContext.Namespace;

import io.restassured.RestAssured;

/**
 * Levanta la API una sola vez para toda la suite. Se guarda en el contexto raíz de JUnit, que la cierra
 * cuando termina la última clase.
 */
class ExtensionApi implements BeforeAllCallback {

    @Override
    public void beforeAll(ExtensionContext contexto) {
        ApiBajoPrueba api = contexto.getRoot()
                .getStore(Namespace.create(ExtensionApi.class))
                .getOrComputeIfAbsent(ApiBajoPrueba.class, clave -> ApiBajoPrueba.iniciar(), ApiBajoPrueba.class);
        RestAssured.baseURI = api.url();
        RestAssured.basePath = "/api";
        RestAssured.enableLoggingOfRequestAndResponseIfValidationFails();
    }
}
