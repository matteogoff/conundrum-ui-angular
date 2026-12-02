using System.Text.RegularExpressions;
using Microsoft.Playwright;
using Reqnroll;
using static Microsoft.Playwright.Assertions;

namespace Conundrum.E2E.Ui.StepDefinitions
{
    [Binding]
    public sealed class NavigationSteps
    {
        private readonly IPage _page;

        public NavigationSteps(IPage page)
        {
            _page = page;
        }

        [Given("I open the home page")]
        [When("I open the home page")]
        public async Task WhenIOpenTheHomePage()
        {
            await _page.GotoAsync("/");
        }

        [When("I follow the {string} link")]
        public async Task WhenIFollowTheLink(string name)
        {
            await _page.GetByRole(AriaRole.Link, new() { Name = name, Exact = true }).ClickAsync();
        }

        [Then("I am on the {string} page")]
        public async Task ThenIAmOnThePage(string path)
        {
            await Expect(_page).ToHaveURLAsync(new Regex($"{Regex.Escape(path)}$"));
        }

        [Then("I see the navigation links {string} and {string}")]
        public async Task ThenISeeTheNavigationLinks(string first, string second)
        {
            await Expect(_page.GetByRole(AriaRole.Link, new() { Name = first, Exact = true })).ToBeVisibleAsync();
            await Expect(_page.GetByRole(AriaRole.Link, new() { Name = second, Exact = true })).ToBeVisibleAsync();
        }
    }
}
