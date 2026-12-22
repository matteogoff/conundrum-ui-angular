using conundrum_ui_angular.Server.Ciphers;
using Conundrum.Model;
using Microsoft.Extensions.Options;

namespace conundrum_ui_angular.Server.Persistence
{
    /// <summary>
    /// Creates indexes and (optionally) seeds the preset templates when the app starts.
    /// </summary>
    /// <remarks>
    /// Failures are logged rather than thrown, so the site still starts when the database is unreachable: the
    /// SPA is served, and API calls answer 500 problem details until the database is back. This runs once, so
    /// indexes and templates that couldn't be created then are created at the next start.
    /// </remarks>
    public class CipherSettingsInitializer : IHostedService
    {
        private readonly ICipherSettingsRepository _repository;
        private readonly IReadOnlyList<(string Type, ICipherStarterSettings Starters)> _starters;
        private readonly IOptions<MongoOptions> _options;
        private readonly ILogger<CipherSettingsInitializer> _logger;

        /// <summary>
        /// Initializes a new instance of the <see cref="CipherSettingsInitializer"/> class.
        /// </summary>
        /// <param name="repository">The settings store.</param>
        /// <param name="types">The registered cipher types.</param>
        /// <param name="services">Where each type's starter settings are found, keyed by its discriminator.</param>
        /// <param name="options">The storage options.</param>
        /// <param name="logger">The logger.</param>
        public CipherSettingsInitializer(ICipherSettingsRepository repository, CipherTypeRegistry types, IServiceProvider services, IOptions<MongoOptions> options, ILogger<CipherSettingsInitializer> logger)
        {
            _repository = repository;
            _starters = types.Types
                .Select(type => (type.Type, Starters: services.GetKeyedService<ICipherStarterSettings>(type.Type)))
                .Where(entry => entry.Starters is not null)
                .Select(entry => (entry.Type, entry.Starters!))
                .ToList();
            _options = options;
            _logger = logger;
        }

        /// <inheritdoc />
        public async Task StartAsync(CancellationToken cancellationToken)
        {
            try
            {
                await _repository.EnsureIndexesAsync(cancellationToken);

                // Templates have no owner; each user gets their own copies on first sign-in (see UserProvisioner).
                // Each cipher type supplies its own. Templates a type calls outdated are all replaced, so new users
                // get the current ones, and a type with no template yet gets its starters.
                if (_options.Value.SeedPresets)
                {
                    var templates = await _repository.ListTemplatesAsync(cancellationToken);
                    if (templates.Any(template => _starters.Any(s => s.Type == template.Type && s.Starters.IsOutdated(template))))
                    {
                        var deleted = await _repository.DeleteTemplatesAsync(cancellationToken);
                        _logger.LogInformation("Deleted {Count} preset templates in an outdated shape", deleted);
                        templates = Array.Empty<CipherSetting>();
                    }

                    var seeded = 0;
                    foreach (var (_, starters) in _starters.Where(s => templates.All(template => template.Type != s.Type)))
                    {
                        foreach (var setting in starters.Create())
                        {
                            await _repository.CreateAsync(setting, cancellationToken);
                            seeded++;
                        }
                    }
                    if (seeded > 0)
                    {
                        _logger.LogInformation("Seeded {Count} preset templates", seeded);
                    }
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogError(ex, "Cipher settings store initialization failed; stored settings are unavailable until the database is reachable");
            }
        }

        /// <inheritdoc />
        public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
    }
}
