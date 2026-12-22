using Conundrum.Model;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using MongoDB.Bson.Serialization.Conventions;
using MongoDB.Bson.Serialization.IdGenerators;
using MongoDB.Bson.Serialization.Serializers;

namespace conundrum_ui_angular.Server.Persistence
{
    /// <summary>
    /// Registers the BSON mappings for the <c>Conundrum.Model</c> types, keeping MongoDB concerns out of Core.
    /// </summary>
    /// <remarks>
    /// Documents in the <c>Ciphers</c> collection are polymorphic: <c>_t</c> holds the class hierarchy
    /// (e.g. <c>["CipherSetting", "Enigma"]</c>), <c>_id</c> is an ObjectId exposed as a string <see cref="CipherSetting.Id"/>,
    /// element names are camelCase, and <see cref="char"/> values are stored as strings.
    /// </remarks>
    public static class MongoMappings
    {
        private static int _registered;

        /// <summary>
        /// Registers the conventions, serializers and class maps. Safe to call more than once.
        /// </summary>
        public static void Register()
        {
            if (Interlocked.Exchange(ref _registered, 1) == 1)
            {
                return;
            }

            // Conventions must be registered before the class maps they apply to are built.
            ConventionRegistry.Register(
                "conundrum",
                new ConventionPack { new CamelCaseElementNameConvention(), new IgnoreExtraElementsConvention(true) },
                type => type.Namespace == typeof(CipherSetting).Namespace);

            BsonSerializer.TryRegisterSerializer(typeof(char), new CharSerializer(BsonType.String));

            BsonClassMap.TryRegisterClassMap<CipherSetting>(cm =>
            {
                cm.AutoMap();
                cm.SetIsRootClass(true);
                cm.MapIdMember(c => c.Id)
                    .SetIdGenerator(StringObjectIdGenerator.Instance)
                    .SetSerializer(new StringSerializer(BsonType.ObjectId));
                cm.UnmapMember(c => c.CollectionName);
            });

            BsonClassMap.TryRegisterClassMap<EnigmaMachineSetting>(cm =>
            {
                cm.AutoMap();
                cm.SetDiscriminator(EnigmaMachineSetting.MachineType);
            });

            BsonClassMap.TryRegisterClassMap<CaesarMachineSetting>(cm =>
            {
                cm.AutoMap();
                cm.SetDiscriminator(CaesarMachineSetting.MachineType);
            });

            BsonClassMap.TryRegisterClassMap<VigenereMachineSetting>(cm =>
            {
                cm.AutoMap();
                cm.SetDiscriminator(VigenereMachineSetting.MachineType);
            });

            // A user's _id is their identity-provider object id (a GUID string), not an ObjectId, so the
            // unique _id doubles as the guard against copying presets twice.
            BsonClassMap.TryRegisterClassMap<User>(cm =>
            {
                cm.AutoMap();
                cm.MapIdMember(u => u.Id);
                cm.MapMember(u => u.PresetsCopiedAt)
                    .SetSerializer(new NullableSerializer<DateTimeOffset>(new DateTimeOffsetSerializer(BsonType.DateTime)));
                cm.UnmapMember(u => u.CollectionName);
            });

            BsonClassMap.TryRegisterClassMap<PlugBoardSetting>(cm =>
            {
                cm.MapProperty(p => p.Pairs);
            });
        }
    }
}
