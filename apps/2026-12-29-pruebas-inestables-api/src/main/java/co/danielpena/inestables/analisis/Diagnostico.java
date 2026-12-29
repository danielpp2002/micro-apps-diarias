package co.danielpena.inestables.analisis;

/** Conclusión sobre una prueba, en el orden en que conviene revisarlas. */
public enum Diagnostico {
    /** Pasó y falló con el mismo código. */
    INESTABLE,
    /** Falla en su resultado más reciente y no hay evidencia de que sea inestable. */
    ROTA,
    /** Falló y se recuperó varias veces, pero siempre con código distinto. */
    SOSPECHOSA,
    ESTABLE
}
