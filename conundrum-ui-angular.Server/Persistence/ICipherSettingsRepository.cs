using Conundrum.Model;

namespace conundrum_ui_angular.Server.Persistence
{
    /// <summary>
    /// Stores and retrieves Enigma cipher settings.
    /// </summary>
    /// <remarks>
    /// Every user-facing query is scoped to an owner: another user's setting, or a preset template
    /// (<see cref="CipherSetting.OwnerUserId"/> is <see langword="null"/>), behaves as if it does not exist.
    /// </remarks>
    public interface ICipherSettingsRepository
    {
        /// <summary>
        /// Lists the owner's Enigma settings, ordered by name.
        /// </summary>
        Task<IReadOnlyList<EnigmaMachineSetting>> ListAsync(string ownerUserId, CancellationToken cancellationToken = default);

        /// <summary>
        /// Gets one of the owner's settings by id.
        /// </summary>
        /// <returns>The setting, or <see langword="null"/> if the id is unknown, malformed, or belongs to someone else.</returns>
        Task<EnigmaMachineSetting?> GetAsync(string ownerUserId, string id, CancellationToken cancellationToken = default);

        /// <summary>
        /// Counts the owner's settings.
        /// </summary>
        Task<long> CountAsync(string ownerUserId, CancellationToken cancellationToken = default);

        /// <summary>
        /// Inserts a new setting, owned by <see cref="CipherSetting.OwnerUserId"/> (or a template when that is
        /// <see langword="null"/>); any id on <paramref name="setting"/> is replaced with a generated one.
        /// </summary>
        /// <returns>The stored setting, including its new id.</returns>
        Task<EnigmaMachineSetting> CreateAsync(EnigmaMachineSetting setting, CancellationToken cancellationToken = default);

        /// <summary>
        /// Inserts several new settings, as <see cref="CreateAsync"/> does for one.
        /// </summary>
        Task CreateManyAsync(IReadOnlyCollection<EnigmaMachineSetting> settings, CancellationToken cancellationToken = default);

        /// <summary>
        /// Replaces one of the owner's settings, keeping it owned by <paramref name="ownerUserId"/>.
        /// </summary>
        /// <returns><see langword="true"/> if the owner had a setting with <paramref name="id"/> and it was replaced.</returns>
        Task<bool> ReplaceAsync(string ownerUserId, string id, EnigmaMachineSetting setting, CancellationToken cancellationToken = default);

        /// <summary>
        /// Deletes one of the owner's settings.
        /// </summary>
        /// <returns><see langword="true"/> if the owner had a setting with <paramref name="id"/> and it was deleted.</returns>
        Task<bool> DeleteAsync(string ownerUserId, string id, CancellationToken cancellationToken = default);

        /// <summary>
        /// Records that one of the owner's settings was used on <paramref name="date"/>. Only writes when the stored
        /// <see cref="CipherSetting.Date"/> is earlier, so repeat use on the same day costs nothing.
        /// </summary>
        /// <returns><see langword="true"/> if the stored date was changed.</returns>
        Task<bool> TouchAsync(string ownerUserId, string id, DateOnly date, CancellationToken cancellationToken = default);

        /// <summary>
        /// Lists the preset templates: settings with no owner.
        /// </summary>
        Task<IReadOnlyList<EnigmaMachineSetting>> ListTemplatesAsync(CancellationToken cancellationToken = default);

        /// <summary>
        /// Creates the indexes the queries rely on. Idempotent.
        /// </summary>
        Task EnsureIndexesAsync(CancellationToken cancellationToken = default);
    }
}
