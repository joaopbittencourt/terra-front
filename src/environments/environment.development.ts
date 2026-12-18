/**
 * Configuração de DESENVOLVIMENTO (usada por `ng serve` / `npm start`).
 */
export const environment = {
  production: false,
  apiBaseUrl: '/api',
  keycloak: {
    url: 'http://localhost:8280/keycloak/',
    realm: 'terra-app',
    clientId: 'terra-app',
  },
};
