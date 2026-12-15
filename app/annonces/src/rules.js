// Contrôle automatique des annonces avant mise en vente (F11).
// F8 : les paiements directs sont interdits, donc une annonce ne doit contenir
// aucune coordonnée personnelle (e-mail, téléphone) permettant de contourner le site.

const EMAIL = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/i;
// E-mail déguisé : « jean [at] gmail [dot] com », « jean arobase gmail point com »
const OBFUSCATED_EMAIL =
  /[\w.+-]+\s*(?:[([]\s*at\s*[)\]]|\barobase\b)\s*[\w-]+\s*(?:[([]\s*dot\s*[)\]]|\bpoint\b|\.)\s*[a-z]{2,}\b/i;
// Téléphone français : 06 12 34 56 78, 06.12.34.56.78, +33 6 12 34 56 78, 0033612345678
const PHONE_FR = /(?:\+33|0033|\b0)\s*[1-9](?:[\s.-]?\d{2}){4}\b/;

/**
 * Détecte les coordonnées personnelles dans un texte.
 * @param {string} text
 * @returns {string[]} les types détectés (« email », « telephone »)
 */
export function detectPersonalInfo(text) {
  if (typeof text !== 'string' || text.length === 0) return [];
  const found = [];
  if (EMAIL.test(text) || OBFUSCATED_EMAIL.test(text)) found.push('email');
  if (PHONE_FR.test(text)) found.push('telephone');
  return found;
}

/**
 * Contrôle automatique d'une annonce. Retourne la liste des violations (vide si conforme).
 * @param {{ title: string, description: string }} listing
 */
export function reviewListing(listing) {
  const violations = [];
  for (const field of ['title', 'description']) {
    for (const type of detectPersonalInfo(listing[field])) {
      violations.push({ field, rule: `personal-info:${type}` });
    }
  }
  return violations;
}
