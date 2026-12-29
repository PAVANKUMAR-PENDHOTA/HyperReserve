const User = require('../models/User');
const Role = require('../models/Role');
const AppError = require('../utils/AppError');

async function assignRole(req, res) {
  const [user, role] = await Promise.all([
    User.findById(req.body.userId),
    Role.findOne({ name: req.body.roleName })
  ]);
  if (!user) throw new AppError(404, 'User Not Found', 'The target user does not exist.', 'USER_NOT_FOUND');
  if (!role) throw new AppError(404, 'Role Not Found', 'The requested role does not exist. Seed roles first.', 'ROLE_NOT_FOUND');

  user.roles = [...new Set([...user.roles.map(String), String(role._id)])];
  await user.save();
  res.json({ success: true, data: { userId: user._id, roleName: role.name, roles: user.roles } });
}

module.exports = { assignRole };
