const mongoose = require('mongoose');

const walletSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  balance: { type: Number, default: 1000 }, // Virtual starting balance
  lastUpdated: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Wallet', walletSchema);