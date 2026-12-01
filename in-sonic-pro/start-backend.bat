@echo off
title IN-SONIC - Servidor Backend API (Puerto 5000)
echo ===================================================
echo   INICIANDO SERVIDOR BACKEND REST API (IN-SONIC)
echo   Puerto: http://127.0.0.1:5000
echo   Base de Datos: Supabase PostgreSQL
echo ===================================================
echo.
cd /d "c:\IN-Sonic\in-sonic-pro\backend"
npm run dev
pause
