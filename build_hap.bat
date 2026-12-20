@echo off
chcp 65001 >nul
REM ============================================================
REM  一键构建 HAP（在装好 DevEco Studio 并签名的机器上运行）
REM  用法：双击本文件，或命令行执行 build_hap.bat
REM ============================================================

echo.
echo [1/4] 定位 hvigorw ...
set "HW="
if exist "%~dp0hvigorw.bat" set "HW=%~dp0hvigorw.bat"
if not defined HW (
  echo 未找到工程根目录的 hvigorw.bat。
  echo 请用 DevEco Studio 打开工程并点一次 Sync Now，IDE 会自动生成 hvigorw 系列文件。
  pause
  exit /b 1
)
echo    找到：%HW%

echo.
echo [2/4] 检查签名配置 ...
if exist "%~dp0.sign\sign-config.json5" (
  echo    签名配置存在（.sign\sign-config.json5）
) else (
  findstr /C:"material" "%~dp0build-profile.json5" >nul 2>&1
  if errorlevel 1 (
    echo    警告：未检测到签名信息。请先完成自动签名：
    echo    File -^> Project Structure -^> Project -^> Signing Configs
    echo    -^> 勾选 Automatically generate signature -^> OK
    pause
    exit /b 1
  ) else (
    echo    签名配置存在（build-profile.json5）
  )
)

echo.
echo [3/4] 清理旧产物（必须，否则打包器会把旧页面追加进新 HAP）...
if exist "%~dp0entry\build\default\outputs\default\bin" del /q "%~dp0entry\build\default\outputs\default\bin\*.bin" 2>nul
if exist "%~dp0entry\build\default\outputs\default" del /q "%~dp0entry\build\default\outputs\default\*.hap" 2>nul
echo    清理完成

echo.
echo [3/4] 构建 HAP ...
call "%HW%" assembleHap --mode module -p product=default -p buildMode=debug --no-daemon
if errorlevel 1 (
  echo    构建失败，请把上方报错原文发给助手。
  pause
  exit /b 1
)
echo    构建命令执行完成

echo.
echo [4/4] 定位产物 ...
set "HAP=%~dp0entry\build\default\outputs\default\entry-default-signed.hap"
if exist "%HAP%" (
  echo    [OK] HAP 已生成：
  echo    %HAP%
  echo.
  echo 下一步：把该文件拷到手机的 内部存储\haps\ 目录，
  echo 再用「应用调测助手」安装到手表。
) else (
  echo    [!] 未找到签名 HAP，实际产物如下：
  dir /s /b "%~dp0entry\build\*.hap" 2>nul
  echo    如果没有 -signed 后缀，说明签名未生效。
)
echo.
pause
