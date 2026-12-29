package co.danielpena.inestables.reporte;

/**
 * Una prueba leída de un reporte.
 *
 * @param milis   duración, o null si el reporte no la trae
 * @param mensaje primera línea del error, o null si no hubo
 */
public record CasoPrueba(String clase, String nombre, Estado estado, Long milis, String mensaje) {

    /**
     * Une dos apariciones de la misma prueba en una ejecución (por ejemplo, en dos navegadores).
     * Gana el resultado más grave: sin una marca explícita no se puede saber si fue un reintento.
     */
    CasoPrueba unir(CasoPrueba otro) {
        CasoPrueba grave = otro.estado.compareTo(estado) > 0 ? otro : this;
        Long total = milis == null ? otro.milis : otro.milis == null ? milis : Long.valueOf(milis + otro.milis);
        return new CasoPrueba(clase, nombre, grave.estado, total, grave.mensaje);
    }
}
