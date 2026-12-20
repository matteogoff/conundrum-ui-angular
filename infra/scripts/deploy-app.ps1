<#
.SYNOPSIS
    Builds the server image (API + Angular host + remotes) for an environment, pushes it to the
    environment's registry and points the site at it.

.DESCRIPTION
    Reads the registry and the Entra client ids from Terraform outputs (stacks identity + app must
    be applied), builds conundrum-ui-angular.Server/Dockerfile with the SPA/API client ids baked into
    the client, and switches the App Service to the new immutable tag (App Service then restarts).

    By default the image is built in Azure with `az acr build` (no local Docker needed). Use
    -LocalDocker to build and push with the local Docker engine instead.

.EXAMPLE
    ./infra/scripts/deploy-app.ps1 -Environment prod

.EXAMPLE
    ./infra/scripts/deploy-app.ps1 -Environment prod -LocalDocker -Tag hotfix-1
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [string] $Environment,

    # Image tag; defaults to <UTC timestamp>-<git short sha>.
    [string] $Tag,

    [switch] $LocalDocker
)

$ErrorActionPreference = 'Stop'

function Invoke-Checked {
    param([string] $Exe, [string[]] $Arguments)
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe $($Arguments[0]) failed ($LASTEXITCODE)." }
}

$tf = Join-Path $PSScriptRoot 'tf.ps1'
$repoRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent

$identity = (& $tf -Environment $Environment -Stack identity -Command output -ExtraArgs '-json') -join "`n" | ConvertFrom-Json
$app = (& $tf -Environment $Environment -Stack app -Command output -ExtraArgs '-json') -join "`n" | ConvertFrom-Json

if (-not $Tag) {
    $sha = git -C $repoRoot rev-parse --short HEAD
    $Tag = "$((Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss'))-$sha"
}

$registry = $app.container_registry_name.value
$loginServer = $app.container_registry_login_server.value
$image = "$($app.image_repository.value):$Tag"
$dockerfile = 'conundrum-ui-angular.Server/Dockerfile'
$buildArgs = @(
    '--build-arg', "SPA_CLIENT_ID=$($identity.spa_client_id.value)",
    '--build-arg', "API_CLIENT_ID=$($identity.api_client_id.value)"
)

Write-Host "Building $loginServer/$image"
Push-Location $repoRoot
# The build log has characters outside the Windows code page (Nx prints check marks). With its
# output redirected, the Azure CLI fails to print them while the build carries on in the registry.
# So the log is streamed only to a console; otherwise the CLI waits for the run without it, and a
# failed run still fails the command (the error names the run for `az acr task logs`).
$logArgs = if ([Console]::IsOutputRedirected) { @('--no-logs', '--output', 'none') } else { @() }
try {
    if ($LocalDocker) {
        Invoke-Checked docker (@('build', '--tag', "$loginServer/$image", '--file', $dockerfile) + $buildArgs + @('.'))
        Invoke-Checked az @('acr', 'login', '--name', $registry)
        Invoke-Checked docker @('push', "$loginServer/$image")
    }
    else {
        Invoke-Checked az (@('acr', 'build', '--registry', $registry, '--image', $image, '--file', $dockerfile) + $buildArgs + $logArgs + @('.'))
    }
}
finally {
    Pop-Location
}

Write-Host "Deploying $image to $($app.web_app_name.value)"
Invoke-Checked az @(
    'webapp', 'config', 'container', 'set',
    '--resource-group', $app.resource_group_name.value,
    '--name', $app.web_app_name.value,
    '--container-image-name', "$loginServer/$image",
    '--output', 'none'
)

Write-Host "Deployed: $($app.url.value)"
