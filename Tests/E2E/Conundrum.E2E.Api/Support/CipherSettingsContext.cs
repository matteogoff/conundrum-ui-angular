using Conundrum.E2E.Shared.Api;
using Microsoft.Playwright;

namespace Conundrum.E2E.Api.Support
{
    /// <summary>
    /// Per-scenario state shared between step classes (Reqnroll context injection).
    /// </summary>
    public sealed class CipherSettingsContext
    {
        /// <summary>
        /// The setting the next create/update sends.
        /// </summary>
        public CipherSetting Draft { get; set; } = null!;

        /// <summary>
        /// The setting as the API returned it after creation.
        /// </summary>
        public CipherSetting? Created { get; set; }

        /// <summary>
        /// The most recent API response.
        /// </summary>
        public IAPIResponse? Response { get; set; }

        /// <summary>
        /// The id of <see cref="Created"/>; fails the step if nothing has been created yet.
        /// </summary>
        public string CreatedId => Created?.Id ?? throw new InvalidOperationException("No cipher setting has been created in this scenario.");

        /// <summary>
        /// <see cref="Response"/>; fails the step if no request has been sent yet.
        /// </summary>
        public IAPIResponse LastResponse => Response ?? throw new InvalidOperationException("No request has been sent in this scenario.");
    }
}
