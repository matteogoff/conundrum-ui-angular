using System.Text.RegularExpressions;
using Conundrum.E2E.Shared.Api;
using Conundrum.E2E.Ui.Pages;
using Conundrum.E2E.Ui.Support;
using Microsoft.Playwright;
using Reqnroll;
using static Microsoft.Playwright.Assertions;

namespace Conundrum.E2E.Ui.StepDefinitions
{
    /// <summary>
    /// Steps for the Settings Config page. Readable names from the feature files go through
    /// <see cref="TestNames"/> so each scenario works on its own uniquely named settings.
    /// </summary>
    [Binding]
    public sealed class SettingsConfigSteps
    {
        private readonly IPage _page;
        private readonly SettingsConfigPage _settings;
        private readonly MessagesPage _messages;
        private readonly CipherSettingsApi _api;
        private readonly TestNames _names;

        public SettingsConfigSteps(IPage page, SettingsConfigPage settings, MessagesPage messages, CipherSettingsApi api, TestNames names)
        {
            _page = page;
            _settings = settings;
            _messages = messages;
            _api = api;
            _names = names;
        }

        // ---- Given ----

        [Given("a cipher setting named {string} exists")]
        public Task GivenASettingExists(string name) => GivenASettingWithSummaryExists(name, "Seeded by the E2E suite");

        [Given("a cipher setting named {string} with summary {string} exists")]
        public async Task GivenASettingWithSummaryExists(string name, string summary)
        {
            var response = await _api.CreateAsync(TestCipherSettings.EnigmaI(_names[name]) with { Summary = summary });
            Assert.Equal(201, response.Status);
        }

        [Given("I am on the Settings Config page")]
        [When("I open the Settings Config page")]
        public Task OpenTheSettingsConfigPage() => _settings.OpenAsync();

        // ---- When ----

        [When("I choose the cipher type {string}")]
        public Task WhenIChooseTheCipherType(string displayName) => _settings.ChooseCipherTypeAsync(displayName);

        [When("I choose the Enigma model {string}")]
        public Task WhenIChooseTheEnigmaModel(string name) => _settings.ChooseModelAsync(name);

        [When("I choose the Vigenère variant {string}")]
        public Task WhenIChooseTheVigenereVariant(string name) => _settings.VigenereVariant.SelectOptionAsync(name);

        [When("I enter the key {string}")]
        public Task WhenIEnterTheKey(string key) => _settings.VigenereKey.FillAsync(key);

        [When("I put rotor {string} in the {string} slot")]
        public Task WhenIPutARotorIn(string rotor, string slot) => _settings.PutRotorAsync(rotor, slot);

        [When("I type {string} in the Test panel")]
        public Task WhenITypeInTheTestPanel(string letters) => _settings.TestInput.FillAsync(letters);

        [When("I start a new message with {string}")]
        public async Task WhenIStartANewMessageWith(string name)
        {
            await _settings.NewMessageAsync(_names[name]);
            await _messages.WaitForMachineAsync(_names[name]);
        }

        [When("I fill in a new setting:")]
        public async Task WhenIFillInANewSetting(Table fields)
        {
            foreach (var row in fields.Rows)
            {
                var value = row["value"];
                if (row["field"] == "Starting positions")
                {
                    await _settings.SetStartingPositionsAsync(value);
                    continue;
                }

                var field = row["field"] switch
                {
                    "Name" => _settings.Name,
                    "Summary" => _settings.Summary,
                    "Plugboard pairs" => _settings.PlugboardPairs,
                    var other => throw new ArgumentException($"Unknown Settings Config field '{other}'.", nameof(fields)),
                };
                await field.FillAsync(row["field"] == "Name" ? _names[value] : value);
            }
        }

        [When("I fill in a new setting named {string} with plugboard pairs {string}")]
        public async Task WhenIFillInANewSettingWithPlugboard(string name, string plugboard)
        {
            await _settings.Name.FillAsync(_names[name]);
            await _settings.PlugboardPairs.FillAsync(plugboard);
        }

        [When("I enter the name {string}")]
        public Task WhenIEnterTheName(string name) => _settings.Name.FillAsync(_names[name]);

        [When("I save the setting")]
        public Task WhenISaveTheSetting() => _settings.SaveButton.ClickAsync();

        [When("I delete {string} from the saved settings")]
        public Task WhenIDelete(string name) => _settings.DeleteAsync(_names[name]);

        // ---- Then ----

        [Then("I see that {string} was saved")]
        public async Task ThenISeeThatItWasSaved(string name)
        {
            await Expect(_settings.Confirmation).ToHaveTextAsync($"Saved “{_names[name]}”.");
        }

        [Then("the Test panel shows {int} letters")]
        public Task ThenTheTestPanelShowsLetters(int count) =>
            Expect(_settings.TestOutput).ToHaveTextAsync(new Regex($"^[A-Z]{{{count}}}$"));

        [Then("the name field shows {string}")]
        public Task ThenTheNameFieldShows(string name) => Expect(_settings.Name).ToHaveValueAsync(_names[name]);

        [Then("a new message opens from {string}")]
        public async Task ThenANewMessageOpensFrom(string name)
        {
            await Expect(_page).ToHaveURLAsync(new Regex("/encrypt-decrypt$"));
            await Expect(_page.GetByText($"Active message: {_names[name]}")).ToBeVisibleAsync();
        }

        [Then("the name and summary fields are cleared")]
        public async Task ThenTheNameAndSummaryFieldsAreCleared()
        {
            await Expect(_settings.Name).ToBeEmptyAsync();
            await Expect(_settings.Summary).ToBeEmptyAsync();
        }

        [Then("the saved settings list shows {string} with summary {string}")]
        public async Task ThenTheListShows(string name, string summary)
        {
            var row = _settings.SavedSetting(_names[name]);
            await Expect(row).ToBeVisibleAsync();
            await Expect(row).ToContainTextAsync(summary);
        }

        [Then("the saved settings list describes {string} as {string}")]
        public Task ThenTheListDescribes(string name, string keySheet) =>
            Expect(_settings.SavedSetting(_names[name])).ToContainTextAsync(keySheet);

        [Then("the saved settings list no longer shows {string}")]
        public async Task ThenTheListNoLongerShows(string name)
        {
            await Expect(_settings.SavedSetting(_names[name])).ToHaveCountAsync(0);
        }

        [Then("{string} is stored with starting positions {string} and plugboard pairs {string}")]
        public async Task ThenItIsStoredWith(string name, string startingPositions, string plugboard)
        {
            var stored = await _api.FindByNameAsync(_names[name]);
            Assert.NotNull(stored);
            Assert.Equal(startingPositions, string.Concat(stored.Rotors.Select(r => r.StartingPosition)));
            Assert.Equal(plugboard, string.Join(' ', stored.Plugboard ?? new List<string>()));
        }

        [Then("no setting named {string} is stored")]
        public async Task ThenNoSettingIsStored(string name)
        {
            Assert.Null(await _api.FindByNameAsync(_names[name]));
        }

        [Then("the Save setting button is disabled")]
        public Task ThenSaveIsDisabled() => Expect(_settings.SaveButton).ToBeDisabledAsync();

        [Then("the Save setting button is enabled")]
        public Task ThenSaveIsEnabled() => Expect(_settings.SaveButton).ToBeEnabledAsync();

        [Then("I see the error {string}")]
        public Task ThenISeeTheError(string message) => Expect(_settings.Error).ToContainTextAsync(message);
    }
}
