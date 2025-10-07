const Transaction = require('../models/Transaction');
const User = require('../models/User');
const slidingWindowMetrics = require('../utils/slidingWindow');

// RFM Segmentation via MongoDB Aggregation
const getRFM = async (req, res) => {
  try {
    const rfm = await Transaction.aggregate([
      { $group: {
        _id: '$fromUser',
        recency: { $max: '$createdAt' },
        frequency: { $sum: 1 },
        monetary: { $sum: '$amount' },
      }},
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $project: {
        username: '$user.username',
        recency: 1,
        frequency: 1,
        monetary: 1,
        segment: {
          $cond: [
            { $and: [{ $gte: ['$frequency', 5] }, { $gte: ['$monetary', 1000] }] },
            'High Value',
            'Low Value'
          ]
        }
      }}
    ]);
    res.json(rfm);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// CLV Calculation
const getCLV = async (req, res) => {
  try {
    const clv = await Transaction.aggregate([
      { $group: {
        _id: '$fromUser',
        avgValue: { $avg: '$amount' },
        frequency: { $sum: 1 },
        lifespan: { $subtract: [{ $max: '$createdAt' }, { $min: '$createdAt' }] }, // In ms
      }},
      { $project: {
        clv: { $multiply: ['$avgValue', '$frequency', { $divide: ['$lifespan', 2592000000] }] } // Approx monthly
      }}
    ]);
    res.json(clv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// NPS from feedback
const getNPS = async (req, res) => {
  try {
    const users = await User.find({ feedbackScore: { $exists: true } });
    const promoters = users.filter(u => u.feedbackScore >= 9).length;
    const detractors = users.filter(u => u.feedbackScore <= 6).length;
    const nps = ((promoters - detractors) / users.length) * 100;
    res.json({ nps });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Recent metrics using sliding window
const getRecentMetrics = async (req, res) => {
  const { userId } = req.params;
  try {
    const txs = await Transaction.find({ fromUser: userId });
    const metrics = slidingWindowMetrics(txs);
    res.json(metrics);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { getRFM, getCLV, getNPS, getRecentMetrics };