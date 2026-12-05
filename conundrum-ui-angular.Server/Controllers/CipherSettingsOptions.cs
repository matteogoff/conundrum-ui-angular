using System.ComponentModel.DataAnnotations;

namespace conundrum_ui_angular.Server.Controllers
{
    /// <summary>
    /// Limits on stored cipher settings, bound from the <c>CipherSettings</c> configuration section.
    /// </summary>
    public class CipherSettingsOptions
    {
        /// <summary>
        /// The configuration section name.
        /// </summary>
        public const string SectionName = "CipherSettings";

        /// <summary>
        /// The most settings one user may store, including their copies of the presets.
        /// </summary>
        [Range(1, 10_000)]
        public int MaxPerUser { get; set; } = 50;
    }
}
