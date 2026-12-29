package co.danielpena.inestables.analisis;

import java.util.List;
import java.util.Locale;

import co.danielpena.inestables.analisis.Informe.PruebaAnalizada;
import co.danielpena.inestables.analisis.Informe.Resumen;

/** Informe en Markdown, pensado para el resumen de GitHub Actions o un comentario. */
public final class InformeMarkdown {

    private static final int MAX_FILAS = 50;

    private InformeMarkdown() {
    }

    public static String escribir(String proyecto, String rama, Informe informe) {
        Resumen r = informe.resumen();
        StringBuilder md = new StringBuilder("## Salud de las pruebas: ").append(escapar(proyecto))
                .append(" (").append(escapar(rama)).append(")\n\n")
                .append("Ejecuciones analizadas: ").append(r.ejecuciones())
                .append(" · Pruebas: ").append(r.pruebas()).append("\n\n")
                .append("| Inestables | Rotas | Sospechosas | Más lentas |\n|---|---|---|---|\n| ")
                .append(r.inestables()).append(" | ").append(r.rotas()).append(" | ")
                .append(r.sospechosas()).append(" | ").append(r.lentas()).append(" |\n\n");
        if (r.rojas() > 0) {
            md.append("Ejecuciones en rojo: ").append(r.rojas()).append(". Solo por pruebas inestables: ")
                    .append(r.rojasSoloPorInestables()).append(".\n\n");
        }
        List<PruebaAnalizada> pruebas = informe.pruebas();
        if (pruebas.isEmpty()) {
            return md.append("Ninguna prueba necesita atención.\n").toString();
        }
        md.append("| Prueba | Diagnóstico | Por qué | Fallos |\n|---|---|---|---|\n");
        pruebas.stream().limit(MAX_FILAS).forEach(p -> md.append("| ")
                .append(escapar(p.clase())).append("<br>").append(escapar(p.nombre()))
                .append(" | ").append(p.diagnostico().name().toLowerCase(Locale.ROOT))
                .append(" | ").append(escapar(motivos(p)))
                .append(" | ").append(p.fallidas()).append(" de ").append(p.ejecutadas()).append(" |\n"));
        if (pruebas.size() > MAX_FILAS) {
            md.append("\nY ").append(pruebas.size() - MAX_FILAS).append(" más en el informe JSON.\n");
        }
        return md.toString();
    }

    private static String motivos(PruebaAnalizada p) {
        String motivos = String.join(". ", p.evidencias());
        if (p.lentitud() == null) {
            return motivos;
        }
        String lentitud = "Pasó de " + p.lentitud().antesMs() + " ms a " + p.lentitud().ahoraMs() + " ms";
        return motivos.isEmpty() ? lentitud : motivos + ". " + lentitud;
    }

    /**
     * Los nombres de las pruebas son texto libre. Convertir los símbolos en entidades evita que
     * rompan la tabla, inserten HTML o enlaces, o mencionen a alguien con @.
     */
    static String escapar(String texto) {
        StringBuilder salida = new StringBuilder();
        texto.codePoints().forEach(c -> {
            if (c == '@') {
                salida.append("&#64;<!-- -->");
            } else if (c < 128 && !Character.isLetterOrDigit(c) && " .,-()".indexOf(c) < 0) {
                salida.append(Character.isISOControl(c) ? " " : "&#" + c + ";");
            } else {
                salida.appendCodePoint(c);
            }
        });
        return salida.toString();
    }
}
