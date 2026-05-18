const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: true
  },
  seq: {
    type: Number,
    default: 0
  }
});

counterSchema.index({ userId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Counter', counterSchema);
