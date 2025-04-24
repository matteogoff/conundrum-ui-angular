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
    public class EncryptController : ControllerBase
    {
        private readonly ILogger<EncryptController> _logger;
        private readonly ICipherMachine _cipher;

        public EncryptController(ILogger<EncryptController> logger)
        {
            _logger = logger;
            _cipher = EnigmaMachineFactory.Create(EnigmaPreset.OneRotor); // Using the factory to create the instance
        }

        [HttpPut(Name = "message")]
        public EncodeResponse EncodeMessage(EncodeRequest request)
        {
            var encodedMessage = new string(request.Message.Select(c => this._cipher.Encode(c)).ToArray());
            return new EncodeResponse();
        }

        [HttpPost(Name = "character")]
        public char EncodeCharacter(char input)
        {
            _logger.LogTrace($"Encoding {input} character");
            char result = _cipher.Encode(input);
            _logger.LogTrace($"Encoded {input} character as {result}");
            return result;
        }
    }
}
