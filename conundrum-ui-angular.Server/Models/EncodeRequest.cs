using System.ComponentModel.DataAnnotations;

namespace conundrum_ui_angular.Server.Models
{
    public class EncodeRequest
    {
        /// <summary>
        /// The message to be encoded. Letters are upper-cased before encoding.
        /// </summary>
        [Required(AllowEmptyStrings = true)]
        [MaxLength(10_000)]
        public string Input { get; set; } = string.Empty;

        /// <summary>
        /// The stored cipher setting to encode with; when omitted the one-rotor preset is used.
        /// </summary>
        public string? CipherSettingId { get; set; }
    }
}
