// Tests d'intégration « boîte noire » : ils appellent l'image Docker réellement démarrée,
// avec un vrai échange OIDC (découverte, JWKS, signature RS256) contre le faux serveur mock-oidc.
// Variables : BASE_URL (service), OIDC_MOCK_URL (faux serveur d'autorisation).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:8080';
const OIDC_MOCK_URL = process.env.OIDC_MOCK_URL ?? 'http://localhost:9000';

async function token(query) {
  const res = await fetch(`${OIDC_MOCK_URL}/token?${query}`);
  return (await res.json()).access_token;
}
const api = (path, { method = 'GET', bearer, body } = {}) =>
  fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      ...(bearer && { authorization: `Bearer ${bearer}` }),
      ...(body && { 'content-type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });

const listing = {
  title: 'Vinyle Daft Punk Homework 1997',
  description: 'Pressage original, pochette en très bon état.',
  price: 95,
  category: 'vinyles',
};

describe('Service Annonces — intégration (image Docker + OIDC)', () => {
  it('GET /health → 200 {"status":"ok"}', async () => {
    const res = await api('/health');
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok' });
  });

  it('GET /api/annonces → 200 sans authentification (catalogue public)', async () => {
    const res = await api('/api/annonces');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(await res.json()));
  });

  it('POST sans jeton → 401', async () => {
    assert.equal((await api('/api/annonces', { method: 'POST', body: listing })).status, 401);
  });

  it('POST avec un jeton expiré → 401', async () => {
    const bearer = await token('sub=bob&roles=vendeur&exp=-60');
    assert.equal((await api('/api/annonces', { method: 'POST', bearer, body: listing })).status, 401);
  });

  it('POST avec un jeton d\'une autre audience → 401', async () => {
    const bearer = await token('sub=bob&roles=vendeur&aud=autre-api');
    assert.equal((await api('/api/annonces', { method: 'POST', bearer, body: listing })).status, 401);
  });

  it('POST par alice (acheteur) → 403', async () => {
    const bearer = await token('sub=alice&roles=acheteur');
    assert.equal((await api('/api/annonces', { method: 'POST', bearer, body: listing })).status, 403);
  });

  it('POST par bob (vendeur, jeton style Keycloak) → 201 puis visible dans le catalogue', async () => {
    const bearer = await token('sub=bob&roles=acheteur,vendeur');
    const res = await api('/api/annonces', { method: 'POST', bearer, body: listing });
    assert.equal(res.status, 201);
    const created = await res.json();
    const list = await (await api('/api/annonces')).json();
    assert.ok(list.some((l) => l.id === created.id));
  });

  it('POST par un vendeur (jeton style Auth0, claim personnalisé) → 201', async () => {
    const bearer = await token('sub=carol&roles=vendeur&style=auth0');
    assert.equal((await api('/api/annonces', { method: 'POST', bearer, body: listing })).status, 201);
  });

  it('POST avec un e-mail dans la description → 422 (contrôle automatique)', async () => {
    const bearer = await token('sub=bob&roles=vendeur');
    const body = { ...listing, description: 'Écrivez-moi : bob@example.com pour négocier' };
    assert.equal((await api('/api/annonces', { method: 'POST', bearer, body })).status, 422);
  });

  it('DELETE : 403 pour un vendeur, 204 pour l\'admin, puis 404', async () => {
    const [first] = await (await api('/api/annonces')).json();
    const path = `/api/annonces/${first.id}`;
    assert.equal((await api(path, { method: 'DELETE', bearer: await token('sub=bob&roles=vendeur') })).status, 403);
    const admin = await token('sub=admin&roles=admin');
    assert.equal((await api(path, { method: 'DELETE', bearer: admin })).status, 204);
    assert.equal((await api(path, { method: 'DELETE', bearer: admin })).status, 404);
  });
});
