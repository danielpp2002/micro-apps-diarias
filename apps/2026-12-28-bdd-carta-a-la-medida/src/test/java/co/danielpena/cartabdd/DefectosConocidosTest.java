package co.danielpena.cartabdd;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.platform.engine.discovery.DiscoverySelectors.selectPackage;

import java.util.Map;
import java.util.concurrent.ConcurrentSkipListMap;
import java.util.stream.Stream;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;
import org.junit.platform.engine.TestExecutionResult;
import org.junit.platform.launcher.EngineFilter;
import org.junit.platform.launcher.TagFilter;
import org.junit.platform.launcher.TestExecutionListener;
import org.junit.platform.launcher.TestIdentifier;
import org.junit.platform.launcher.core.LauncherDiscoveryRequestBuilder;
import org.junit.platform.launcher.core.LauncherFactory;

/**
 * Los escenarios de {@code defectos.feature} describen lo que la app debería hacer y hoy no hace.
 * Aquí se corren y se exige que fallen: cuando alguien corrige un defecto, esta prueba avisa que
 * ya se le puede quitar la etiqueta {@code @defecto-conocido}.
 */
class DefectosConocidosTest {

  @TestFactory
  Stream<DynamicTest> siguenAbiertos() {
    Map<String, TestExecutionResult> resultados = correr();
    assertThat(resultados).as("escenarios con @defecto-conocido").isNotEmpty();
    return resultados.entrySet().stream()
        .map(e -> DynamicTest.dynamicTest(e.getKey(), () -> comprobar(e.getValue())));
  }

  private static void comprobar(TestExecutionResult resultado) {
    assertThat(resultado.getStatus())
        .as("El defecto parece corregido: quita @defecto-conocido y actualiza HALLAZGOS.md")
        .isEqualTo(TestExecutionResult.Status.FAILED);
    // Un navegador que no abre también "falla"; solo cuenta una verificación incumplida.
    assertThat(resultado.getThrowable()).get().isInstanceOf(AssertionError.class);
  }

  private static Map<String, TestExecutionResult> correr() {
    var solicitud =
        LauncherDiscoveryRequestBuilder.request()
            .selectors(selectPackage("caracteristicas"))
            .filters(
                EngineFilter.includeEngines("cucumber"), TagFilter.includeTags("defecto-conocido"))
            .configurationParameter("cucumber.filter.tags", "@defecto-conocido")
            .build();
    Map<String, TestExecutionResult> resultados = new ConcurrentSkipListMap<>();
    LauncherFactory.create()
        .execute(
            solicitud,
            new TestExecutionListener() {
              @Override
              public void executionFinished(TestIdentifier id, TestExecutionResult resultado) {
                if (id.isTest()) resultados.put(id.getDisplayName(), resultado);
              }
            });
    return resultados;
  }
}
