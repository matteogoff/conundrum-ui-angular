using Conundrum.E2E.Shared.Api;

namespace Conundrum.E2E.Ui.Support
{
    /// <summary>
    /// Maps the readable setting names used in feature files to unique per-scenario names, and remembers
    /// them so the scenario can delete whatever it saved through the browser.
    /// </summary>
    public sealed class TestNames
    {
        private readonly Dictionary<string, string> _unique = new();

        /// <summary>
        /// The unique name standing in for <paramref name="name"/> in this scenario (created on first use).
        /// </summary>
        public string this[string name]
        {
            get
            {
                if (!_unique.TryGetValue(name, out var unique))
                {
                    unique = TestCipherSettings.UniqueName(name);
                    _unique[name] = unique;
                }
                return unique;
            }
        }

        /// <summary>
        /// Every unique name handed out in this scenario.
        /// </summary>
        public IReadOnlyCollection<string> All => _unique.Values;
    }
}
