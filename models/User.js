const mongoose = require('mongoose')
const bcrypt   = require('bcryptjs')

const UserSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true, unique: true },
  email:    { type: String, required: true, trim: true, unique: true, lowercase: true },
  password: { type: String }, // Optional for Google users
  firebaseUid: { type: String, unique: true, sparse: true }
}, { timestamps: true })

// ── FIXED THIS BLOCK: Removed 'next' because 'async' handles it automatically ──
UserSchema.pre('save', async function () {
  if (this.password && this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 10)
  }
})

UserSchema.methods.comparePassword = function (plain) {
  if (!this.password) return false;
  return bcrypt.compare(plain, this.password)
}

UserSchema.set('toJSON', {
  transform: (_, obj) => { delete obj.password; return obj }
})

module.exports = mongoose.model('User', UserSchema)