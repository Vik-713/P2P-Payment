// Simple Hash Map for duplicate detection and quick lookups
class HashMap {
    constructor() {
      this.map = {};
    }
  
    // Hash function (simple for strings)
    hash(key) {
      let hash = 0;
      for (let char of key.toString()) {
        hash = (hash * 31 + char.charCodeAt(0)) % 1000000007; // Prime modulus
      }
      return hash;
    }
  
    // Put key-value
    put(key, value) {
      const hashedKey = this.hash(key);
      this.map[hashedKey] = { key, value }; // Overwrite if exists (for simplicity, no chaining)
    }
  
    // Get value by key
    get(key) {
      const hashedKey = this.hash(key);
      return this.map[hashedKey] ? this.map[hashedKey].value : null;
    }
  
    // Check if exists
    has(key) {
      const hashedKey = this.hash(key);
      return !!this.map[hashedKey];
    }
  
    // Delete key
    delete(key) {
      const hashedKey = this.hash(key);
      delete this.map[hashedKey];
    }
  }
  
  // Utility to detect duplicates (e.g., users by email)
  const detectDuplicate = (hashMap, key) => {
    return hashMap.has(key);
  };
  
  module.exports = { HashMap, detectDuplicate };