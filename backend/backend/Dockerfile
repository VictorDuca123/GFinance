FROM node:26-bookworm-slim AS site
ENV CI=1 EXPO_NO_TELEMETRY=1
WORKDIR /mobile
COPY mobile/package.json mobile/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY mobile/ ./
# Poucos processos: o servidor de build do Render falhava nesta etapa (suspeita: falta de memória).
RUN npx expo export -p web --max-workers 2 --output-dir dist

FROM maven:3.9-eclipse-temurin-21 AS backend
WORKDIR /backend
COPY backend/backend/pom.xml ./
RUN mvn -B -q dependency:go-offline
COPY backend/backend/src ./src
COPY --from=site /mobile/dist ./src/main/resources/static
RUN mvn -B -q -DskipTests package && cp target/backend-*.jar /backend/gfinance.jar

FROM eclipse-temurin:21-jre-noble
RUN groupadd --system gfinance && useradd --system --gid gfinance --no-create-home --shell /usr/sbin/nologin gfinance
WORKDIR /app
COPY --from=backend /backend/gfinance.jar /app/gfinance.jar
USER gfinance
ENV SPRING_PROFILES_ACTIVE=prod
EXPOSE 8080
ENTRYPOINT ["java", \
  "-XX:MaxRAMPercentage=60", \
  "-Xss512k", \
  "-XX:+UseSerialGC", \
  "-XX:MaxMetaspaceSize=128m", \
  "-XX:ReservedCodeCacheSize=48m", \
  "-XX:+ExitOnOutOfMemoryError", \
  "-Djava.security.egd=file:/dev/urandom", \
  "-jar", "/app/gfinance.jar"]
