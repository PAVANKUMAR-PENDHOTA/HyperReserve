const AppError = require('../utils/AppError');

function hasPermission(user, permission) {
  if (!user || !permission) return false;
  if (Array.isArray(user.permissions)) return user.permissions.includes(permission);
  return (user.roles || []).some((role) => Array.isArray(role.permissions) && role.permissions.includes(permission));
}

function authorize(permission) {
  if (typeof permission !== 'string' || !permission.trim()) throw new TypeError('authorize(permission) requires a permission string.');
  return function permissionGuard(req, res, next) {
    if (!req.user) return next(new AppError(401, 'Unauthorized', 'Authentication is required.', 'AUTH_REQUIRED'));
    if (!hasPermission(req.user, permission)) {
      return next(new AppError(403, 'Forbidden', `Missing required permission: ${permission}`, 'PERMISSION_DENIED', { requiredPermission: permission }));
    }
    return next();
  };
}

function authorizeAny(...permissions) {
  return function permissionGuard(req, res, next) {
    if (!req.user) return next(new AppError(401, 'Unauthorized', 'Authentication is required.', 'AUTH_REQUIRED'));
    if (!permissions.some((permission) => hasPermission(req.user, permission))) {
      return next(new AppError(403, 'Forbidden', `One of these permissions is required: ${permissions.join(', ')}`, 'PERMISSION_DENIED', { requiredPermissions: permissions }));
    }
    return next();
  };
}

module.exports = { authorize, authorizeAny, hasPermission };
