using System.Collections.Concurrent;
using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Persistence;
using Conundrum.Model;

namespace conundrum_ui_angular.Server.Users
{
    /// <summary>
    /// Copies the preset templates into a user's account the first time they are seen.
    /// </summary>
    /// <remarks>
    /// Inserting the <see cref="User"/> document is the lock: its <c>_id</c> is the user id, so only the request
    /// (on any server instance) that wins the insert copies the presets. Within one process, concurrent first
    /// requests share a single provisioning task, so none of them returns before the copies exist. Deleting all
    /// of a user's settings later does not bring the presets back.
    /// </remarks>
    public class UserProvisioner : IUserProvisioner
    {
        private readonly ConcurrentDictionary<string, Lazy<Task>> _provisioning = new();
        private readonly IUserRepository _users;
        private readonly ICipherSettingsRepository _settings;
        private readonly CipherSettingMapper _mapper;
        private readonly TimeProvider _time;
        private readonly ILogger<UserProvisioner> _logger;

        /// <summary>
        /// Initializes a new instance of the <see cref="UserProvisioner"/> class.
        /// </summary>
        public UserProvisioner(IUserRepository users, ICipherSettingsRepository settings, CipherSettingMapper mapper, TimeProvider time, ILogger<UserProvisioner> logger)
        {
            _users = users;
            _settings = settings;
            _mapper = mapper;
            _time = time;
            _logger = logger;
        }

        /// <inheritdoc />
        public async Task EnsureProvisionedAsync(ICurrentUser user, CancellationToken cancellationToken = default)
        {
            var record = new User
            {
                Id = user.Id,
                AzureAdObjectId = user.Id,
                DisplayName = user.DisplayName ?? string.Empty,
                Email = user.Email ?? string.Empty,
            };

            // The shared task runs without the request's token, so one caller giving up doesn't fail the others.
            var provisioning = _provisioning.GetOrAdd(record.Id, _ => new Lazy<Task>(() => ProvisionAsync(record)));
            try
            {
                await provisioning.Value.WaitAsync(cancellationToken);
            }
            catch (Exception) when (provisioning.Value.IsFaulted)
            {
                _provisioning.TryRemove(new KeyValuePair<string, Lazy<Task>>(record.Id, provisioning));
                throw;
            }
        }

        private async Task ProvisionAsync(User user)
        {
            user.PresetsCopiedAt = _time.GetUtcNow();
            if (!await _users.TryCreateAsync(user))
            {
                return;
            }

            // Copies are stored in the current shape, starting a fresh revision history.
            var copies = (await _settings.ListTemplatesAsync()).Select(_mapper.Upgrade).ToList();
            foreach (var copy in copies)
            {
                copy.Id = null;
                copy.OwnerUserId = user.Id;
                copy.Revision = 1;
            }
            await _settings.CreateManyAsync(copies);
            _logger.LogInformation("Copied {Count} preset settings for new user {UserId}", copies.Count, user.Id);
        }
    }
}
