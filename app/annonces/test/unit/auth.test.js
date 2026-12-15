import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ROLES_CLAIM, createTokenVerifier, extractRoles } from '../../src/auth.js';
import { createMockIssuer } from '../mock-oidc/server.js';

describe('extractRoles (claim commun https://collector.shop/roles, contrat C2)', () => {
  it('lit les rôles du claim commun', () => {
    assert.deepEqual(extractRoles({ [ROLES_CLAIM]: ['acheteur', 'vendeur'] }), ['acheteur', 'vendeur']);
  });

  it('ignore les autres emplacements (realm_access, roles) : le service lit ce seul claim', () => {
    assert.deepEqual(extractRoles({ realm_access: { roles: ['admin'] }, roles: ['admin'] }), []);
  });

  it('ignore les valeurs qui ne sont pas des chaînes et un claim mal formé', () => {
    assert.deepEqual(extractRoles({ [ROLES_CLAIM]: ['admin', 42, null] }), ['admin']);
    assert.deepEqual(extractRoles({ [ROLES_CLAIM]: 'admin' }), []);
  });

  it('renvoie une liste vide sans claim', () => {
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
  const verifier = (options = {}) => createTokenVerifier({ issuerUrl, audience: 'collector-api', ...options });

  it('accepte un jeton RS256 valide et retourne ses claims', async () => {
    const payload = await verifier()(await token('sub=bob&roles=vendeur'));
    assert.equal(payload.sub, 'bob');
    assert.deepEqual(payload[ROLES_CLAIM], ['vendeur']);
  });

  const refused = [
    ['expiré', 'sub=bob&exp=-120'],
    ['destiné à une autre audience', 'sub=bob&aud=autre-api'],
    ['émis par un autre émetteur', 'sub=bob&iss=http://pirate.example'],
    ['non signé (alg=none)', 'sub=bob&roles=admin&alg=none'],
    ['signé en HS256 avec la clé publique (confusion de clé)', 'sub=bob&roles=admin&alg=HS256'],
    ['falsifié après signature', 'sub=bob&roles=vendeur&forge=1'],
  ];
  for (const [label, query] of refused) {
    it(`refuse un jeton ${label} (401)`, async () => {
      await assert.rejects(verifier()(await token(query)), { statusCode: 401 });
    });
  }

  it('recharge le JWKS quand le kid est inconnu (rotation des clés)', async () => {
    const verify = verifier({ jwksCooldownMs: 0 });
    await verify(await token('sub=bob'));
    await fetch(`${issuerUrl}/rotate`, { method: 'POST' });
    const payload = await verify(await token('sub=bob'));
    assert.equal(payload.sub, 'bob');
  });

  it('répond 503 si l\'émetteur annoncé diffère de OIDC_ISSUER_URL (mauvaise configuration)', async () => {
    const verify = createTokenVerifier({ issuerUrl: `${issuerUrl}/` }); // barre finale en trop
    await assert.rejects(verify(await token('sub=bob')), { statusCode: 503 });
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
    await assert.rejects(createTokenVerifier({ issuerUrl, fetchImpl })('x.y.z'), { statusCode: 503 });
  });
});
