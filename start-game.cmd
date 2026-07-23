@echo off
REM ===== Crystal Dash 3D — double-click to play with saving =====
REM Starts the local progress server and opens the game in your browser.
REM Close this window to stop the game server.
setlocal
cd /d "%~dp0backend"

REM First-time setup: create a virtual environment and install dependencies.
if not exist ".venv\Scripts\python.exe" (
  echo First-time setup, please wait a moment...
  python -m venv .venv
  ".venv\Scripts\python.exe" -m pip install --quiet --upgrade pip
  ".venv\Scripts\python.exe" -m pip install --quiet -r requirements.txt
)

set "BRAVE=%LOCALAPPDATA%\BraveSoftware\Brave-Browser\Application\brave.exe"
REM Open the game shortly after the server starts (give uvicorn a moment).
if exist "%BRAVE%" (
  start "" cmd /c "timeout /t 2 >nul & start """" ""%BRAVE%"" http://localhost:8000"
) else (
  start "" cmd /c "timeout /t 2 >nul & start """" http://localhost:8000"
)

echo.
echo  Crystal Dash 3D is starting at http://localhost:8000
echo  Keep this window open while playing. Close it to stop.
echo.
".venv\Scripts\python.exe" -m uvicorn app:app --host 127.0.0.1 --port 8000
