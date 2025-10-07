const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  status: { type: String, enum: ['Pending', 'Completed', 'Failed'], default: 'Pending' },
  channel: { type: String, enum: ['Web', 'Mobile'], default: 'Web' },
  createdAt: { type: Date, default: Date.now },
  referralId: { type: mongoose.Schema.Types.ObjectId }, // For graph analysis
});

module.exports = mongoose.model('Transaction', transactionSchema);