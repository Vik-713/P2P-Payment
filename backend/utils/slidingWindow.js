// Sliding Window for recent activity metrics
const slidingWindowMetrics = (transactions, windowSize = 7) => {
    if (transactions.length < windowSize) return { avgAmount: 0, total: 0 };
  
    // Sort by date (assuming transactions are objects with createdAt and amount)
    transactions.sort((a, b) => a.createdAt - b.createdAt);
  
    let total = 0;
    for (let i = transactions.length - windowSize; i < transactions.length; i++) {
      total += transactions[i].amount;
    }
  
    // Two-pointer like for efficiency, but since small, simple loop
    const avgAmount = total / windowSize;
    return { avgAmount, total };
  };
  
  module.exports = slidingWindowMetrics;
  