using Conundrum.Model;

namespace conundrum_ui_angular.Server.Persistence
{
    /// <summary>
    /// Stores and retrieves cipher settings of every supported type.
    /// </summary>
    /// <remarks>
    /// Every user-facing query is scoped to an owner: another user's setting, or a preset template
    /// (<see cref="CipherSetting.OwnerUserId"/> is <see langword="null"/>), behaves as if it does not exist. So does a setting of a type this
    /// server doesn't support.
    /// </remarks>
    public interface ICipherSettingsRepository
    {
        /// <summary>
        /// Lists the owner's settings, ordered by name.
        /// </summary>
        Task<IReadOnlyList<CipherSetting>> ListAsync(string ownerUserId, CancellationToken cancellationToken = default);

        /// <summary>
        /// Gets one of the owner's settings by id.
        /// </summary>
        /// <returns>The setting, or <see langword="null"/> if the id is unknown, malformed, or belongs to someone else.</returns>
        Task<CipherSetting?> GetAsync(string ownerUserId, string id, CancellationToken cancellationToken = default);

        /// <summary>
        /// Counts the owner's settings.
        /// </summary>
        Task<long> CountAsync(string ownerUserId, CancellationToken cancellationToken = default);

        /// <summary>
        /// Inserts a new setting, owned by <see cref="CipherSetting.OwnerUserId"/> (or a template when that is
        /// <see langword="null"/>); any id on <paramref name="setting"/> is replaced with a generated one.
        /// </summary>
        /// <returns>The stored setting, including its new id.</returns>
        Task<CipherSetting> CreateAsync(CipherSetting setting, CancellationToken cancellationToken = default);

        /// <summary>
        /// Inserts several new settings, as <see cref="CreateAsync"/> does for one.
        /// </summary>
        Task CreateManyAsync(IReadOnlyCollection<CipherSetting> settings, CancellationToken cancellationToken = default);

        /// <summary>
        /// Replaces one of the owner's settings, keeping it owned by <paramref name="ownerUserId"/>, if it is still at
        /// <paramref name="expectedRevision"/>. On success <paramref name="setting"/> gets the id, owner and new
        /// revision (one more than before).
        /// </summary>
        /// <param name="ownerUserId">The owner.</param>
        /// <param name="id">The setting to replace.</param>
        /// <param name="setting">The new contents.</param>
        /// <param name="expectedRevision">The revision the caller based its change on, or <see langword="null"/> to
        /// replace whatever revision is stored (last write wins).</param>
        /// <param name="cancellationToken">Cancels the operation.</param>
        Task<ReplaceResult> ReplaceAsync(string ownerUserId, string id, CipherSetting setting, int? expectedRevision, CancellationToken cancellationToken = default);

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
        Task<IReadOnlyList<CipherSetting>> ListTemplatesAsync(CancellationToken cancellationToken = default);

        /// <summary>
        /// Deletes every preset template (settings with no owner). Users' copies are not affected.
        /// </summary>
        /// <returns>How many templates were deleted.</returns>
        Task<long> DeleteTemplatesAsync(CancellationToken cancellationToken = default);

        /// <summary>
        /// Creates the indexes the queries rely on. Idempotent.
        /// </summary>
        Task EnsureIndexesAsync(CancellationToken cancellationToken = default);
    }

    /// <summary>
    /// The outcome of <see cref="ICipherSettingsRepository.ReplaceAsync"/>.
    /// </summary>
    public enum ReplaceResult
    {
        /// <summary>The setting was replaced.</summary>
        Replaced,

        /// <summary>The owner has no setting with that id.</summary>
        NotFound,

        /// <summary>The setting exists but has been saved since the expected revision.</summary>
        Conflict,
    }
}
