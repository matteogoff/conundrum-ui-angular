using System.Text.Json;
using System.Text.RegularExpressions;
using Conundrum.E2E.Api.Support;
using Conundrum.E2E.Shared.Api;
using Reqnroll;

namespace Conundrum.E2E.Api.StepDefinitions
{
    [Binding]
    public sealed class CipherSettingsSteps
    {
        private readonly CipherSettingsApi _api;
        private readonly CipherSettingsContext _context;

        public CipherSettingsSteps(CipherSettingsApi api, CipherSettingsContext context)
        {
            _api = api;
            _context = context;
        }

        // ---- Given ----

        [Given("a valid three-rotor Enigma cipher setting named {string}")]
        public void GivenAValidEnigmaSetting(string name)
        {
            _context.Draft = TestCipherSettings.EnigmaI(TestCipherSettings.UniqueName(name));
        }

        [Given(@"^the draft cipher setting has (.+)$")]
        public void GivenTheDraftHasAProblem(string problem)
        {
            // A Custom machine carries its own wirings, so these problems reach the wiring rules rather than the
            // catalog's (which would reject an unknown reflector or the wrong rotor count first).
            var draft = _context.Draft with { Model = "Custom" };
            var firstRotor = draft.Rotors[0];
            _context.Draft = problem switch
            {
                "no name" => draft with { Name = "" },
                "no rotors" => draft with { Rotors = new List<RotorSetting>() },
                "a rotor starting position of \"AB\"" => draft with { Rotors = Replace(draft.Rotors, 0, firstRotor with { StartingPosition = "AB" }) },
                "a rotor map with a repeated letter" => draft with { Rotors = Replace(draft.Rotors, 0, firstRotor with { Map = "A" + firstRotor.Map[1..].Replace('A', 'B') }) },
                "a reflector that maps a letter to itself" => draft with { Reflector = new ReflectorSetting("ABCDEFGHIJKLMNOPQRSTUVWXYZ", "Identity") },
                "a plugboard pair that reuses a letter" => draft with { Plugboard = new List<string> { "AB", "BC" } },
                _ => throw new ArgumentException($"Unknown cipher setting problem '{problem}'. Add it to {nameof(GivenTheDraftHasAProblem)}.", nameof(problem)),
            };
        }

        [Given("the cipher setting has been created")]
        public async Task GivenTheCipherSettingHasBeenCreated()
        {
            await WhenICreateTheCipherSetting();
            ThenTheResponseStatusIs(201);
        }

        // ---- When ----

        [When("I create the cipher setting")]
        public async Task WhenICreateTheCipherSetting()
        {
            _context.Response = await _api.CreateAsync(_context.Draft);
            if (_context.Response.Status == 201)
            {
                _context.Created = await CipherSettingsApi.ReadAsync<CipherSetting>(_context.Response);
            }
        }

        [When("I get the cipher setting")]
        public async Task WhenIGetTheCipherSetting()
        {
            _context.Response = await _api.GetAsync(_context.CreatedId);
        }

        [When("I list the cipher settings")]
        public async Task WhenIListTheCipherSettings()
        {
            _context.Response = await _api.ListAsync();
        }

        [When("I update the cipher setting with name {string} and summary {string}")]
        public async Task WhenIUpdateNameAndSummary(string name, string summary)
        {
            _context.Draft = _context.Created! with { Name = TestCipherSettings.UniqueName(name), Summary = summary };
            _context.Response = await _api.UpdateAsync(_context.CreatedId, _context.Draft);
        }

        [When("I update the cipher setting with body id {string}")]
        public async Task WhenIUpdateWithBodyId(string bodyId)
        {
            _context.Response = await _api.UpdateAsync(_context.CreatedId, _context.Created! with { Id = bodyId });
        }

        [When("I delete the cipher setting")]
        public async Task WhenIDeleteTheCipherSetting()
        {
            _context.Response = await _api.DeleteAsync(_context.CreatedId);
        }

        [When("I {word} the cipher setting with id {string}")]
        public async Task WhenIActOnTheCipherSettingWithId(string action, string id)
        {
            _context.Response = action switch
            {
                "get" => await _api.GetAsync(id),
                "update" => await _api.UpdateAsync(id, _context.Draft),
                "delete" => await _api.DeleteAsync(id),
                _ => throw new ArgumentException($"Unknown action '{action}'; expected get, update or delete.", nameof(action)),
            };
        }

        // ---- Then ----

        [Then("the response status is {int}")]
        public void ThenTheResponseStatusIs(int expected)
        {
            var response = _context.LastResponse;
            if (response.Status != expected)
            {
                var body = response.TextAsync().GetAwaiter().GetResult();
                Assert.Fail($"Expected HTTP {expected} from {response.Url} but got {response.Status}: {body}");
            }
        }

        [Then("the created cipher setting has a new id")]
        public void ThenTheCreatedCipherSettingHasANewId()
        {
            Assert.Matches(new Regex("^[0-9a-f]{24}$"), _context.CreatedId);
        }

        [Then("the Location header points at the created cipher setting")]
        public void ThenTheLocationHeaderPointsAtTheCreatedCipherSetting()
        {
            Assert.True(_context.LastResponse.Headers.TryGetValue("location", out var location), "The response has no Location header.");
            Assert.EndsWith($"/api/CipherSettings/{_context.CreatedId}", location, StringComparison.OrdinalIgnoreCase);
        }

        [Then("the created cipher setting matches the draft")]
        public void ThenTheCreatedCipherSettingMatchesTheDraft()
        {
            AssertSameSetting(_context.Draft, _context.Created! with { Id = null });
        }

        [Then("the returned cipher setting matches the created cipher setting")]
        public async Task ThenTheReturnedCipherSettingMatchesTheCreatedCipherSetting()
        {
            AssertSameSetting(_context.Created!, await CipherSettingsApi.ReadAsync<CipherSetting>(_context.LastResponse));
        }

        [Then("the list contains the created cipher setting")]
        public async Task ThenTheListContainsTheCreatedCipherSetting()
        {
            var list = await CipherSettingsApi.ReadAsync<List<CipherSetting>>(_context.LastResponse);
            var listed = Assert.Single(list, s => s.Id == _context.CreatedId);
            AssertSameSetting(_context.Created!, listed);
        }

        [Then("the returned cipher setting matches the update")]
        public async Task ThenTheReturnedCipherSettingMatchesTheUpdate()
        {
            AssertSameSetting(_context.Draft, await CipherSettingsApi.ReadAsync<CipherSetting>(_context.LastResponse));
        }

        [Then("getting the cipher setting returns the update")]
        public async Task ThenGettingTheCipherSettingReturnsTheUpdate()
        {
            await WhenIGetTheCipherSetting();
            ThenTheResponseStatusIs(200);
            await ThenTheReturnedCipherSettingMatchesTheUpdate();
        }

        [Then("the cipher setting no longer exists")]
        public async Task ThenTheCipherSettingNoLongerExists()
        {
            await WhenIGetTheCipherSetting();
            ThenTheResponseStatusIs(404);
        }

        [Then("the response is a validation problem mentioning {string}")]
        public async Task ThenTheResponseIsAValidationProblemMentioning(string expected)
        {
            var response = _context.LastResponse;
            Assert.StartsWith("application/problem+json", response.Headers["content-type"]);

            using var problem = JsonDocument.Parse(await response.TextAsync());
            var messages = problem.RootElement.GetProperty("errors").EnumerateObject()
                .SelectMany(field => field.Value.EnumerateArray().Select(message => message.GetString()!))
                .ToList();
            Assert.True(
                messages.Any(message => message.Contains(expected, StringComparison.Ordinal)),
                $"No validation error mentions '{expected}'. Errors: {string.Join(" | ", messages)}");
        }

        // Records holding lists don't compare by value, so compare the wire representation instead.
        // The server assigns the revision, so it isn't part of the comparison.
        private static void AssertSameSetting(CipherSetting expected, CipherSetting actual)
        {
            Assert.Equal(
                JsonSerializer.Serialize(expected with { Revision = null }, CipherSettingsApi.Json),
                JsonSerializer.Serialize(actual with { Revision = null }, CipherSettingsApi.Json));
        }

        private static List<RotorSetting> Replace(List<RotorSetting> rotors, int index, RotorSetting rotor)
        {
            var copy = new List<RotorSetting>(rotors);
            copy[index] = rotor;
            return copy;
        }
    }
}
