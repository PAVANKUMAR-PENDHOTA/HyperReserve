const mongoose = require('mongoose');

const PERMISSIONS = Object.freeze([
  'event:create', 'event:update', 'event:delete', 'event:view',
  'seat:manage', 'seat:view',
  'reservation:create', 'reservation:confirm_own', 'reservation:confirm_any',
  'reservation:view_own', 'reservation:view_all', 'reservation:release',
  'analytics:view', 'user:manage'
]);

const roleSchema = new mongoose.Schema({
  name: {
    type: String,
    enum: ['ADMIN', 'EVENT_MANAGER', 'CUSTOMER', 'SUPPORT'],
    required: true,
    unique: true,
    uppercase: true,
    trim: true
  },
  permissions: {
    type: [{ type: String, enum: PERMISSIONS }],
    default: [],
    validate: {
      validator: (items) => new Set(items).size === items.length,
      message: 'Role permissions must not contain duplicates.'
    }
  },
  description: { type: String, trim: true, maxlength: 500, default: '' }
}, { timestamps: true, versionKey: false });

roleSchema.statics.PERMISSION_LIST = PERMISSIONS;

module.exports = mongoose.model('Role', roleSchema);
