using conundrum_ui_angular.Server.Factories;
using Microsoft.Extensions.Options;

namespace conundrum_ui_angular.Server.Persistence
{
    /// <summary>
    /// Creates indexes and (optionally) seeds preset settings when the app starts.
    /// </summary>
    /// <remarks>
    /// Failures are logged rather than thrown so the API still starts (and preset encoding still works)
    /// when the database is temporarily unreachable.
    /// </remarks>
    public class CipherSettingsInitializer : IHostedService
    {
        private readonly ICipherSettingsRepository _repository;
        private readonly IOptions<MongoOptions> _options;
        private readonly ILogger<CipherSettingsInitializer> _logger;

        /// <summary>
        /// Initializes a new instance of the <see cref="CipherSettingsInitializer"/> class.
        /// </summary>
        public CipherSettingsInitializer(ICipherSettingsRepository repository, IOptions<MongoOptions> options, ILogger<CipherSettingsInitializer> logger)
        {
            _repository = repository;
            _options = options;
            _logger = logger;
        }

        /// <inheritdoc />
        public async Task StartAsync(CancellationToken cancellationToken)
        {
            try
            {
                await _repository.EnsureIndexesAsync(cancellationToken);

                if (_options.Value.SeedPresets && (await _repository.ListAsync(cancellationToken)).Count == 0)
                {
                    foreach (var preset in Enum.GetValues<EnigmaPreset>())
                    {
                        await _repository.CreateAsync(EnigmaMachineFactory.CreateSetting(preset), cancellationToken);
                    }
                    _logger.LogInformation("Seeded {Count} preset cipher settings", Enum.GetValues<EnigmaPreset>().Length);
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
