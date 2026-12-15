import Fastify from 'fastify';
import { createAuth, createTokenVerifier } from './auth.js';
import { reviewListing } from './rules.js';
import { ListingStore } from './store.js';

const listingBody = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'price'],
  properties: {
    title: { type: 'string', minLength: 3, maxLength: 120 },
    description: { type: 'string', maxLength: 5000 },
    price: { type: 'number', exclusiveMinimum: 0, maximum: 100000 },
    shippingCost: { type: 'number', minimum: 0, maximum: 1000 },
    category: { type: 'string', minLength: 2, maxLength: 50 },
  },
};

const idParams = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', format: 'uuid' } },
};

/**
 * Construit l'application Fastify. Les dépendances sont injectables pour les tests.
 */
export function buildApp({ config, store = new ListingStore(), verify, logger = false } = {}) {
  const app = Fastify({
    logger: logger && {
      level: config.logLevel,
      redact: ['req.headers.authorization'],
    },
  });

  const auth = createAuth({
    authDisabled: config.authDisabled,
    verify:
      verify ??
      (config.authDisabled
        ? undefined
        : createTokenVerifier({ issuerUrl: config.issuerUrl, audience: config.audience })),
  });

  // En-têtes de sécurité sur toutes les réponses (API JSON : rien ne doit être interprété ni mis en cache).
  app.addHook('onRequest', async (_request, reply) => {
    reply.headers({
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
      'cross-origin-resource-policy': 'same-origin',
    });
  });

  app.get('/health', async () => ({ status: 'ok' }));

  // Catalogue public : consultable sans authentification (F5).
  app.get(
    '/api/annonces',
    { schema: { querystring: { type: 'object', properties: { category: { type: 'string' } } } } },
    async (request) => store.list({ category: request.query.category }),
  );

  app.get('/api/annonces/:id', { schema: { params: idParams } }, async (request, reply) => {
    const listing = store.get(request.params.id);
    if (!listing) return reply.code(404).send({ error: 'annonce introuvable' });
    return listing;
  });

  // Publication : rôle vendeur, contrôle automatique avant mise en vente (F8, F11).
  app.post(
    '/api/annonces',
    { schema: { body: listingBody }, preHandler: auth.requireRole('vendeur') },
    async (request, reply) => {
      const violations = reviewListing(request.body);
      if (violations.length > 0) {
        return reply.code(422).send({
          error: 'annonce refusée par le contrôle automatique : coordonnées personnelles interdites',
          violations,
        });
      }
      const listing = store.create({ ...request.body, seller: request.user.username });
      return reply.code(201).header('Location', `/api/annonces/${listing.id}`).send(listing);
    },
  );

  // Suppression : réservée à l'admin (F16).
  app.delete(
    '/api/annonces/:id',
    { schema: { params: idParams }, preHandler: auth.requireRole('admin') },
    async (request, reply) => {
      if (!store.remove(request.params.id)) {
        return reply.code(404).send({ error: 'annonce introuvable' });
      }
      return reply.code(204).send();
    },
  );

  return app;
}
