@echo off
title MedBill Medical Billing Launcher
echo ===================================================
echo   MedBill Launcher
echo ===================================================
echo.

:: Check for python in PATH
where python >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo Python detected. Starting local web server...
    python "%~dp0server.py"
) else (
    echo WARNING: Python is not detected in your PATH.
    echo Opening index.html directly in your default browser.
    echo.
    echo Note: Some browser features (like localStorage or page navigation)
    echo might have security restrictions when run directly from a file:// URL.
    echo.
    start "" "%~dp0index.html"
    pause
)
