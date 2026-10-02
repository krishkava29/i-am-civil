@echo off
rem Double-click this file to rebuild the full film from its 5 parts.
cd /d "%~dp0"
copy /b CIVIL_ENGINEERING_3D.mp4.part0 + CIVIL_ENGINEERING_3D.mp4.part1 + CIVIL_ENGINEERING_3D.mp4.part2 + CIVIL_ENGINEERING_3D.mp4.part3 + CIVIL_ENGINEERING_3D.mp4.part4 CIVIL_ENGINEERING_3D.mp4
echo.
echo Done: CIVIL_ENGINEERING_3D.mp4 is ready in this folder.
pause
