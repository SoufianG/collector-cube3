/**
 * Auth0 Action — déclencheur "Login / Post Login"
 * Copie les rôles RBAC de l'utilisateur dans le même claim que Keycloak.
 * Le Service Annonces lit donc "https://collector.shop/roles" quel que soit l'émetteur (contrat C2).
 * (Auth0 impose un espace de noms en URL pour éviter les collisions avec les claims standard.)
 */
exports.onExecutePostLogin = async (event, api) => {
  const claim = 'https://collector.shop/roles';
  const roles = event.authorization?.roles ?? [];
  api.accessToken.setCustomClaim(claim, roles);
  api.idToken.setCustomClaim(claim, roles);
};
