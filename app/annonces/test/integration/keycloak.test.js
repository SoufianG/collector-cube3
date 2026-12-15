// Tests d'intégration avec un VRAI émetteur OIDC : Keycloak démarré avec le realm « collector »
// de P4 (demos/securite/keycloak/realm-collector.json). C'est le scénario du contrat C2 :
// 200 / 401 / 403 / 201, plus la suppression par l'admin.
// Variables : BASE_URL_KEYCLOAK (service relié à Keycloak), KEYCLOAK_URL,
//             ALICE_PASSWORD, BOB_PASSWORD, ADMIN_PASSWORD (jetables, générés par run.sh).

import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = process.env.BASE_URL_KEYCLOAK ?? 'http://localhost:8080';
const KEYCLOAK_URL = process.env.KEYCLOAK_URL;
const ROLES_CLAIM = 'https://collector.shop/roles';
const PASSWORDS = {
  alice: process.env.ALICE_PASSWORD,
  bob: process.env.BOB_PASSWORD,
  admin: process.env.ADMIN_PASSWORD,
};

// Flux « password » : réservé aux tests et à la démo en terminal (l'application web utilise PKCE).
async function login(username) {
  const res = await fetch(`${KEYCLOAK_URL}/realms/collector/protocol/openid-connect/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'collector-web',
      scope: 'openid',
      username,
      password: PASSWORDS[username],
    }),
  });
  assert.equal(res.status, 200, `connexion de ${username} refusée par Keycloak`);
  return (await res.json()).access_token;
}
const claims = (jwt) => JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString());
const api = (path, { method = 'GET', bearer, body } = {}) =>
  fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(bearer && { authorization: `Bearer ${bearer}` }),
      ...(body && { 'content-type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });

const listing = { title: 'Figurine Boba Fett 1979', price: 250, category: 'figurines' };

describe('Service Annonces — scénario C2 avec Keycloak', { skip: !KEYCLOAK_URL && 'KEYCLOAK_URL absent' }, () => {
  const tokens = {};
  before(async () => {
    for (const user of ['alice', 'bob', 'admin']) tokens[user] = await login(user);
  });

  it('le jeton Keycloak respecte le contrat C2 (aud, claim des rôles, RS256)', () => {
    const header = JSON.parse(Buffer.from(tokens.bob.split('.')[0], 'base64url').toString());
    const c = claims(tokens.bob);
    assert.equal(header.alg, 'RS256');
    assert.ok([].concat(c.aud).includes('collector-api'));
    assert.ok(c[ROLES_CLAIM].includes('vendeur'));
    assert.ok(!claims(tokens.alice)[ROLES_CLAIM].includes('vendeur'));
  });

  it('1. catalogue public sans jeton → 200', async () => {
    assert.equal((await api('/api/annonces')).status, 200);
  });

  it('2. publier sans jeton → 401', async () => {
    assert.equal((await api('/api/annonces', { method: 'POST', body: listing })).status, 401);
  });

  it('3. alice (acheteur) publie → 403', async () => {
    assert.equal((await api('/api/annonces', { method: 'POST', bearer: tokens.alice, body: listing })).status, 403);
  });

  it('4. bob (acheteur + vendeur) publie → 201, vendeur = bob', async () => {
    const res = await api('/api/annonces', { method: 'POST', bearer: tokens.bob, body: listing });
    assert.equal(res.status, 201);
    assert.equal((await res.json()).seller, 'bob');
  });

  it('5. bob publie une annonce avec son e-mail → 422 (contrôle automatique F8)', async () => {
    const body = { ...listing, description: 'Écrivez-moi à bob@collector.local pour négocier' };
    assert.equal((await api('/api/annonces', { method: 'POST', bearer: tokens.bob, body })).status, 422);
  });

  it('6. suppression : 403 pour bob, 204 pour admin, puis 404', async () => {
    const [first] = await (await api('/api/annonces')).json();
    const path = `/api/annonces/${first.id}`;
    assert.equal((await api(path, { method: 'DELETE', bearer: tokens.bob })).status, 403);
    assert.equal((await api(path, { method: 'DELETE', bearer: tokens.admin })).status, 204);
    assert.equal((await api(path, { method: 'DELETE', bearer: tokens.admin })).status, 404);
  });
});
