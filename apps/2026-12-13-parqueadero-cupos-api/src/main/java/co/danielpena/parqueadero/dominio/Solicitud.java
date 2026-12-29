package co.danielpena.parqueadero.dominio;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;

import java.time.LocalDateTime;

/** Pedido de cupo de una persona para una placa, con los beneficios que declara. */
@Entity
public class Solicitud {

    @Id
    @GeneratedValue
    private Long id;

    private String placa;
    private String solicitanteNombre;
    private String solicitanteDocumento;
    private boolean discapacidad;
    private boolean movilidadReducida;
    private boolean jornadaCompleta;
    private int ocupantes = 1;
    private int antiguedadAnios;
    private LocalDateTime fechaSolicitud;

    protected Solicitud() {
    }

    public Solicitud(String placa, String solicitanteNombre, String solicitanteDocumento, LocalDateTime fechaSolicitud) {
        this.placa = placa;
        this.solicitanteNombre = solicitanteNombre;
        this.solicitanteDocumento = solicitanteDocumento;
        this.fechaSolicitud = fechaSolicitud;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getPlaca() { return placa; }
    public String getSolicitanteNombre() { return solicitanteNombre; }
    public String getSolicitanteDocumento() { return solicitanteDocumento; }
    public boolean isDiscapacidad() { return discapacidad; }
    public void setDiscapacidad(boolean discapacidad) { this.discapacidad = discapacidad; }
    public boolean isMovilidadReducida() { return movilidadReducida; }
    public void setMovilidadReducida(boolean movilidadReducida) { this.movilidadReducida = movilidadReducida; }
    public boolean isJornadaCompleta() { return jornadaCompleta; }
    public void setJornadaCompleta(boolean jornadaCompleta) { this.jornadaCompleta = jornadaCompleta; }
    public int getOcupantes() { return ocupantes; }
    public void setOcupantes(int ocupantes) { this.ocupantes = ocupantes; }
    public int getAntiguedadAnios() { return antiguedadAnios; }
    public void setAntiguedadAnios(int antiguedadAnios) { this.antiguedadAnios = antiguedadAnios; }
    public LocalDateTime getFechaSolicitud() { return fechaSolicitud; }
}
