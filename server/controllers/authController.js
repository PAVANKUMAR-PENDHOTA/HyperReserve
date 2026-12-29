const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Role = require('../models/Role');
const { signAccessToken } = require('../utils/jwt');
const AppError = require('../utils/AppError');

async function register(req, res) {
  const customerRole = await Role.findOne({ name: 'CUSTOMER' });
  if (!customerRole) throw new AppError(500, 'Role Seed Missing', 'Run npm run seed:roles before registering users.', 'ROLE_SEED_MISSING');
  const user = await User.createWithPassword({ ...req.body, roles: [customerRole._id] });
  const token = signAccessToken(user._id);
  res.status(201).json({ success: true, data: { user: { id: user._id, name: user.name, email: user.email, roles: ['CUSTOMER'], permissions: customerRole.permissions }, token } });
}

async function login(req, res) {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+passwordHash').populate('roles', 'name permissions');
  if (!user || !user.isActive || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new AppError(401, 'Invalid Credentials', 'Email or password is incorrect.', 'AUTH_INVALID_CREDENTIALS');
  }
  user.lastLoginAt = new Date();
  await user.save();
  const roles = user.roles || [];
  const permissions = [...new Set(roles.flatMap((role) => role.permissions || []))];
  res.json({ success: true, data: { user: { id: user._id, name: user.name, email: user.email, roles: roles.map((role) => role.name), permissions }, token: signAccessToken(user._id) } });
}

async function me(req, res) {
  res.json({ success: true, data: { user: { id: req.user._id, name: req.user.name, email: req.user.email, roles: req.user.roleNames, permissions: req.user.permissions } } });
}

module.exports = { register, login, me };
