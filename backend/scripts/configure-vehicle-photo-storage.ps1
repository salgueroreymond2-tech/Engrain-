$ErrorActionPreference = 'Stop'
$PSDefaultParameterValues['Invoke-RestMethod:UserAgent'] = 'ENGRAIN-Storage-Setup/1.0'
$PSDefaultParameterValues['Invoke-WebRequest:UserAgent'] = 'ENGRAIN-Storage-Setup/1.0'
$projectUrl = 'https://ubzzgytwchotshvzchuk.supabase.co'
$bucket = 'vehicle-external-evidence'
$projectId = 'a5aa2062-9f7f-4d55-9ebe-cb40ce4d2c97'
$service = 'engrain-production-api'
Write-Host 'Configuración de fotos privadas para ENGRAIN.'
Write-Host 'La clave se pide de forma oculta y se envía directamente a Supabase y Railway.'
$secureKey = Read-Host 'Pegá la clave secreta de Supabase que empieza con sb_secret_' -AsSecureString
$pointer = [IntPtr]::Zero
$plainKey = $null
$uploadedKey = $null
try {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
    $plainKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    if (-not $plainKey.StartsWith('sb_secret_')) { throw 'Usá una clave secreta de Supabase que empiece con sb_secret_.' }
    $headers = @{ apikey = $plainKey }
    $storageUrl = "$projectUrl/storage/v1"
    $existing = $null
    try {
        # Storage may return HTTP 400 for a missing bucket, so list buckets
        # instead of treating every 400 as proof that it does not exist.
        $listResponse = Invoke-WebRequest -UseBasicParsing -Uri "$storageUrl/bucket?limit=100&search=$bucket" -Headers $headers -Method Get -TimeoutSec 20
        if (-not $listResponse.Content.TrimStart().StartsWith('[')) { throw 'Respuesta de lista inválida.' }
        $listedBuckets = $listResponse.Content | ConvertFrom-Json
        $existing = @($listedBuckets | Where-Object { $_.id -eq $bucket -or $_.name -eq $bucket }) | Select-Object -First 1
    } catch {
        $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
        throw "No se pudo verificar el almacenamiento de Supabase (HTTP $status)."
    }
    if (-not $existing) {
        $payload = @{ id = $bucket; name = $bucket; public = $false; file_size_limit = 25000000; allowed_mime_types = @('image/jpeg', 'image/png', 'image/webp', 'application/pdf') } | ConvertTo-Json -Compress
        try { Invoke-RestMethod -Uri "$storageUrl/bucket" -Headers $headers -Method Post -ContentType 'application/json' -Body $payload -TimeoutSec 20 | Out-Null }
        catch { throw 'No se pudo crear el almacenamiento privado de Supabase.' }
        $existing = Invoke-RestMethod -Uri "$storageUrl/bucket/$bucket" -Headers $headers -Method Get -TimeoutSec 20
    }
    if ($existing.public -ne $false) { throw 'El bucket existente no es privado. No se cambió su configuración; revisalo en Supabase.' }
    if ($existing.file_size_limit -and [long]$existing.file_size_limit -lt 25000000) { throw 'El límite del bucket existente es menor a 25 MB. Revisalo en Supabase.' }
    if ($null -ne $existing.allowed_mime_types) {
        foreach ($mime in @('image/jpeg', 'image/png', 'image/webp', 'application/pdf')) {
            if ($mime -notin $existing.allowed_mime_types) { throw 'El bucket existente no admite todos los tipos de archivo requeridos. Revisalo en Supabase.' }
        }
    }
    $uploadedKey = 'engrain-storage-check/' + [guid]::NewGuid().ToString('N') + '.png'
    $png = [Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aG+0AAAAASUVORK5CYII=')
    try {
        Invoke-WebRequest -UseBasicParsing -Uri "$storageUrl/object/$bucket/$uploadedKey" -Headers $headers -Method Post -ContentType 'image/png' -Body $png -TimeoutSec 20 | Out-Null
        $signBody = @{ expiresIn = 60 } | ConvertTo-Json -Compress
        $signed = Invoke-RestMethod -Uri "$storageUrl/object/sign/$bucket/$uploadedKey" -Headers $headers -Method Post -ContentType 'application/json' -Body $signBody -TimeoutSec 20
        if (-not $signed.signedURL) { throw 'No se recibió un enlace firmado.' }
        $signedUrl = if ($signed.signedURL.StartsWith('https://')) { $signed.signedURL } else { "$storageUrl$($signed.signedURL)" }
        $signedUri = [uri]$signedUrl
        if ($signedUri.Scheme -ne 'https' -or $signedUri.Host -ne ([uri]$projectUrl).Host) { throw 'El enlace firmado no pertenece al proyecto.' }
        $download = Invoke-WebRequest -UseBasicParsing -Uri $signedUrl -Method Get -TimeoutSec 20
        if ($download.StatusCode -ne 200) { throw 'No se pudo descargar la imagen de prueba.' }
    } catch { throw 'Falló la prueba privada de carga y descarga de fotografías.' }
    finally {
        if ($uploadedKey) {
            try {
                $deleteBody = @{ prefixes = @($uploadedKey) } | ConvertTo-Json -Compress
                Invoke-RestMethod -Uri "$storageUrl/object/$bucket" -Headers $headers -Method Delete -ContentType 'application/json' -Body $deleteBody -TimeoutSec 20 | Out-Null
            } catch { Write-Warning 'No se pudo borrar el archivo ficticio de prueba del bucket.' }
        }
    }
    Write-Host 'La prueba privada de carga y descarga fue correcta.'
    $projectUrl | & railway variable set SUPABASE_URL --stdin --skip-deploys --service $service --environment production --project $projectId | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo guardar la URL en Railway. Verificá tu sesión y volvé a intentar.' }
    $plainKey | & railway variable set SUPABASE_SERVICE_ROLE_KEY --stdin --service $service --environment production --project $projectId 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo guardar la clave en Railway. Volvé a ejecutar el comando.' }
    Write-Host 'Configuración enviada a Railway. La aplicación se está actualizando.'
} catch {
    Write-Host "No se completó la configuración: $($_.Exception.Message)"
    exit 1
} finally {
    $plainKey = $null
    if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
    $secureKey.Dispose()
}
