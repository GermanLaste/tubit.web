@echo off
setlocal
set "ps=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
echo TuBit Tecnico - Configurar respaldo en esta cuenta de Windows
echo.
echo 1. Aplica una sola vez supabase\migrations\010_respaldo_pc.sql en tu proyecto privado.
echo 2. Ejecuta tambien la instruccion que aparece abajo para autorizar esta PC.
echo.
"%ps%" -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0scripts\respaldo.ps1" Preparar
if errorlevel 1 goto fin
echo.
echo Si la PC ya estaba autorizada, no repitas el alta.
echo 3. Despues de autorizarla, presiona una tecla para descargar y activar.
echo Para cancelar, cerra la ventana.
pause >nul
"%ps%" -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0scripts\respaldo.ps1" Activar
:fin
pause
