<#
.SYNOPSIS
    Runs Terraform for one stack of one environment.

.DESCRIPTION
    Initialises the stack against environments/<env>/backend.hcl (state key "<env>/<stack>.tfstate",
    working data kept per environment under stacks/<stack>/.terraform/<env>), then runs the command
    with environments/<env>/common.tfvars and environments/<env>/<stack>.tfvars.

    Apply the stacks in order: foundation -> identity -> app. Destroy in reverse.
    The local stack (app registrations for a dev host on this machine) stands alone.

.EXAMPLE
    ./infra/scripts/tf.ps1 -Environment prod -Stack foundation -Command plan

.EXAMPLE
    ./infra/scripts/tf.ps1 -Environment prod -Stack app -Command apply -AutoApprove

.EXAMPLE
    ./infra/scripts/tf.ps1 -Environment prod -Stack identity -Command output -ExtraArgs '-json'

.EXAMPLE
    ./infra/scripts/tf.ps1 -Environment dev -Stack local -Command apply
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [string] $Environment,

    [Parameter(Mandatory)]
    [ValidateSet('foundation', 'identity', 'app', 'local')]
    [string] $Stack,

    [ValidateSet('init', 'plan', 'apply', 'destroy', 'output')]
    [string] $Command = 'plan',

    # Skip the interactive approval of apply/destroy.
    [switch] $AutoApprove,

    # Passed through to terraform after the generated arguments, e.g. '-target=...' or '-json'.
    [string[]] $ExtraArgs = @()
)

$ErrorActionPreference = 'Stop'

$stackFolders = @{ foundation = '1-foundation'; identity = '2-identity'; app = '3-app'; local = 'local' }
$infraDir = Split-Path $PSScriptRoot -Parent
$stackDir = Join-Path $infraDir "stacks/$($stackFolders[$Stack])"
$envDir = Join-Path $infraDir "environments/$Environment"
$backendFile = Join-Path $envDir 'backend.hcl'
$commonVars = Join-Path $envDir 'common.tfvars'
$stackVars = Join-Path $envDir "$Stack.tfvars"

foreach ($required in $backendFile, $commonVars) {
    if (-not (Test-Path $required)) {
        throw "Missing $required. Create the environment first (see infra/README.md)."
    }
}

# The stacks read each other's state with the same backend settings.
$backend = @{}
foreach ($line in Get-Content $backendFile) {
    if ($line -match '^\s*(\w+)\s*=\s*"?([^"#]*?)"?\s*$') {
        $backend[$Matches[1]] = $Matches[2]
    }
}
$stateVars = @(
    "-var=state_resource_group_name=$($backend['resource_group_name'])",
    "-var=state_storage_account_name=$($backend['storage_account_name'])",
    "-var=state_container_name=$($backend['container_name'])"
)

$previousDataDir = $env:TF_DATA_DIR
$env:TF_DATA_DIR = Join-Path $stackDir ".terraform/$Environment"
try {
    & terraform "-chdir=$stackDir" init -input=false `
        "-backend-config=$backendFile" `
        "-backend-config=key=$Environment/$Stack.tfstate" | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "terraform init failed ($LASTEXITCODE)." }

    if ($Command -eq 'init') { return }

    if ($Command -eq 'output') {
        & terraform "-chdir=$stackDir" output @ExtraArgs
    }
    else {
        $varArgs = @("-var-file=$commonVars")
        if (Test-Path $stackVars) { $varArgs += "-var-file=$stackVars" }
        $varArgs += $stateVars
        # @(...) keeps it an array: a bare string would be splatted one character at a time.
        $approve = @(if ($AutoApprove -and $Command -ne 'plan') { '-auto-approve' })
        & terraform "-chdir=$stackDir" $Command -input=false @varArgs @approve @ExtraArgs
    }
    if ($LASTEXITCODE -ne 0) { throw "terraform $Command failed ($LASTEXITCODE)." }
}
finally {
    $env:TF_DATA_DIR = $previousDataDir
}
