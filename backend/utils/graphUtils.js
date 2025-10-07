// Graph for referral network analysis
class Graph {
    constructor() {
      this.adjList = new Map();
    }
  
    // Add vertex
    addVertex(vertex) {
      if (!this.adjList.has(vertex)) {
        this.adjList.set(vertex, []);
      }
    }
  
    // Add edge (undirected for payments/referrals)
    addEdge(v1, v2) {
      this.adjList.get(v1).push(v2);
      this.adjList.get(v2).push(v1);
    }
  
    // BFS for shortest path (e.g., referral depth)
    bfs(start, target) {
      let visited = new Set();
      let queue = [start];
      visited.add(start);
      let depth = 0;
  
      while (queue.length > 0) {
        let size = queue.length;
        for (let i = 0; i < size; i++) {
          let current = queue.shift();
          if (current === target) return depth;
  
          for (let neighbor of this.adjList.get(current)) {
            if (!visited.has(neighbor)) {
              visited.add(neighbor);
              queue.push(neighbor);
            }
          }
        }
        depth++;
      }
      return -1; // Not found
    }
  
    // DFS for traversal (e.g., network exploration)
    dfs(start, visited = new Set()) {
      visited.add(start);
      let result = [start];
  
      for (let neighbor of this.adjList.get(start)) {
        if (!visited.has(neighbor)) {
          result = result.concat(this.dfs(neighbor, visited));
        }
      }
      return result;
    }
  }
  
  module.exports = Graph;