using System.Text.Json;
using Microsoft.Playwright;

namespace Conundrum.E2E.Shared.Api
{
    /// <summary>
    /// Thin Playwright client for <c>/api/ciphersettings</c>. Remembers what it created so a scenario
    /// can clean up after itself with <see cref="DeleteCreatedAsync"/>.
    /// </summary>
    public sealed class CipherSettingsApi
    {
        private const string Path = "/api/ciphersettings";

        private readonly IAPIRequestContext _request;
        private readonly List<string> _createdIds = new();

        /// <summary>
        /// The API's JSON conventions (camelCase, case-insensitive reads).
        /// </summary>
        public static JsonSerializerOptions Json { get; } = new(JsonSerializerDefaults.Web);

        /// <summary>
        /// Creates a client over <paramref name="request"/>, whose base URL is the API origin.
        /// </summary>
        public CipherSettingsApi(IAPIRequestContext request)
        {
            _request = request;
        }

        /// <summary>
        /// <c>GET /api/ciphersettings</c>.
        /// </summary>
        public Task<IAPIResponse> ListAsync() => _request.GetAsync(Path);

        /// <summary>
        /// <c>GET /api/ciphersettings/{id}</c>.
        /// </summary>
        public Task<IAPIResponse> GetAsync(string id) => _request.GetAsync(ItemPath(id));

        /// <summary>
        /// <c>POST /api/ciphersettings</c>; a created setting is deleted by <see cref="DeleteCreatedAsync"/>.
        /// </summary>
        public async Task<IAPIResponse> CreateAsync(CipherSetting setting)
        {
            var response = await _request.PostAsync(Path, JsonBody(setting));
            if (response.Status == 201)
            {
                _createdIds.Add((await ReadAsync<CipherSetting>(response)).Id!);
            }
            return response;
        }

        /// <summary>
        /// <c>PUT /api/ciphersettings/{id}</c>.
        /// </summary>
        public Task<IAPIResponse> UpdateAsync(string id, CipherSetting setting) => _request.PutAsync(ItemPath(id), JsonBody(setting));

        /// <summary>
        /// <c>DELETE /api/ciphersettings/{id}</c>.
        /// </summary>
        public Task<IAPIResponse> DeleteAsync(string id) => _request.DeleteAsync(ItemPath(id));

        /// <summary>
        /// Deletes every setting this client created, ignoring ones already gone.
        /// </summary>
        public async Task DeleteCreatedAsync()
        {
            foreach (var id in _createdIds)
            {
                await DeleteAsync(id);
            }
            _createdIds.Clear();
        }

        /// <summary>
        /// Deletes every stored setting whose name is in <paramref name="names"/>, e.g. settings a UI scenario
        /// saved through the browser rather than through this client.
        /// </summary>
        public async Task DeleteByNameAsync(IReadOnlyCollection<string> names)
        {
            if (names.Count == 0)
            {
                return;
            }

            var stored = await ReadAsync<List<CipherSetting>>(await ListAsync());
            foreach (var setting in stored.Where(s => names.Contains(s.Name)))
            {
                await DeleteAsync(setting.Id!);
            }
        }

        /// <summary>
        /// Finds a stored setting by exact name.
        /// </summary>
        /// <returns>The setting, or <see langword="null"/> if none has that name.</returns>
        public async Task<CipherSetting?> FindByNameAsync(string name)
        {
            var stored = await ReadAsync<List<CipherSetting>>(await ListAsync());
            return stored.SingleOrDefault(s => s.Name == name);
        }

        /// <summary>
        /// Deserializes a response body using the API's JSON conventions.
        /// </summary>
        public static async Task<T> ReadAsync<T>(IAPIResponse response)
        {
            return JsonSerializer.Deserialize<T>(await response.TextAsync(), Json)
                ?? throw new InvalidOperationException($"{response.Url} returned an empty body.");
        }

        private static string ItemPath(string id) => $"{Path}/{Uri.EscapeDataString(id)}";

        private static APIRequestContextOptions JsonBody(CipherSetting setting) => new()
        {
            DataString = JsonSerializer.Serialize(setting, Json),
            Headers = new Dictionary<string, string> { ["Content-Type"] = "application/json" },
        };
    }
}
