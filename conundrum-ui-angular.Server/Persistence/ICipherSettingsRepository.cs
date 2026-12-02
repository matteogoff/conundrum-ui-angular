using Conundrum.Model;

namespace conundrum_ui_angular.Server.Persistence
{
    /// <summary>
    /// Stores and retrieves Enigma cipher settings.
    /// </summary>
    public interface ICipherSettingsRepository
    {
        /// <summary>
        /// Lists all Enigma settings, ordered by name.
        /// </summary>
        Task<IReadOnlyList<EnigmaMachineSetting>> ListAsync(CancellationToken cancellationToken = default);

        /// <summary>
        /// Gets a setting by id.
        /// </summary>
        /// <returns>The setting, or <see langword="null"/> if the id is unknown or malformed.</returns>
        Task<EnigmaMachineSetting?> GetAsync(string id, CancellationToken cancellationToken = default);

        /// <summary>
        /// Inserts a new setting; any id on <paramref name="setting"/> is replaced with a generated one.
        /// </summary>
        /// <returns>The stored setting, including its new id.</returns>
        Task<EnigmaMachineSetting> CreateAsync(EnigmaMachineSetting setting, CancellationToken cancellationToken = default);

        /// <summary>
        /// Replaces an existing setting.
        /// </summary>
        /// <returns><see langword="true"/> if a setting with <paramref name="id"/> existed and was replaced.</returns>
        Task<bool> ReplaceAsync(string id, EnigmaMachineSetting setting, CancellationToken cancellationToken = default);

        /// <summary>
        /// Deletes a setting.
        /// </summary>
        /// <returns><see langword="true"/> if a setting with <paramref name="id"/> existed and was deleted.</returns>
        Task<bool> DeleteAsync(string id, CancellationToken cancellationToken = default);

        /// <summary>
        /// Creates the indexes the queries rely on. Idempotent.
        /// </summary>
        Task EnsureIndexesAsync(CancellationToken cancellationToken = default);
    }
}
