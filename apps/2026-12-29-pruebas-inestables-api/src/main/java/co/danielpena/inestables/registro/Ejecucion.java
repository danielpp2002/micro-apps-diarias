package co.danielpena.inestables.registro;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/** Una ejecución de la suite. El identificador evita registrar dos veces la misma. */
@Entity
@Table(name = "ejecucion",
        uniqueConstraints = @UniqueConstraint(name = "uk_ejecucion_identificador",
                columnNames = {"proyecto", "identificador"}),
        indexes = @Index(name = "ix_ejecucion_rama", columnList = "proyecto, rama, fecha"))
public class Ejecucion {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE)
    private Long id;

    @Column(nullable = false, length = 60)
    private String proyecto;

    @Column(nullable = false, length = 200)
    private String rama;

    @Column(name = "commit_sha", nullable = false, length = 40)
    private String commit;

    /** Opcional: varias ejecuciones sin identificador no chocan entre sí. */
    @Column(length = 100)
    private String identificador;

    @Column(nullable = false)
    private Instant fecha;

    protected Ejecucion() {
    }

    public Ejecucion(String proyecto, String rama, String commit, String identificador, Instant fecha) {
        this.proyecto = proyecto;
        this.rama = rama;
        this.commit = commit;
        this.identificador = identificador;
        this.fecha = fecha;
    }

    public Long getId() {
        return id;
    }

    public String getCommit() {
        return commit;
    }

    public Instant getFecha() {
        return fecha;
    }
}
