require('../config/env');
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/db');
const Role = require('../models/Role');

const ALL = Role.PERMISSION_LIST;
const roleDefinitions = [
  { name: 'ADMIN', permissions: ALL, description: 'Full platform administration, event control, reservation oversight, analytics, and user management.' },
  { name: 'EVENT_MANAGER', permissions: ['event:create', 'event:update', 'event:view', 'seat:manage', 'seat:view', 'reservation:view_all', 'analytics:view'], description: 'Creates and manages events, seats, and operational reporting.' },
  { name: 'CUSTOMER', permissions: ['event:view', 'seat:view', 'reservation:create', 'reservation:confirm_own', 'reservation:view_own'], description: 'Browses events and reserves/confirm seats for their own account.' },
  { name: 'SUPPORT', permissions: ['reservation:view_all', 'reservation:release', 'seat:view', 'analytics:view'], description: 'Customer support access for reservation lookup and release workflows.' }
];

async function main() {
  await connectDatabase();
  for (const definition of roleDefinitions) {
    await Role.findOneAndUpdate({ name: definition.name }, { $set: definition }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
    console.log(`Seeded ${definition.name}: ${definition.permissions.length} permissions`);
  }
  console.log('Role seeding complete.');
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => { await mongoose.disconnect(); });
