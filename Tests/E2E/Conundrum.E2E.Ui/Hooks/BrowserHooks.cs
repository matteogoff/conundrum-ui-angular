using Conundrum.E2E.Shared;
using Conundrum.E2E.Shared.Api;
using Conundrum.E2E.Ui.Support;
using Microsoft.Playwright;
using Reqnroll;
using Reqnroll.BoDi;

namespace Conundrum.E2E.Ui.Hooks
{
    /// <summary>
    /// One browser per test run; per scenario, a fresh isolated browser context + page, and an API client
    /// for seeding and cleaning up data. Failed scenarios leave a screenshot under <c>TestResults/screenshots</c>.
    /// </summary>
    [Binding]
    public sealed class BrowserHooks
    {
        private static IPlaywright? _playwright;
        private static IBrowser? _browser;

        private IBrowserContext? _context;
        private IAPIRequestContext? _request;

        [BeforeTestRun]
        public static async Task LaunchBrowser()
        {
            _playwright = await Playwright.CreateAsync();
            _browser = await _playwright.Chromium.LaunchAsync(new BrowserTypeLaunchOptions { Headless = !E2ESettings.Headed });
        }

        [AfterTestRun]
        public static async Task CloseBrowser()
        {
            if (_browser is not null)
            {
                await _browser.DisposeAsync();
            }
            _playwright?.Dispose();
        }

        [BeforeScenario]
        public async Task OpenPage(IObjectContainer container)
        {
            _context = await _browser!.NewContextAsync(new BrowserNewContextOptions
            {
                BaseURL = E2ESettings.UiBaseUrl,
                IgnoreHTTPSErrors = true, // the ASP.NET dev certificate
            });
            var apiHeaders = new Dictionary<string, string> { ["Accept"] = "application/json" };
            if (E2ESettings.TestSignIn)
            {
                // The browser and the API client are the same new user, so scenarios never share settings.
                var user = $"e2e-ui-{Guid.NewGuid()}";
                await TestSignIn.SignInAsync(_context, user);
                apiHeaders[TestSignIn.UserHeader] = user;
            }
            container.RegisterInstanceAs(await _context.NewPageAsync());

            _request = await _playwright!.APIRequest.NewContextAsync(new APIRequestNewContextOptions
            {
                BaseURL = E2ESettings.ApiBaseUrl,
                IgnoreHTTPSErrors = true,
                ExtraHTTPHeaders = apiHeaders,
            });
            container.RegisterInstanceAs(new CipherSettingsApi(_request));
        }

        [AfterScenario]
        public async Task ClosePage(ScenarioContext scenario, IPage page, CipherSettingsApi api, TestNames names)
        {
            if (scenario.TestError is not null)
            {
                var name = string.Concat(scenario.ScenarioInfo.Title.Split(Path.GetInvalidFileNameChars()));
                await page.ScreenshotAsync(new PageScreenshotOptions
                {
                    Path = Path.Combine("TestResults", "screenshots", $"{name}.png"),
                    FullPage = true,
                });
            }
            await _context!.DisposeAsync();

            await api.DeleteCreatedAsync();
            await api.DeleteByNameAsync(names.All);
            await _request!.DisposeAsync();
        }
    }
}
