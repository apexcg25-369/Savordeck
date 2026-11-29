@echo off
title SavorDeck — Recipe Books From Anywhere
echo Starting SavorDeck (Live Extractor + Web App)...
set NODE_OPTIONS=--use-system-ca
if exist "C:\00 apps\savordeck\node_modules" (
  cd /d "C:\00 apps\savordeck"
) else (
  cd /d "%~dp0"
)
start "" http://localhost:5179
npm run dev
