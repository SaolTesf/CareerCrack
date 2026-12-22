FROM eclipse-temurin:26-jdk AS build

WORKDIR /workspace
COPY server/mvnw server/pom.xml ./
COPY server/.mvn .mvn
RUN chmod +x mvnw && ./mvnw -B dependency:go-offline
COPY server/src ./src
RUN ./mvnw -B -DskipTests package

FROM eclipse-temurin:26-jre

WORKDIR /app
COPY --from=build /workspace/target/careercrack-0.0.1-SNAPSHOT.jar /app/careercrack.jar
ENV SPRING_PROFILES_ACTIVE=prod
USER 10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/careercrack.jar"]
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+UseSerialGC"