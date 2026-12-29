# Think It Through

Think It Through turns LeetCode problems I have already solved in
[my-leetcode-sol](https://github.com/ThakornToon/my-leetcode-sol) into fun,
easy-to-understand games. The goal is to make the ideas behind each problem
easier to grasp and offer a fun way to pass the time.

The site is a static web app: no package installation or external services are
required. The interface is available in Thai and English.

## Status
All existing problems have been reviewed; further updates and new problems will be added in the future.

## Run locally

Start a web server from this directory:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000> to browse, search, sort, and choose a game. The 24
Game has a dedicated page at <http://localhost:8000/game.html>; the other games
use the shared runner. For example:

<http://localhost:8000/play.html?problem=20>.


If you use VS Code, you can also install the Live Server extension, then
right-click `index.html` and select **Open with Live Server**.

## Language

Use the language selector in the top bar to switch between Thai and English.
Your choice is saved in this browser.

## Typeface

The interface uses Sarabun for Thai and English, with Thonburi/Tahoma fallbacks.
Fonts are not loaded from an external network.

## Game catalog

| LeetCode | Difficulty | Game |
| --- | --- | --- |
| #1 Two Sum | Easy | Pick two cards that add up to the target |
| #2 Add Two Numbers | Medium | Add linked-list digits one column at a time, carrying between places |
| #11 Container With Most Water | Medium | Select two lines to maximize trapped water |
| #15 3Sum | Medium | Select three distinct cards whose values sum to zero |
| #20 Valid Parentheses | Easy | Match brackets with a stack simulation |
| #22 Generate Parentheses | Medium | Build valid bracket combinations |
| #23 Merge k Sorted Lists | Hard | Pop the smallest head from a min-heap and advance that list |
| #36 Valid Sudoku | Medium | Inspect a 9×9 board for duplicate digits |
| #37 Sudoku Solver | Hard | Fill the empty cells of a 9×9 Sudoku board |
| #42 Trapping Rain Water | Hard | Count water trapped between terrain bars |
| #43 Multiply Strings | Medium | Multiply decimal strings digit by digit |
| #45 Jump Game II | Medium | Choose landing positions to reach the finish in the fewest jumps |
| #48 Rotate Image | Medium | Rotate a matrix and follow where each cell moves |
| #51 N-Queens | Hard | Place queens so that no two attack one another |
| #54 Spiral Matrix | Medium | Collect cells in clockwise spiral order |
| #55 Jump Game | Medium | Determine whether the last array position is reachable |
| #56 Merge Intervals | Medium | Combine overlapping ranges |
| #59 Spiral Matrix II | Medium | Fill a board one cell at a time in clockwise spiral order |
| #62 Unique Paths | Medium | Count grid routes using the values above and to the left |
| #63 Unique Paths II | Medium | Count routes while avoiding blocked cells |
| #64 Minimum Path Sum | Medium | Walk through a cost grid while minimizing the total |
| #67 Add Binary | Easy | Add binary strings and carry bits |
| #70 Climbing Stairs | Easy | Try paths and count ways to reach the top |
| #73 Set Matrix Zeroes | Medium | Propagate zeroes across rows and columns |
| #74 Search a 2D Matrix | Medium | Use binary search to find a value in a sorted grid |
| #75 Sort Colors | Medium | Swap cards to group values 0, 1, and 2 |
| #78 Subsets | Medium | Save every include/exclude combination of the values |
| #79 Word Search | Medium | Trace adjacent letters to find a word |
| #84 Largest Rectangle in Histogram | Hard | Select bars and calculate the largest rectangle beneath them |
| #85 Maximal Rectangle | Hard | Find the largest all-one rectangle in a binary matrix |
| #94 Binary Tree Inorder Traversal | Easy | Select nodes in left-root-right order |
| #102 Binary Tree Level Order Traversal | Medium | Select nodes level by level using queue order |
| #103 Binary Tree Zigzag Level Order Traversal | Medium | Traverse alternating levels in opposite directions |
| #104 Maximum Depth of Binary Tree | Easy | Count nodes on the longest root-to-leaf path |
| #111 Minimum Depth of Binary Tree | Easy | Find the nearest leaf and count its levels |
| #112 Path Sum | Easy | Select a root-to-leaf path matching the target sum |
| #113 Path Sum II | Medium | Collect every root-to-leaf path matching the target sum |
| #116 Populating Next Right Pointers in Each Node | Medium | Connect nodes across each tree level |
| #121 Best Time to Buy and Sell Stock | Easy | Choose buy and sell days to maximize profit |
| #122 Best Time to Buy and Sell Stock II | Medium | Walk valley-to-peak trades and see each profit step by step |
| #123 Best Time to Buy and Sell Stock III | Medium | Walk the left/right passes, pick the best split, and trace two non-overlapping trades on the chart |
| #130 Surrounded Regions | Medium | Preserve regions connected to the board edge |
| #133 Clone Graph | Medium | Explore nodes and build a clone of their connections |
| #146 LRU Cache | Medium | Step through GET/PUT, track LRU-to-MRU order, and watch full-cache PUTs evict the LRU |
| #155 Min Stack | Medium | Push and pop values while tracking the minimum |
| #173 Binary Search Tree Iterator | Medium | Return values one at a time in inorder order |
| #174 Dungeon Game | Medium | Find a route through the dungeon while keeping the hero alive |
| #179 Largest Number | Medium | Sort with a concatenation comparator, then join |
| #188 Best Time to Buy and Sell Stock IV | Medium | Set the maximum number of transactions, k |
| #198 House Robber | Medium | Choose non-adjacent houses to maximize the amount stolen |
| #199 Binary Tree Right Side View | Medium | Select the rightmost node on each level |
| #200 Number of Islands | Medium | Explore a map and count connected islands |
| #208 Implement Trie (Prefix Tree) | Medium | Build a word trie and search for words by prefix |
| #211 Design Add and Search Words Data Structure | Medium | Add words and search with single-character wildcards |
| #212 Word Search II | Medium | Find multiple words on a board by tracing adjacent letters |
| #213 House Robber II | Medium | Plan a robbery across houses arranged in a circle |
| #215 Kth Largest Element in an Array | Medium | Walk through keeping the kth largest value in a min-heap |
| #221 Maximal Square | Medium | Calculate the area of the largest all-one square |
| #225 Implement Stack using Queues | Medium | Perform stack operations using queues and inspect data transfers |
| #226 Invert Binary Tree | Easy | Swap left and right children at every node |
| #230 Kth Smallest Element in a BST | Medium | Select the kth value from an inorder traversal |
| #232 Implement Queue using Stacks | Medium | Perform queue operations using two stacks |
| #235 Lowest Common Ancestor of a Binary Search Tree | Medium | Walk from the root one step at a time, comparing p and q until they split |
| #239 Sliding Window Maximum | Medium | Slide a window with a monotonic deque and step through each push/pop and window maximum |
| #240 Search a 2D Matrix II | Medium | Walk the top-right staircase one step at a time, with randomized or custom sorted matrices |
| #257 Binary Tree Paths | Easy | Walk a DFS one step at a time, recording all root-to-leaf paths with randomized or custom trees |
| #258 Add Digits | Easy | Reduce a number by repeated digit sums |
| #278 First Bad Version | Easy | Find the first bad version with binary search |
| #279 Perfect Squares | Medium | Use the fewest perfect squares to reach the target |
| #289 Game of Life | Medium | Set up a board and predict its next generation |
| #292 Nim Game | Medium | Take stones in turns and find a strategy that guarantees a win |
| #295 Find Median from Data Stream | Medium | Insert numbers one at a time and display the running median |
| #297 Serialize and Deserialize Binary Tree | Hard | Convert a tree to level-order data and reconstruct it |
| #300 Longest Increasing Subsequence | Medium | Choose an increasing sequence with maximum length |
| #303 Range Sum Query - Immutable | Easy | Select a range and calculate its sum using prefixes |
| #304 Range Sum Query 2D - Immutable | Medium | Build 2D prefixes cell by cell, then query a rectangle |
| #309 Best Time to Buy and Sell Stock with Cooldown | Medium | Walk hold/sold/rest states day by day and trace the best trades |
| #310 Minimum Height Trees | Medium | Remove all current leaves per round and trace the tree centers |
| #322 Coin Change | Medium | Build minimum-coin DP one amount at a time and trace the chosen coins |
| #329 Longest Increasing Path in a Matrix | Hard | Fill each cell's longest-path DP and trace the best increasing route |
| #337 House Robber III | Medium | Compute rob/skip states from the leaves up, then choose non-adjacent tree nodes |
| #343 Integer Break | Medium | Compare split products step by step with a randomized target |
| #352 Data Stream as Disjoint Intervals | Hard | Watch each value create, extend, or join intervals, with a randomized stream |
| #355 Design Twitter | Medium | Step through posts, follows, unfollows, and personalized news feeds |
| #374 Guess Number Higher or Lower | Easy | Find the hidden number with higher/lower hints |
| #377 Combination Sum IV | Medium | Count ordered sums one total at a time, with randomized inputs |
| #378 Kth Smallest Element in a Sorted Matrix | Medium | Extract heap minima step by step to find rank k, with randomized parameters |
| #384 Shuffle an Array | Medium | Watch Fisher–Yates swaps one step at a time with a randomized array |
| #394 Decode String | Medium | Decode nested strings character by character with a visible stack and randomized inputs |
| #399 Evaluate Division | Medium | Trace BFS one edge at a time, showing visited variables, queue ratios, and randomized graphs and queries |
| #403 Frog Jump | Medium | Watch BFS explore (stone, last-jump) states one candidate jump at a time, with a stone × k state table, randomized boards, and a guaranteed success path or failure |
| #404 Sum of Left Leaves | Easy | Step-by-step DFS that marks the current node, path, left/right leaves, and running sum, with a randomized tree and adjustable node/value parameters |
| #412 Fizz Buzz | Easy | Step through Fizz/Buzz/FizzBuzz divisibility checks with a random 5–40 range |
| #415 Add Strings | Easy | Add decimal strings without integer conversion |
| #416 Partition Equal Subset Sum | Medium | Divide the items into two teams with equal sums |
| #417 Pacific Atlantic Water Flow | Medium | Trace water across an elevation map toward both oceans |
| #429 N-ary Tree Level Order Traversal | Medium | Follow the FIFO queue one node at a time, collect each level’s values, and randomize tree size and branching |
| #433 Minimum Genetic Mutation | Medium | Follow BFS through one-position mutations, inspect the queue and path, and randomize bank size and mutation distance |
| #435 Non-overlapping Intervals | Medium | Follow earliest-finish greedy step by step, with randomized interval counts and timelines |
| #449 Serialize and Deserialize BST | Medium | Follow preorder serialization and BST-bound reconstruction step by step, with randomized node counts and value ranges |
| #450 Delete Node in a BST | Medium | Trace the search path, inorder-successor replacement, and child reconnection with randomized tree sizes |
| #452 Minimum Number of Arrows to Burst Balloons | Medium | Watch arrows fire at earliest endpoints and burst overlapping balloons, with randomized balloon counts and timelines |
| #460 LFU Cache | Hard | Step through GET/PUT, frequency buckets, and LRU tie-breaking with randomized capacity and operations |
| #463 Island Perimeter | Easy | Count +4 per land cell and subtract 2 per shared edge, with a randomized grid and step-by-step coastline |
| #464 Can I Win | Medium | Test each starting number, show every reply and your winning response, and randomize number and target limits |
| #473 Matchsticks to Square | Medium | Divide the total by four, then walk the backtracking placement step by step with a live recursion stack, with randomized stick counts, side lengths, and solvable/unsolvable modes |
| #474 Ones and Zeroes | Medium | Pick the maximum number of binary strings within zero/one budgets, with a step-by-step 2D DP table and randomized ceilings |
| #486 Predict the Winner | Medium | Two players take numbers from either end with optimal play; show the interval DP over i..j, the winning difference/scores, and randomized ceilings |
| #494 Target Sum | Medium | Assign + or − to every number and count the ways to reach the target, with a step-by-step subset-sum counting DP and randomized ceilings |
| #495 Teemo Attacking | Medium | Place poison intervals on a timeline and count the covered time, merging overlaps, with randomized parameters |
| #498 Diagonal Traverse | Medium | Traverse matrix cells in alternating diagonal order, up and down, with randomized size and values |
| #513 Find Bottom Left Tree Value | Medium | Walk BFS level by level with a queue, track the first node of the deepest level as the candidate, and randomize the tree size and value range |
| #515 Find Largest Value in Each Tree Row | Medium | BFS walks each level, scans left to right, and records the row maximum; randomize tree size and value range |
| #518 Coin Change II | Medium | Fill a 2D DP table row by row (unlimited coins), show the recurrence and answer; randomize coin count, amount, and max coin value |
| #529 Minesweeper | Medium | Reveal cells and use neighboring mine counts |
| #530 Minimum Absolute Difference in BST | Easy | Walk inorder step by step, compare adjacent values, and highlight the minimum pair; randomize node count and max value |
| #538 Convert BST to Greater Tree | Medium | Walk reverse inorder, keep a running sum, update each node, and check the new root value (root plus greater values; final sum is all originals); randomize node count and max value |
| #542 01 Matrix | Medium | BFS from every zero at once, expand layers, highlight frontier/new cells, and check the maximum distance; randomize rows/columns and zero count |
| #543 Diameter of Binary Tree | Easy | Post-order DFS: height = 1 + max(child heights), candidate = L + R + 2, diameter = max candidate; highlight the current/path and best path; randomize 4–12 nodes and 30–99 max value; answer is edges |
| #547 Number of Provinces | Medium | Explore cities with BFS step by step or use Auto, then count the connected groups (provinces); Auto submits the answer |
| #566 Reshape the Matrix | Easy | Reshape row-major step by step or randomize the source/target sizes; mismatched cell counts return the original |
| #572 Subtree of Another Tree | Easy | Step-by-step isSame at each main node, with randomized trees and match/near-miss/separate cases |
| #576 Out of Boundary Paths | Medium | Move a piece on the grid within a limited number of steps |
| #589 N-ary Tree Preorder Traversal | Easy | Select each parent before its child branches |
| #590 N-ary Tree Postorder Traversal | Easy | Select child branches before their parent |
| #592 Fraction Addition and Subtraction | Medium | Combine fractions one operation at a time |
| #617 Merge Two Binary Trees | Easy | Add values at matching tree positions |
| #621 Task Scheduler | Medium | Schedule tasks with cooldowns between identical task types |
| #622 Design Circular Queue | Medium | Enqueue and dequeue values while the pointers wrap around |
| #637 Average of Levels in Binary Tree | Easy | Compute each level's mean value |
| #640 Solve the Equation | Medium | Move terms across the equation to solve for x |
| #641 Design Circular Deque | Medium | Add and remove values at either end of a circular deque |
| #653 Two Sum IV - Input is a BST | Easy | Select two BST nodes whose values sum to the target |
| #657 Robot Return to Origin | Medium | Enter commands and track the robot's position |
| #662 Maximum Width of Binary Tree | Medium | Count gaps between the outermost nodes on each level |
| #669 Trim a Binary Search Tree | Medium | Remove values outside a selected range |
| #676 Implement Magic Dictionary | Medium | Search for words with exactly one changed character |
| #677 Map Sum Pairs | Medium | Update word values and sum them by prefix |
| #679 24 Game | Hard | Combine number cards step by step |
| #682 Baseball Game | Easy | Apply score operations that refer to recent rounds |
| #688 Knight Probability in Chessboard | Medium | Move a knight and track the probability it remains on the board |
| #695 Max Area of Island | Medium | Explore the largest connected land area |
| #698 Partition to K Equal Sum Subsets | Medium | Divide the items into k groups with equal sums |
| #700 Search in a Binary Search Tree | Easy | Follow BST branches to the target value |
| #701 Insert into a Binary Search Tree | Medium | Place a new value at the correct BST leaf |
| #703 Kth Largest Element in a Stream | Medium | Add values to a stream and track the kth largest |
| #705 Design HashSet | Easy | Add, remove, and check set membership |
| #706 Design HashMap | Easy | Put, get, update, and remove key/value pairs |
| #707 Design Linked List | Medium | Insert, delete, and read values by index |
| #714 Best Time to Buy and Sell Stock with Transaction Fee | Medium | Pay a fee for each transaction |
| #715 Range Module | Hard | Add, remove, and query covered intervals |
| #729 My Calendar I | Medium | Accept bookings only when time intervals do not overlap |
| #731 My Calendar II | Medium | Reject bookings that would create a triple overlap |
| #732 My Calendar III | Hard | Track peak overlap after every accepted booking |
| #733 Flood Fill | Easy | Recolor a connected region |
| #735 Asteroid Collision | Medium | Simulate asteroid collisions one at a time |
| #739 Daily Temperatures | Medium | Predict waits for warmer days |
| #746 Min Cost Climbing Stairs | Medium | Choose paid steps to minimize the total climbing cost |
| #752 Open the Lock | Medium | Turn a lock while avoiding deadends |
| #766 Toeplitz Matrix | Easy | Check whether every diagonal keeps a constant value |
| #773 Sliding Puzzle | Medium | Slide the empty space to arrange the numbered tiles |
| #785 Is Graph Bipartite? | Medium | Color graph nodes with two colors so adjacent nodes differ |
| #807 Max Increase to Keep City Skyline | Medium | Find each building's maximum increase within its row and column skyline limits, then sum the increases |
| #815 Bus Routes | Hard | Transfer routes to reach a stop with fewest buses |
| #832 Flipping an Image | Medium | Flip and invert the image bits |
| #835 Image Overlap | Medium | Shift one image to maximize overlapping one-cells |
| #837 New 21 Game | Medium | Step through score probabilities, the sliding window, and the chance of stopping between K and N |
| #840 Magic Squares In Grid | Medium | Count subgrids with unique digits and matching line sums |
| #841 Keys and Rooms | Medium | Explore rooms, collect keys, and unlock new rooms |
| #844 Backspace String Compare | Medium | Type and erase characters to compare strings |
| #853 Car Fleet | Medium | Simulate cars with different speeds and count fleets reaching the finish |
| #867 Transpose Matrix | Medium | Swap the rows and columns |
| #874 Walking Robot Simulation | Medium | Navigate a robot around obstacles |
| #877 Stone Game | Medium | Take piles from either end and try to win the score |
| #885 Spiral Matrix III | Medium | Guide a walker across the grid in a spiral |
| #931 Minimum Falling Path Sum | Medium | Choose adjacent downward cells to minimize path cost |
| #934 Shortest Bridge | Medium | Select the fewest water cells to connect two islands |
| #935 Knight Dialer | Medium | Move a knight across a number pad to form a code |
| #946 Validate Stack Sequences | Medium | Apply push and pop operations and validate the resulting sequence |
| #950 Reveal Cards In Increasing Order | Medium | Arrange cards to reveal them in order |
| #959 Regions Cut By Slashes | Medium | Toggle slashes and count connected regions |
| #983 Minimum Cost For Tickets | Medium | Choose daily, weekly, or yearly travel passes |
| #994 Rotting Oranges | Medium | Simulate the spread minute by minute |
| #999 Available Captures for Rook | Medium | Move a rook across a chessboard to capture targets |
| #1001 Grid Illumination | Hard | Place lamps and query which cells are illuminated |
| #1006 Clumsy Factorial | Medium | Apply operators in the specified order |
| #1025 Divisor Game | Medium | Choose a divisor and pass the resulting number to your opponent |
| #1030 Matrix Cells in Distance Order | Easy | Select cells in increasing Manhattan distance |
| #1034 Coloring A Border | Medium | Recolor only the edge of a connected region |
| #1041 Robot Bounded In Circle | Medium | Repeat the instructions and check whether the robot returns to its start |
| #1046 Last Stone Weight | Medium | Smash the two heaviest stones in each round |
| #1049 Last Stone Weight II | Medium | Split stones into two groups with the smallest possible weight difference |
| #1074 Number of Submatrices That Sum to Target | Hard | Count rectangles matching a target sum |
| #1091 Shortest Path in Binary Matrix | Medium | Find a shortest path across an open grid |
| #1094 Car Pooling | Medium | Pick up and drop off passengers without exceeding capacity |
| #1095 Find in Mountain Array | Medium | Search a mountain array with a limited number of queries |
| #1103 Distribute Candies to People | Medium | Distribute candies in order, increasing the amount each round |
| #1105 Filling Bookcase Shelves | Medium | Arrange books on shelves to minimize the total height |
| #1140 Stone Game II | Medium | Choose how many piles to take based on the current value of M |
| #1155 Number of Dice Rolls With Target Sum | Medium | Roll n dice with faces 1–f and count ordered outcomes summing to a target with a step-by-step DP table |
| #1162 As Far from Land as Possible | Medium | Choose a water cell farthest from its nearest land |
| #1219 Path with Maximum Gold | Medium | Collect gold without revisiting cells |
| #1222 Queens That Can Attack the King | Medium | Place pieces and identify the queens that can attack the king |
| #1223 Dice Roll Simulation | Medium | Roll dice while limiting consecutive appearances of the same face |
| #1235 Maximum Profit in Job Scheduling | Medium | Choose non-overlapping jobs to maximize profit |
| #1237 Find Positive Integer Solution for a Given Equation | Medium | Query a function to find the pair of values that matches the target |
| #1249 Minimum Remove to Make Valid Parentheses | Medium | Remove the fewest parentheses to make the string valid |
| #1252 Cells with Odd Values in a Matrix | Medium | Increment rows or columns and find the cells with odd values |
| #1260 Shift 2D Grid | Medium | Shift the grid cells in a circular order |
| #1275 Find Winner on a Tic Tac Toe Game | Easy | Play moves and identify the game result |
| #1277 Count Square Submatrices with All Ones | Medium | Count all-one squares of every size |
| #1284 Minimum Number of Flips to Convert Binary Matrix to Zero Matrix | Hard | Flip plus-shaped neighborhoods until the board is clear |
| #1293 Shortest Path in a Grid with Obstacles Elimination | Hard | Find the shortest route while spending limited obstacle removals |
| #1335 Minimum Difficulty of a Job Schedule | Medium | Divide jobs across days while minimizing the most difficult daily schedule |
| #1352 Product of the Last K Numbers | Medium | Query products of recent stream values |
| #1380 Lucky Numbers in a Matrix | Easy | Select a row minimum that is also a column maximum |
| #1388 Pizza With 3n Slices | Medium | Choose non-adjacent pizza slices to maximize your score |
| #1389 Create Target Array in the Given Order | Medium | Insert cards at their specified positions |
| #1391 Check if There Is a Valid Path in a Grid | Medium | Follow street tiles whose ends connect |
| #1406 Stone Game III | Medium | Take 1–3 consecutive piles from the front each turn and compare totals — Alice, Bob, or Tie (both play optimally) |
| #1409 Queries on a Permutation With Key | Medium | Retrieve values from a row and move them to the front |
| #1441 Build an Array With Stack Operations | Medium | Choose push and pop operations to build the target sequence |
| #1503 Last Moment Before All Ants Fall Out of a Plank | Medium | Predict when the last ant falls off the plank |
| #1510 Stone Game IV | Medium | Remove square numbers of stones to force a win or loss |
| #1518 Water Bottles | Medium | Exchange empty bottles to keep drinking |
| #1535 Find the Winner of an Array Game | Medium | Simulate pairwise contests until one value wins consecutively |
| #1547 Minimum Cost to Cut a Stick | Medium | Choose the cutting order that minimizes the total cost |
| #1560 Most Visited Sector in a Circular Track | Medium | Travel around a track and count the most visited sectors |
| #1563 Stone Game V | Medium | Choose a split point in the stone row and keep the higher-scoring side |
| #1572 Matrix Diagonal Sum | Easy | Add both diagonals and count their overlap once |
| #1575 Count All Possible Routes | Medium | Drive between cities with limited fuel and count all routes, including revisits |
| #1582 Special Positions in a Binary Matrix | Easy | Count cells that are unique ones in their row and column |
| #1599 Maximum Profit of Operating a Centennial Wheel | Medium | Decide whether to run each ride rotation to maximize profit |
| #1605 Find Valid Matrix Given Row and Column Sums | Medium | Allocate cell values to satisfy row and column totals |
| #1606 Find Servers That Handled Most Number of Requests | Medium | Simulate assigning requests to k servers (start at i % k, wrap around, drop if all busy) and return the busiest server(s) |
| #1631 Path With Minimum Effort | Medium | Dijkstra/minimax over a grid to minimize the largest adjacent height difference |
| #1646 Get Maximum in Generated Array | Medium | Generate a number array by the rules and find its maximum |
| #1686 Stone Game VI | Medium | Choose stones with different values for each player |
| #1688 Count of Matches in Tournament | Medium | Simulate tournament rounds until a winner remains |
| #1690 Stone Game VII | Medium | Remove stones from either end and calculate the score difference |
| #1696 Jump Game VI | Medium | Jump up to k positions at a time to maximize the score |
| #1700 Number of Students Unable to Eat Lunch | Medium | Simulate a lunch queue as students choose sandwiches |
| #1701 Average Waiting Time | Medium | Queue customers and measure their waiting times |
| #1706 Where Will the Ball Fall | Medium | Trace balls through angled panels |
| #1727 Largest Submatrix With Rearrangements | Medium | Sort column heights to find the largest all-one rectangle |
| #1765 Map of Highest Peak | Medium | Assign heights by distance from the nearest water cell |
| #1770 Maximum Score from Performing Multiplication Operations | Medium | Choose values from either end to maximize the score |
| #1861 Rotating the Box | Medium | Apply gravity around obstacles before rotating a box |
| #1871 Jump Game VII | Medium | Move across a string of open positions within the allowed jump range |
| #1872 Stone Game VIII | Medium | Choose when to merge piles and decide when to stop |
| #1914 Cyclically Rotating a Grid | Medium | Rotate each ring k positions |
| #1927 Sum Game | Medium | Check 2×(left sum − right sum) = 9×(right ? − left ?) with an even total ?; Alice wins if ? count is odd or the condition is false |
| #2022 Convert 1D Array Into 2D Array | Medium | Distribute values from a list into a grid |
| #2029 Stone Game IX | Medium | Choose stones based on the sum modulo 3 |
| #2075 Decode the Slanted Ciphertext | Medium | Read the message along its diagonals |
| #2161 Partition Array According to Given Pivot | Medium | Divide cards into values below, equal to, and above the pivot |
| #2243 Calculate Digit Sum of a String | Medium | Repeatedly sum the digits for the specified number of rounds |
| #2267 Check if There Is a Valid Parentheses String Path | Medium | Move through the grid while keeping the parentheses balanced |
| #2553 Separate the Digits in an Array | Medium | Split each array value into its individual digits |
| #2596 Check Knight Tour Configuration | Medium | Move a knight and verify that it visits every cell in order |
| #2770 Maximum Number of Jumps to Reach the Last Index | Medium | Choose jumps whose value differences are within the allowed range |
| #2946 Matrix Similarity After Cyclic Shifts | Easy | Compare a matrix with its alternating shifted rows |
| #3418 Maximum Amount of Money Robot Can Earn | Medium | Walk top-left to bottom-right, collect coins, and shield at most 2 negative cells |
| #3573 Best Time to Buy and Sell Stock V | Medium | Open long or short positions while staying within the transaction limit |
| #3652 Best Time to Buy and Sell Stock using Strategy | Medium | Adjust a buy, hold, or sell strategy interval to increase profit |
