# Use the official .NET 10 runtime as base image
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_HTTP_PORTS=8080
ENV DataProtection__KeysPath=/app/data-protection-keys
EXPOSE 8080

# Install curl for Docker Compose healthchecks (/health)
# Até 5 tentativas: o espelho do Ubuntu às vezes está sincronizando ("File has unexpected size") e o
# apt-get update falha de forma transitória. A cada falha os índices são limpos antes de tentar de novo.
RUN for attempt in 1 2 3 4 5; do \
        apt-get -o Acquire::Retries=3 update \
        && apt-get -o Acquire::Retries=3 install -y --no-install-recommends curl \
        && break; \
        echo "apt-get attempt ${attempt} failed; retrying in $((attempt * 10))s" >&2; \
        rm -rf /var/lib/apt/lists/*; \
        sleep $((attempt * 10)); \
    done \
    && command -v curl \
    && rm -rf /var/lib/apt/lists/*

# Use the SDK image to build the application
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Central package management, SDK pin and shared build props
COPY ["Directory.Build.props", "."]
COPY ["Directory.Packages.props", "."]
COPY ["global.json", "."]
COPY ["build/TestAssertions.props", "build/"]

# Copy production project files
COPY ["APIs/KinkConsentManager.API/KinkConsentManager.API.csproj", "APIs/KinkConsentManager.API/"]
COPY ["Core/KinkConsentManager.Core/KinkConsentManager.Core.csproj", "Core/KinkConsentManager.Core/"]

# Restore dependencies
RUN dotnet restore "APIs/KinkConsentManager.API/KinkConsentManager.API.csproj"

# Copy all source code
COPY . .

# Build the application
WORKDIR "/src/APIs/KinkConsentManager.API"
RUN dotnet build "KinkConsentManager.API.csproj" -c Release -o /app/build

# Publish the application
FROM build AS publish
RUN dotnet publish "KinkConsentManager.API.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Create the final image
FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
# Garantir que os appsettings transformados estão presentes
COPY --from=publish /app/publish/appsettings*.json .

# Create a non-root user with a real home directory used by ASP.NET Data Protection
RUN groupadd -r kinkconsent \
    && useradd -r -m -d /home/kinkconsent -g kinkconsent kinkconsent \
    && mkdir -p \
        /home/kinkconsent/.aspnet/DataProtection-Keys \
        /home/kinkconsent/cache/disk \
        /app/cache/disk \
        /app/data-protection-keys \
        /app/logs \
    && chown -R kinkconsent:kinkconsent /app /home/kinkconsent
ENV HOME=/home/kinkconsent
USER kinkconsent

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/health || exit 1

ENTRYPOINT ["dotnet", "KinkConsentManager.API.dll"]
