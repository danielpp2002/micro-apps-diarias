package co.danielpena.parqueadero.runt;

public class RuntDeshabilitado implements ProveedorRunt {

    @Override
    public boolean habilitado() {
        return false;
    }

    @Override
    public String nombre() {
        return "manual";
    }

    @Override
    public DatosRunt consultar(String placa, String tipoDocumento, String documento) {
        throw new ConsultaRuntException("La consulta automática del RUNT no está configurada", false);
    }
}
