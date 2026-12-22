# Build from the repository root so the server, client and Conundrum.Core are all in context:
#   docker build -t conundrum -f conundrum-ui-angular.Server/Dockerfile .
# Run with a MongoDB / Cosmos DB for MongoDB connection string (or VaultUri + Azure identity):
#   docker run -p 8080:8080 -e ConnectionStrings__ConundrumDBConnection="mongodb://host.docker.internal:27018" conundrum

# This stage is used when running from VS in fast mode (Default for Debug configuration)
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
USER $APP_UID
WORKDIR /app
EXPOSE 8080
EXPOSE 8081

# Builds the Angular host and the native-federation remotes: the pages and one per cipher.
FROM node:22-bookworm-slim AS client
WORKDIR /src/conundrum-ui-angular.client
COPY ["conundrum-ui-angular.client/package.json", "conundrum-ui-angular.client/package-lock.json", "./"]
RUN npm ci
COPY conundrum-ui-angular.client/ ./
# Each environment has its own Entra registrations (infra/stacks/2-identity); infra/scripts/deploy-app.ps1
# passes their client ids. Without them the placeholders in auth.settings.ts are left as they are.
ARG SPA_CLIENT_ID=
ARG API_CLIENT_ID=
RUN if [ -n "$SPA_CLIENT_ID" ]; then sed -i "s/REPLACE-WITH-SPA-CLIENT-ID/$SPA_CLIENT_ID/" src/app/auth.settings.ts; fi \
 && if [ -n "$API_CLIENT_ID" ]; then sed -i "s/REPLACE-WITH-API-CLIENT-ID/$API_CLIENT_ID/" src/app/auth.settings.ts; fi
RUN NX_DAEMON=false NX_NO_CLOUD=true npx nx run-many -t build --configuration=production \
    -p conundrum-ui-angular.client encryptDecrypt settingsConfig cipherEnigma cipherCaesar cipherVigenere
# Lay out wwwroot: host at the root, remotes under /remotes/<name>/, and a manifest
# that points the host at those same-origin remote entries.
RUN mkdir -p /wwwroot/remotes \
 && cp -r dist/conundrum-ui-angular.client/browser/. /wwwroot/ \
 && cp -r dist/apps/encrypt-decrypt/browser /wwwroot/remotes/encrypt-decrypt \
 && cp -r dist/apps/settings-config/browser /wwwroot/remotes/settings-config \
 && cp -r dist/apps/cipher-enigma/browser /wwwroot/remotes/cipher-enigma \
 && cp -r dist/apps/cipher-caesar/browser /wwwroot/remotes/cipher-caesar \
 && cp -r dist/apps/cipher-vigenere/browser /wwwroot/remotes/cipher-vigenere \
 && cp deploy/federation.manifest.json /wwwroot/federation.manifest.json

# This stage is used to build the service project
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
COPY ["conundrum-ui-angular.Server/conundrum-ui-angular.Server.csproj", "conundrum-ui-angular.Server/"]
COPY ["Conundrum.Core/Conundrum.Model/Conundrum.Model.csproj", "Conundrum.Core/Conundrum.Model/"]
COPY ["Conundrum.Core/Conundrum.Crypto/Conundrum.Crypto.csproj", "Conundrum.Core/Conundrum.Crypto/"]
COPY ["Conundrum.Core/Conundrum.Caesar/Conundrum.Caesar.csproj", "Conundrum.Core/Conundrum.Caesar/"]
COPY ["Conundrum.Core/Conundrum.Enigma/Conundrum.Enigma.csproj", "Conundrum.Core/Conundrum.Enigma/"]
COPY ["Conundrum.Core/Conundrum.Vigenere/Conundrum.Vigenere.csproj", "Conundrum.Core/Conundrum.Vigenere/"]
RUN dotnet restore "./conundrum-ui-angular.Server/conundrum-ui-angular.Server.csproj"
COPY conundrum-ui-angular.Server/ conundrum-ui-angular.Server/
COPY Conundrum.Core/ Conundrum.Core/
WORKDIR "/src/conundrum-ui-angular.Server"
RUN dotnet build "./conundrum-ui-angular.Server.csproj" -c $BUILD_CONFIGURATION -o /app/build

# This stage is used to publish the service project to be copied to the final stage
FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "./conundrum-ui-angular.Server.csproj" -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

# This stage is used in production or when running from VS in regular mode (Default when not using the Debug configuration)
FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
COPY --from=client /wwwroot ./wwwroot
ENTRYPOINT ["dotnet", "conundrum-ui-angular.Server.dll"]
