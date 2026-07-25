$ErrorActionPreference = "Stop"

$repositoryRoot = $PSScriptRoot
$pinnedVersion = (Get-Content -LiteralPath (Join-Path $repositoryRoot ".nvmrc") -Raw).Trim()

if ($env:NVM_HOME) {
    $pinnedNode = Join-Path $env:NVM_HOME "v$pinnedVersion"
    if (Test-Path -LiteralPath $pinnedNode) {
        $env:Path = "$pinnedNode;$env:Path"
    }
}

Push-Location -LiteralPath $repositoryRoot
try {
    & npm.cmd run dev:ibkr
    $exitCode = $LASTEXITCODE
}
finally {
    Pop-Location
}

exit $exitCode
