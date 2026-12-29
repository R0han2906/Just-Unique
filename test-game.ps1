# Quick Test Script for Just Unique Game
# This script verifies the game is working correctly

Write-Host "🎮 Testing Just Unique Game..." -ForegroundColor Cyan
Write-Host ""

# Test 1: Check if dist folder exists
Write-Host "1️⃣  Checking if frontend is built..." -NoNewline
if (Test-Path "dist") {
    Write-Host " ✅ dist folder exists" -ForegroundColor Green
} else {
    Write-Host " ❌ dist folder missing!" -ForegroundColor Red
    Write-Host "   Run: npx vite build" -ForegroundColor Yellow
    exit 1
}

# Test 2: Check node_modules
Write-Host "2️⃣  Checking dependencies..." -NoNewline
if (Test-Path "node_modules") {
    Write-Host " ✅ node_modules exists" -ForegroundColor Green
} else {
    Write-Host " ❌ node_modules missing!" -ForegroundColor Red
    Write-Host "   Run: npm install" -ForegroundColor Yellow
    exit 1
}

# Test 3: TypeScript check
Write-Host "3️⃣  Running TypeScript check..." -NoNewline
$tscResult = npm run typecheck 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host " ✅ No type errors" -ForegroundColor Green
} else {
    Write-Host " ❌ TypeScript errors found" -ForegroundColor Red
    Write-Host $tscResult
    exit 1
}

# Test 4: Run tests
Write-Host "4️⃣  Running game tests..." -ForegroundColor Cyan
$testResult = npx vitest run 2>&1
if ($LASTEXITCODE -eq 0) {
    # Count passed tests
    $passedLine = $testResult | Select-String "Tests.*passed"
    Write-Host " ✅ $passedLine" -ForegroundColor Green
} else {
    Write-Host " ❌ Some tests failed" -ForegroundColor Red
    Write-Host $testResult
    exit 1
}

Write-Host ""
Write-Host "🎉 All checks passed! Your game is ready!" -ForegroundColor Green
Write-Host ""
Write-Host "To start the game:" -ForegroundColor Yellow
Write-Host "  node --import tsx server/index.ts" -ForegroundColor White
Write-Host ""
Write-Host "Then open: http://localhost:3000" -ForegroundColor Cyan
Write-Host ""
Write-Host "For deployment guide, see: DEPLOYMENT_GUIDE.md" -ForegroundColor Magenta
