# Windows PowerShell 5.1. No requiere Node, navegador ni permisos de administrador para leer.
param([ValidateSet('Preparar','Activar','Actualizar','Ver','Anterior','Desactivar')]
      [string]$Accion = 'Ver')

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Add-Type -AssemblyName System.Security
Add-Type -AssemblyName System.Net.Http
$raiz = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'TuBit\Pendientes'
$rutaScript = $PSCommandPath
$tarea = 'TuBit-Pendientes-' + [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$pasos = @{
    'Recibido' = 'Iniciar diagnóstico'
    'Diagnóstico' = 'Revisar el resultado del diagnóstico'
    'Esperando aprobación' = 'Consultar al cliente'
    'Esperando repuesto' = 'Consultar disponibilidad del repuesto'
    'En reparación' = 'Revisar avance de la reparación'
    'Pruebas' = 'Verificar el resultado de las pruebas'
    'Listo' = 'Coordinar entrega'
}

function ConvertTo-Hexadecimal([byte[]]$Bytes) {
    [BitConverter]::ToString($Bytes).Replace('-', '').ToLowerInvariant()
}

function Protect-Registro($Datos, $Tipo) {
    $bytes = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $Datos -Depth 5 -Compress))
    $memoria = [IO.MemoryStream]::new()
    $zip = [IO.Compression.GZipStream]::new($memoria, [IO.Compression.CompressionMode]::Compress)
    try { $zip.Write($bytes, 0, $bytes.Length) } finally { $zip.Dispose() }
    $entropia = [Text.Encoding]::UTF8.GetBytes("TuBit-v1-$Tipo")
    return ,([Security.Cryptography.ProtectedData]::Protect($memoria.ToArray(), $entropia, 'CurrentUser'))
}

function Read-Registro($Ruta, $Tipo) {
    $entropia = [Text.Encoding]::UTF8.GetBytes("TuBit-v1-$Tipo")
    $bytes = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($Ruta), $entropia, 'CurrentUser')
    $zip = [IO.Compression.GZipStream]::new([IO.MemoryStream]::new($bytes), [IO.Compression.CompressionMode]::Decompress)
    $lector = [IO.StreamReader]::new($zip, [Text.Encoding]::UTF8)
    try { ConvertFrom-Json -InputObject $lector.ReadToEnd() } finally { $lector.Dispose() }
}

function Initialize-Dispositivo($Config) {
    if ($Config.url -isnot [string] -or $Config.key -isnot [string] -or $Config.uid -isnot [string] -or
        $Config.url -cnotmatch '\Ahttps://[a-z0-9]{20}\.supabase\.co\z' -or
        $Config.key -cnotmatch '\Asb_publishable_[a-zA-Z0-9_-]+\z' -or
        $Config.uid -cnotmatch '\A[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}\z') {
        throw 'Configuración inválida'
    }
    [void][IO.Directory]::CreateDirectory($raiz)
    $ruta = Join-Path $raiz 'dispositivo.dpapi'
    if (![IO.File]::Exists($ruta)) {
        $azar = [Security.Cryptography.RandomNumberGenerator]::Create()
        $bytes = [byte[]]::new(32)
        try { $azar.GetBytes($bytes) } finally { $azar.Dispose() }
        $pc = @{url=$Config.url; key=$Config.key; uid=$Config.uid; clave=(ConvertTo-Hexadecimal $bytes)}
        $archivo = [IO.File]::Open($ruta, 'CreateNew', 'Write', 'None')
        try {
            $cifrado = Protect-Registro $pc 'dispositivo'
            $archivo.Write($cifrado, 0, $cifrado.Length)
        } finally { $archivo.Dispose() }
    }
    $pc = Read-Registro $ruta 'dispositivo'
    if ($pc.url -cne $Config.url -or $pc.uid -cne $Config.uid -or $pc.key -cne $Config.key) {
        throw 'Ya hay otro dispositivo'
    }
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $huella = ConvertTo-Hexadecimal ($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($pc.clave))) }
    finally { $sha.Dispose() }
    Write-Host 'Después de la migración 010, ejecutá en el editor SQL del proyecto privado sólo esta instrucción. No la publiques.'
    "insert into respaldo_pc.dispositivo(titular,huella) values ('$($pc.uid)','$huella');"
}

function Request-Pendientes {
    $pc = Read-Registro (Join-Path $raiz 'dispositivo.dpapi') 'dispositivo'
    $handler = [Net.Http.HttpClientHandler]::new()
    $handler.AllowAutoRedirect = $false
    $handler.UseCookies = $false
    $http = [Net.Http.HttpClient]::new($handler)
    try {
        $http.Timeout = [TimeSpan]::FromSeconds(30)
        $http.MaxResponseContentBufferSize = 8MB
        $http.DefaultRequestHeaders.Add('apikey', $pc.key)
        $json = ConvertTo-Json @{clave=$pc.clave} -Compress
        $body = [Net.Http.StringContent]::new($json, [Text.Encoding]::UTF8, 'application/json')
        $r = $http.PostAsync($pc.url + '/rest/v1/rpc/respaldo_pendientes', $body).GetAwaiter().GetResult()
        if ([int]$r.StatusCode -ne 200 -or $r.Content.Headers.ContentType.MediaType -ne 'application/json') {
            throw 'Acceso o respuesta inválida'
        }
        $contenido = $r.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        if (!$contenido.TrimStart().StartsWith('{')) { throw 'Formato inválido' }
        ConvertFrom-Json -InputObject $contenido
    } finally { $http.Dispose() }
}

function Select-Pendientes($Respuesta) {
    # Si una respuesta es parcial o ambigua, conservar las dos copias intactas.
    if ($Respuesta.version -isnot [int] -or $Respuesta.version -ne 1 -or $Respuesta.ordenes -isnot [array] -or
        $Respuesta.total -isnot [int] -or $Respuesta.total -ne $Respuesta.ordenes.Count -or
        $Respuesta.instante -isnot [long] -or $Respuesta.instante -lt 1700000000000 -or
        $Respuesta.instante -gt [DateTimeOffset]::UtcNow.AddMinutes(10).ToUnixTimeMilliseconds()) {
        throw 'Respuesta incompleta'
    }
    $ids = @{}
    $folios = @{}
    $ordenes = foreach ($o in $Respuesta.ordenes) {
        if ($o.id -isnot [string] -or $o.id -cnotmatch '\A[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}\z' -or
            ($o.folio -isnot [int] -and $o.folio -isnot [long]) -or $o.folio -lt 1 -or
            $ids.ContainsKey($o.id) -or $folios.ContainsKey($o.folio) -or
            $o.estado -isnot [string] -or $pasos.Keys -cnotcontains $o.estado -or
            $o.cliente -isnot [string] -or !$o.cliente.Trim() -or $o.cliente.Length -gt 240 -or
            $o.equipo -isnot [string] -or !$o.equipo.Trim() -or $o.equipo.Length -gt 560 -or
            $o.falla -isnot [string] -or !$o.falla.Trim() -or $o.falla.Length -gt 6000 -or
            ($null -ne $o.telefono -and ($o.telefono -isnot [string] -or $o.telefono.Length -gt 64)) -or
            ($null -ne $o.contacto -and ($o.contacto -isnot [string] -or $o.contacto -notmatch '\A\d{4}-\d\d-\d\d\z'))) {
            throw 'Orden inválida o duplicada'
        }
        $ids[$o.id] = $true
        $folios[$o.folio] = $true
        [pscustomobject]@{id=$o.id; folio=$o.folio; estado=$o.estado; contacto=$o.contacto
            cliente=$o.cliente; telefono=$o.telefono; equipo=$o.equipo; falla=$o.falla}
    }
    [pscustomobject]@{version=1; instante=$Respuesta.instante; total=$Respuesta.total; ordenes=@($ordenes)}
}

function Get-Copias {
    foreach ($nombre in 'a.dpapi','b.dpapi') {
        $ruta = Join-Path $raiz $nombre
        if ([IO.File]::Exists($ruta)) {
            try {
                $datos = Read-Registro $ruta 'pendientes'
                [pscustomobject]@{ruta=$ruta; datos=$datos; instante=$datos.instante}
            } catch { Write-Warning 'Una copia está dañada o pertenece a otra cuenta de Windows.' }
        }
    }
}

function Update-Respaldo {
    $bloqueo = [IO.File]::Open((Join-Path $raiz 'actualizando.lock'), 'OpenOrCreate', 'Write', 'None')
    try {
        $datos = Select-Pendientes (Request-Pendientes)
        $copias = @(Get-Copias | Sort-Object instante -Descending)
        if ($copias.Count -and $datos.instante -le $copias[0].instante) { throw 'Respuesta antigua' }
        $nombre = if ($copias.Count -and $copias[0].ruta -eq (Join-Path $raiz 'a.dpapi')) { 'b' } else { 'a' }
        $ruta = Join-Path $raiz "$nombre.dpapi"
        $tmp = Join-Path $raiz 'nueva.tmp'
        [IO.File]::WriteAllBytes($tmp, (Protect-Registro $datos 'pendientes'))
        $control = Read-Registro $tmp 'pendientes'
        if ($control.instante -ne $datos.instante -or $control.total -ne $datos.total) { throw 'Verificación fallida' }
        if ([IO.File]::Exists($ruta)) { [IO.File]::Replace($tmp, $ruta, [NullString]::Value) }
        else { [IO.File]::Move($tmp, $ruta) }
        Write-Host 'Copia verificada.'
    } finally { $bloqueo.Dispose() }
}

function Show-Pendientes($Indice) {
    $copias = @(Get-Copias | Sort-Object instante -Descending)
    if ($copias.Count -le $Indice) { throw 'No hay copia disponible' }
    $datos = $copias[$Indice].datos
    $fecha = [DateTimeOffset]::FromUnixTimeMilliseconds($datos.instante).ToLocalTime()
    Write-Host "TuBit Técnico | Sólo lectura | $($datos.total) pendientes"
    Write-Host "Copia del $($fecha.ToString('dd/MM/yyyy HH:mm:ss zzz')) (hora de esta PC)"
    if ($Indice) { Write-Warning 'Estás consultando la copia anterior.' }
    if (([DateTimeOffset]::Now - $fecha).TotalMinutes -gt 20) {
        Write-Warning 'Pasaron más de 20 minutos. Pueden faltar cambios. Revisá la tarea y la conexión.'
    }
    if (!$datos.total) { return }
    Write-Host 'El próximo paso es orientativo según el estado. No implica autorización.'
    do {
        $busqueda = (Read-Host 'Folio (#123), cliente, teléfono o equipo. Enter para ver todo, Q para salir').Trim()
        if ($busqueda -eq 'q') { break }
        $cantidad = 0
        foreach ($o in $datos.ordenes) {
            $texto = "$($o.cliente) $($o.telefono) $($o.equipo)"
            $porFolio = $busqueda.TrimStart('#') -eq "$($o.folio)"
            if (!$porFolio -and ($busqueda.StartsWith('#') -or $texto.IndexOf($busqueda, [StringComparison]::OrdinalIgnoreCase) -lt 0)) { continue }
            $cantidad++
            $tel = if ($o.telefono) { $o.telefono } else { 'Sin teléfono' }
            $contacto = if ($o.contacto) { $o.contacto } else { 'Sin fecha' }
            # El texto del cliente nunca se interpreta como comandos ni escapes de terminal.
            foreach ($linea in @(
                "---- #$($o.folio) | $($o.estado) ----",
                "$($o.cliente) | $tel",
                "Equipo: $($o.equipo)",
                "Motivo: $($o.falla)",
                "Próximo contacto: $contacto | $($pasos[$o.estado])"
            )) { Write-Host ($linea -replace '[\p{Cc}\p{Cf}]',' ') }
        }
        if (!$cantidad) { Write-Host 'Sin coincidencias en esta copia.' }
    } while ($true)
}

function New-TareaRespaldo {
    $usuario = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    $principal = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited
    $argumentos = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File "' + $rutaScript + '" Actualizar'
    $accionTarea = New-ScheduledTaskAction -Execute "$PSHOME\powershell.exe" -Argument $argumentos
    $reloj = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(10) -RepetitionInterval (New-TimeSpan -Minutes 10)
    $inicio = New-ScheduledTaskTrigger -AtLogOn -User $usuario
    $opciones = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 2) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
    New-ScheduledTask -Principal $principal -Action $accionTarea -Trigger @($reloj,$inicio) -Settings $opciones
}

function Install-Respaldo {
    $definicion = New-TareaRespaldo
    # No registrar la tarea hasta verificar la primera descarga.
    Update-Respaldo
    Register-ScheduledTask -TaskName $tarea -InputObject $definicion -Force | Out-Null
    Write-Host 'Respaldo automático activo cada 10 minutos y al iniciar sesión.'
}

# Las pruebas cargan las funciones con dot sourcing, sin leer configuración ni contactar la red.
if ($MyInvocation.InvocationName -eq '.') { return }
try {
    switch ($Accion) {
        Preparar {
            $config = Get-Content -Raw -Encoding UTF8 -LiteralPath "$PSScriptRoot\..\privado\conexion.json" | ConvertFrom-Json
            Initialize-Dispositivo $config
        }
        Activar { Install-Respaldo }
        Actualizar { Update-Respaldo }
        Ver { Show-Pendientes 0 }
        Anterior { Show-Pendientes 1 }
        Desactivar {
            Unregister-ScheduledTask -TaskName $tarea -Confirm:$false
            Write-Host 'Tarea eliminada. Las copias siguen disponibles. Revocá también la autorización en Supabase.'
        }
    }
} catch {
    # Nunca imprimir una excepción HTTP, datos de una orden ni credenciales.
    switch ($Accion) {
        Preparar { Write-Warning 'Revisá privado\conexion.json, el perfil de Windows y la configuración existente.' }
        Activar { Write-Warning 'No se pudo activar. Revisá la autorización de la PC, la conexión y el Programador de tareas.' }
        Actualizar { Write-Warning 'Falló la actualización. Consultá la última copia y revisá la conexión y la autorización.' }
        Desactivar { Write-Warning 'No se pudo quitar la tarea. Revisá el Programador de tareas.' }
        default { Write-Warning 'No hay una copia legible para este usuario y esta selección.' }
    }
    exit 1
}
