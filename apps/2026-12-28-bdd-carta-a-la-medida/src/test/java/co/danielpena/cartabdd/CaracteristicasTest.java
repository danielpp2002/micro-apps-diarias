package co.danielpena.cartabdd;

import org.junit.platform.suite.api.ConfigurationParameter;
import org.junit.platform.suite.api.ExcludeTags;
import org.junit.platform.suite.api.IncludeEngines;
import org.junit.platform.suite.api.SelectPackages;
import org.junit.platform.suite.api.Suite;

/** Corre todos los escenarios, menos los defectos abiertos, que tienen su propia prueba. */
@Suite
@IncludeEngines("cucumber")
@SelectPackages("caracteristicas")
@ExcludeTags("defecto-conocido")
@ConfigurationParameter(key = "cucumber.plugin", value = "html:target/cucumber/reporte.html")
class CaracteristicasTest {}
