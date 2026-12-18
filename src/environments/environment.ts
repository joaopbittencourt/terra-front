/**
 * Configuração de PRODUÇÃO (usada por `ng build`, configuração padrão "production").
 *
 * Ajuste `keycloak.url` para o endereço HTTPS real do Keycloak em produção.
 * Por padrão assume que o Keycloak é servido no mesmo domínio, em /keycloak/,
 * via proxy reverso.
 */
export const environment = {
  production: true,
  apiBaseUrl: '/api',
  keycloak: {
    url: `${window.location.origin}/keycloak/`,
    realm: 'terra-app',
    clientId: 'terra-app',
  },
};
