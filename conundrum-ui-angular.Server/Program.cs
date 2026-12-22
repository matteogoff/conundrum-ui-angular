using Azure.Identity;
using conundrum_ui_angular.Server.Authentication;
using conundrum_ui_angular.Server.Ciphers;
using conundrum_ui_angular.Server.Ciphers.Caesar;
using conundrum_ui_angular.Server.Ciphers.Enigma;
using conundrum_ui_angular.Server.Ciphers.Vigenere;
using conundrum_ui_angular.Server.Controllers;
using conundrum_ui_angular.Server.Persistence;
using conundrum_ui_angular.Server.Users;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Microsoft.Identity.Web;
using MongoDB.Driver;

var builder = WebApplication.CreateBuilder(args);

// Key Vault is optional so the API (and its tests) can run without Azure; a deployed site sets VaultUri.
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

builder.Services.AddControllers(options => options.Filters.Add<UserProvisioningFilter>());
builder.Services.AddProblemDetails();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new Microsoft.OpenApi.OpenApiInfo
    {
        Title = "Conundrum API",
        Version = "v1"
    });
});
builder.Services.AddApplicationInsightsTelemetry();

// Sign-in: Entra ID access tokens (work, school and personal Microsoft accounts). The Testing environment swaps in
// a header-based scheme so integration and API E2E tests can act as any user without real tokens.
if (builder.Environment.IsEnvironment(TestAuthHandler.EnvironmentName))
{
    builder.Services.AddAuthentication(TestAuthHandler.SchemeName)
        .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(TestAuthHandler.SchemeName, null);
}
else
{
    var azureAd = builder.Configuration.GetSection("AzureAd");
    if (string.IsNullOrWhiteSpace(azureAd["ClientId"]))
    {
        // Fail at startup, like a missing connection string, rather than with a 500 on every API call.
        throw new InvalidOperationException(
            "AzureAd:ClientId is required: set it to the Conundrum API's Entra app registration (client) id " +
            "(appsettings, user secrets, env var AzureAd__ClientId, or Key Vault secret AzureAd--ClientId).");
    }
    builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        .AddMicrosoftIdentityWebApi(azureAd);
}
// Every API call needs a signed-in user with an object id, which keys their settings.
builder.Services.AddAuthorization(options => options.DefaultPolicy = new AuthorizationPolicyBuilder()
    .RequireAuthenticatedUser()
    .RequireAssertion(context => context.User.GetObjectId() is not null)
    .Build());
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, HttpContextCurrentUser>();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddOptions<CipherSettingsOptions>()
    .Bind(builder.Configuration.GetSection(CipherSettingsOptions.SectionName))
    .ValidateDataAnnotations()
    .ValidateOnStart();

// The supported cipher types. A new one is a registration here plus its classes in Ciphers/<type>/. The API lists them
// in this order, simplest first, and a client starts a new setting on the first (D-10).
builder.Services.AddCipherTypes();
builder.Services.AddCaesar();
builder.Services.AddVigenere();
builder.Services.AddEnigma();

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
builder.Services.AddSingleton<IUserRepository, MongoUserRepository>();
builder.Services.AddSingleton<IUserProvisioner, UserProvisioner>();
builder.Services.AddHostedService<CipherSettingsInitializer>();

var app = builder.Build();

app.UseExceptionHandler();
// /redirect is the SPA's sign-in return page (MSAL's redirect bridge, served by the index.html fallback);
// its URL carries the auth response, so it must never be cached.
app.Use((context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/redirect"))
    {
        context.Response.Headers.CacheControl = "no-store";
    }
    return next(context);
});
app.UseDefaultFiles();
app.UseStaticFiles();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseAuthentication();
app.UseAuthorization();

// The API needs sign-in; static files and the SPA fallback below stay anonymous.
app.MapControllers().RequireAuthorization();

app.MapFallbackToFile("/index.html");

app.Run();

/// <summary>
/// Exposed so integration tests can host the app with <c>WebApplicationFactory&lt;Program&gt;</c>.
/// </summary>
public partial class Program { }
