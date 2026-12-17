package co.danielpena.parqueadero.repositorio;

import co.danielpena.parqueadero.dominio.Cupo;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CupoRepository extends JpaRepository<Cupo, String> {
}
