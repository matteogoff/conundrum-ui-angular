using System.Text.RegularExpressions;
using Conundrum.E2E.Ui.Pages;
using Conundrum.E2E.Ui.Support;
using Reqnroll;
using static Microsoft.Playwright.Assertions;

namespace Conundrum.E2E.Ui.StepDefinitions
{
    /// <summary>
    /// Steps for the Messages page. A message takes its title from the setting it starts from, so titles go through
    /// <see cref="TestNames"/> as well.
    /// </summary>
    [Binding]
    public sealed class MessagesSteps
    {
        private readonly MessagesPage _messages;
        private readonly TestNames _names;

        /// <summary>
        /// The last letters read from the tape, without the spaces between the groups.
        /// </summary>
        private string _enciphered = string.Empty;

        public MessagesSteps(MessagesPage messages, TestNames names)
        {
            _messages = messages;
            _names = names;
        }

        // ---- Given / When ----

        [Given("I am on the Messages page")]
        [When("I open the Messages page")]
        public Task OpenTheMessagesPage() => _messages.OpenAsync();

        [When("I start a message from {string}")]
        [When("I start another message from {string}")]
        public Task WhenIStartAMessageFrom(string name) => _messages.StartAsync(_names[name]);

        [When("I type {string} on the keyboard")]
        public Task WhenITypeOnTheKeyboard(string letters) => _messages.TypeAsync(letters);

        [When("I type the enciphered letters on the keyboard")]
        public Task WhenITypeTheEncipheredLetters() => _messages.TypeAsync(_enciphered);

        [When("I press the on-screen key {string}")]
        public Task WhenIPressTheKey(string letter) => _messages.PressKeyAsync(letter);

        [When("I clear the message")]
        public Task WhenIClearTheMessage() => _messages.ClearAsync();

        [When("I switch the machine to {string}")]
        public Task WhenISwitchTheMachineTo(string direction) => _messages.Direction(direction).ClickAsync();

        [When("I turn the {string} up one letter")]
        public Task WhenITurnTheWheel(string slot) => _messages.Wheel(slot).PressAsync("ArrowUp");

        [When("I paste {string} and encode it")]
        public Task WhenIPasteAndEncode(string text) => _messages.EncodeAsync(text);

        [When("I choose the message {string}")]
        public Task WhenIChooseTheMessage(string title) => _messages.Tab(_names[title]).ClickAsync();

        [When("I close the message {string}")]
        public Task WhenICloseTheMessage(string title) => _messages.CloseAsync(_names[title]);

        [When("I undo closing the message")]
        public Task WhenIUndoClosing() => _messages.UndoClose.ClickAsync();

        // ---- Then ----

        [Then("the tape shows {int} enciphered letters")]
        public async Task ThenTheTapeShowsLetters(int count)
        {
            await Expect(_messages.TapeOutput).ToHaveTextAsync(Letters(count));
            _enciphered = (await _messages.TapeOutput.InnerTextAsync()).Replace(" ", string.Empty);
        }

        [Then("the tape reads {string}")]
        public Task ThenTheTapeReads(string text) => Expect(_messages.TapeOutput).ToHaveTextAsync(text);

        [Then("the tape is empty")]
        public Task ThenTheTapeIsEmpty() => Expect(_messages.TapeOutput).ToBeEmptyAsync();

        [Then("the pasted message is enciphered to {int} letters")]
        public Task ThenThePastedMessageIsEnciphered(int count) =>
            Expect(_messages.PasteResult).ToHaveTextAsync(Letters(count));

        [Then("the {string} shows {string}")]
        public Task ThenTheWheelShows(string slot, string letter) =>
            Expect(_messages.Wheel(slot)).ToHaveAttributeAsync("aria-valuetext", letter);

        [Then("the {string} is locked")]
        public Task ThenTheWheelIsLocked(string slot) => Expect(_messages.Wheel(slot)).ToBeDisabledAsync();

        [Then("the {string} is not locked")]
        public Task ThenTheWheelIsNotLocked(string slot) => Expect(_messages.Wheel(slot)).ToBeEnabledAsync();

        [Then("the message tabs are {string} and {string}")]
        public async Task ThenTheMessageTabsAre(string first, string second)
        {
            await Expect(_messages.Tabs).ToHaveCountAsync(2);
            await Expect(_messages.Tabs.Nth(0)).ToContainTextAsync(_names[first]);
            await Expect(_messages.Tabs.Nth(1)).ToContainTextAsync(_names[second]);
        }

        [Then("no messages are open")]
        public async Task ThenNoMessagesAreOpen()
        {
            await Expect(_messages.StartAMessage).ToBeVisibleAsync();
            await Expect(_messages.Tabs).ToHaveCountAsync(0);
        }

        /// <summary>
        /// <paramref name="count"/> letters in groups of five.
        /// </summary>
        private static Regex Letters(int count) =>
            new($"^{string.Join(' ', Enumerable.Repeat('x', count).Chunk(5).Select(group => $"[A-Z]{{{group.Length}}}"))}$");
    }
}
