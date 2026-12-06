FROM eclipse-temurin:17-jdk
WORKDIR /app

COPY src/ src/
COPY web/ web/

RUN javac -encoding UTF-8 -d out -sourcepath src src/com/sipanda/web/SipandaServer.java

CMD ["java", "-cp", "out", "com.sipanda.web.SipandaServer"]