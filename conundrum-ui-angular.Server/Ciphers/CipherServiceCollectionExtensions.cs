using conundrum_ui_angular.Server.Models;
using Conundrum.Model;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace conundrum_ui_angular.Server.Ciphers
{
    /// <summary>
    /// Registers cipher types. Supporting a new one means writing its classes and one <c>AddCipher</c> call.
    /// </summary>
    public static class CipherServiceCollectionExtensions
    {
        /// <summary>
        /// Adds what every cipher type shares: the registry, the mapper and the polymorphic setting JSON.
        /// </summary>
        public static IServiceCollection AddCipherTypes(this IServiceCollection services)
        {
            services.AddSingleton<CipherTypeRegistry>();
            services.AddSingleton<CipherSettingMapper>();
            services.AddOptions<JsonOptions>().Configure<CipherTypeRegistry>((options, types) =>
                options.JsonSerializerOptions.Converters.Add(new CipherSettingDtoConverter(types)));
            services.AddOptions<SwaggerGenOptions>().Configure<CipherTypeRegistry>((options, types) =>
            {
                options.UseOneOfForPolymorphism();
                options.SelectSubTypesUsing(baseType => baseType == typeof(CipherSettingDto)
                    ? types.Types.Select(t => t.DtoType)
                    : Enumerable.Empty<Type>());
            });
            return services;
        }

        /// <summary>
        /// Adds one cipher type and its services, keyed by <paramref name="type"/>.
        /// </summary>
        /// <param name="services">The services.</param>
        /// <param name="type">The setting discriminator.</param>
        /// <param name="displayName">The name to show to users.</param>
        /// <param name="remote">The client's federation remote with the type's UI.</param>
        /// <param name="reciprocal">Whether encrypting the ciphertext again gives the plaintext.</param>
        public static IServiceCollection AddCipher<TSetting, TDto, TMapper, TCatalog, TKeys>(
            this IServiceCollection services, string type, string displayName, string remote, bool reciprocal)
            where TSetting : CipherSetting
            where TDto : CipherSettingDto
            where TMapper : class, ICipherSettingMapper
            where TCatalog : class, ICipherCatalogProvider
            where TKeys : class, ICipherKeysHandler
        {
            services.AddSingleton(new CipherTypeDescriptor(type, displayName, remote, reciprocal, typeof(TSetting), typeof(TDto)));
            services.AddKeyedSingleton<ICipherSettingMapper, TMapper>(type);
            services.AddKeyedSingleton<ICipherCatalogProvider, TCatalog>(type);
            services.AddKeyedScoped<ICipherKeysHandler, TKeys>(type);
            return services;
        }
    }
}
