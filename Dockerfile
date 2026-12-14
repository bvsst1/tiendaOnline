FROM maven:3.9.14-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml ./
COPY usuarios-service/pom.xml usuarios-service/pom.xml
COPY productos-service/pom.xml productos-service/pom.xml
COPY pedidos-service/pom.xml pedidos-service/pom.xml
ARG SERVICE
COPY ${SERVICE}/src ${SERVICE}/src
RUN mvn -B -pl "$SERVICE" -am -DskipTests package && cp "$SERVICE"/target/*.jar /app/service.jar

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/service.jar .
USER 10001
ENTRYPOINT ["java", "-jar", "service.jar"]
