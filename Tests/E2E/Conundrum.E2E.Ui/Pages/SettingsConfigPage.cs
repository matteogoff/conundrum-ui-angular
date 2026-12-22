using Microsoft.Playwright;
using static Microsoft.Playwright.Assertions;

namespace Conundrum.E2E.Ui.Pages
{
    /// <summary>
    /// Page object for the Settings Config remote (<c>/settings-config</c>).
    /// </summary>
    public sealed class SettingsConfigPage
    {
        private readonly IPage _page;

        public SettingsConfigPage(IPage page)
        {
            _page = page;
        }

        public ILocator CipherType => _page.GetByLabel("Cipher type");

        public ILocator Name => _page.GetByLabel("Name", new() { Exact = true });

        public ILocator Summary => _page.GetByLabel("Summary", new() { Exact = true });

        public ILocator StartingPositions => _page.GetByLabel("Starting positions");

        public ILocator PlugboardPairs => _page.GetByLabel("Plugboard pairs");

        public ILocator TestInput => _page.GetByLabel("Type a few letters");

        public ILocator TestOutput => _page.Locator("output");

        public ILocator SaveButton => _page.GetByRole(AriaRole.Button, new() { Name = "Save setting" });

        public ILocator Confirmation => _page.Locator(".ok");

        public ILocator Error => _page.Locator(".error");

        /// <summary>
        /// The rows of the "Saved settings" list.
        /// </summary>
        public ILocator SavedSettings => _page.GetByRole(AriaRole.Group, new() { Name = "Saved settings" }).GetByRole(AriaRole.Listitem);

        /// <summary>
        /// The saved-settings row for <paramref name="name"/>.
        /// </summary>
        public ILocator SavedSetting(string name) =>
            SavedSettings.Filter(new() { Has = _page.GetByText(name, new() { Exact = true }) });

        /// <summary>
        /// Navigates to the page and waits for the federated remote to render.
        /// </summary>
        public async Task OpenAsync()
        {
            await _page.GotoAsync("/settings-config");
            await Expect(_page.GetByRole(AriaRole.Heading, new() { Name = "Cipher Settings Config" })).ToBeVisibleAsync();
        }

        /// <summary>
        /// Picks an Enigma model by the name on its card.
        /// </summary>
        public Task ChooseModelAsync(string name) =>
            _page.Locator("enigma-model-picker").GetByRole(AriaRole.Button).Filter(new() { HasText = name }).ClickAsync();

        /// <summary>
        /// The list of Vigenère variants.
        /// </summary>
        public ILocator VigenereVariant => _page.Locator("vigenere-configurator").GetByLabel("Variant");

        /// <summary>
        /// The key of a Vigenère setting.
        /// </summary>
        public ILocator VigenereKey => _page.Locator("vigenere-configurator input.key");

        /// <summary>
        /// Picks a slot of the machine, then the rotor that goes in it.
        /// </summary>
        public async Task PutRotorAsync(string rotor, string slot)
        {
            await _page.GetByRole(AriaRole.Button, new() { Name = $"{slot}: " }).ClickAsync();
            await _page.GetByRole(AriaRole.Group, new() { Name = "Rotor box" }).GetByText(rotor, new() { Exact = true }).ClickAsync();
        }

        /// <summary>
        /// Clicks New message in the row for <paramref name="name"/>.
        /// </summary>
        public Task NewMessageAsync(string name) =>
            SavedSetting(name).GetByRole(AriaRole.Button, new() { Name = "New message" }).ClickAsync();

        /// <summary>
        /// Clicks Delete in the row for <paramref name="name"/>.
        /// </summary>
        public Task DeleteAsync(string name) =>
            SavedSetting(name).GetByRole(AriaRole.Button, new() { Name = "Delete" }).ClickAsync();
    }
}
