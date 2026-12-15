// Faux serveur d'autorisation OIDC, POUR LES TESTS UNIQUEMENT. Ne jamais le déployer.
// Il publie un document de découverte et un JWKS, et fabrique des jetons RS256 à la demande,
// pour tester le service sans dépendre de Keycloak ou d'Auth0 (P4).
// Aucune dépendance : uniquement des modules Node.js.

import { createServer } from 'node:http';
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');

export function createMockIssuer({ issuer } = {}) {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const kid = randomUUID();
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid, alg: 'RS256', use: 'sig' };

  function signToken(payload) {
    const data = `${b64url({ alg: 'RS256', typ: 'JWT', kid })}.${b64url(payload)}`;
    return `${data}.${sign('RSA-SHA256', Buffer.from(data), privateKey).toString('base64url')}`;
  }

  // /token?sub=bob&roles=vendeur,acheteur&aud=collector-api&style=keycloak|auth0&exp=-60
  function mintToken(iss, query) {
    const now = Math.floor(Date.now() / 1000);
    const roles = (query.get('roles') ?? '').split(',').filter(Boolean);
    const sub = query.get('sub') ?? 'test-user';
    const payload = {
      iss,
      sub,
      aud: query.get('aud') ?? 'collector-api',
      iat: now,
      exp: now + Number(query.get('exp') ?? 300),
      preferred_username: sub,
    };
    if (query.get('style') === 'auth0') payload['https://collector.shop/roles'] = roles;
    else payload.realm_access = { roles };
    return signToken(payload);
  }

  return createServer((req, res) => {
    const iss = issuer ?? `http://${req.headers.host}`;
    const url = new URL(req.url, iss);
    const json = (code, body) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };

    if (url.pathname === '/.well-known/openid-configuration') {
      return json(200, { issuer: iss, jwks_uri: `${iss}/jwks` });
    }
    if (url.pathname === '/jwks') return json(200, { keys: [jwk] });
    if (url.pathname === '/token') return json(200, { access_token: mintToken(iss, url.searchParams) });
    if (url.pathname === '/health') return json(200, { status: 'ok' });
    return json(404, { error: 'not found' });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 9000);
  createMockIssuer({ issuer: process.env.ISSUER }).listen(port, '0.0.0.0', () => {
    console.log(`mock-oidc (TESTS UNIQUEMENT) à l'écoute sur ${port}, issuer=${process.env.ISSUER ?? 'auto'}`);
  });
}
