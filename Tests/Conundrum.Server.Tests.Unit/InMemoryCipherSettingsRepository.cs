using Conundrum.Model;
using conundrum_ui_angular.Server.Persistence;

namespace Conundrum.Server.Tests.Unit
{
    /// <summary>
    /// A dictionary-backed <see cref="ICipherSettingsRepository"/> for controller tests.
    /// </summary>
    internal sealed class InMemoryCipherSettingsRepository : ICipherSettingsRepository
    {
        private readonly Dictionary<string, EnigmaMachineSetting> _items = new();
        private int _nextId = 1;

        public Task<IReadOnlyList<EnigmaMachineSetting>> ListAsync(CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<EnigmaMachineSetting>>(_items.Values.OrderBy(s => s.Name).ToList());

        public Task<EnigmaMachineSetting?> GetAsync(string id, CancellationToken cancellationToken = default)
            => Task.FromResult(_items.GetValueOrDefault(id));

        public Task<EnigmaMachineSetting> CreateAsync(EnigmaMachineSetting setting, CancellationToken cancellationToken = default)
        {
            setting.Id = (_nextId++).ToString("x24");
            _items[setting.Id] = setting;
            return Task.FromResult(setting);
        }

        public Task<bool> ReplaceAsync(string id, EnigmaMachineSetting setting, CancellationToken cancellationToken = default)
        {
            if (!_items.ContainsKey(id))
            {
                return Task.FromResult(false);
            }
            setting.Id = id;
            _items[id] = setting;
            return Task.FromResult(true);
        }

        public Task<bool> DeleteAsync(string id, CancellationToken cancellationToken = default)
            => Task.FromResult(_items.Remove(id));

        public Task EnsureIndexesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
    }
}
