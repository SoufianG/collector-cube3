// Configuration du service, lue uniquement depuis les variables d'environnement (contrat C1).

export function loadConfig(env = process.env) {
  const authDisabled = env.AUTH_DISABLED === 'true';
  const issuerUrl = env.OIDC_ISSUER_URL?.trim() || undefined;

  if (!authDisabled && !issuerUrl) {
    throw new Error(
      'OIDC_ISSUER_URL est obligatoire (ou AUTH_DISABLED=true pour un usage local uniquement).',
    );
  }

  const port = Number.parseInt(env.PORT ?? '8080', 10);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`PORT invalide : ${env.PORT}`);
  }

  return {
    port,
    host: env.HOST ?? '0.0.0.0',
    authDisabled,
    issuerUrl,
    audience: env.OIDC_AUDIENCE?.trim() || undefined,
    logLevel: env.LOG_LEVEL ?? 'info',
  };
}
