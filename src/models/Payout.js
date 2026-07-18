const mongoose = require('mongoose');

const PayoutSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true,
    index: true
  },
  saleIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Sale'
  }],
  amount: {
    type: Number,
    required: true
  },
  type: {
    type: String,
    enum: ['advance', 'final', 'recovery'],
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'cancelled', 'rejected'],
    default: 'pending'
  },
  transactionId: {
    type: String,
    unique: true,
    sparse: true
  },
  failureReason: {
    type: String,
    default: null
  },
  isRecovered: {
    type: Boolean,
    default: false
  },
  recoveredAt: {
    type: Date,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  completedAt: {
    type: Date,
    default: null
  }
});

PayoutSchema.index({ userId: 1, status: 1 });
PayoutSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Payout', PayoutSchema);