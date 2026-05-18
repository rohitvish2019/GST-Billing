const mongoose = require('mongoose');

const vendorSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: true
  },
  normalizedName: {
    type: String,
    required: true
  },
  address: {
    type: String,
    default: ''
  },
  gst: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

vendorSchema.index({ userId: 1, normalizedName: 1 }, { unique: true });

vendorSchema.pre('save', function(next) {
  this.normalizedName = String(this.name || '').trim().toLowerCase();
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Vendor', vendorSchema);
