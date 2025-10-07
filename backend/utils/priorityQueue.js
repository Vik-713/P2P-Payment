// Custom Min-Heap for Priority Queue (for user qualification or transaction priority)
class PriorityQueue {
    constructor() {
      this.heap = [];
    }
  
    // Helper to get parent index
    parent(i) {
      return Math.floor((i - 1) / 2);
    }
  
    // Helper to get left child index
    left(i) {
      return 2 * i + 1;
    }
  
    // Helper to get right child index
    right(i) {
      return 2 * i + 2;
    }
  
    // Swap elements
    swap(i, j) {
      [this.heap[i], this.heap[j]] = [this.heap[j], this.heap[i]];
    }
  
    // Insert element with priority
    insert(element, priority) {
      this.heap.push({ element, priority });
      let i = this.heap.length - 1;
      while (i > 0 && this.heap[this.parent(i)].priority > this.heap[i].priority) {
        this.swap(i, this.parent(i));
        i = this.parent(i);
      }
    }
  
    // Extract min (lowest priority)
    extractMin() {
      if (this.heap.length === 0) return null;
      if (this.heap.length === 1) return this.heap.pop().element;
  
      const root = this.heap[0].element;
      this.heap[0] = this.heap.pop();
      let i = 0;
      while (true) {
        let l = this.left(i);
        let r = this.right(i);
        let smallest = i;
  
        if (l < this.heap.length && this.heap[l].priority < this.heap[smallest].priority) {
          smallest = l;
        }
        if (r < this.heap.length && this.heap[r].priority < this.heap[smallest].priority) {
          smallest = r;
        }
        if (smallest === i) break;
  
        this.swap(i, smallest);
        i = smallest;
      }
      return root;
    }
  
    // Check if empty
    isEmpty() {
      return this.heap.length === 0;
    }
  
    // Get size
    size() {
      return this.heap.length;
    }
  }
  
  module.exports = PriorityQueue;