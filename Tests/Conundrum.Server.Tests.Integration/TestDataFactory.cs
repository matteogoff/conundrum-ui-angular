using Conundrum.Model;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Conundrum.Server.Tests.Integration
{
    internal class TestDataFactory
    {

        public static EnigmaMachineSetting GetSingleRotorTestData()
        {

            // Arrange
            var input = new EnigmaMachineSetting()
            {
                Name = "test",
                Date = DateOnly.FromDateTime(DateTime.Today),
                Type = "Enigma",
                BypassCharacters = " ".ToList(),
                Summary = "Test summary",
                Rotors = new List<RotorSetting>
                {
                    new RotorSetting
                    {
                        Name = "I",
                        StartingPosition = 'A',
                        Position = 0,
                        RingSetting = 1,
                        Map = "EKMFLGDQVZNTOWYHXUSPAIBRCJ",
                        Notches = "Q"
                    }
                },
                Reflector = new ReflectorSetting
                {
                    Name = "B",
                    Map = "YRUHQSLDPXNGOKMIEBFZCWVJAT"
                },
                Plugboard = new PlugBoardSetting(new Dictionary<char, char>
                {
                    { 'A', 'B' },
                    { 'C', 'D' }
                })
            };
            return input;
        }
    }
}
