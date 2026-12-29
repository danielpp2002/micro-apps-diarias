package co.danielpena.inestables.registro;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import co.danielpena.inestables.reporte.CasoPrueba;
import co.danielpena.inestables.reporte.Estado;

public interface ResultadoRepository extends JpaRepository<Resultado, Long> {

    record Fila(Long ejecucionId, String clase, String nombre, Estado estado, Long milis, String mensaje) {
        CasoPrueba caso() {
            return new CasoPrueba(clase, nombre, estado, milis, mensaje);
        }
    }

    /** Trae en una sola consulta los resultados de todas las ejecuciones de la ventana. */
    @Query("""
            select new co.danielpena.inestables.registro.ResultadoRepository$Fila(
                r.ejecucion.id, r.clase, r.nombre, r.estado, r.milis, r.mensaje)
            from Resultado r where r.ejecucion.id in :ejecuciones order by r.id""")
    List<Fila> deEjecuciones(Collection<Long> ejecuciones);
}
