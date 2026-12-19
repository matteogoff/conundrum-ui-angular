namespace Conundrum.E2E.Shared
{
    /// <summary>
    /// Where the suites point. Both suites are black-box: they drive an already-running stack.
    /// </summary>
    public static class E2ESettings
    {
        /// <summary>
        /// The API origin (<c>CONUNDRUM_E2E_API_URL</c>); defaults to the server's http profile.
        /// </summary>
        public static string ApiBaseUrl => Read("CONUNDRUM_E2E_API_URL") ?? "http://localhost:5080";

        /// <summary>
        /// The UI origin (<c>CONUNDRUM_E2E_UI_URL</c>); defaults to the Angular host dev server, which serves
        /// HTTPS with the ASP.NET dev certificate.
        /// </summary>
        public static string UiBaseUrl => Read("CONUNDRUM_E2E_UI_URL") ?? "https://localhost:50700";

        /// <summary>
        /// Runs the browser with a visible window when <c>CONUNDRUM_E2E_HEADED</c> is <c>1</c> or <c>true</c>.
        /// </summary>
        public static bool Headed => Read("CONUNDRUM_E2E_HEADED") is "1" or "true";

        /// <summary>
        /// Signs the browser in as a test user, new for each scenario, when <c>CONUNDRUM_E2E_TEST_SIGN_IN</c> is
        /// <c>1</c> or <c>true</c>. The API must run in the <c>Testing</c> environment.
        /// </summary>
        public static bool TestSignIn => Read("CONUNDRUM_E2E_TEST_SIGN_IN") is "1" or "true";

        private static string? Read(string name)
        {
            var value = Environment.GetEnvironmentVariable(name);
            return string.IsNullOrWhiteSpace(value) ? null : value.TrimEnd('/');
        }
    }
}
