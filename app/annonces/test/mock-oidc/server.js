// Faux serveur d'autorisation OIDC, POUR LES TESTS UNIQUEMENT. Ne jamais le déployer.
// Il publie un document de découverte et un JWKS, et fabrique à la demande des jetons
// valides ou volontairement piégés, pour tester les refus du service (contrat C2).
// Aucune dépendance : uniquement des modules Node.js.
//
//   GET /token?sub=bob&roles=vendeur,acheteur   jeton RS256 valide
//       &aud=autre-api                          mauvaise audience
//       &exp=-60                                expiré (durée de vie en secondes)
//       &iss=http://pirate                      mauvais émetteur
//       &alg=none                               jeton non signé
//       &alg=HS256                              confusion de clé : HMAC signé avec la clé PUBLIQUE
//       &forge=1                                charge utile modifiée après signature
//   POST /rotate                                nouvelle paire de clés (rotation, nouveau kid)

import { createServer } from 'node:http';
import { createHmac, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROLES_CLAIM = 'https://collector.shop/roles';
const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');

function newKey() {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const kid = randomUUID();
  return {
    kid,
    privateKey,
    publicPem: publicKey.export({ type: 'spki', format: 'pem' }),
    jwk: { ...publicKey.export({ format: 'jwk' }), kid, alg: 'RS256', use: 'sig' },
  };
}

export function createMockIssuer({ issuer } = {}) {
  let key = newKey();

  function mintToken(defaultIss, query) {
    const now = Math.floor(Date.now() / 1000);
    const sub = query.get('sub') ?? 'test-user';
    const payload = {
      iss: query.get('iss') ?? defaultIss,
      sub,
      aud: query.get('aud') ?? 'collector-api',
      iat: now,
      exp: now + Number(query.get('exp') ?? 300),
      preferred_username: sub,
      [ROLES_CLAIM]: (query.get('roles') ?? '').split(',').filter(Boolean),
    };
    const alg = query.get('alg') ?? 'RS256';
    const header = b64url({ alg, typ: 'JWT', kid: key.kid });
    const data = `${header}.${b64url(payload)}`;

    if (alg === 'none') return `${data}.`;
    if (alg === 'HS256') return `${data}.${createHmac('sha256', key.publicPem).update(data).digest('base64url')}`;

    const signature = sign('RSA-SHA256', Buffer.from(data), key.privateKey).toString('base64url');
    if (query.get('forge')) {
      const forged = b64url({ ...payload, sub: 'mallory', [ROLES_CLAIM]: ['admin'] });
      return `${header}.${forged}.${signature}`;
    }
    return `${data}.${signature}`;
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
    if (url.pathname === '/jwks') return json(200, { keys: [key.jwk] });
    if (url.pathname === '/token') return json(200, { access_token: mintToken(iss, url.searchParams) });
    if (url.pathname === '/rotate' && req.method === 'POST') {
      key = newKey();
      return json(200, { kid: key.kid });
    }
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
