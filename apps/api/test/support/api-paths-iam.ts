// Rutas de la administración de usuarios (M01, B10 y B51) que publica la API. Se suman a API_PATHS.
export const USER_PATHS = [
  '/v1/users',
  '/v1/users/{id}',
  '/v1/users/{id}/actions/deactivate',
  '/v1/users/{id}/actions/invite',
  '/v1/users/{id}/actions/lock',
  '/v1/users/{id}/actions/reactivate',
  '/v1/users/{id}/actions/reset-mfa',
  '/v1/users/{id}/actions/revoke-sessions',
  '/v1/users/{id}/actions/unlock',
  '/v1/users/{id}/roles',
  '/v1/users/{id}/roles/{assignmentId}/actions/revoke',
];
