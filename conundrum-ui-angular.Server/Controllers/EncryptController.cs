using conundrum_ui_angular.Server.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System.Diagnostics.CodeAnalysis;
using System.Xml.Linq;
using conundrum_ui_angular.Server.Factories;
using Conundrum.Crypto;
using Conundrum.Enigma;
using Conundrum.Model;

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

        [HttpPost(Name = "encode")]
        public EncodeResponse EncodeCharacter(EncodeRequest request)
        {
            if (request == null)
            {
                _logger.LogError("EncodeRequest is null");
                throw new Exception("EncodeRequest is null");
            }
            _logger.LogTrace($"Encoding {request.Input} character");
            EncodeResponse result = new EncodeResponse
            {
                Input = request.Input,
                Output = new string(request.Input.Select(c => _cipher.Encode(c)).ToArray()),
                Positions = _cipher.GetPositions()
            };
            _logger.LogTrace($"Encoded {result.Input} character as {result.Output}");
            return result;
        }
    }
}
