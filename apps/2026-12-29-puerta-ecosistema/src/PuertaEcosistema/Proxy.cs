using Microsoft.Net.Http.Headers;
using Yarp.ReverseProxy.Configuration;
using Yarp.ReverseProxy.Transforms;
using Yarp.ReverseProxy.Transforms.Builder;

namespace PuertaEcosistema;

/// <summary>Traduce el catálogo a rutas de YARP: /apps/{id}/... va al puerto local de cada API.</summary>
public static class Proxy
{
    public static (IReadOnlyList<RouteConfig>, IReadOnlyList<ClusterConfig>) Configurar(Catalogo catalogo)
    {
        var apis = catalogo.DeTipo(TipoApp.Api).ToList();
        var rutas = apis.Select(a => new RouteConfig
        {
            RouteId = a.Id,
            ClusterId = a.Id,
            Match = new RouteMatch { Path = $"/apps/{a.Id}/{{**resto}}" },
            Transforms = [new Dictionary<string, string> { ["PathRemovePrefix"] = $"/apps/{a.Id}" }],
        });
        var clusters = apis.Select(a => new ClusterConfig
        {
            ClusterId = a.Id,
            Destinations = new Dictionary<string, DestinationConfig>
            {
                ["local"] = new() { Address = Direccion(a) },
            },
        });
        return (rutas.ToList(), clusters.ToList());
    }

    public static string Direccion(AppEcosistema api) => $"http://127.0.0.1:{api.Puerto}/";

    /// <summary>Agrega la barra de navegación a las páginas HTML que entregan las APIs.</summary>
    public static void AgregarBarra(TransformBuilderContext contexto)
    {
        // Sin compresión, para poder leer el HTML que devuelve la app.
        contexto.AddRequestHeaderRemove(HeaderNames.AcceptEncoding);
        contexto.AddResponseTransform(async t =>
        {
            var respuesta = t.ProxyResponse;
            if (respuesta?.Content.Headers.ContentType?.MediaType != "text/html"
                || HttpMethods.IsHead(t.HttpContext.Request.Method)
                || !respuesta.IsSuccessStatusCode
                || respuesta.StatusCode is System.Net.HttpStatusCode.NoContent)
                return;

            var html = Barra.Insertar(await respuesta.Content.ReadAsStringAsync(t.HttpContext.RequestAborted));
            t.SuppressResponseBody = true;
            t.HttpContext.Response.ContentLength = null;
            // El contenido cambió, así que la validación de caché de la app ya no aplica.
            t.HttpContext.Response.Headers.Remove(HeaderNames.ETag);
            t.HttpContext.Response.Headers.Remove(HeaderNames.LastModified);
            t.HttpContext.Response.Headers.Remove(HeaderNames.AcceptRanges);
            t.HttpContext.Response.ContentType = "text/html; charset=utf-8";
            await t.HttpContext.Response.WriteAsync(html, t.HttpContext.RequestAborted);
        });
    }
}

public static class Barra
{
    public const string Script = "<script src=\"/ecosistema/barra.js\" defer></script>";

    public static string Insertar(string html)
    {
        var cierre = html.LastIndexOf("</body>", StringComparison.OrdinalIgnoreCase);
        return cierre < 0 ? html + Script : html.Insert(cierre, Script);
    }
}
