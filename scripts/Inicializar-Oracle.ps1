$ErrorActionPreference = 'Stop'
$raizTienda = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $raizTienda
function Nueva-Clave {
    return 'Tda' + [Guid]::NewGuid().ToString('N') + '9a'
}
if (-not (Test-Path -LiteralPath '.env')) {
    $valores = @(
        "ORACLE_PWD=$(Nueva-Clave)"
        'USUARIOS_DB_URL=jdbc:oracle:thin:@//localhost:1521/FREEPDB1'
        'USUARIOS_DB_USER=TIENDA_USUARIOS'
        "USUARIOS_DB_PASSWORD=$(Nueva-Clave)"
        'PRODUCTOS_DB_URL=jdbc:oracle:thin:@//localhost:1521/FREEPDB1'
        'PRODUCTOS_DB_USER=TIENDA_PRODUCTOS'
        "PRODUCTOS_DB_PASSWORD=$(Nueva-Clave)"
        "TIENDA_JWT_SECRET=$([Guid]::NewGuid().ToString('N'))$([Guid]::NewGuid().ToString('N'))"
    )
    Set-Content -LiteralPath '.env' -Value $valores -Encoding ascii
    Write-Host 'Configuración local creada en .env (excluida de Git y del ZIP).'
}
$entorno = Get-Content -LiteralPath '.env'
if (-not ($entorno -match '^\s*PEDIDOS_DB_PASSWORD=')) {
    Add-Content -LiteralPath '.env' -Encoding utf8 -Value @(
        ''
        'PEDIDOS_DB_URL=jdbc:oracle:thin:@//localhost:1521/FREEPDB1'
        'PEDIDOS_DB_USER=TIENDA_PEDIDOS'
        "PEDIDOS_DB_PASSWORD=$(Nueva-Clave)"
    )
}
. "$PSScriptRoot/Cargar-Entorno.ps1"
$estadoOracle = docker inspect --format '{{.State.Running}} {{.Config.Image}}' tienda-semana2-oracle 2>$null
if ($LASTEXITCODE -eq 0 -and $estadoOracle -eq 'true container-registry.oracle.com/database/free:23.9.0.0-lite') {
    Write-Host 'Se utiliza la instancia Oracle 23ai que ya está ejecutándose.'
} else {
    docker compose up -d oracle
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar Oracle. Comprueba Docker Desktop y el puerto 1521.' }
}
Write-Host 'Esperando a que Oracle esté listo...'
$listo = $false
$comprobarOracle = @'
WHENEVER SQLERROR EXIT SQL.SQLCODE
SET HEADING OFF FEEDBACK OFF ECHO OFF
SELECT open_mode FROM v$pdbs WHERE name='FREEPDB1';
EXIT
'@
for ($intento = 0; $intento -lt 450; $intento++) {
    $estadoPdb = $comprobarOracle | docker exec -i tienda-semana2-oracle sqlplus -s / as sysdba 2>&1 | Out-String
    if ($LASTEXITCODE -eq 0 -and $estadoPdb -match 'READ WRITE') { $listo = $true; break }
    $logs = docker logs --tail=40 tienda-semana2-oracle 2>&1 | Out-String
    if ($logs.Contains('DATABASE SETUP WAS NOT SUCCESSFUL!')) {
        throw 'Oracle no pudo iniciar. Revisa docker logs tienda-semana2-oracle antes de continuar.'
    }
    if ($intento -gt 0 -and $intento % 15 -eq 0) {
        Write-Host 'Oracle sigue preparando la instancia; esperando a que termine...'
    }
    Start-Sleep -Seconds 2
}
if (-not $listo) { throw 'Oracle todavía no está listo. Revisa docker logs tienda-semana2-oracle y vuelve a ejecutar este script.' }

# Las claves generadas contienen solo letras y números.
foreach ($clave in @($env:USUARIOS_DB_PASSWORD, $env:PRODUCTOS_DB_PASSWORD, $env:PEDIDOS_DB_PASSWORD)) {
    if ($clave -notmatch '^[A-Za-z0-9]{12,64}$') {
        throw 'Para esta inicialización automática usa claves Oracle de 12 a 64 letras y números.'
    }
}
$sql = @"
WHENEVER SQLERROR EXIT SQL.SQLCODE
SET ECHO OFF FEEDBACK OFF
ALTER SESSION SET CONTAINER=FREEPDB1;
DECLARE
    cantidad NUMBER;
BEGIN
    SELECT COUNT(*) INTO cantidad FROM dba_tablespaces WHERE tablespace_name='USERS';
    IF cantidad=0 THEN
        EXECUTE IMMEDIATE 'CREATE TABLESPACE users DATAFILE ''/opt/oracle/oradata/tienda_users01.dbf'' SIZE 50M AUTOEXTEND ON NEXT 10M MAXSIZE 300M';
    END IF;
    SELECT COUNT(*) INTO cantidad FROM dba_users WHERE username='TIENDA_USUARIOS';
    IF cantidad=0 THEN
        EXECUTE IMMEDIATE 'CREATE USER tienda_usuarios IDENTIFIED BY "$env:USUARIOS_DB_PASSWORD" DEFAULT TABLESPACE users QUOTA 20M ON users';
        EXECUTE IMMEDIATE 'GRANT CREATE SESSION, CREATE TABLE, CREATE SEQUENCE TO tienda_usuarios';
    END IF;
    SELECT COUNT(*) INTO cantidad FROM dba_users WHERE username='TIENDA_PRODUCTOS';
    IF cantidad=0 THEN
        EXECUTE IMMEDIATE 'CREATE USER tienda_productos IDENTIFIED BY "$env:PRODUCTOS_DB_PASSWORD" DEFAULT TABLESPACE users QUOTA 20M ON users';
        EXECUTE IMMEDIATE 'GRANT CREATE SESSION, CREATE TABLE, CREATE SEQUENCE TO tienda_productos';
    END IF;
    SELECT COUNT(*) INTO cantidad FROM dba_users WHERE username='TIENDA_PEDIDOS';
    IF cantidad=0 THEN
        EXECUTE IMMEDIATE 'CREATE USER tienda_pedidos IDENTIFIED BY "$env:PEDIDOS_DB_PASSWORD" DEFAULT TABLESPACE users QUOTA 20M ON users';
        EXECUTE IMMEDIATE 'GRANT CREATE SESSION, CREATE TABLE, CREATE SEQUENCE TO tienda_pedidos';
    END IF;
END;
/
EXIT
"@
$sql | docker exec -i tienda-semana2-oracle sqlplus -s / as sysdba
if ($LASTEXITCODE -ne 0) { throw 'Error al crear los esquemas Oracle.' }

foreach ($tipo in @('usuarios', 'productos')) {
    $usuario = [Environment]::GetEnvironmentVariable($tipo.ToUpper() + '_DB_USER')
    $clave = [Environment]::GetEnvironmentVariable($tipo.ToUpper() + '_DB_PASSWORD')
    $consulta = @"
WHENEVER SQLERROR EXIT SQL.SQLCODE
SET HEADING OFF FEEDBACK OFF ECHO OFF
CONNECT $usuario/"$clave"@FREEPDB1
SELECT COUNT(*) FROM user_tables WHERE table_name=UPPER('$tipo');
EXIT
"@
    $salida = $consulta | docker exec -i tienda-semana2-oracle sqlplus -s /nolog
    if ($LASTEXITCODE -ne 0) { throw "No se pudo conectar al esquema $usuario." }
    $conteos = @($salida | Where-Object { $_.Trim() -match '^\d+$' })
    if ($conteos.Count -ne 1) { throw "No se pudo comprobar la tabla $tipo." }
    if ([int]$conteos[0].Trim() -eq 0) {
        $archivo = if ($tipo -eq 'usuarios') { '01_usuarios.sql' } else { '02_productos.sql' }
        $contenido = Get-Content -LiteralPath "database/$archivo" -Raw
        $carga = "WHENEVER SQLERROR EXIT SQL.SQLCODE`nCONNECT $usuario/`"$clave`"@FREEPDB1`n$contenido`nEXIT"
        $carga | docker exec -i tienda-semana2-oracle sqlplus -s /nolog
        if ($LASTEXITCODE -ne 0) { throw "Error cargando $archivo." }
    } else {
        Write-Host "La tabla $tipo ya existe; se conservan sus datos."
    }
    $archivoMigracion = if ($tipo -eq 'usuarios') { '04_recuperacion.sql' } else { '05_catalogo_utf8.sql' }
    $migracion = Get-Content -LiteralPath "database/$archivoMigracion" -Raw
    $carga = "WHENEVER SQLERROR EXIT SQL.SQLCODE`nCONNECT $usuario/`"$clave`"@FREEPDB1`n$migracion`nEXIT"
    $carga | docker exec -i tienda-semana2-oracle sqlplus -s /nolog
    if ($LASTEXITCODE -ne 0) { throw "Error aplicando $archivoMigracion." }
}

$migracionPedidos = Get-Content -LiteralPath 'database/06_pedidos.sql' -Raw
$cargaPedidos = "WHENEVER SQLERROR EXIT SQL.SQLCODE`nCONNECT $env:PEDIDOS_DB_USER/`"$env:PEDIDOS_DB_PASSWORD`"@FREEPDB1`n$migracionPedidos`nEXIT"
$cargaPedidos | docker exec -i tienda-semana2-oracle sqlplus -s /nolog
if ($LASTEXITCODE -ne 0) { throw 'Error preparando las tablas de pedidos.' }

Write-Host 'Oracle listo en localhost:1521/FREEPDB1.'
