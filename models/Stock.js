const mongoose = require('mongoose');

const stockSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  itemName: {
    type: String,
    required: true
  },
  normalizedName: {
    type: String,
    required: true
  },
  quantity: {
    type: Number,
    default: 0
  },
  unit: {
    type: String,
    default: 'piece',
    enum: ['mg', 'g', 'kg', 'ton', 'ml', 'l', 'liter', 'gallon', 'piece', 'dozen', 'box']
  },
  displayUnit: {
    type: String,
    default: 'piece'
  },
  totalPurchased: {
    type: Number,
    default: 0
  },
  totalSold: {
    type: Number,
    default: 0
  },
  lastPurchasePrice: {
    type: Number,
    default: 0
  },
  lastSalePrice: {
    type: Number,
    default: 0
  },
  salePrice: {
    type: Number,
    default: 0
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

stockSchema.index({ userId: 1, normalizedName: 1 }, { unique: true });

module.exports = mongoose.model('Stock', stockSchema);
