# Faux serveur OIDC pour le stage test-integration. TESTS UNIQUEMENT, jamais déployé.
FROM node:24-alpine
WORKDIR /mock
COPY server.js .
USER node
EXPOSE 9000
CMD ["node", "server.js"]
