using System.Diagnostics.CodeAnalysis;
using conundrum_ui_angular.Server.Models;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers
{
    /// <summary>
    /// Maps settings of any supported cipher type, by handing each one to its type's <see cref="ICipherSettingMapper"/>.
    /// </summary>
    public sealed class CipherSettingMapper
    {
        // Keyed by class, not by the settings' own Type string: a request may leave that out.
        private readonly Dictionary<Type, ICipherSettingMapper> _byClass = new();

        /// <summary>
        /// Initializes a new instance of the <see cref="CipherSettingMapper"/> class.
        /// </summary>
        public CipherSettingMapper(CipherTypeRegistry types, IServiceProvider services)
        {
            foreach (var descriptor in types.Types)
            {
                var mapper = services.GetRequiredKeyedService<ICipherSettingMapper>(descriptor.Type);
                _byClass.Add(descriptor.SettingType, mapper);
                _byClass.Add(descriptor.DtoType, mapper);
            }
        }

        /// <inheritdoc cref="ICipherSettingMapper.ToDto" />
        public CipherSettingDto ToDto(CipherSetting setting) => For(setting).ToDto(setting);

        /// <inheritdoc cref="ICipherSettingMapper.TryToDomain" />
        public bool TryToDomain(CipherSettingDto dto, [NotNullWhen(true)] out CipherSetting? setting, out IReadOnlyList<string> errors)
            => For(dto).TryToDomain(dto, out setting, out errors);

        /// <inheritdoc cref="ICipherSettingMapper.Upgrade" />
        public CipherSetting Upgrade(CipherSetting setting) => For(setting).Upgrade(setting);

        private ICipherSettingMapper For(object value)
        {
            return _byClass.TryGetValue(value.GetType(), out var mapper)
                ? mapper
                : throw new InvalidOperationException($"No cipher type is registered for {value.GetType().Name}.");
        }
    }
}
