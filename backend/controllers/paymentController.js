const Transaction = require('../models/Transaction');
const Wallet = require('../models/Wallet');
const User = require('../models/User');
const PriorityQueue = require('../utils/priorityQueue');
const Graph = require('../utils/graphUtils');
const { admin } = require('../config/db'); // Single import of initialized admin

// Process payment
const makePayment = async (req, res) => {
  const { fromUserId, toUserId, amount, channel } = req.body;

  try {
    const fromWallet = await Wallet.findOne({ userId: fromUserId });
    const toWallet = await Wallet.findOne({ userId: toUserId });

    if (!fromWallet || !toWallet) return res.status(404).json({ message: 'Wallet not found' });
    if (fromWallet.balance < amount) return res.status(400).json({ message: 'Insufficient balance' });

    const transaction = new Transaction({ fromUser: fromUserId, toUser: toUserId, amount, channel });
    await transaction.save();

    // Update wallets
    fromWallet.balance -= amount;
    toWallet.balance += amount;
    await fromWallet.save();
    await toWallet.save();

    // Update user stage to Loyal if frequent
    const fromUser = await User.findById(fromUserId);
    const txCount = await Transaction.countDocuments({ fromUser: fromUserId });
    if (txCount > 5) fromUser.stage = 'Loyal';
    await fromUser.save();

    // Real-time notification via Firebase Realtime Database
    const db = admin.database();
    if (!db) {
      return res.status(500).json({ message: 'Realtime Database not initialized. Check databaseURL in db.js' });
    }
    db.ref(`notifications/${toUserId}`).push({
      message: `Received ${amount} from ${fromUser.username}`,
      timestamp: Date.now(),
    });

    // Add to graph for referral/network (if referred)
    const graph = new Graph();
    // Populate graph from existing transactions (in production, cache)
    const allTx = await Transaction.find();
    allTx.forEach(tx => {
      graph.addVertex(tx.fromUser);
      graph.addVertex(tx.toUser);
      graph.addEdge(tx.fromUser, tx.toUser);
    });

    // Example: BFS depth
    const depth = graph.bfs(fromUserId, toUserId);
    console.log(`Referral depth: ${depth}`);

    res.json({ message: 'Payment successful', transaction });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Prioritize transactions (e.g., high amount first)
const processPending = async (req, res) => {
  try {
    const pending = await Transaction.find({ status: 'Pending' });
    const pq = new PriorityQueue();

    pending.forEach(tx => {
      pq.insert(tx._id, -tx.amount); // Min-heap, negate for max-amount first
    });

    const processed = [];
    while (!pq.isEmpty()) {
      const txId = pq.extractMin();
      const tx = await Transaction.findById(txId);
      tx.status = 'Completed';
      await tx.save();
      processed.push(tx);
    }

    res.json({ processed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { makePayment, processPending };