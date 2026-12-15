import { randomUUID } from 'node:crypto';

// Stockage en mémoire : suffisant pour la démo (le service réel aurait sa propre base, D-005).

const SEED = [
  {
    title: 'Baskets Nike Air Max 1 « Patta » édition limitée',
    description: 'Pointure 42, portées deux fois, boîte d’origine.',
    price: 450,
    shippingCost: 12,
    category: 'baskets',
    seller: 'bob',
  },
  {
    title: 'Poster dédicacé du concert de 1998',
    description: 'Format 60 x 80, dédicace au feutre noir, encadré.',
    price: 120,
    shippingCost: 18,
    category: 'posters',
    seller: 'bob',
  },
  {
    title: 'Figurine Star Wars Boba Fett Kenner 1979',
    description: 'Originale, sans arme, bon état général.',
    price: 300,
    shippingCost: 9,
    category: 'figurines',
    seller: 'bob',
  },
];

export class ListingStore {
  #items = new Map();

  constructor({ seed = true } = {}) {
    if (seed) SEED.forEach((item) => this.create(item));
  }

  list({ category } = {}) {
    const all = [...this.#items.values()];
    return category ? all.filter((item) => item.category === category) : all;
  }

  get(id) {
    return this.#items.get(id);
  }

  create({ title, description = '', price, shippingCost = 0, category = 'non-classe', seller }) {
    const listing = {
      id: randomUUID(),
      title,
      description,
      price,
      shippingCost,
      category,
      seller,
      status: 'published',
      createdAt: new Date().toISOString(),
    };
    this.#items.set(listing.id, listing);
    return listing;
  }

  remove(id) {
    return this.#items.delete(id);
  }
}
