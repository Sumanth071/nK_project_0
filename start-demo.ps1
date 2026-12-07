# SafeText AI - One-Command Demo Launcher (MongoDB + FastAPI + React Vite)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "=== SafeText AI Demo Launcher ===" -ForegroundColor Cyan

# 1. Ensure backend/.env exists
if (-not (Test-Path "$Root\backend\.env")) {
    Copy-Item "$Root\backend\.env.example" "$Root\backend\.env"
}

# 2. Start portable MongoDB only if configured for localhost and port 27017 is not listening
$envText = Get-Content "$Root\backend\.env" -Raw
if ($envText -match "MONGODB_URI=mongodb://(localhost|127\.0\.0\.1)") {
    $mongoUp = Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -InformationLevel Quiet -WarningAction SilentlyContinue
    if (-not $mongoUp) {
        $mongod = Get-ChildItem "$env:USERPROFILE\.local\mongodb" -Recurse -Filter "mongod.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $mongod) {
            Write-Error "mongod.exe not found under $env:USERPROFILE\.local\mongodb and port 27017 is not listening."
        }
        $dataDir = "$env:USERPROFILE\.local\mongodb-data"
        New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
        Write-Host "Starting MongoDB on 127.0.0.1:27017..." -ForegroundColor Yellow
        Start-Process -FilePath $mongod.FullName -ArgumentList "--dbpath `"$dataDir`" --bind_ip 127.0.0.1 --port 27017" -WindowStyle Minimized
        Start-Sleep -Seconds 3
    } else {
        Write-Host "MongoDB already running on 127.0.0.1:27017." -ForegroundColor Green
    }
} else {
    Write-Host "Using remote MongoDB URI from backend/.env." -ForegroundColor Green
}

# 3. Launch Backend (FastAPI + Uvicorn) if port 8000 is not already listening
$apiUp = Test-NetConnection -ComputerName 127.0.0.1 -Port 8000 -InformationLevel Quiet -WarningAction SilentlyContinue
if (-not $apiUp) {
    Write-Host "Starting FastAPI Backend on http://127.0.0.1:8000 ..." -ForegroundColor Yellow
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$Root\backend`"; .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000"
} else {
    Write-Host "FastAPI Backend already running on http://127.0.0.1:8000." -ForegroundColor Green
}

# 4. Launch Frontend (React + Vite) if port 5173 is not already listening
$feUp = Test-NetConnection -ComputerName 127.0.0.1 -Port 5173 -InformationLevel Quiet -WarningAction SilentlyContinue
if (-not $feUp) {
    Write-Host "Starting React Frontend on http://localhost:5173 ..." -ForegroundColor Yellow
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd `"$Root\frontend`"; npm run dev"
} else {
    Write-Host "React Frontend already running on http://localhost:5173." -ForegroundColor Green
}

Write-Host "SafeText AI is launching! Open http://localhost:5173 (Swagger: http://127.0.0.1:8000/docs)" -ForegroundColor Green
