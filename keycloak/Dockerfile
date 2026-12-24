FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY pom.xml .
COPY src src
RUN mvn -B -DskipTests package

FROM quay.io/keycloak/keycloak:26.0 AS runtime
COPY --from=build /workspace/target/*.jar /opt/keycloak/providers/
