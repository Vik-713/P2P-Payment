const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  username: { type: String, required: true, unique: true },
  stage: { type: String, enum: ['Prospect', 'Qualified', 'Customer', 'Loyal'], default: 'Prospect' },
  referralSource: { type: String },
  priorityScore: { type: Number, default: 0 }, // For priority queue
  feedbackScore: { type: Number }, // For NPS
  createdAt: { type: Date, default: Date.now },
  lastActivity: { type: Date },
});

module.exports = mongoose.model('User', userSchema);