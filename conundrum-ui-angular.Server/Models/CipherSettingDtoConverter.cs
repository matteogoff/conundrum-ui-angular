using System.Text.Json;
using System.Text.Json.Serialization;
using conundrum_ui_angular.Server.Ciphers;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// Reads and writes a <see cref="CipherSettingDto"/> as the record of its cipher type.
    /// </summary>
    /// <remarks>
    /// Used instead of <c>[JsonPolymorphic]</c>, which by default needs <c>type</c> to be the first property and can't
    /// take the types from the registry.
    /// </remarks>
    public sealed class CipherSettingDtoConverter : JsonConverter<CipherSettingDto>
    {
        private readonly CipherTypeRegistry _types;

        /// <summary>
        /// Initializes a new instance of the <see cref="CipherSettingDtoConverter"/> class.
        /// </summary>
        public CipherSettingDtoConverter(CipherTypeRegistry types)
        {
            _types = types;
        }

        /// <inheritdoc />
        public override CipherSettingDto? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            using var document = JsonDocument.ParseValue(ref reader);
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object)
            {
                throw new JsonException("A cipher setting must be a JSON object.");
            }

            var type = ReadType(root, options);
            if (!_types.TryFind(type, out var descriptor))
            {
                throw new JsonException($"'{type}' is not a supported cipher type. Use one of: {string.Join(", ", _types.Types.Select(t => t.Type))}.");
            }
            return (CipherSettingDto?)root.Deserialize(descriptor.DtoType, options);
        }

        /// <inheritdoc />
        public override void Write(Utf8JsonWriter writer, CipherSettingDto value, JsonSerializerOptions options)
            => JsonSerializer.Serialize(writer, value, value.GetType(), options);

        private static string ReadType(JsonElement root, JsonSerializerOptions options)
        {
            var comparison = options.PropertyNameCaseInsensitive ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
            string? type = null;
            foreach (var property in root.EnumerateObject().Where(p => p.Name.Equals("type", comparison)))
            {
                type = property.Value.ValueKind switch
                {
                    JsonValueKind.String => property.Value.GetString(),
                    JsonValueKind.Null => null,
                    _ => throw new JsonException("A cipher setting's type must be a string."),
                };
            }
            // Clients written before there were several types may leave it out.
            return string.IsNullOrEmpty(type) ? EnigmaMachineSetting.MachineType : type;
        }
    }
}
