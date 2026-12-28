$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Push-Location $Root
try {
    python scripts/setup_env.py
    if ($LASTEXITCODE -ne 0) { throw 'Environment setup failed' }
    python -m venv server/.venv
    if ($LASTEXITCODE -ne 0) { throw 'Virtual environment setup failed' }
    & ./server/.venv/Scripts/python.exe -m pip install -r server/requirements-lock.txt
    if ($LASTEXITCODE -ne 0) { throw 'Server dependencies failed to install' }
    Push-Location client
    try {
        if (Test-Path package-lock.json) { npm ci } else { npm install }
        if ($LASTEXITCODE -ne 0) { throw 'Client dependencies failed to install' }
    } finally { Pop-Location }
    Write-Host 'Dependencies installed. Run the Alembic migration command in README.md before starting Lumi.'
} finally { Pop-Location }
