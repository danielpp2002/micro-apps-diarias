package co.danielpena.parqueadero.dominio;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;

import java.time.LocalDate;

/**
 * Datos del vehículo registrados por el parqueadero con autorización del propietario.
 * Las fechas de SOAT y revisión técnico-mecánica se copian de la consulta ciudadana del RUNT.
 */
@Entity
public class Vehiculo {

    @Id
    private String placa;

    @Enumerated(EnumType.STRING)
    private TipoVehiculo tipo;

    private String marca;
    private String linea;
    private Integer modelo;
    private String color;
    private String servicio;
    private String propietarioNombre;
    private String propietarioDocumento;
    private LocalDate soatVence;
    private LocalDate tecnomecanicaVence;
    private boolean autorizaTratamientoDatos;
    private LocalDate verificadoEnRunt;

    protected Vehiculo() {
    }

    public Vehiculo(String placa, TipoVehiculo tipo) {
        this.placa = placa;
        this.tipo = tipo;
    }

    public String getPlaca() { return placa; }
    public TipoVehiculo getTipo() { return tipo; }
    public void setTipo(TipoVehiculo tipo) { this.tipo = tipo; }
    public String getMarca() { return marca; }
    public void setMarca(String marca) { this.marca = marca; }
    public String getLinea() { return linea; }
    public void setLinea(String linea) { this.linea = linea; }
    public Integer getModelo() { return modelo; }
    public void setModelo(Integer modelo) { this.modelo = modelo; }
    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }
    public String getServicio() { return servicio; }
    public void setServicio(String servicio) { this.servicio = servicio; }
    public String getPropietarioNombre() { return propietarioNombre; }
    public void setPropietarioNombre(String propietarioNombre) { this.propietarioNombre = propietarioNombre; }
    public String getPropietarioDocumento() { return propietarioDocumento; }
    public void setPropietarioDocumento(String propietarioDocumento) { this.propietarioDocumento = propietarioDocumento; }
    public LocalDate getSoatVence() { return soatVence; }
    public void setSoatVence(LocalDate soatVence) { this.soatVence = soatVence; }
    public LocalDate getTecnomecanicaVence() { return tecnomecanicaVence; }
    public void setTecnomecanicaVence(LocalDate tecnomecanicaVence) { this.tecnomecanicaVence = tecnomecanicaVence; }
    public boolean isAutorizaTratamientoDatos() { return autorizaTratamientoDatos; }
    public void setAutorizaTratamientoDatos(boolean autoriza) { this.autorizaTratamientoDatos = autoriza; }
    public LocalDate getVerificadoEnRunt() { return verificadoEnRunt; }
    public void setVerificadoEnRunt(LocalDate verificadoEnRunt) { this.verificadoEnRunt = verificadoEnRunt; }
}
