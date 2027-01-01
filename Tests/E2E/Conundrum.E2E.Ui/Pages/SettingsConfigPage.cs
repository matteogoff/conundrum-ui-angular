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

        public ILocator CipherTypes => _page.GetByRole(AriaRole.Group, new() { Name = "Cipher type" }).GetByRole(AriaRole.Button);

        /// <summary>
        /// Picks a cipher type for a new setting by the name on its card, and waits for that type's form. Without the
        /// wait, the next step can type into the form that is about to be replaced.
        /// </summary>
        public async Task ChooseCipherTypeAsync(string displayName)
        {
            var card = CipherTypes.Filter(new() { Has = _page.GetByText(displayName, new() { Exact = true }) });
            await card.ClickAsync();
            await Expect(card).ToHaveAttributeAsync("aria-pressed", "true");
            await Expect(Name).ToBeVisibleAsync();
        }

        public ILocator Name => _page.GetByLabel("Name", new() { Exact = true });

        public ILocator Summary => _page.GetByLabel("Summary", new() { Exact = true });

        /// <summary>
        /// Turns the Start wheels of a three-rotor Enigma, left to right, by typing a letter on each. Each wheel must
        /// show its letter before the next change: a change made before the form has redrawn starts from the setting as
        /// it was, and undoes the one before it.
        /// </summary>
        public async Task SetStartingPositionsAsync(string letters)
        {
            var slots = new[] { "Left rotor start", "Middle rotor start", "Right rotor start" };
            for (var i = 0; i < slots.Length; i++)
            {
                var wheel = _page.GetByRole(AriaRole.Spinbutton, new() { Name = slots[i], Exact = true });
                var letter = letters[i].ToString();
                await wheel.FocusAsync();
                await wheel.PressAsync(letter);
                await Expect(wheel).ToHaveAttributeAsync("aria-valuetext", letter.ToUpperInvariant());
            }
        }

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
        /// Picks an Enigma model by the name on its card. The cards are in a section that starts closed.
        /// </summary>
        public async Task ChooseModelAsync(string name)
        {
            await _page.Locator("enigma-configurator summary").Filter(new() { HasText = "Change model" }).ClickAsync();
            await _page.Locator("enigma-model-picker").GetByRole(AriaRole.Button).Filter(new() { HasText = name }).ClickAsync();
        }

        /// <summary>
        /// The list of Vigenère variants.
        /// </summary>
        public ILocator VigenereVariant => _page.Locator("vigenere-configurator").GetByLabel("Variant");

        /// <summary>
        /// Picks a Vigenère variant by its name, and waits for the setting's line to name it. Without the wait, the
        /// next change starts from the setting as it was, and puts the old variant back.
        /// </summary>
        public async Task ChooseVigenereVariantAsync(string name)
        {
            await VigenereVariant.SelectOptionAsync(name);

            // The line writes the variant by its id, which has no accent.
            await Expect(_page.Locator("vigenere-configurator p.mono")).ToContainTextAsync($"{name.Replace('è', 'e')} · Key");
        }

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
