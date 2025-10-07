const User = require('../models/User');
const Wallet = require('../models/Wallet');
const PriorityQueue = require('../utils/priorityQueue');
const { HashMap, detectDuplicate } = require('../utils/hashUtils');
const admin = require('firebase-admin');

const userHashMap = new HashMap(); // In-memory for quick checks

// Signup (Lead Capture)
const signup = async (req, res) => {
  const { email, username, password, referralSource } = req.body;

  // Check duplicate via hash
  if (detectDuplicate(userHashMap, email)) {
    return res.status(400).json({ message: 'Duplicate user detected' });
  }

  try {
    // Firebase Auth
    const userRecord = await admin.auth().createUser({ email, password });
    const newUser = new User({ email, username, referralSource });
    await newUser.save();

    // Create wallet
    const wallet = new Wallet({ userId: newUser._id });
    await wallet.save();

    // Hash for future checks
    userHashMap.put(email, newUser._id);

    // Priority score (example: higher if referred)
    newUser.priorityScore = referralSource ? 10 : 5;
    await newUser.save();

    res.status(201).json({ message: 'User created', uid: userRecord.uid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Qualify leads using Priority Queue
const qualifyLeads = async (req, res) => {
  try {
    const prospects = await User.find({ stage: 'Prospect' });
    const pq = new PriorityQueue();

    prospects.forEach(user => {
      pq.insert(user._id, user.priorityScore); // Lower score = higher priority (min-heap)
    });

    const qualified = [];
    while (!pq.isEmpty()) {
      const userId = pq.extractMin();
      const user = await User.findById(userId);
      user.stage = 'Qualified';
      await user.save();
      qualified.push(user);
    }

    res.json({ qualified });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Login (Firebase Auth)
const login = async (req, res) => {
  const { email, password } = req.body;
  try {
    // Firebase handles auth, but for demo, assume token verification
    // In production, verify ID token from client
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Update stage based on activity
    if (user.stage === 'Qualified') user.stage = 'Customer';
    user.lastActivity = Date.now();
    await user.save();

    res.json({ message: 'Logged in', user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Other user functions: update stage to Loyal based on transactions, etc.

module.exports = { signup, qualifyLeads, login };
