<#
.SYNOPSIS
    Creates the storage account that holds Terraform state and writes environments/<env>/backend.hcl.

.DESCRIPTION
    Run once per subscription (and once more per new environment, to write its backend.hcl). The
    state account sits outside every environment's resource group, uses Entra ID auth only (shared
    keys disabled) and keeps blob versions + soft delete so a bad apply can be rolled back.
    Grants the signed-in user Storage Blob Data Contributor on the account.

.EXAMPLE
    ./infra/scripts/bootstrap-state.ps1 -Environment prod
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [string] $Environment,

    [string] $SubscriptionId = (az account show --query id -o tsv),

    [string] $Location = 'westus2',

    [string] $ResourceGroupName = 'rg-conundrum-tfstate',

    # Globally unique; defaults to a name derived from the subscription id.
    [string] $StorageAccountName,

    [string] $ContainerName = 'tfstate'
)

$ErrorActionPreference = 'Stop'

function Invoke-Az {
    $output = & az @args
    if ($LASTEXITCODE -ne 0) { throw "az $($args -join ' ') failed ($LASTEXITCODE)." }
    $output
}

if (-not $StorageAccountName) {
    $StorageAccountName = 'stconundrumtf' + ($SubscriptionId -replace '-', '').Substring(0, 8)
}

Write-Host "State: $ResourceGroupName/$StorageAccountName/$ContainerName in subscription $SubscriptionId"

Invoke-Az group create --subscription $SubscriptionId --name $ResourceGroupName --location $Location `
    --tags managed-by=bootstrap-state purpose=terraform-state --output none

$accountId = az storage account show --subscription $SubscriptionId --resource-group $ResourceGroupName `
    --name $StorageAccountName --query id --output tsv 2>$null
if (-not $accountId) {
    $accountId = Invoke-Az storage account create --subscription $SubscriptionId --resource-group $ResourceGroupName `
        --name $StorageAccountName --location $Location --sku Standard_LRS --kind StorageV2 `
        --min-tls-version TLS1_2 --allow-blob-public-access false --allow-shared-key-access false `
        --query id --output tsv
}

Invoke-Az storage account blob-service-properties update --subscription $SubscriptionId `
    --resource-group $ResourceGroupName --account-name $StorageAccountName `
    --enable-versioning true --enable-delete-retention true --delete-retention-days 30 `
    --enable-container-delete-retention true --container-delete-retention-days 30 --output none

$me = Invoke-Az ad signed-in-user show --query id --output tsv
$assigned = Invoke-Az role assignment list --assignee $me --scope $accountId `
    --role 'Storage Blob Data Contributor' --query '[0].id' --output tsv
if (-not $assigned) {
    Invoke-Az role assignment create --assignee-object-id $me --assignee-principal-type User `
        --role 'Storage Blob Data Contributor' --scope $accountId --output none
}

# A new role assignment can take a few minutes to apply to the data plane.
for ($attempt = 1; ; $attempt++) {
    az storage container create --account-name $StorageAccountName --name $ContainerName `
        --auth-mode login --output none 2>$null
    if ($LASTEXITCODE -eq 0) { break }
    if ($attempt -ge 20) { throw "Couldn't create container '$ContainerName' (is the role assignment applied yet?)." }
    Write-Host 'Waiting for the storage role assignment to apply...'
    Start-Sleep -Seconds 15
}

$envDir = Join-Path (Split-Path $PSScriptRoot -Parent) "environments/$Environment"
New-Item -ItemType Directory -Force $envDir | Out-Null
@"
# Terraform state for the '$Environment' environment (written by scripts/bootstrap-state.ps1).
# scripts/tf.ps1 adds key = "$Environment/<stack>.tfstate".
subscription_id      = "$SubscriptionId"
resource_group_name  = "$ResourceGroupName"
storage_account_name = "$StorageAccountName"
container_name       = "$ContainerName"
use_azuread_auth     = true
"@ | Set-Content (Join-Path $envDir 'backend.hcl')

Write-Host "Wrote $(Join-Path $envDir 'backend.hcl')"
