package co.danielpena.parqueadero.dominio;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;

/** Un espacio físico del parqueadero. Los preferenciales se reservan para personas con discapacidad. */
@Entity
public class Cupo {

    @Id
    private String codigo;

    @Enumerated(EnumType.STRING)
    private TipoVehiculo tipo;

    private boolean preferencial;

    protected Cupo() {
    }

    public Cupo(String codigo, TipoVehiculo tipo, boolean preferencial) {
        this.codigo = codigo;
        this.tipo = tipo;
        this.preferencial = preferencial;
    }

    public String getCodigo() { return codigo; }
    public TipoVehiculo getTipo() { return tipo; }
    public boolean isPreferencial() { return preferencial; }
}
