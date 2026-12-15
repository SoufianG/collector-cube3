// Stub du Service Annonces (contrat C1) pour tester la démo sécurité sans dépendre de P2.
// Zéro dépendance : Node >= 20. Vérifie un JWT RS256 avec les clés publiques (JWKS) de l'émetteur.
// Le vrai service est livré par P2 dans app/annonces/ ; ce fichier sert de référence et de plan B.
//
//   OIDC_ISSUER_URL=http://localhost:8081/realms/collector OIDC_AUDIENCE=collector-api node server.mjs
import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT ?? 8080);
const ISSUER = process.env.OIDC_ISSUER_URL;
const AUDIENCE = process.env.OIDC_AUDIENCE ?? 'collector-api';
const ROLES_CLAIM = 'https://collector.shop/roles';
if (!ISSUER) { console.error('OIDC_ISSUER_URL manquant'); process.exit(1); }

// --- JWKS : découverte OIDC puis cache des clés publiques (renouvelé si kid inconnu = rotation)
let jwks = new Map();
async function refreshKeys() {
  const conf = await (await fetch(ISSUER.replace(/\/$/, '') + '/.well-known/openid-configuration')).json();
  const { keys } = await (await fetch(conf.jwks_uri)).json();
  jwks = new Map(keys.filter(k => k.use !== 'enc' && k.kty === 'RSA')
    .map(k => [k.kid, crypto.createPublicKey({ key: k, format: 'jwk' })]));
}

const b64json = s => JSON.parse(Buffer.from(s, 'base64url').toString());
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

async function verify(authz) {
  const m = /^Bearer (.+)$/.exec(authz ?? '');
  if (!m) throw new HttpError(401, 'jeton absent');
  const [h, p, s] = m[1].split('.');
  if (!s) throw new HttpError(401, 'jeton mal formé');
  const header = b64json(h);
  if (header.alg !== 'RS256') throw new HttpError(401, `algorithme refusé : ${header.alg}`); // bloque alg=none / HS256
  if (!jwks.has(header.kid)) await refreshKeys();
  const key = jwks.get(header.kid);
  if (!key) throw new HttpError(401, 'clé de signature inconnue');
  const ok = crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), key, Buffer.from(s, 'base64url'));
  if (!ok) throw new HttpError(401, 'signature invalide');
  const c = b64json(p);
  const now = Date.now() / 1000;
  if (c.iss !== ISSUER) throw new HttpError(401, `émetteur inattendu : ${c.iss}`);
  if (![].concat(c.aud).includes(AUDIENCE)) throw new HttpError(401, 'audience incorrecte');
  if (c.exp < now - 30) throw new HttpError(401, 'jeton expiré');
  return c;
}

function requireRole(claims, role) {
  const roles = claims[ROLES_CLAIM] ?? [];
  if (!roles.includes(role)) throw new HttpError(403, `rôle "${role}" requis, rôles du jeton : ${JSON.stringify(roles)}`);
}

const annonces = [{ id: 1, title: 'Cassette Walkman 1984', price: 35, seller: 'demo' }];
let nextId = 2;
const send = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
const readBody = req => new Promise(r => { let d = ''; req.on('data', c => (d += c)); req.on('end', () => r(d)); });

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { status: 'ok' });
    if (req.method === 'GET' && url.pathname === '/api/annonces') return send(res, 200, annonces);
    if (req.method === 'POST' && url.pathname === '/api/annonces') {
      const c = await verify(req.headers.authorization); requireRole(c, 'vendeur');
      // Corps du POST : contrat C1 (title 3-120 car., price > 0 obligatoires ; champs inconnus ignorés)
      let b; try { b = JSON.parse((await readBody(req)) || '{}'); } catch { return send(res, 400, { error: 'JSON invalide' }); }
      const okTitle = typeof b.title === 'string' && b.title.length >= 3 && b.title.length <= 120;
      const okPrice = typeof b.price === 'number' && b.price > 0;
      if (!okTitle || !okPrice) return send(res, 400, { error: 'title (3 à 120 car.) et price (> 0) obligatoires' });
      const a = { id: nextId++, title: b.title, price: b.price, seller: c.sub };
      annonces.push(a); return send(res, 201, a);
    }
    const del = /^\/api\/annonces\/(\d+)$/.exec(url.pathname);
    if (req.method === 'DELETE' && del) {
      const c = await verify(req.headers.authorization); requireRole(c, 'admin');
      const i = annonces.findIndex(a => a.id === Number(del[1]));
      if (i < 0) return send(res, 404, { error: 'introuvable' });
      annonces.splice(i, 1); res.writeHead(204); return res.end();
    }
    send(res, 404, { error: 'route inconnue' });
  } catch (e) {
    send(res, e.status ?? 500, { error: e.status ? e.message : 'erreur interne' });
    if (!e.status) console.error(e);
  }
}).listen(PORT, () => console.log(`stub Annonces sur :${PORT} — émetteur ${ISSUER}`));
