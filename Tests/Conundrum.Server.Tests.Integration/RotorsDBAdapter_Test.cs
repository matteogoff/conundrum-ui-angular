using System;
using Xunit;
using Conundrum.Model;
using conundrum_ui_angular.Server.Adapters;
using conundrum_ui_angular.Server.Factories;
using System.Runtime.CompilerServices;

namespace Conundrum.Server.Tests.Integration
{
    public class RotorsDBAdapter_Test
    {
        [Fact]
        public async Task RotorDBAdapter_Save()
        {
            IConundrumDBAdapter<Rotor> target = ConundrumDbFactory.Create<Rotor>();
            await target.InitializeAsync();

            Rotor input = new Rotor
            {
                Map = "EKMFLGDQVZNTOWYHXUSPAIBRCJ",
                Name = "testA",
                Notches = "A"
            };

            // Act
            Rotor writeResult = await target.CreateAsync(input);

            // Assert
            Assert.NotNull(writeResult);

            // Wait for 50ms
            await Task.Delay(50);

            //Act
            Rotor? readResult = await target.ReadAsync(writeResult.Id.ToString());

            // Assert
            Assert.NotNull(readResult);
            Assert.Equal(input.Id, readResult.Id);
            Assert.Equal(input.Name, readResult.Name);
            Assert.Equal(input.Map, readResult.Map);
            Assert.Equal(input.Notches, readResult.Notches);
        }

        [Fact]
        public async Task RotorDBAdapter_Read_ReturnsNull_WhenNotFound()
        {
            IConundrumDBAdapter<Rotor> target = ConundrumDbFactory.Create<Rotor>();
            await target.InitializeAsync();

            // Use a random Guid that is unlikely to exist
            string nonExistentId = Guid.NewGuid().ToString();

            // Act
            Rotor? result = await target.ReadAsync(nonExistentId);

            // Assert
            Assert.Null(result);
        }
    }
}