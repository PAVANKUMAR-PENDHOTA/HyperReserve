const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  roles: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Role', required: true }],
  isActive: { type: Boolean, default: true, index: true },
  lastLoginAt: { type: Date, default: null }
}, { timestamps: true });

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.passwordHash);
};
userSchema.statics.createWithPassword = async function createWithPassword({ name, email, password, roles, isActive = true }) {
  const passwordHash = await bcrypt.hash(password, 12);
  return this.create({ name, email: email.toLowerCase().trim(), passwordHash, roles, isActive });
};

module.exports = mongoose.model('User', userSchema);
