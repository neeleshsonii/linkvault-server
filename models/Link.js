const mongoose = require('mongoose')

const LinkSchema = new mongoose.Schema({
  user:        { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  url:         { type: String, required: true, trim: true },
  title:       { type: String, default: '' },
  description: { type: String, default: '' },
  image:       { type: String, default: null },
  favicon:     { type: String, default: null },
  tags:        { type: [String], default: [] },
  isSafe:      { type: Boolean, default: true },
  visits:      { type: Number, default: 0 },
  isFavorite:  { type: Boolean, default: false },
  createdAt:   { type: Date, default: Date.now },
})

LinkSchema.index({ title: 'text', description: 'text' })
LinkSchema.index({ user: 1, createdAt: -1 })

module.exports = mongoose.model('Link', LinkSchema)