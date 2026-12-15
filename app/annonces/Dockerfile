# Image du Service Annonces (contrat C1).
# Étape 1 : dépendances de production uniquement, sans scripts d'installation.
FROM node:24-trixie-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

# Étape 2 : image d'exécution « distroless » : ni shell, ni gestionnaire de paquets,
# utilisateur non root. Surface d'attaque et nombre de CVE réduits (vérifié par scan-image).
FROM gcr.io/distroless/nodejs24-debian13:nonroot
WORKDIR /app
ENV NODE_ENV=production \
    PORT=8080
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
USER 65532:65532
EXPOSE 8080
# L'entrypoint de l'image distroless est déjà « node ».
CMD ["src/server.js"]
