@echo off
echo ===================================================
echo  Mengompilasi SIPANDA - Sistem Parkir Kendaraan v2
echo ===================================================
if not exist out mkdir out
javac -d out -sourcepath src src/com/sipanda/web/SipandaServer.java
if %errorlevel% neq 0 (
    echo Gagal kompilasi! Pastikan JDK sudah terinstall.
    pause
    exit /b %errorlevel%
)
echo Menjalankan server SIPANDA di http://localhost:8080 ...
start http://localhost:8080
java -cp out com.sipanda.web.SipandaServer
pause
