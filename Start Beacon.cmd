@echo off
setlocal enabledelayedexpansion
REM ── Beacon launcher ──────────────────────────────────────────────────────────
REM Double-click this file. On first run it creates a Python virtual environment
REM and installs dependencies; after that it just starts the server and opens the
REM dashboard in your browser. No command line needed.

cd /d "%~dp0"

set "PYEXE=backend\.venv\Scripts\python.exe"
set "PORT=4317"

if not exist "%PYEXE%" (
  echo First run: creating Python environment...
  where py >nul 2>nul
  if !errorlevel! == 0 (
    py -3 -m venv backend\.venv
  ) else (
    python -m venv backend\.venv
  )
  if not exist "%PYEXE%" (
    echo.
    echo ERROR: could not create the Python environment.
    echo Make sure Python 3.11+ is installed and on your PATH ^(https://python.org^).
    echo.
    pause
    exit /b 1
  )
  echo Installing dependencies ^(one time^)...
  "%PYEXE%" -m pip install --upgrade pip >nul
  "%PYEXE%" -m pip install -r backend\requirements.txt
  if !errorlevel! neq 0 (
    echo.
    echo ERROR: dependency installation failed. See the messages above.
    pause
    exit /b 1
  )
)

echo.
echo Starting Beacon on http://localhost:%PORT%
echo Close this window to stop the server.
echo.

REM Give the server a moment, then open the browser.
start "" cmd /c "timeout /t 2 >nul & start http://localhost:%PORT%"

cd backend
"..\%PYEXE%" -m uvicorn app.main:app --host 127.0.0.1 --port %PORT%

endlocal
