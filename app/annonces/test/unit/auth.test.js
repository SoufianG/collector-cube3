import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTokenVerifier, extractRoles } from '../../src/auth.js';
import { createMockIssuer } from '../mock-oidc/server.js';

describe('extractRoles', () => {
  it('lit les rôles Keycloak (realm_access.roles)', () => {
    assert.deepEqual(extractRoles({ realm_access: { roles: ['vendeur', 'acheteur'] } }), ['vendeur', 'acheteur']);
  });

  it('lit les rôles Auth0 (claim personnalisé avec espace de noms)', () => {
    assert.deepEqual(extractRoles({ 'https://collector.shop/roles': ['admin'] }), ['admin']);
  });

  it('fusionne les sources sans doublon et ignore les valeurs invalides', () => {
    assert.deepEqual(
      extractRoles({ roles: ['admin', 42], realm_access: { roles: ['admin'] }, 'x/roles': 'pas-un-tableau' }),
      ['admin'],
    );
  });

  it('renvoie une liste vide sans rôle', () => {
    assert.deepEqual(extractRoles({}), []);
    assert.deepEqual(extractRoles(undefined), []);
  });
});

describe('createTokenVerifier (avec un faux serveur OIDC)', () => {
  let issuer;
  let issuerUrl;

  before(async () => {
    issuer = createMockIssuer();
    await new Promise((resolve) => issuer.listen(0, '127.0.0.1', resolve));
    issuerUrl = `http://127.0.0.1:${issuer.address().port}`;
  });
  after(() => issuer.close());

  const token = async (query) => (await (await fetch(`${issuerUrl}/token?${query}`)).json()).access_token;

  it('accepte un jeton valide et retourne ses claims', async () => {
    const verify = createTokenVerifier({ issuerUrl, audience: 'collector-api' });
    const payload = await verify(await token('sub=bob&roles=vendeur'));
    assert.equal(payload.sub, 'bob');
    assert.deepEqual(payload.realm_access.roles, ['vendeur']);
  });

  it('refuse un jeton expiré (401)', async () => {
    const verify = createTokenVerifier({ issuerUrl, audience: 'collector-api' });
    await assert.rejects(verify(await token('sub=bob&exp=-60')), { statusCode: 401 });
  });

  it('refuse un jeton destiné à une autre audience (401)', async () => {
    const verify = createTokenVerifier({ issuerUrl, audience: 'collector-api' });
    await assert.rejects(verify(await token('sub=bob&aud=autre-api')), { statusCode: 401 });
  });

  it('refuse un jeton falsifié (401)', async () => {
    const verify = createTokenVerifier({ issuerUrl });
    const [header, , signature] = (await token('sub=bob&roles=vendeur')).split('.');
    const forged = Buffer.from(JSON.stringify({ sub: 'mallory', realm_access: { roles: ['admin'] } })).toString('base64url');
    await assert.rejects(verify(`${header}.${forged}.${signature}`), { statusCode: 401 });
  });

  it('répond 503 si le serveur d\'autorisation est injoignable, puis réessaie', async () => {
    let calls = 0;
    const failingFetch = async () => {
      calls += 1;
      return { ok: false, status: 500 };
    };
    const verify = createTokenVerifier({ issuerUrl, fetchImpl: failingFetch });
    await assert.rejects(verify('x.y.z'), { statusCode: 503 });
    await assert.rejects(verify('x.y.z'), { statusCode: 503 });
    assert.equal(calls, 2);
  });

  it('répond 503 si le document de découverte est incomplet', async () => {
    const fetchImpl = async () => ({ ok: true, json: async () => ({ issuer: issuerUrl }) });
    const verify = createTokenVerifier({ issuerUrl, fetchImpl });
    await assert.rejects(verify('x.y.z'), { statusCode: 503 });
  });
});
