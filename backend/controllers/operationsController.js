const Transaction = require('../models/Transaction');
const Wallet = require('../models/Wallet');

// Inventory (balances) tracking
const trackInventory = async (req, res) => {
  try {
    const wallets = await Wallet.find();
    const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);
    res.json({ totalBalance, wallets });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Channel-wise performance
const getChannelPerformance = async (req, res) => {
  try {
    const performance = await Transaction.aggregate([
      { $group: {
        _id: '$channel',
        totalAmount: { $sum: '$amount' },
        count: { $sum: 1 },
      }}
    ]);
    res.json(performance);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { trackInventory, getChannelPerformance };