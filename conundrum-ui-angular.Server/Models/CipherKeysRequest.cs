using System.ComponentModel.DataAnnotations;

namespace conundrum_ui_angular.Server.Models
{
    /// <summary>
    /// The part of a <c>POST /api/v2/ciphers/{type}/keys</c> body that every cipher type shares. Each type adds its own
    /// machine state, e.g. <see cref="EnigmaKeysRequest"/>.
    /// </summary>
    /// <remarks>Give exactly one of <see cref="Setting"/> and <see cref="CipherSettingId"/>.</remarks>
    /// <typeparam name="TSetting">The type's wire setting.</typeparam>
    public abstract class CipherKeysRequest<TSetting>
        where TSetting : CipherSettingDto
    {
        /// <summary>
        /// The most keys in one request.
        /// </summary>
        public const int MaxInput = 500;

        /// <summary>
        /// The machine to type on, inline (for example an unsaved draft). It is validated like a setting being saved.
        /// </summary>
        public TSetting? Setting { get; set; }

        /// <summary>
        /// The stored setting to type on.
        /// </summary>
        public string? CipherSettingId { get; set; }

        /// <summary>
        /// With <see cref="CipherSettingId"/>: the revision the client has. If the setting has been saved since, the
        /// answer is 409 so the client can re-key. Omit to use whatever is stored.
        /// </summary>
        public int? Revision { get; set; }

        /// <summary>
        /// The keys to press, in order. Letters are upper-cased; the setting's bypass characters pass through without
        /// moving the machine.
        /// </summary>
        [Required(AllowEmptyStrings = true)]
        [MaxLength(MaxInput)]
        public string Input { get; set; } = string.Empty;
    }
}
