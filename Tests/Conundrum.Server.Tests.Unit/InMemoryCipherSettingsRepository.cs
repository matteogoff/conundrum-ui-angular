using System.Text.Json;
using Conundrum.Model;
using conundrum_ui_angular.Server.Persistence;

namespace Conundrum.Server.Tests.Unit
{
    /// <summary>
    /// A dictionary-backed <see cref="ICipherSettingsRepository"/> for controller tests. Like the database, it stores
    /// and returns copies, so callers can't change stored settings without going through the repository.
    /// </summary>
    internal sealed class InMemoryCipherSettingsRepository : ICipherSettingsRepository
    {
        private readonly Dictionary<string, CipherSetting> _items = new();
        private readonly object _lock = new();
        private int _nextId = 1;

        /// <summary>
        /// How many times <see cref="TouchAsync"/> changed a stored date.
        /// </summary>
        public int TouchWrites { get; private set; }

        /// <summary>
        /// Copies of every stored setting, of every owner, for assertions.
        /// </summary>
        public IReadOnlyList<CipherSetting> All
        {
            get { lock (_lock) { return _items.Values.Select(Clone).ToList(); } }
        }

        public Task<IReadOnlyList<CipherSetting>> ListAsync(string ownerUserId, CancellationToken cancellationToken = default)
        {
            lock (_lock)
            {
                return Task.FromResult<IReadOnlyList<CipherSetting>>(
                    _items.Values.Where(s => s.OwnerUserId == ownerUserId).OrderBy(s => s.Name).Select(Clone).ToList());
            }
        }

        public Task<CipherSetting?> GetAsync(string ownerUserId, string id, CancellationToken cancellationToken = default)
        {
            lock (_lock)
            {
                return Task.FromResult(TryGetOwned(ownerUserId, id, out var setting) ? Clone(setting) : null);
            }
        }

        public Task<long> CountAsync(string ownerUserId, CancellationToken cancellationToken = default)
        {
            lock (_lock)
            {
                return Task.FromResult(_items.Values.LongCount(s => s.OwnerUserId == ownerUserId));
            }
        }

        public Task<CipherSetting> CreateAsync(CipherSetting setting, CancellationToken cancellationToken = default)
        {
            lock (_lock)
            {
                setting.Id = (_nextId++).ToString("x24");
                _items[setting.Id] = Clone(setting);
                return Task.FromResult(setting);
            }
        }

        public async Task CreateManyAsync(IReadOnlyCollection<CipherSetting> settings, CancellationToken cancellationToken = default)
        {
            foreach (var setting in settings)
            {
                await CreateAsync(setting, cancellationToken);
            }
        }

        public Task<ReplaceResult> ReplaceAsync(string ownerUserId, string id, CipherSetting setting, int? expectedRevision, CancellationToken cancellationToken = default)
        {
            lock (_lock)
            {
                if (!TryGetOwned(ownerUserId, id, out var current))
                {
                    return Task.FromResult(ReplaceResult.NotFound);
                }
                if (expectedRevision is int expected && expected != current.Revision)
                {
                    return Task.FromResult(ReplaceResult.Conflict);
                }
                setting.Id = id;
                setting.OwnerUserId = ownerUserId;
                setting.Revision = current.Revision + 1;
                _items[id] = Clone(setting);
                return Task.FromResult(ReplaceResult.Replaced);
            }
        }

        public Task<bool> DeleteAsync(string ownerUserId, string id, CancellationToken cancellationToken = default)
        {
            lock (_lock)
            {
                return Task.FromResult(TryGetOwned(ownerUserId, id, out _) && _items.Remove(id));
            }
        }

        public Task<bool> TouchAsync(string ownerUserId, string id, DateOnly date, CancellationToken cancellationToken = default)
        {
            lock (_lock)
            {
                if (!TryGetOwned(ownerUserId, id, out var setting) || setting.Date >= date)
                {
                    return Task.FromResult(false);
                }
                setting.Date = date;
                TouchWrites++;
                return Task.FromResult(true);
            }
        }

        public Task<IReadOnlyList<CipherSetting>> ListTemplatesAsync(CancellationToken cancellationToken = default)
        {
            lock (_lock)
            {
                return Task.FromResult<IReadOnlyList<CipherSetting>>(
                    _items.Values.Where(s => s.OwnerUserId is null).Select(Clone).ToList());
            }
        }

        public Task<long> DeleteTemplatesAsync(CancellationToken cancellationToken = default)
        {
            lock (_lock)
            {
                var templates = _items.Where(p => p.Value.OwnerUserId is null).Select(p => p.Key).ToList();
                templates.ForEach(id => _items.Remove(id));
                return Task.FromResult((long)templates.Count);
            }
        }

        /// <summary>
        /// When set, the store can't be opened: <see cref="EnsureIndexesAsync"/> fails with it, as it does when the
        /// database is unreachable.
        /// </summary>
        public Exception? OpenFailure { get; set; }

        public Task EnsureIndexesAsync(CancellationToken cancellationToken = default)
            => OpenFailure is null ? Task.CompletedTask : Task.FromException(OpenFailure);

        private bool TryGetOwned(string ownerUserId, string id, out CipherSetting setting)
        {
            return _items.TryGetValue(id, out setting!) && setting.OwnerUserId == ownerUserId;
        }

        private static CipherSetting Clone(CipherSetting setting)
            => (CipherSetting)JsonSerializer.Deserialize(JsonSerializer.Serialize(setting, setting.GetType()), setting.GetType())!;
    }
}
