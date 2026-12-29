package co.danielpena.inestables.registro;

import java.util.List;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface EjecucionRepository extends JpaRepository<Ejecucion, Long> {

    boolean existsByProyectoAndIdentificador(String proyecto, String identificador);

    /** Las más recientes primero; el id desempata ejecuciones con la misma fecha. */
    List<Ejecucion> findByProyectoAndRamaOrderByFechaDescIdDesc(String proyecto, String rama, Limit limite);

    record RamaRegistrada(String proyecto, String rama, long ejecuciones) {
    }

    @Query("""
            select new co.danielpena.inestables.registro.EjecucionRepository$RamaRegistrada(e.proyecto, e.rama, count(e))
            from Ejecucion e group by e.proyecto, e.rama order by e.proyecto, e.rama""")
    List<RamaRegistrada> ramas();
}
