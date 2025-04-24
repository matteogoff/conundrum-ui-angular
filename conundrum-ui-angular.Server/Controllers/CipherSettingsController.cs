using conundrum_ui_angular.Server.Models;
using Microsoft.AspNetCore.Mvc;

namespace conundrum_ui_angular.Server.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class CipherSettingsController : ControllerBase
    {

        private readonly ILogger<CipherSettingsController> _logger;

        public CipherSettingsController(ILogger<CipherSettingsController> logger)
        {
            _logger = logger;
        }

        [HttpGet(Name = "cipher/settings")]
        public IEnumerable<CipherSettings> Get()
        {
            return Enumerable.Range(1, 5).Select(index => new CipherSettings
            {
                Date = DateOnly.FromDateTime(DateTime.Now.AddDays(index)),
                Name = $"Cipher {index}",
                Reflector = new ReflectorSetting
                {
                    Map = "YRUHQSLDPXNGOKMIEBFZCWVJAT",
                    Name = "Reflector I"
                },
                Rotors = new List<RotorSetting>
                {
                    new RotorSetting
                    {
                        Map = "EKMFLGDQVZNTOWYHXUSPAIBRCJ",
                        Name = "Rotor I",
                        Notches = "Q"
                    },
                    new RotorSetting
                    {
                        Map = "AJDKSIRUXBLHWTMCQGZNPYFVOE",
                        Name = "Rotor II",
                        Notches = "E"
                    },
                    new RotorSetting
                    {
                        Map = "BDFHJLCPRTXVZNYEIWGAKMUSQO",
                        Name = "Rotor III",
                        Notches = "V"
                    }
                },
                Plugboard = new PlugBoardSetting
                {
                   { 'A', 'V' },
                   { 'J', 'K' },
                   { 'E', 'Z' }
                }
            })
            .ToArray();
        }
    }
}
