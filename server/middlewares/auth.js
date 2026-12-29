const User = require('../models/User');
const { verifyAccessToken } = require('../utils/jwt');
const AppError = require('../utils/AppError');

async function authenticate(req, res, next) {
  try {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');
    if (String(scheme).toLowerCase() !== 'bearer' || !token) {
      throw new AppError(401, 'Unauthorized', 'A valid Bearer access token is required.', 'AUTH_TOKEN_MISSING');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (error) {
      throw new AppError(401, 'Unauthorized', 'The access token is invalid or expired.', 'AUTH_TOKEN_INVALID');
    }

    // Resolve roles from MongoDB on every request. This makes role/permission revocation effective
    // without waiting for an old JWT to expire.
    const user = await User.findById(payload.sub)
      .select('_id name email roles isActive')
      .populate({ path: 'roles', select: 'name permissions' })
      .lean();

    if (!user || !user.isActive) {
      throw new AppError(401, 'Unauthorized', 'This account is unavailable.', 'AUTH_USER_INACTIVE');
    }

    const permissions = [...new Set((user.roles || []).flatMap((role) => role.permissions || []))];
    req.user = { ...user, permissions, roleNames: (user.roles || []).map((role) => role.name) };
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = authenticate;
