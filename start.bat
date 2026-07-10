@echo off
cd /d "%~dp0"

start "Worker Monitoring - Backend" cmd /k "cd backend && venv\Scripts\python.exe -m uvicorn app.main:app --port 8001"
start "Worker Monitoring - Frontend" cmd /k "cd frontend && npm run dev -- --host"

timeout /t 4 /nobreak >nul
start http://localhost:5173
