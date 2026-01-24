export const environment = {
  production: true,
  apiBaseUrl: 'https://api.xae.javeriana.edu.co/api/v1', // URL del API - cambiar cuando esté disponible
  appName: 'XAE Web App',
  appVersion: '1.0.0',

  // Configuración específica para GitHub Pages
  baseHref: '/',

  // Configuración de autenticación
  auth: {
    tokenKey: 'xae_access_token',
    refreshTokenKey: 'xae_refresh_token',
    tokenExpirationMinutes: 15,
    refreshTokenExpirationDays: 7
  },

  // URLs de endpoints principales
  endpoints: {
    auth: {
      login: '/auth/login',
      register: '/auth/register',
      refresh: '/auth/refresh',
      logout: '/auth/logout'
    },
    users: {
      me: '/users/me',
      profile: '/user/profile'
    },
    projects: '/projects',
    members: '/members',
    tasks: '/tasks'
  }
};
