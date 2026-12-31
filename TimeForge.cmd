@echo off
setlocal
cd /d "%~dp0"
title Time Forge
rem The Claude and Codex installers use these folders. Claude does not add its own to PATH.
set "PATH=%PATH%;%USERPROFILE%\.local\bin;%LOCALAPPDATA%\Programs\OpenAI\Codex\bin"
for %%K in (OPENAI_API_KEY CODEX_API_KEY OPENAI_BASE_URL ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL CLAUDE_CODE_OAUTH_TOKEN CLAUDE_CODE_USE_BEDROCK CLAUDE_CODE_USE_VERTEX CLAUDE_CODE_USE_FOUNDRY) do set "%%K="
:menu
cls
echo  TIME FORGE    /    BP-01
echo  %CD%
echo.
echo  1   Watch studio with Claude or Codex chat
echo  2   Codex       new coding session
echo  3   Codex       resume a session
echo  4   Claude Code new coding session
echo  5   Claude Code resume a session
echo  6   Sign in to Codex with ChatGPT
echo  7   Sign in to Claude Code with Claude
echo  8   Offline watch editor
echo  Q   Quit
echo.
echo  Use subscription sign-in. Check provider usage and paid extras.
choice /c 12345678Q /n /m " Choose: "
if errorlevel 9 exit /b
if errorlevel 8 goto offline
if errorlevel 7 goto claudeLogin
if errorlevel 6 goto codexLogin
if errorlevel 5 goto claudeResume
if errorlevel 4 goto claudeNew
if errorlevel 3 goto codexResume
if errorlevel 2 goto codexNew
if errorlevel 1 goto studio
exit /b
:offline
start "" "Atelier3D.html"
goto menu
:studio
where py >nul 2>&1
if errorlevel 1 goto python
py -3 studio.py
goto done
:python
python studio.py
goto done
:codexLogin
where codex >nul 2>&1 || goto needCodex
call codex login
goto done
:codexNew
set "MODE="
goto codexRun
:codexResume
set "MODE=resume"
:codexRun
where codex >nul 2>&1 || goto needCodex
call codex login status 2>&1 | findstr /i /c:"using ChatGPT" >nul
if errorlevel 1 goto codexLogin
call codex %MODE% -c forced_login_method=chatgpt -c model_provider=openai
goto done
:claudeLogin
where claude >nul 2>&1 || goto needClaude
call claude auth login
goto done
:claudeNew
set "MODE="
goto claudeRun
:claudeResume
set "MODE=--resume"
:claudeRun
where claude >nul 2>&1 || goto needClaude
call claude auth status | powershell.exe -NoProfile -Command "$a = ($input | Out-String | ConvertFrom-Json); if ($a.loggedIn -and $a.authMethod -eq 'claude.ai') {exit 0}; exit 1"
if errorlevel 1 goto claudeLogin
call claude %MODE%
goto done
:needCodex
echo Install Codex CLI, then reopen this launcher.
start "" "https://developers.openai.com/codex/cli/"
goto done
:needClaude
echo Install Claude Code, then reopen this launcher.
start "" "https://code.claude.com/docs/en/setup"
:done
pause
goto menu
