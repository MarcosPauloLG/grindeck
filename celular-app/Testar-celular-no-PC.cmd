@echo off
cd /d "%~dp0"
if not exist www\proto.js node scripts\copiar-proto.js
node testar-no-pc.js
pause
