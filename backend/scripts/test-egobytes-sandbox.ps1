$ErrorActionPreference = 'Stop'
$backendDirectory = Split-Path -Parent $PSScriptRoot
$secureKey = Read-Host 'Pegá la clave API de Egobytes (no se mostrará)' -AsSecureString
$pointer = [IntPtr]::Zero
try {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
    $env:EGOBYTES_SANDBOX_TEST_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    node (Join-Path $PSScriptRoot 'test-egobytes-sandbox.cjs')
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Remove-Item Env:EGOBYTES_SANDBOX_TEST_KEY -ErrorAction SilentlyContinue
    if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
    $secureKey.Dispose()
}
