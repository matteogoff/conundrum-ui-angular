using System;
using Xunit;
using Conundrum.Model;
using conundrum_ui_angular.Server.Adapters;
using conundrum_ui_angular.Server.Factories;
using Microsoft.EntityFrameworkCore.Metadata.Conventions;
using System.Runtime.CompilerServices;

namespace Conundrum.Server.Tests.Integration
{
    public class ConundrumDBAdapter_CipherSettings
    {
        [Fact]
        public async Task ConundrumDBAdapter_SaveCipherSettings()
        {
            //Arrange 
            EnigmaMachineSetting input = new EnigmaMachineSetting() 
            { 
                Name = "test",
                Date = DateOnly.FromDateTime(DateTime.Today)
            };


            IConundrumDBAdapter target = ConundrumDbFactory.Create();

            await target.InitializeAsync();

            EnigmaMachineSetting result = await target.CreateCipherSettingsAsync(input);

            Assert.Equal(input, result);
        }
    }
}