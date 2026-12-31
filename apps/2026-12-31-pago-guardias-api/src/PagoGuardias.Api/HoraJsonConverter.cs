using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace PagoGuardias.Api;

/// <summary>Acepta <c>08:00</c>, que es lo que envía un campo de hora del navegador. El de .NET exige los segundos.</summary>
public class HoraJsonConverter : JsonConverter<TimeOnly>
{
    private static readonly string[] Formatos = ["HH:mm", "HH:mm:ss"];

    public override TimeOnly Read(ref Utf8JsonReader lector, Type tipo, JsonSerializerOptions opciones) =>
        lector.TokenType == JsonTokenType.String
        && TimeOnly.TryParseExact(lector.GetString(), Formatos, CultureInfo.InvariantCulture, DateTimeStyles.None, out var hora)
            ? hora
            : throw new JsonException("La hora debe tener el formato HH:mm.");

    public override void Write(Utf8JsonWriter escritor, TimeOnly hora, JsonSerializerOptions opciones) =>
        escritor.WriteStringValue(hora.ToString("HH:mm", CultureInfo.InvariantCulture));
}
