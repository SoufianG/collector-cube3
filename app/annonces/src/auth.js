import { createRemoteJWKSet, jwtVerify } from 'jose';

// Vérification des jetons JWT émis par le serveur d'autorisation (contrat C2).
// Le service ne connaît que OIDC_ISSUER_URL : il découvre les clés publiques (JWKS)
// via /.well-known/openid-configuration. On passe donc de Keycloak à Auth0 sans toucher au code.

export class AuthError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const ROLE_CLAIM_SUFFIX = '/roles';

/**
 * Extrait les rôles d'un jeton, quel que soit le fournisseur :
 * - Keycloak : realm_access.roles
 * - Auth0 : claim personnalisé avec espace de noms (ex. https://collector.shop/roles)
 * - générique : roles
 */
export function extractRoles(payload) {
  const roles = new Set();
  const add = (value) => Array.isArray(value) && value.forEach((r) => typeof r === 'string' && roles.add(r));

  add(payload?.realm_access?.roles);
  add(payload?.roles);
  for (const [key, value] of Object.entries(payload ?? {})) {
    if (key.endsWith(ROLE_CLAIM_SUFFIX)) add(value);
  }
  return [...roles];
}

export function createTokenVerifier({ issuerUrl, audience, fetchImpl = fetch }) {
  let discoveryPromise;

  function discover() {
    if (!discoveryPromise) {
      const url = `${issuerUrl.replace(/\/+$/, '')}/.well-known/openid-configuration`;
      discoveryPromise = fetchImpl(url)
        .then(async (res) => {
          if (!res.ok) throw new Error(`découverte OIDC impossible (${res.status})`);
          const doc = await res.json();
          if (!doc.issuer || !doc.jwks_uri) throw new Error('document de découverte OIDC incomplet');
          return { issuer: doc.issuer, jwks: createRemoteJWKSet(new URL(doc.jwks_uri)) };
        })
        .catch((err) => {
          discoveryPromise = undefined; // on réessaiera au prochain appel
          throw err;
        });
    }
    return discoveryPromise;
  }

  return async function verify(token) {
    let discovery;
    try {
      discovery = await discover();
    } catch (err) {
      throw new AuthError(503, `serveur d'autorisation injoignable : ${err.message}`);
    }
    try {
      const { payload } = await jwtVerify(token, discovery.jwks, {
        issuer: discovery.issuer,
        audience,
        algorithms: ['RS256'],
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
