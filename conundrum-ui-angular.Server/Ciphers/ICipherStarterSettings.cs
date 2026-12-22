using Conundrum.Model;

namespace conundrum_ui_angular.Server.Ciphers
{
    /// <summary>
    /// Supplies one cipher type's starter settings: the templates that every new user gets a copy of. It is a keyed
    /// service under the type's discriminator, like the type's other services, and a type that registers none simply
    /// has no starters.
    /// </summary>
    public interface ICipherStarterSettings
    {
        /// <summary>
        /// Builds new copies of the starter settings, in the current shape and with no owner. Each is a setting of
        /// the type this is registered under.
        /// </summary>
        IReadOnlyList<CipherSetting> Create();

        /// <summary>
        /// Whether a stored template of this type is in a shape that new users shouldn't be given, so that the
        /// templates are replaced.
        /// </summary>
        /// <param name="template">A stored template of the type this is registered under.</param>
        bool IsOutdated(CipherSetting template) => false;
    }
}
