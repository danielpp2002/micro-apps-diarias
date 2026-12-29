package co.danielpena.inestables.reporte;

/** Resultado de una prueba en una ejecución, de menor a mayor gravedad. */
public enum Estado {
    OMITIDA('O'),
    PASO('P'),
    /** Falló, se repitió dentro de la misma ejecución y pasó. */
    PASO_AL_REINTENTAR('R'),
    FALLO('F');

    private final char letra;

    Estado(char letra) {
        this.letra = letra;
    }

    /** Letra usada en el historial compacto. */
    public char letra() {
        return letra;
    }
}
