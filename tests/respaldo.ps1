# Sólo datos enviados por la prueba aislada. Sólo HTTP local, sin tarea ni perfil real de TuBit.
. "$PSScriptRoot\..\scripts\respaldo.ps1"
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$muestras = ConvertFrom-Json -InputObject ([Console]::In.ReadToEnd())
$raiz = Join-Path ([IO.Path]::GetTempPath()) ("tubit-ensayo-" + [guid]::NewGuid())

function Assert-Rechazo {
    try { Update-Respaldo } catch { return }
    throw 'Se aceptó una descarga inválida'
}
function Read-Host { $script:colas.Dequeue() }
try {
    $config = @{key='sb_publishable_ficticia'; url='https://aaaaaaaaaaaaaaaaaaaa.supabase.co'; uid='00000000-0000-4000-8000-000000000001'}
    $alta = Initialize-Dispositivo $config
    if ($alta -cne (Initialize-Dispositivo $config)) { throw 'Se cambió la credencial' }
    $pc = Read-Registro (Join-Path $raiz 'dispositivo.dpapi') 'dispositivo'
    if ($alta.Contains($pc.clave)) { throw 'Se reveló la clave' }

    # Sustituir sólo en la carpeta temporal el dispositivo por el del servidor local.
    $pc.url = 'http://127.0.0.1:' + [int]$muestras.puerto
    $pc.clave = $muestras.clave
    [IO.File]::WriteAllBytes((Join-Path $raiz 'dispositivo.dpapi'), (Protect-Registro $pc 'dispositivo'))
    Update-Respaldo
    Assert-Rechazo # conexión cortada
    Assert-Rechazo # redirección
    $primera = Get-Copias
    if ($primera.datos.total -ne 1) { throw 'Pérdida durante corte' }
    $colas = [Collections.Queue]::new()
    $colas.Enqueue('#1')
    $colas.Enqueue('q')
    Show-Pendientes 0

    Update-Respaldo
    $ultima = Get-Copias | Sort-Object instante -Descending | Select-Object -First 1
    $bytes = [IO.File]::ReadAllBytes($ultima.ruta)
    if ([Text.Encoding]::UTF8.GetString($bytes).Contains('Prueba ficticia') -or
        (ConvertTo-Json $ultima.datos -Depth 5).Contains('EXCLUIR') -or
        $ultima.datos.total -ne 2) { throw 'Error de privacidad o de sincronización' }
    Write-Host "Medida: $($bytes.Length) bytes para 2 pendientes cifradas"
    $colas.Enqueue('')
    $colas.Enqueue('q')
    Show-Pendientes 0
    Assert-Rechazo # antigua
    Assert-Rechazo # parcial
    Assert-Rechazo # duplicada
    if (([IO.File]::ReadAllBytes($ultima.ruta) -join ',') -ne ($bytes -join ',')) { throw 'Se pisó una copia' }

    $colas.Enqueue('q')
    Show-Pendientes 1
    $bytes[40] = $bytes[40] -bxor 1
    [IO.File]::WriteAllBytes($ultima.ruta, $bytes)
    if ((Get-Copias).datos.total -ne 1) { throw 'No se recuperó la anterior' }
    Update-Respaldo
    $copias = @(Get-Copias | Sort-Object instante -Descending)
    if ($copias.Count -ne 2 -or $copias[0].datos.total -ne 0 -or $copias[1].datos.total -ne 1) {
        throw 'No se respetó la retención'
    }
    Show-Pendientes 0
} finally {
    $temporal = [IO.Path]::GetFullPath($raiz)
    if ((Split-Path $temporal) -eq [IO.Path]::GetTempPath().TrimEnd('\') -and
        (Split-Path $temporal -Leaf) -match '^tubit-ensayo-[0-9a-f-]{36}$' -and (Test-Path -LiteralPath $temporal)) {
        Remove-Item -LiteralPath $temporal -Recurse -Force
    }
}
