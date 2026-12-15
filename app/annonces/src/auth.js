import { createRemoteJWKSet, jwtVerify } from 'jose';

// Vérification des jetons JWT émis par le serveur d'autorisation (contrat C2).
// Le service ne connaît que OIDC_ISSUER_URL : il découvre les clés publiques (JWKS)
// via /.well-known/openid-configuration. On passe donc de Keycloak à Auth0 sans toucher au code.
//
// Vérifications, dans l'ordre fixé par C2 :
//   1. signature RS256 avec la clé du JWKS désignée par le « kid » (JWKS rechargé si kid inconnu)
//   2. « iss » ÉGAL à OIDC_ISSUER_URL
//   3. « aud » contient OIDC_AUDIENCE
//   4. « exp » non dépassé
//   5. rôle présent dans le claim https://collector.shop/roles

export const ROLES_CLAIM = 'https://collector.shop/roles';

export class AuthError extends Error {
  constructor(statusCode, message, options) {
    super(message, options);
    this.statusCode = statusCode;
  }
}

/** Rôles du jeton : uniquement le claim commun à Keycloak et Auth0 (contrat C2). */
export function extractRoles(payload) {
  const value = payload?.[ROLES_CLAIM];
  return Array.isArray(value) ? value.filter((r) => typeof r === 'string') : [];
}

export function createTokenVerifier({ issuerUrl, audience, fetchImpl = fetch, jwksCooldownMs = 30_000 }) {
  let discoveryPromise;

  function discover() {
    if (!discoveryPromise) {
      const url = `${issuerUrl.replace(/\/+$/, '')}/.well-known/openid-configuration`;
      discoveryPromise = fetchImpl(url)
        .then(async (res) => {
          if (!res.ok) throw new Error(`découverte OIDC impossible (${res.status})`);
          const doc = await res.json();
          if (!doc.issuer || !doc.jwks_uri) throw new Error('document de découverte OIDC incomplet');
          // Un émetteur qui annonce un autre nom que celui configuré est une erreur de configuration.
          if (doc.issuer !== issuerUrl) {
            throw new Error(`émetteur annoncé « ${doc.issuer} » différent de OIDC_ISSUER_URL « ${issuerUrl} »`);
          }
          // jose recharge le JWKS quand le kid est inconnu (rotation des clés),
          // au plus une fois par période de cooldown pour ne pas se faire inonder.
          return createRemoteJWKSet(new URL(doc.jwks_uri), { cooldownDuration: jwksCooldownMs });
        })
        .catch((err) => {
          discoveryPromise = undefined; // on réessaiera au prochain appel
          throw err;
        });
    }
    return discoveryPromise;
  }

  return async function verify(token) {
    let jwks;
    try {
      jwks = await discover();
    } catch (err) {
      throw new AuthError(503, "serveur d'autorisation indisponible", { cause: err });
    }
    try {
      const { payload } = await jwtVerify(token, jwks, {
        algorithms: ['RS256'], // refuse « none », HS256 (confusion de clé) et tout autre algorithme
        issuer: issuerUrl,
        audience,
        clockTolerance: 30,
      });
      return payload;
    } catch {
      throw new AuthError(401, 'jeton invalide ou expiré');
    }
  };
}

function bearerToken(request) {
  const header = request.headers.authorization;
  if (typeof header !== 'string') return undefined;
  const [scheme, token] = header.split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : undefined;
}

/**
 * Fabrique les preHandlers Fastify « requireRole(role) ».
 * Avec AUTH_DISABLED=true, un utilisateur fictif possédant tous les rôles est injecté.
 */
export function createAuth({ authDisabled, verify }) {
  async function authenticate(request) {
    if (authDisabled) {
      return { sub: 'dev', username: 'dev', roles: ['acheteur', 'vendeur', 'admin'] };
    }
    const token = bearerToken(request);
    if (!token) throw new AuthError(401, 'jeton Bearer manquant');
    const payload = await verify(token);
    return {
      sub: payload.sub,
      username: payload.preferred_username ?? payload.nickname ?? payload.sub,
      roles: extractRoles(payload),
    };
  }

  function requireRole(role) {
    return async function (request, reply) {
      try {
        request.user = await authenticate(request);
      } catch (err) {
        if (err instanceof AuthError) {
          if (err.statusCode === 401) reply.header('WWW-Authenticate', 'Bearer realm="collector"');
          if (err.statusCode === 503) request.log.error({ cause: err.cause?.message }, err.message);
          return reply.code(err.statusCode).send({ error: err.message });
        }
        throw err;
      }
      if (!request.user.roles.includes(role)) {
        return reply.code(403).send({ error: `rôle « ${role} » requis` });
      }
    };
  }

  return { requireRole };
}
