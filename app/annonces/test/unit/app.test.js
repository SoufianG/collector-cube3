import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../../src/app.js';
import { AuthError, ROLES_CLAIM } from '../../src/auth.js';
import { loadConfig } from '../../src/config.js';
import { ListingStore } from '../../src/store.js';

// Tests des routes en mémoire (fastify.inject), le serveur d'autorisation étant remplacé
// par une fonction verify() simulée : on teste la logique d'autorisation, pas le réseau.

const config = { authDisabled: false, issuerUrl: 'http://issuer.test', logLevel: 'silent' };
const USERS = {
  alice: { sub: 'alice', preferred_username: 'alice', [ROLES_CLAIM]: ['acheteur'] },
  bob: { sub: 'bob', preferred_username: 'bob', [ROLES_CLAIM]: ['acheteur', 'vendeur'] },
  admin: { sub: 'admin', preferred_username: 'admin', [ROLES_CLAIM]: ['admin'] },
};
const fakeVerify = async (token) => {
  if (token === 'down') throw new AuthError(503, 'injoignable');
  if (!USERS[token]) throw new AuthError(401, 'jeton invalide');
  return USERS[token];
};
const auth = (user) => ({ authorization: `Bearer ${user}` });
const validListing = {
  title: 'Cassette Walkman Sony 1985',
  description: 'Cassette originale, fonctionne parfaitement.',
  price: 80,
  shippingCost: 5,
  category: 'cassettes',
};

function setup(overrides = {}) {
  return buildApp({ config: { ...config, ...overrides }, verify: fakeVerify, store: new ListingStore() });
}

describe('GET /health', () => {
  it('répond 200 {"status":"ok"}', async () => {
    const res = await setup().inject({ method: 'GET', url: '/health' });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.json(), { status: 'ok' });
  });

  it('ajoute les en-têtes de sécurité, y compris sur une erreur', async () => {
    const app = setup();
    for (const res of [
      await app.inject({ method: 'GET', url: '/health' }),
      await app.inject({ method: 'POST', url: '/api/annonces', payload: validListing }),
    ]) {
      assert.equal(res.headers['x-content-type-options'], 'nosniff');
      assert.equal(res.headers['cache-control'], 'no-store');
      assert.match(res.headers['content-security-policy'], /frame-ancestors 'none'/);
    }
  });
});

describe('GET /api/annonces (catalogue public, F5)', () => {
  it('liste les annonces sans authentification', async () => {
    const res = await setup().inject({ method: 'GET', url: '/api/annonces' });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().length, 3);
  });

  it('filtre par catégorie', async () => {
    const res = await setup().inject({ method: 'GET', url: '/api/annonces?category=posters' });
    assert.deepEqual(res.json().map((l) => l.category), ['posters']);
  });

  it('retourne une annonce par identifiant, 404 sinon', async () => {
    const app = setup();
    const [first] = (await app.inject({ method: 'GET', url: '/api/annonces' })).json();
    assert.equal((await app.inject({ method: 'GET', url: `/api/annonces/${first.id}` })).json().id, first.id);
    const missing = await app.inject({ method: 'GET', url: '/api/annonces/00000000-0000-4000-8000-000000000000' });
    assert.equal(missing.statusCode, 404);
  });

  it('rejette un identifiant mal formé (400)', async () => {
    const res = await setup().inject({ method: 'GET', url: '/api/annonces/pas-un-uuid' });
    assert.equal(res.statusCode, 400);
  });
});

describe('POST /api/annonces (rôle vendeur)', () => {
  const post = (app, headers, payload = validListing) =>
    app.inject({ method: 'POST', url: '/api/annonces', headers, payload });

  it('401 sans jeton, avec en-tête WWW-Authenticate', async () => {
    const res = await post(setup(), {});
    assert.equal(res.statusCode, 401);
    assert.match(res.headers['www-authenticate'], /^Bearer/);
  });

  it('401 avec un schéma d\'autorisation autre que Bearer', async () => {
    const res = await post(setup(), { authorization: 'Basic Ym9iOmJvYg==' });
    assert.equal(res.statusCode, 401);
  });

  it('401 avec un jeton invalide', async () => {
    assert.equal((await post(setup(), auth('inconnu'))).statusCode, 401);
  });

  it('403 pour un acheteur (alice)', async () => {
    assert.equal((await post(setup(), auth('alice'))).statusCode, 403);
  });

  it('503 si le serveur d\'autorisation est injoignable', async () => {
    assert.equal((await post(setup(), auth('down'))).statusCode, 503);
  });

  it('201 pour un vendeur (bob) : annonce créée, vendeur renseigné, visible dans le catalogue', async () => {
    const app = setup();
    const res = await post(app, auth('bob'));
    assert.equal(res.statusCode, 201);
    const created = res.json();
    assert.equal(created.seller, 'bob');
    assert.equal(created.status, 'published');
    assert.equal(res.headers.location, `/api/annonces/${created.id}`);
    const list = (await app.inject({ method: 'GET', url: '/api/annonces' })).json();
    assert.ok(list.some((l) => l.id === created.id));
  });

  it('422 si l\'annonce contient un téléphone (contrôle automatique F8/F11)', async () => {
    const res = await post(setup(), auth('bob'), { ...validListing, description: 'Appelez-moi au 06 12 34 56 78' });
    assert.equal(res.statusCode, 422);
    assert.deepEqual(res.json().violations, [{ field: 'description', rule: 'personal-info:telephone' }]);
  });

  for (const [label, payload] of [
    ['prix négatif', { ...validListing, price: -1 }],
    ['prix nul', { ...validListing, price: 0 }],
    ['titre manquant', { ...validListing, title: undefined }],
  ]) {
    it(`400 si ${label}`, async () => {
      const res = await post(setup(), auth('bob'), payload);
      assert.equal(res.statusCode, 400);
    });
  }

  it('201 avec le corps minimal (titre et prix) : description et catégorie par défaut', async () => {
    const res = await post(setup(), auth('bob'), { title: 'Figurine Boba Fett 1979', price: 250 });
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().category, 'non-classe');
  });

  it('ignore les champs non prévus : impossible d\'usurper le vendeur ou le statut', async () => {
    const res = await post(setup(), auth('bob'), { ...validListing, seller: 'alice', status: 'x' });
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().seller, 'bob');
    assert.equal(res.json().status, 'published');
  });
});

describe('DELETE /api/annonces/:id (rôle admin, F16)', () => {
  it('403 pour un vendeur, 204 pour l\'admin, puis 404', async () => {
    const app = setup();
    const [first] = (await app.inject({ method: 'GET', url: '/api/annonces' })).json();
    const del = (user) => app.inject({ method: 'DELETE', url: `/api/annonces/${first.id}`, headers: auth(user) });
    assert.equal((await del('bob')).statusCode, 403);
    assert.equal((await del('admin')).statusCode, 204);
    assert.equal((await del('admin')).statusCode, 404);
  });
});

describe('AUTH_DISABLED=true', () => {
  it('autorise toutes les routes sans jeton (usage local)', async () => {
    const app = buildApp({ config: { ...config, authDisabled: true }, store: new ListingStore() });
    const res = await app.inject({ method: 'POST', url: '/api/annonces', payload: validListing });
    assert.equal(res.statusCode, 201);
    assert.equal(res.json().seller, 'dev');
  });
});

describe('loadConfig', () => {
  it('lit le port et l\'audience', () => {
    const c = loadConfig({ OIDC_ISSUER_URL: 'http://kc/realms/collector', OIDC_AUDIENCE: 'collector-api', PORT: '9090' });
    assert.equal(c.port, 9090);
    assert.equal(c.audience, 'collector-api');
    assert.equal(c.authDisabled, false);
  });

  it('utilise le port 8080 par défaut', () => {
    assert.equal(loadConfig({ AUTH_DISABLED: 'true' }).port, 8080);
  });

  it('exige OIDC_ISSUER_URL quand l\'authentification est active (fail fast)', () => {
    assert.throws(() => loadConfig({}), /OIDC_ISSUER_URL/);
  });

  it('rejette un port invalide', () => {
    assert.throws(() => loadConfig({ AUTH_DISABLED: 'true', PORT: 'abc' }), /PORT/);
  });
});
