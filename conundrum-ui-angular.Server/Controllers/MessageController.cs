using conundrum_ui_angular.Server.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics.CodeAnalysis;
using System.Xml.Linq;
using conundrum_ui_angular.Server.Factories;
using Conundrum.Crypto;
using Conundrum.Enigma;

namespace conundrum_ui_angular.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class MessageController : ControllerBase
    {
        private readonly ILogger<MessageController> _logger;
        private readonly ICipherMachine _cipher;

        public MessageController(ILogger<MessageController> logger)
        {
            _logger = logger;
            _cipher = EnigmaMachineFactory.Create(EnigmaPreset.OneRotor); // Using the factory to create the instance
        }

        [HttpPost(Name = "message")]
        public string Encode(string message, [FromQuery] System.Guid? id = null)
        { 
            string result = new string(message.Select(c => _cipher.Encode(c)).ToArray());
            _logger.LogTrace($"Encoded {message} message as {result}");
            return result;
        }

        [HttpPut(Name = "character")]
        public char EncodeCharacter(char character, [FromQuery] System.Guid? id = null)
        {
            _logger.LogTrace($"Encoding {character} character");

            char result = _cipher.Encode(character);
            _logger.LogTrace($"Encoded {character} character as {result}");
            return result;
        }
    }
}
