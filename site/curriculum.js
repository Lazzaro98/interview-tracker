// Generic curriculum only. Personal progress is never committed in plaintext.
const definitions = [
  ["Arrays & Hashing", 1, ["Hash Map", "Hash Set", "Frequency Counting", "Prefix & Suffix Products", "Prefix Sum", "Amortized Complexity Analysis"], [], [
    [217, "Contains Duplicate", "E", "Hash Set"],
    [242, "Valid Anagram", "E", "Frequency Counting"],
    [1, "Two Sum", "E", "Hash Map"],
    [49, "Group Anagrams", "M", "Frequency Counting"],
    [238, "Product of Array Except Self", "M", "Prefix & Suffix Products"],
    [128, "Longest Consecutive Sequence", "M", "Hash Set"],
    [560, "Subarray Sum Equals K", "M", "Prefix Sum + Hash Map"],
    [525, "Contiguous Array", "M", ""],
    [287, "Find the Duplicate Number", "M", ""],
    [454, "4Sum II", "M", ""],
    [554, "Brick Wall", "M", ""],
    [532, "K-diff Pairs in an Array", "M", ""],
    [1010, "Pairs of Songs With Total Durations Divisible by 60", "M", ""]
  ]],
  ["Two Pointers", 1, ["Opposite Direction Pointers", "Sorted Array Traversal", "Duplicate Handling", "Pointer Movement Invariants"], [], [
    [125, "Valid Palindrome", "E", "Opposite Direction Pointers"],
    [167, "Two Sum II - Input Array Is Sorted", "M", "Sorted Array Traversal"],
    [15, "3Sum", "M", "Duplicate Handling"],
    [11, "Container With Most Water", "M", "Pointer Movement Invariants"],
    [42, "Trapping Rain Water", "H", "Two Pointers"],
    [986, "Interval List Intersections", "M", ""]
  ]],
  ["Sliding Window", 3, ["Fixed-size Window", "Variable-size Window", "Frequency Maps", "Window Expansion and Shrinking", "Amortized Analysis"], [], [
    [121, "Best Time to Buy and Sell Stock", "E", "Variable-size Window"],
    [3, "Longest Substring Without Repeating Characters", "M", "Frequency Maps"],
    [643, "Maximum Average Subarray I", "E", "", "Day 1 — Fundamentals"],
    [209, "Minimum Size Subarray Sum", "M", "", "Day 1 — Fundamentals"],
    [1004, "Max Consecutive Ones III", "M", "", "Day 1 — Fundamentals"],
    [567, "Permutation in String", "M", "Fixed-size Window", "Day 1 — Fundamentals"],
    [424, "Longest Repeating Character Replacement", "M", "Variable-size Window", "Day 2 — Advanced Patterns and Subarray Counting"],
    [930, "Binary Subarrays With Sum", "M", "", "Day 2 — Advanced Patterns and Subarray Counting"],
    [1248, "Count Number of Nice Subarrays", "M", "", "Day 2 — Advanced Patterns and Subarray Counting"],
    [992, "Subarrays with K Different Integers", "H", "", "Day 2 — Advanced Patterns and Subarray Counting"],
    [76, "Minimum Window Substring", "H", "Variable-size Window", "Day 3 — Advanced Sliding Window"],
    [239, "Sliding Window Maximum", "H", "Monotonic Deque", "Day 3 — Advanced Sliding Window"]
  ]],
  ["Binary Search", null, ["Standard Binary Search", "Lower and Upper Bound", "Rotated Sorted Arrays", "Binary Search on Answer"], [], [
    [704, "Binary Search", "E", "Standard Binary Search"],
    [35, "Search Insert Position", "E", "Lower Bound"],
    [34, "Find First and Last Position of Element in Sorted Array", "M", "Lower and Upper Bound"],
    [153, "Find Minimum in Rotated Sorted Array", "M", "Rotated Sorted Arrays"],
    [33, "Search in Rotated Sorted Array", "M", "Rotated Sorted Arrays"],
    [875, "Koko Eating Bananas", "M", "Binary Search on Answer"]
  ]],
  ["Linked Lists", 1, ["Pointer Manipulation", "Dummy Nodes", "Fast and Slow Pointers", "In-place Reversal", "List Merging"], [], [
    [206, "Reverse Linked List", "E", "In-place Reversal"],
    [21, "Merge Two Sorted Lists", "E", "List Merging"],
    [141, "Linked List Cycle", "E", "Fast and Slow Pointers"],
    [19, "Remove Nth Node From End of List", "M", "Fast and Slow Pointers"],
    [143, "Reorder List", "M", "Pointer Manipulation"],
    [2, "Add Two Numbers", "M", "Dummy Nodes"]
  ]],
  ["Stack & Queue", 1, ["Stack Operations", "Auxiliary Stack", "Expression Evaluation", "Monotonic Stack", "Monotonic Deque"], [], [
    [20, "Valid Parentheses", "E", "Stack Operations"],
    [155, "Min Stack", "M", "Auxiliary Stack"],
    [150, "Evaluate Reverse Polish Notation", "M", "Expression Evaluation"],
    [739, "Daily Temperatures", "M", "Monotonic Stack"],
    [853, "Car Fleet", "M", ""]
  ]],
  ["Binary Trees & Binary Search Trees", 3, [], ["Tree terminology", "Binary Tree vs. BST", "Recursion and call stack", "Preorder, Inorder, Postorder", "Level Order Traversal", "Recursive and iterative DFS", "BFS", "Balanced trees", "Height and depth"], [
    [226, "Invert Binary Tree", "E", "DFS", "Day 1 — Fundamentals and Traversals"],
    [104, "Maximum Depth of Binary Tree", "E", "DFS", "Day 1 — Fundamentals and Traversals"],
    [100, "Same Tree", "E", "DFS", "Day 1 — Fundamentals and Traversals"],
    [102, "Binary Tree Level Order Traversal", "M", "BFS", "Day 1 — Fundamentals and Traversals"],
    [543, "Diameter of Binary Tree", "E", "Recursive State", "Day 2 — Recursive Tree Problems"],
    [110, "Balanced Binary Tree", "E", "Recursive State", "Day 2 — Recursive Tree Problems"],
    [199, "Binary Tree Right Side View", "M", "BFS / DFS", "Day 2 — Recursive Tree Problems"],
    [236, "Lowest Common Ancestor of a Binary Tree", "M", "DFS", "Day 2 — Recursive Tree Problems"],
    [98, "Validate Binary Search Tree", "M", "BST Invariants", "Day 3 — BST and Advanced Trees"],
    [230, "Kth Smallest Element in a BST", "M", "Inorder Traversal", "Day 3 — BST and Advanced Trees"],
    [105, "Construct Binary Tree from Preorder and Inorder Traversal", "M", "Recursive Construction", "Day 3 — BST and Advanced Trees"],
    [124, "Binary Tree Maximum Path Sum", "H", "Tree DP", "Day 3 — BST and Advanced Trees"]
  ]],
  ["Heap & Priority Queue", 1, ["Min Heap", "Max Heap", "Top K Problems", "Custom Comparators", "Two Heaps", "Streaming Data"], [], [
    [703, "Kth Largest Element in a Stream", "E", "Min Heap"],
    [215, "Kth Largest Element in an Array", "M", "Top K Problems"],
    [347, "Top K Frequent Elements", "M", "Top K Problems"],
    [973, "K Closest Points to Origin", "M", "Custom Comparators"],
    [295, "Find Median from Data Stream", "H", "Two Heaps"]
  ]],
  ["Graphs", 3, [], ["Directed and Undirected Graphs", "Weighted and Unweighted Graphs", "Adjacency List and Matrix", "DFS and BFS", "Connected Components", "Cycle Detection", "Topological Sorting", "Union Find", "Shortest Path", "Dijkstra's Algorithm", "Minimum Spanning Tree"], [
    [733, "Flood Fill", "E", "DFS / BFS", "Day 1 — Graph Traversal"],
    [200, "Number of Islands", "M", "Connected Components", "Day 1 — Graph Traversal"],
    [695, "Max Area of Island", "M", "Connected Components", "Day 1 — Graph Traversal"],
    [133, "Clone Graph", "M", "DFS / BFS", "Day 1 — Graph Traversal"],
    [994, "Rotting Oranges", "M", "Multi-source BFS", "Day 2 — Dependencies and Connectivity"],
    [207, "Course Schedule", "M", "Topological Sorting", "Day 2 — Dependencies and Connectivity"],
    [210, "Course Schedule II", "M", "Topological Sorting", "Day 2 — Dependencies and Connectivity"],
    [684, "Redundant Connection", "M", "Union Find", "Day 2 — Dependencies and Connectivity"],
    [417, "Pacific Atlantic Water Flow", "M", "Graph Traversal", "Day 3 — Advanced Graph Algorithms"],
    [743, "Network Delay Time", "M", "Dijkstra's Algorithm", "Day 3 — Advanced Graph Algorithms"],
    [1584, "Min Cost to Connect All Points", "M", "Minimum Spanning Tree", "Day 3 — Advanced Graph Algorithms"],
    [127, "Word Ladder", "H", "BFS", "Day 3 — Advanced Graph Algorithms"]
  ]],
  ["Backtracking", 2, ["Decision Trees", "Recursive State", "Choose, Explore, Undo", "Pruning", "Duplicate Handling", "Constraint Satisfaction"], [], [
    [78, "Subsets", "M", "Decision Trees"],
    [46, "Permutations", "M", "Recursive State"],
    [39, "Combination Sum", "M", "Choose, Explore, Undo"],
    [90, "Subsets II", "M", "Duplicate Handling"],
    [17, "Letter Combinations of a Phone Number", "M", "Decision Trees"],
    [79, "Word Search", "M", "Pruning"],
    [51, "N-Queens", "H", "Constraint Satisfaction"]
  ]],
  ["Greedy & Intervals", 2, ["Local vs. Global Optimum", "Greedy Choice", "Kadane's Algorithm", "Interval Sorting", "Interval Merging", "Scheduling"], [], [
    [53, "Maximum Subarray", "M", "Kadane's Algorithm"],
    [55, "Jump Game", "M", "Greedy Choice"],
    [45, "Jump Game II", "M", "Greedy Choice"],
    [134, "Gas Station", "M", "Local vs. Global Optimum"],
    [56, "Merge Intervals", "M", "Interval Merging"],
    [57, "Insert Interval", "M", "Interval Merging"],
    [435, "Non-overlapping Intervals", "M", "Scheduling"],
    [452, "Minimum Number of Arrows to Burst Balloons", "M", "Interval Sorting"]
  ]],
  ["Dynamic Programming", 4, [], ["Overlapping Subproblems", "Optimal Substructure", "Memoization", "Tabulation", "State Definition", "Recurrence Relations", "Base Cases", "Space Optimization"], [
    [70, "Climbing Stairs", "E", "1D DP", "Day 1 — 1D Dynamic Programming"],
    [746, "Min Cost Climbing Stairs", "E", "1D DP", "Day 1 — 1D Dynamic Programming"],
    [198, "House Robber", "M", "1D DP", "Day 1 — 1D Dynamic Programming"],
    [213, "House Robber II", "M", "1D DP", "Day 1 — 1D Dynamic Programming"],
    [322, "Coin Change", "M", "State and Recurrence", "Day 2 — State and Recurrence"],
    [91, "Decode Ways", "M", "State and Recurrence", "Day 2 — State and Recurrence"],
    [139, "Word Break", "M", "State and Recurrence", "Day 2 — State and Recurrence"],
    [300, "Longest Increasing Subsequence", "M", "State and Recurrence", "Day 2 — State and Recurrence"],
    [62, "Unique Paths", "M", "2D DP", "Day 3 — 2D Dynamic Programming"],
    [64, "Minimum Path Sum", "M", "2D DP", "Day 3 — 2D Dynamic Programming"],
    [1143, "Longest Common Subsequence", "M", "2D DP", "Day 3 — 2D Dynamic Programming"],
    [416, "Partition Equal Subset Sum", "M", "Knapsack", "Day 4 — Advanced Dynamic Programming"],
    [72, "Edit Distance", "M", "2D DP", "Day 4 — Advanced Dynamic Programming"],
    [312, "Burst Balloons", "H", "Interval DP", "Day 4 — Advanced Dynamic Programming"]
  ]],
  ["Tries", 1, ["Prefix Trees", "Efficient Prefix Lookup", "Trie + DFS", "Trie + Backtracking"], [], [
    [208, "Implement Trie (Prefix Tree)", "M", "Prefix Trees"],
    [211, "Design Add and Search Words Data Structure", "M", "Trie + DFS"],
    [212, "Word Search II", "H", "Trie + Backtracking"]
  ]],
  ["Practical Coding & Data Structure Design", 2, ["Data Structure Design", "Cache Implementation", "Hash Map + Doubly Linked List", "Scheduling", "Time-based Storage", "API Design", "Complexity Trade-offs"], [], [
    [146, "LRU Cache", "M", "Cache Implementation"],
    [380, "Insert Delete GetRandom O(1)", "M", "Data Structure Design"],
    [981, "Time Based Key-Value Store", "M", "Time-based Storage"],
    [621, "Task Scheduler", "M", "Scheduling"],
    [460, "LFU Cache", "H", "Cache Implementation"]
  ]]
];

const slugs = {
  167: "two-sum-ii-input-array-is-sorted",
  208: "implement-trie-prefix-tree",
  380: "insert-delete-getrandom-o1"
};
export function problemDefaults(id, title, difficulty, topicId, pattern = "", group = "") {
  const slug = slugs[id] || title.toLowerCase().replace(/[^a-z0-9 -]/g, "").replace(/ +/g, "-");
  return {
    id, title, difficulty, topicId, pattern, group,
    url: `https://leetcode.com/problems/${slug}/`,
    priority: null, status: "TODO", independence: "Not Attempted", understanding: "Not Learned",
    started: null, completed: null, historicalMinutes: null, attempts: null,
    timeComplexity: "", spaceComplexity: "", notes: "", mistakes: "",
    assistanceKnown: false, reviewRequired: false, nextReview: null, reviewStage: -1,
    reviews: [], masteryChecks: [false, false, false, false]
  };
}
export function freshState() {
  const topics = definitions.map(([name, days, patterns, theory], i) => ({
    id: `topic-${i + 1}`, name, days, start: null, patterns: [...patterns], theory: [...theory], note: ""
  }));
  const problems = definitions.flatMap((definition, i) =>
    definition[4].map(([id, title, difficulty, pattern, group]) =>
      problemDefaults(id, title, difficulty, topics[i].id, pattern, group)));
  return {
    version: 1, topics, problems, sessions: [], plans: {}, dailyGoals: {},
    settings: { dailyMinutes: 120, intervals: [1, 3, 7, 14, 30] }
  };
}
