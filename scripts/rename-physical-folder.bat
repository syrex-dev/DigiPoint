@echo off
echo ========================================================
echo   DigiPoint: Sinkronisasi Fisik Nama Folder
echo ========================================================
echo Pastikan editor (VS Code / Antigravity) sudah ditutup sebelum melanjutkan.
echo.
pause

cd /d D:\Coding
if exist D:\Coding\DigiPoint (
    rmdir D:\Coding\DigiPoint
)
if exist D:\Coding\StreamPoint (
    ren StreamPoint DigiPoint
    mklink /J StreamPoint DigiPoint
    echo Folder fisik berhasil diubah menjadi D:\Coding\DigiPoint!
    echo Junction D:\Coding\StreamPoint -^> D:\Coding\DigiPoint tetap dipertahankan.
) else (
    echo D:\Coding\StreamPoint tidak ditemukan atau sudah di-rename.
)
pause
