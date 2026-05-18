const mongoose = require('mongoose');

const purchaseSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  vendorName: {
    type: String,
    required: true
  },
  vendorGST: {
    type: String,
    sparse: true
  },
  vendorAddress: {
    type: String,
    default: ''
  },
  invoiceNumber: {
    type: String,
    default: ''
  },
  items: [{
    description: String,
    quantity: Number,
    unit: {
      type: String,
      default: 'piece'
    },
    unitPrice: Number,
    purchasePrice: Number,
    salePrice: Number,
    taxRate: Number,
    taxAmount: Number,
    totalAmount: Number
  }],
  amount: {
    type: Number,
    required: true
  },
  gst: {
    type: Number,
    default: 0
  },
  totalAmount: {
    type: Number,
    required: true
  },
  purchaseDate: {
    type: Date,
    default: Date.now
  },
  description: String,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Purchase', purchaseSchema);
