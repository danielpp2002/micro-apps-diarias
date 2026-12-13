package co.danielpena.parqueadero.runt;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LectorTextoRuntTest {

    /** Texto copiado con etiqueta y valor en líneas separadas, como queda al copiar tarjetas de la página. */
    private static final String EN_LINEAS = """
            INFORMACIÓN GENERAL DEL VEHÍCULO
            Nro. Placa:
            KLM482
            Estado del vehículo:
            ACTIVO
            Tipo de servicio:
            Particular
            Clase de vehículo:
            AUTOMOVIL
            Marca:
            MAZDA
            Línea:
            2
            Modelo:
            2021
            Color:
            GRIS METEORO
            Fecha de Matricula Inicial(dd/mm/aaaa):
            15/03/2021

            PÓLIZA SOAT
            Nro. Póliza	Fecha Expedición	Fecha Inicio Vigencia	Fecha Fin Vigencia	Entidad que expide	Estado
            123456789	10/05/2025	11/05/2025	10/05/2026	SEGUROS EJEMPLO	NO VIGENTE
            987654321	02/05/2026	11/05/2026	10/05/2027	SEGUROS EJEMPLO	VIGENTE

            CERTIFICADO DE REVISIÓN TÉCNICO-MECÁNICA Y DE EMISIONES CONTAMINANTES (RTM)
            Tipo Revisión	Fecha Expedición	Fecha Vigencia	CDA expide	Vigente
            REVISION TECNICO-MECANICA	20/03/2026	20/03/2027	CDA EJEMPLO	SI

            PÓLIZAS DE RESPONSABILIDAD CIVIL
            Fecha 31/12/2030
            """;

    /** Texto con etiqueta y valor en la misma línea separados por tabulador. */
    private static final String EN_COLUMNAS = """
            Placa	ABC12D
            Marca	YAMAHA
            Línea	NMAX
            Modelo	2023
            Color	NEGRO
            Tipo de servicio	Particular
            SOAT
            Fecha fin de vigencia	2027-01-31
            """;

    @Test
    void leeEtiquetasConValorEnLaLineaSiguiente() {
        LectorTextoRunt.Lectura l = LectorTextoRunt.leer(EN_LINEAS);

        assertThat(l.placaEncontrada()).isEqualTo("KLM482");
        assertThat(l.datos().marca()).isEqualTo("MAZDA");
        assertThat(l.datos().linea()).isEqualTo("2");
        assertThat(l.datos().modelo()).isEqualTo(2021);
        assertThat(l.datos().color()).isEqualTo("GRIS METEORO");
        assertThat(l.datos().servicio()).isEqualTo("Particular");
        assertThat(l.datos().clase()).isEqualTo("AUTOMOVIL");
        assertThat(l.avisos()).isEmpty();
    }

    @Test
    void tomaElVencimientoMasLejanoDeCadaSeccionSinMezclarlas() {
        LectorTextoRunt.Lectura l = LectorTextoRunt.leer(EN_LINEAS);

        assertThat(l.datos().soatVence()).isEqualTo(LocalDate.of(2027, 5, 10));
        assertThat(l.datos().tecnomecanicaVence()).isEqualTo(LocalDate.of(2027, 3, 20));
    }

    @Test
    void leeEtiquetasEnLaMismaLineaYFechasIso() {
        LectorTextoRunt.Lectura l = LectorTextoRunt.leer(EN_COLUMNAS);

        assertThat(l.placaEncontrada()).isEqualTo("ABC12D");
        assertThat(l.datos().marca()).isEqualTo("YAMAHA");
        assertThat(l.datos().modelo()).isEqualTo(2023);
        assertThat(l.datos().soatVence()).isEqualTo(LocalDate.of(2027, 1, 31));
        assertThat(l.datos().tecnomecanicaVence()).isNull();
        assertThat(l.avisos()).singleElement().asString().contains("técnico-mecánica");
    }

    @Test
    void textoSinDatosDaUnMensajeClaro() {
        assertThatThrownBy(() -> LectorTextoRunt.leer("Consulta de vehículos\nIngrese el captcha"))
                .isInstanceOf(ConsultaRuntException.class)
                .hasMessageContaining("Ctrl+A");
        assertThatThrownBy(() -> LectorTextoRunt.leer("  ")).hasMessageContaining("Pega");
    }
}
