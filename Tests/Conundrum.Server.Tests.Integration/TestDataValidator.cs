using Microsoft.Azure.Cosmos.Serialization.HybridRow;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using Conundrum.Model;

namespace Conundrum.Server.Tests.Integration
{
    public static class TestDataValidator
    {

        public static void ValidateModels(EnigmaMachineSetting setting1, EnigmaMachineSetting setting2)
        {
            Assert.Equal(setting1.Name, setting2.Name);
            Assert.Equal(setting1.Date, setting2.Date);
            Assert.Equal(setting1.Type, setting2.Type);
            Assert.Equal(setting1.BypassCharacters, setting2.BypassCharacters);
            Assert.Equal(setting1.Summary, setting2.Summary);

            Assert.NotNull(setting2.Rotors);
            Assert.Equal(setting1.Rotors.Count, setting2.Rotors.Count);
            for (int i = 0; i < setting1.Rotors.Count; i++)
            {
                Assert.Equal(setting1.Rotors[i].Name, setting2.Rotors[i].Name);
                Assert.Equal(setting1.Rotors[i].StartingPosition, setting2.Rotors[i].StartingPosition);
                Assert.Equal(setting1.Rotors[i].Position, setting2.Rotors[i].Position);
                Assert.Equal(setting1.Rotors[i].RingSetting, setting2.Rotors[i].RingSetting);
                Assert.Equal(setting1.Rotors[i].Map, setting2.Rotors[i].Map);
                Assert.Equal(setting1.Rotors[i].Notches, setting2.Rotors[i].Notches);
            }

            Assert.NotNull(setting2.Reflector);
            Assert.Equal(setting1.Reflector.Name, setting2.Reflector.Name);
            Assert.Equal(setting1.Reflector.Map, setting2.Reflector.Map);

            Assert.NotNull(setting2.Plugboard);
            Assert.Equal(setting1.Plugboard.Count, setting2.Plugboard.Count);
            foreach (var kvp in setting1.Plugboard)
            {
                Assert.True(setting2.Plugboard.ContainsKey(kvp.Key));
                Assert.Equal(kvp.Value, setting2.Plugboard[kvp.Key]);
            }
        }
    }
}
