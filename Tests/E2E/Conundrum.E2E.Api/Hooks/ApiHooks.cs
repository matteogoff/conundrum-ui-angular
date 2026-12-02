using Conundrum.E2E.Shared;
using Conundrum.E2E.Shared.Api;
using Microsoft.Playwright;
using Reqnroll;
using Reqnroll.BoDi;

namespace Conundrum.E2E.Api.Hooks
{
    /// <summary>
    /// One Playwright driver per test run; a fresh request context (and API client) per scenario.
    /// </summary>
    [Binding]
    public sealed class ApiHooks
    {
        private static IPlaywright? _playwright;

        [BeforeTestRun]
        public static async Task StartPlaywright()
        {
            _playwright = await Playwright.CreateAsync();
        }

        [AfterTestRun]
        public static void StopPlaywright()
        {
            _playwright?.Dispose();
        }

        [BeforeScenario]
        public async Task CreateApiClient(IObjectContainer container)
        {
            var request = await _playwright!.APIRequest.NewContextAsync(new APIRequestNewContextOptions
            {
                BaseURL = E2ESettings.ApiBaseUrl,
                IgnoreHTTPSErrors = true, // the ASP.NET dev certificate
                ExtraHTTPHeaders = new Dictionary<string, string> { ["Accept"] = "application/json" },
            });
            container.RegisterInstanceAs(request);
            container.RegisterInstanceAs(new CipherSettingsApi(request));
        }

        [AfterScenario]
        public async Task CleanUp(CipherSettingsApi api, IAPIRequestContext request)
        {
            await api.DeleteCreatedAsync();
            await request.DisposeAsync();
        }
    }
}
