require('../config/env');
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/db');
const User = require('../models/User');
const Role = require('../models/Role');

async function main() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
    throw new Error('Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD (at least 12 characters) in your shell before running npm run create:admin.');
  }
  await connectDatabase();
  const adminRole = await Role.findOne({ name: 'ADMIN' });
  if (!adminRole) throw new Error('ADMIN role not found. Run npm run seed:roles first.');
  const existing = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
  if (existing) throw new Error('A user with ADMIN_EMAIL already exists. Refusing to overwrite it.');
  const user = await User.createWithPassword({ name: ADMIN_NAME, email: ADMIN_EMAIL, password: ADMIN_PASSWORD, roles: [adminRole._id] });
  console.log(`Admin created: ${user.email} (${user._id})`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(async () => { await mongoose.disconnect(); });
