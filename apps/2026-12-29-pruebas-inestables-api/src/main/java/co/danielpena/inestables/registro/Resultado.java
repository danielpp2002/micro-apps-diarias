package co.danielpena.inestables.registro;

import co.danielpena.inestables.reporte.CasoPrueba;
import co.danielpena.inestables.reporte.Estado;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** Resultado de una prueba dentro de una ejecución. */
@Entity
@Table(name = "resultado", indexes = @Index(name = "ix_resultado_ejecucion", columnList = "ejecucion_id"))
public class Resultado {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ejecucion_id")
    private Ejecucion ejecucion;

    @Column(nullable = false, length = 500)
    private String clase;

    @Column(nullable = false, length = 500)
    private String nombre;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Estado estado;

    private Long milis;

    @Column(length = 300)
    private String mensaje;

    protected Resultado() {
    }

    public Resultado(Ejecucion ejecucion, CasoPrueba caso) {
        this.ejecucion = ejecucion;
        this.clase = caso.clase();
        this.nombre = caso.nombre();
        this.estado = caso.estado();
        this.milis = caso.milis();
        this.mensaje = caso.mensaje();
    }
}
