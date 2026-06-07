using System;
using Xunit;
using Conundrum.Model;
using conundrum_ui_angular.Server.Adapters;
using conundrum_ui_angular.Server.Factories;
using System.Runtime.CompilerServices;

namespace Conundrum.Server.Tests.Integration
{
    public class ConundrumDBAdapter_CipherSettings
    {
        [Fact]
        public async Task ConundrumDBAdapter_SaveCipherSettings()
        {

            IConundrumDBAdapter<EnigmaMachineSetting> target = ConundrumDbFactory.Create<EnigmaMachineSetting>();
            await target.InitializeAsync();

            EnigmaMachineSetting input = TestDataFactory.GetSingleRotorTestData();

            // Act
            EnigmaMachineSetting result = await target.CreateAsync(input);

            // Assert
            TestDataValidator.ValidateModels(input, result);
        }

        //[Fact]
        //public async Task ConundrumDBAdapter_SaveRotorsSettings()
        //{

        //    IConundrumDBAdapter<EnigmaMachineSetting> target = ConundrumDbFactory.Create<EnigmaMachineSetting>();
        //    await target.InitializeAsync();


        //    // ot
        //    Rotor result = await target.CreateCipherSettingsAsync(new Rotor()
        //    {
        //        Id = Guid.NewGuid(),
        //        nameof 
        //    });

        //    // Assert
        //    TestDataValidator.ValidateModels(input, result);
        //}
    }
}