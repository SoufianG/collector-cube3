import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectPersonalInfo, reviewListing } from '../../src/rules.js';

describe('detectPersonalInfo (F8 : pas de coordonnées personnelles)', () => {
  const cases = [
    ['contactez-moi : jean.dupont@gmail.com', ['email']],
    ['écrivez à jean [at] gmail [dot] com', ['email']],
    ['jean arobase gmail point com', ['email']],
    ['appelez le 06 12 34 56 78', ['telephone']],
    ['tel: 06.12.34.56.78', ['telephone']],
    ['+33 6 12 34 56 78', ['telephone']],
    ['0033612345678', ['telephone']],
    ['mail a@b.fr ou 0612345678', ['email', 'telephone']],
  ];
  for (const [text, expected] of cases) {
    it(`détecte ${expected.join(' + ')} dans « ${text} »`, () => {
      assert.deepEqual(detectPersonalInfo(text), expected);
    });
  }

  const clean = [
    'Baskets pointure 42, boîte d’origine',
    'Figurine de 1979, 12 cm, 3 accessoires',
    'Édition limitée à 500 exemplaires, numéro 0123',
    'Prix ferme : 450 €, envoi en 48 h',
    '',
  ];
  for (const text of clean) {
    it(`ne signale rien dans « ${text} »`, () => {
      assert.deepEqual(detectPersonalInfo(text), []);
    });
  }

  it('ignore les valeurs qui ne sont pas des chaînes', () => {
    assert.deepEqual(detectPersonalInfo(undefined), []);
    assert.deepEqual(detectPersonalInfo(42), []);
  });
});

describe('reviewListing (F11 : contrôle automatique)', () => {
  it('accepte une annonce conforme', () => {
    assert.deepEqual(reviewListing({ title: 'Poster', description: 'Dédicacé, encadré' }), []);
  });

  it('indique le champ et la règle enfreinte', () => {
    assert.deepEqual(
      reviewListing({ title: 'Poster', description: 'Appelez le 06 12 34 56 78' }),
      [{ field: 'description', rule: 'personal-info:telephone' }],
    );
  });
});
