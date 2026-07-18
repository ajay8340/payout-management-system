const mongoose = require('mongoose');

const SaleSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    index: true
  },
  brand: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
    index: true
  },
  earning: {
    type: Number,
    required: true,
    min: 0
  },
  advancePaid: {
    type: Number,
    default: 0
  },
  advancePaidAt: {
    type: Date,
    default: null
  },
  finalPayoutAmount: {
    type: Number,
    default: 0
  },
  reconciledAt: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

SaleSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model('Sale', SaleSchema);