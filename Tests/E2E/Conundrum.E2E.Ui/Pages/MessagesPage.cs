using Microsoft.Playwright;
using static Microsoft.Playwright.Assertions;

namespace Conundrum.E2E.Ui.Pages
{
    /// <summary>
    /// Page object for the Messages remote (<c>/encrypt-decrypt</c>).
    /// </summary>
    public sealed class MessagesPage
    {
        private readonly IPage _page;

        public MessagesPage(IPage page)
        {
            _page = page;
        }

        public ILocator Tabs => _page.GetByRole(AriaRole.Tab);

        /// <summary>
        /// The letters that came out of the machine, in groups of five.
        /// </summary>
        public ILocator TapeOutput => _page.Locator("app-tape .out");

        public ILocator PasteResult => _page.Locator("app-paste-panel pre");

        public ILocator StartAMessage => _page.GetByRole(AriaRole.Button, new() { Name = "Start a message" });

        public ILocator UndoClose => _page.Locator(".toast").GetByRole(AriaRole.Button, new() { Name = "Undo" });

        /// <summary>
        /// The tab of the message titled <paramref name="title"/>.
        /// </summary>
        public ILocator Tab(string title) => Tabs.Filter(new() { HasText = title });

        /// <summary>
        /// A wheel of the machine, by the name of its slot (e.g. "Right rotor").
        /// </summary>
        public ILocator Wheel(string slot) => _page.GetByRole(AriaRole.Spinbutton, new() { Name = $"{slot} position" });

        /// <summary>
        /// A choice of the Encrypt / Decrypt switch, which a machine has when it doesn't decode its own output.
        /// </summary>
        public ILocator Direction(string name) =>
            _page.GetByLabel("Direction").GetByRole(AriaRole.Button, new() { Name = name, Exact = true });

        /// <summary>
        /// Navigates to the page and waits for the federated remote to render.
        /// </summary>
        public async Task OpenAsync()
        {
            await _page.GotoAsync("/encrypt-decrypt");
            await Expect(_page.GetByRole(AriaRole.Heading, new() { Name = "Messages" })).ToBeVisibleAsync();
        }

        /// <summary>
        /// Starts a message from the saved setting <paramref name="setting"/>, and waits for its machine.
        /// </summary>
        public async Task StartAsync(string setting)
        {
            await _page.GetByRole(AriaRole.Button, new() { Name = "New message" }).ClickAsync();
            await _page.Locator("app-new-message").GetByRole(AriaRole.Button).Filter(new() { HasText = setting }).ClickAsync();
            await WaitForMachineAsync(setting);
        }

        /// <summary>
        /// Waits until the message titled <paramref name="title"/> is open and its machine takes keys. Letters typed
        /// before that are lost.
        /// </summary>
        public async Task WaitForMachineAsync(string title)
        {
            await Expect(Tab(title)).ToHaveAttributeAsync("aria-selected", "true");
            await Expect(_page.Locator("cipher-keyboard")).ToBeVisibleAsync();
        }

        /// <summary>
        /// Types on the physical keyboard.
        /// </summary>
        public Task TypeAsync(string letters) => _page.Keyboard.TypeAsync(letters);

        /// <summary>
        /// Clicks a key of the machine itself.
        /// </summary>
        public Task PressKeyAsync(string letter) =>
            _page.Locator("cipher-keyboard").GetByRole(AriaRole.Button, new() { Name = $"Key {letter}", Exact = true }).ClickAsync();

        public Task ClearAsync() => _page.GetByRole(AriaRole.Button, new() { Name = "Clear", Exact = true }).ClickAsync();

        /// <summary>
        /// Switches to Paste message and runs <paramref name="text"/> through the machine.
        /// </summary>
        public async Task EncodeAsync(string text)
        {
            await _page.GetByText("Paste message", new() { Exact = true }).ClickAsync();
            await _page.Locator("app-paste-panel textarea").FillAsync(text);
            await _page.GetByRole(AriaRole.Button, new() { Name = "Encode" }).ClickAsync();
        }

        public Task CloseAsync(string title) =>
            _page.GetByRole(AriaRole.Button, new() { Name = $"Close {title}" }).ClickAsync();
    }
}
