// Tests d'intégration « boîte noire » : jetons piégés contre l'image Docker réelle.
// Le faux serveur mock-oidc fabrique des jetons qu'un vrai fournisseur ne délivrerait jamais
// (expirés, falsifiés, alg=none, HS256…) : on vérifie que le service les refuse tous (contrat C2).
// Variables : BASE_URL_MOCK (service relié à mock-oidc), OIDC_MOCK_URL (mock-oidc).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = process.env.BASE_URL_MOCK ?? 'http://localhost:8082';
const OIDC_MOCK_URL = process.env.OIDC_MOCK_URL ?? 'http://localhost:9000';

async function token(query) {
  const res = await fetch(`${OIDC_MOCK_URL}/token?${query}`);
  return (await res.json()).access_token;
}
const post = (bearer) =>
  fetch(`${BASE_URL}/api/annonces`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(bearer && { authorization: `Bearer ${bearer}` }) },
    body: JSON.stringify({ title: 'Vinyle Daft Punk Homework 1997', price: 95 }),
  });

describe('Service Annonces — refus des jetons piégés (image Docker + mock-oidc)', () => {
  it('témoin : un jeton valide avec le rôle vendeur → 201', async () => {
    assert.equal((await post(await token('sub=bob&roles=vendeur'))).status, 201);
  });

  const attacks = [
    ['sans jeton', null],
    ['jeton expiré', 'sub=bob&roles=vendeur&exp=-120'],
    ['autre audience', 'sub=bob&roles=vendeur&aud=autre-api'],
    ['autre émetteur', 'sub=bob&roles=vendeur&iss=http://pirate.example'],
    ['alg=none (jeton non signé)', 'sub=bob&roles=admin,vendeur&alg=none'],
    ['HS256 signé avec la clé publique (confusion de clé)', 'sub=bob&roles=vendeur&alg=HS256'],
    ['charge utile falsifiée après signature', 'sub=bob&roles=vendeur&forge=1'],
  ];
  for (const [label, query] of attacks) {
    it(`${label} → 401`, async () => {
      const res = await post(query && (await token(query)));
      assert.equal(res.status, 401);
      assert.match(res.headers.get('www-authenticate') ?? '', /^Bearer/);
    });
  }

  it('jeton valide sans le rôle vendeur → 403', async () => {
    assert.equal((await post(await token('sub=alice&roles=acheteur'))).status, 403);
  });
});
