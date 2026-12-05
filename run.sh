#!/bin/bash
mkdir -p out
javac -d out -sourcepath src src/com/sipanda/web/SipandaServer.java
echo "Membuka server SIPANDA di http://localhost:8080 ..."
java -cp out com.sipanda.web.SipandaServer
