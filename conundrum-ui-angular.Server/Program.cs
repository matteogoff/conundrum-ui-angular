using Azure.Identity;
using conundrum_ui_angular.Server.Persistence;
using Microsoft.Extensions.Options;
using MongoDB.Driver;

var builder = WebApplication.CreateBuilder(args);

// Key Vault is optional so the API (and its tests) can run without Azure; the run profiles set VaultUri.
var vaultUri = builder.Configuration["VaultUri"];
if (!string.IsNullOrWhiteSpace(vaultUri))
{
    try
    {
        builder.Configuration.AddAzureKeyVault(new Uri(vaultUri), new DefaultAzureCredential());
    }
    catch (AuthenticationFailedException ex) when (builder.Environment.IsDevelopment())
    {
        // Expired or missing developer credentials (e.g. Visual Studio's token inside the dev container)
        // shouldn't block local work: fall back to user secrets / env vars. Production still fails fast.
        Console.Error.WriteLine(
            $"warning: Key Vault '{vaultUri}' skipped — Azure sign-in failed ({ex.GetType().Name}). " +
            "Using appsettings, user secrets and environment variables only. " +
            "Re-authenticate (Visual Studio: Tools > Options > Azure Service Authentication, or `az login`) to load Key Vault.");
    }
}

// Add services to the container.

builder.Services.AddControllers();
builder.Services.AddProblemDetails();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new Microsoft.OpenApi.Models.OpenApiInfo
    {
        Title = "Conundrum API",
        Version = "v1"
    });
});
builder.Services.AddApplicationInsightsTelemetry();

// Document store: MongoDB locally, Azure Cosmos DB for MongoDB in Azure.
MongoMappings.Register();
builder.Services.AddOptions<MongoOptions>()
    .Bind(builder.Configuration.GetSection(MongoOptions.SectionName))
    .Configure<IConfiguration>((options, configuration) =>
    {
        options.ConnectionString ??= configuration.GetConnectionString("ConundrumDBConnection");
        options.DatabaseName ??= configuration.GetConnectionString("ConundrumDBName") ?? "conundrum";
    })
    .ValidateDataAnnotations()
    .ValidateOnStart();
builder.Services.AddSingleton<IMongoClient>(sp =>
    new MongoClient(sp.GetRequiredService<IOptions<MongoOptions>>().Value.ConnectionString));
builder.Services.AddSingleton(sp =>
    sp.GetRequiredService<IMongoClient>().GetDatabase(sp.GetRequiredService<IOptions<MongoOptions>>().Value.DatabaseName));
builder.Services.AddSingleton<ICipherSettingsRepository, MongoCipherSettingsRepository>();
builder.Services.AddHostedService<CipherSettingsInitializer>();

var app = builder.Build();

app.UseExceptionHandler();
app.UseDefaultFiles();
app.UseStaticFiles();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseAuthorization();

app.MapControllers();

app.MapFallbackToFile("/index.html");

app.Run();

/// <summary>
/// Exposed so integration tests can host the app with <c>WebApplicationFactory&lt;Program&gt;</c>.
/// </summary>
public partial class Program { }
