# Think It Through

Think It Through turns LeetCode problems I have already solved in
[my-leetcode-sol](https://github.com/ThakornToon/my-leetcode-sol) into fun,
easy-to-understand games. The goal is to make the ideas behind each problem
easier to grasp and offer a fun way to pass the time.

The site is a static web app: no package installation or external services are
required. The interface is available in Thai and English.

## Run locally

Start a web server from this directory:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000> to browse, search, sort, and choose a game. The 24
Game has a dedicated page at <http://localhost:8000/game.html>; the other games
use the shared runner. For example:

<http://localhost:8000/play.html?problem=20>.

## Game catalog

| LeetCode | Difficulty | Game |
| --- | --- | --- |
| #1 Two Sum | Easy | Pick two cards that add up to the target |
| #2 Add Two Numbers | Medium | Add linked-list digits one column at a time, carrying between places |
| #15 3Sum | Medium | Select three distinct cards whose values sum to zero |
| #45 Jump Game II | Medium | Choose landing positions to reach the finish in the fewest jumps |
| #48 Rotate Image | Medium | Rotate a matrix and follow where each cell moves |
| #51 N-Queens | Hard | Place queens so that no two attack one another |
| #62 Unique Paths | Medium | Count grid routes using the values above and to the left |
| #75 Sort Colors | Medium | Swap cards to group values 0, 1, and 2 |
| #78 Subsets | Medium | Save every include/exclude combination of the values |
| #84 Largest Rectangle in Histogram | Hard | Select bars and calculate the largest rectangle beneath them |
| #130 Surrounded Regions | Medium | Preserve regions connected to the board edge |
| #155 Min Stack | Medium | Push and pop values while tracking the minimum |
| #622 Design Circular Queue | Medium | Enqueue and dequeue values while the pointers wrap around |
| #682 Baseball Game | Easy | Apply score operations that refer to recent rounds |
| #59 Spiral Matrix II | Medium | Fill a board one cell at a time in clockwise spiral order |
| #63 Unique Paths II | Medium | Count routes while avoiding blocked cells |
| #64 Minimum Path Sum | Medium | Walk through a cost grid while minimizing the total |
| #74 Search a 2D Matrix | Medium | Use binary search to find a value in a sorted grid |
| #221 Maximal Square | Medium | Calculate the area of the largest all-one square |
| #463 Island Perimeter | Easy | Count exposed land edges to measure the coastline |
| #94 Binary Tree Inorder Traversal | Easy | Select nodes in left-root-right order |
| #102 Binary Tree Level Order Traversal | Medium | Select nodes level by level using queue order |
| #103 Binary Tree Zigzag Level Order Traversal | Medium | Traverse alternating levels in opposite directions |
| #104 Maximum Depth of Binary Tree | Easy | Count nodes on the longest root-to-leaf path |
| #111 Minimum Depth of Binary Tree | Easy | Find the nearest leaf and count its levels |
| #112 Path Sum | Easy | Select a root-to-leaf path matching the target sum |
| #113 Path Sum II | Medium | Collect every root-to-leaf path matching the target sum |
| #36 Valid Sudoku | Medium | Inspect a 9×9 board for duplicate digits |
| #37 Sudoku Solver | Hard | Fill the empty cells of a 9×9 Sudoku board |
| #85 Maximal Rectangle | Hard | Find the largest all-one rectangle in a binary matrix |
| #240 Search a 2D Matrix II | Medium | Search from the top-right corner of a sorted matrix |
| #378 Kth Smallest Element in a Sorted Matrix | Medium | Select a value and check its sorted rank |
| #498 Diagonal Traverse | Medium | Select cells in alternating diagonal order |
| #566 Reshape the Matrix | Easy | Move values into a new matrix shape without reordering |
| #766 Toeplitz Matrix | Easy | Check whether every diagonal keeps a constant value |
| #807 Max Increase to Keep City Skyline | Medium | Calculate how much each building can grow without changing the skyline |
| #840 Magic Squares In Grid | Medium | Count subgrids with unique digits and matching line sums |
| #931 Minimum Falling Path Sum | Medium | Choose adjacent downward cells to minimize path cost |
| #329 Longest Increasing Path in a Matrix | Hard | Walk through adjacent cells with strictly increasing values |
| #934 Shortest Bridge | Medium | Select the fewest water cells to connect two islands |
| #959 Regions Cut By Slashes | Medium | Toggle slashes and count connected regions |
| #1030 Matrix Cells in Distance Order | Easy | Select cells in increasing Manhattan distance |
| #835 Image Overlap | Medium | Shift one image to maximize overlapping one-cells |
| #1001 Grid Illumination | Hard | Place lamps and query which cells are illuminated |
| #1162 As Far from Land as Possible | Medium | Choose a water cell farthest from its nearest land |
| #1034 Coloring A Border | Medium | Recolor only the edge of a connected region |
| #1074 Number of Submatrices That Sum to Target | Hard | Count rectangles matching a target sum |
| #1277 Count Square Submatrices with All Ones | Medium | Count all-one squares of every size |
| #1284 Minimum Number of Flips to Convert Binary Matrix to Zero Matrix | Hard | Flip plus-shaped neighborhoods until the board is clear |
| #1293 Shortest Path in a Grid with Obstacles Elimination | Hard | Find the shortest route while spending limited obstacle removals |
| #1380 Lucky Numbers in a Matrix | Easy | Select a row minimum that is also a column maximum |
| #1391 Check if There Is a Valid Path in a Grid | Medium | Follow street tiles whose ends connect |
| #1572 Matrix Diagonal Sum | Easy | Add both diagonals and count their overlap once |
| #1582 Special Positions in a Binary Matrix | Easy | Count cells that are unique ones in their row and column |
| #1605 Find Valid Matrix Given Row and Column Sums | Medium | Allocate cell values to satisfy row and column totals |
| #1765 Map of Highest Peak | Medium | Assign heights by distance from the nearest water cell |
| #1631 Path With Minimum Effort | Medium | Minimize the steepest elevation change on a route |
| #1727 Largest Submatrix With Rearrangements | Medium | Sort column heights to find the largest all-one rectangle |
| #1861 Rotating the Box | Medium | Apply gravity around obstacles before rotating a box |
| #1914 Cyclically Rotating a Grid | Medium | Rotate each grid layer one position at a time |
| #2946 Matrix Similarity After Cyclic Shifts | Easy | Compare a matrix with its alternating shifted rows |
| #116 Populating Next Right Pointers in Each Node | Medium | Connect nodes across each tree level |
| #199 Binary Tree Right Side View | Medium | Select the rightmost node on each level |
| #226 Invert Binary Tree | Easy | Swap left and right children at every node |
| #230 Kth Smallest Element in a BST | Medium | Select the kth value from an inorder traversal |
| #257 Binary Tree Paths | Easy | Record all root-to-leaf paths |
| #133 Clone Graph | Medium | Explore nodes and build a clone of their connections |
| #173 Binary Search Tree Iterator | Medium | Return values one at a time in inorder order |
| #235 Lowest Common Ancestor of a Binary Search Tree | Medium | Select the lowest shared ancestor using BST ordering |
| #297 Serialize and Deserialize Binary Tree | Hard | Convert a tree to level-order data and reconstruct it |
| #310 Minimum Height Trees | Medium | Remove leaves in rounds to find the tree centers |
| #399 Evaluate Division | Medium | Multiply ratios along a graph path |
| #404 Sum of Left Leaves | Easy | Add values from left child leaves only |
| #429 N-ary Tree Level Order Traversal | Medium | Select nodes breadth-first across all child branches |
| #449 Serialize and Deserialize BST | Medium | Save preorder values and reconstruct the BST |
| #450 Delete Node in a BST | Medium | Remove a value while keeping the BST ordered |
| #513 Find Bottom Left Tree Value | Medium | Select the leftmost node on the deepest level |
| #515 Find Largest Value in Each Tree Row | Medium | Select the maximum value on each level |
| #530 Minimum Absolute Difference in BST | Easy | Compare adjacent inorder values to find the minimum gap |
| #538 Convert BST to Greater Tree | Medium | Accumulate values in descending order to update each node |
| #543 Diameter of Binary Tree | Easy | Find the longest node-to-node path in edges |
| #572 Subtree of Another Tree | Easy | Compare candidate and main tree structures |
| #617 Merge Two Binary Trees | Easy | Add values at matching tree positions |
| #637 Average of Levels in Binary Tree | Easy | Compute each level's mean value |
| #653 Two Sum IV - Input is a BST | Easy | Select two BST nodes whose values sum to the target |
| #662 Maximum Width of Binary Tree | Medium | Count gaps between the outermost nodes on each level |
| #589 N-ary Tree Preorder Traversal | Easy | Select each parent before its child branches |
| #590 N-ary Tree Postorder Traversal | Easy | Select child branches before their parent |
| #669 Trim a Binary Search Tree | Medium | Remove values outside a selected range |
| #700 Search in a Binary Search Tree | Easy | Follow BST branches to the target value |
| #701 Insert into a Binary Search Tree | Medium | Place a new value at the correct BST leaf |
| #211 Design Add and Search Words Data Structure | Medium | Add words and search with single-character wildcards |
| #303 Range Sum Query - Immutable | Easy | Select a range and calculate its sum using prefixes |
| #304 Range Sum Query 2D - Immutable | Medium | Select a rectangle and calculate its sum |
| #352 Data Stream as Disjoint Intervals | Hard | Add stream values and merge adjacent intervals |
| #355 Design Twitter | Medium | Post, follow, and read a user-specific feed |
| #384 Shuffle an Array | Medium | Shuffle values and restore the original order |
| #460 LFU Cache | Hard | Track key frequencies and evict the least used |
| #676 Implement Magic Dictionary | Medium | Search for words with exactly one changed character |
| #677 Map Sum Pairs | Medium | Update word values and sum them by prefix |
| #705 Design HashSet | Easy | Add, remove, and check set membership |
| #706 Design HashMap | Easy | Put, get, update, and remove key/value pairs |
| #707 Design Linked List | Medium | Insert, delete, and read values by index |
| #715 Range Module | Hard | Add, remove, and query covered intervals |
| #729 My Calendar I | Medium | Accept bookings only when time intervals do not overlap |
| #731 My Calendar II | Medium | Reject bookings that would create a triple overlap |
| #732 My Calendar III | Hard | Track peak overlap after every accepted booking |
| #1352 Product of the Last K Numbers | Medium | Query products of recent stream values |
| #815 Bus Routes | Hard | Transfer routes to reach a stop with fewest buses |
| #43 Multiply Strings | Medium | Multiply decimal strings digit by digit |
| #67 Add Binary | Easy | Add binary strings and carry bits |
| #258 Add Digits | Easy | Reduce a number by repeated digit sums |
| #412 Fizz Buzz | Easy | Apply divisibility rules to the number sequence |
| #415 Add Strings | Easy | Add decimal strings without integer conversion |
| #11 Container With Most Water | Medium | Select two lines to maximize trapped water |
| #20 Valid Parentheses | Easy | Match brackets with a stack simulation |
| #22 Generate Parentheses | Medium | Build valid bracket combinations |
| #42 Trapping Rain Water | Hard | Count water trapped between terrain bars |
| #54 Spiral Matrix | Medium | Collect cells in clockwise spiral order |
| #55 Jump Game | Medium | Determine whether the last array position is reachable |
| #56 Merge Intervals | Medium | Combine overlapping ranges |
| #70 Climbing Stairs | Easy | Try paths and count ways to reach the top |
| #73 Set Matrix Zeroes | Medium | Propagate zeroes across rows and columns |
| #79 Word Search | Medium | Trace adjacent letters to find a word |
| #121 Best Time to Buy and Sell Stock | Easy | Choose buy and sell days to maximize profit |
| #146 LRU Cache | Medium | Simulate accesses and least-recently-used eviction |
| #200 Number of Islands | Medium | Explore a map and count connected islands |
| #215 Kth Largest Element in an Array | Medium | Choose the value ranked kth from largest |
| #278 First Bad Version | Easy | Find the first bad version with binary search |
| #289 Game of Life | Medium | Set up a board and predict its next generation |
| #374 Guess Number Higher or Lower | Easy | Find the hidden number with higher/lower hints |
| #529 Minesweeper | Medium | Reveal cells and use neighboring mine counts |
| #679 24 Game | Hard | Combine number cards step by step |
| #695 Max Area of Island | Medium | Explore the largest connected land area |
| #733 Flood Fill | Easy | Recolor a connected region |
| #735 Asteroid Collision | Medium | Simulate asteroid collisions one at a time |
| #739 Daily Temperatures | Medium | Predict waits for warmer days |
| #752 Open the Lock | Medium | Turn a lock while avoiding deadends |
| #874 Walking Robot Simulation | Medium | Navigate a robot around obstacles |
| #950 Reveal Cards In Increasing Order | Medium | Arrange cards to reveal them in order |
| #994 Rotting Oranges | Medium | Simulate the spread minute by minute |
| #1091 Shortest Path in Binary Matrix | Medium | Find a shortest path across an open grid |
| #1219 Path with Maximum Gold | Medium | Collect gold without revisiting cells |
| #1275 Find Winner on a Tic Tac Toe Game | Easy | Play moves and identify the game result |
| #1706 Where Will the Ball Fall | Medium | Trace balls through angled panels |


| #208 Implement Trie (Prefix Tree) | Medium | สร้างต้นไม้คำและลองค้นหาด้วยคำนำหน้า |
| #225 Implement Stack using Queues | Medium | ทำภารกิจแบบ stack โดยใช้คิวและดูการย้ายข้อมูล |
| #232 Implement Queue using Stacks | Medium | ทำภารกิจแบบคิวโดยใช้กองข้อมูลสองกอง |
| #239 Sliding Window Maximum | Medium | เลื่อนกรอบไปตามตัวเลขแล้วเลือกค่าสูงสุดในแต่ละช่วง |
| #295 Find Median from Data Stream | Medium | รับตัวเลขเข้ามาทีละตัวและแสดงค่ากลางแบบสด |
| #322 Coin Change | Medium | เลือกเหรียญเพื่อทอนเงินให้ครบโดยใช้เหรียญน้อยที่สุด |
| #394 Decode String | Medium | เปิดข้อความที่ซ้อนกันทีละชั้นด้วย stack |
| #641 Design Circular Deque | Medium | จัดการคิวสองทางที่เพิ่มหรือนำข้อมูลออกได้ทั้งหัวและท้าย |
| #703 Kth Largest Element in a Stream | Medium | เติมคะแนนต่อเนื่องแล้วติดตามอันดับที่ k |
| #785 Is Graph Bipartite? | Medium | ระบายสีโหนดสองสีโดยห้ามเพื่อนบ้านสีเดียวกัน |
| #841 Keys and Rooms | Medium | สำรวจห้อง เก็บกุญแจ และเปิดประตูไปยังห้องใหม่ |
| #1046 Last Stone Weight | Medium | เลือกหินหนักสุดสองก้อนมาชนกันทีละรอบ |
| #1249 Minimum Remove to Make Valid Parentheses | Medium | ลบวงเล็บให้น้อยที่สุดเพื่อทำให้สตริงถูกต้อง |

| #495 Teemo Attacking | Medium | วางช่วงพิษบนไทม์ไลน์และนับเวลาที่มีผล |
| #592 Fraction Addition and Subtraction | Medium | รวมเศษส่วนทีละคำสั่ง |
| #640 Solve the Equation | Medium | ย้ายตัวเลขข้ามสมการเพื่อหาค่า x |
| #657 Robot Return to Origin | Medium | ป้อนคำสั่งและติดตามตำแหน่งหุ่นยนต์ |
| #832 Flipping an Image | Medium | กลับด้านและสลับบิตของภาพ |
| #844 Backspace String Compare | Medium | พิมพ์และลบตัวอักษรเพื่อเทียบข้อความ |
| #867 Transpose Matrix | Medium | สลับแถวกับคอลัมน์ |
| #946 Validate Stack Sequences | Medium | สั่ง push/pop แล้วตรวจลำดับที่ได้ |
| #1041 Robot Bounded In Circle | Medium | วนคำสั่งหลายรอบแล้วดูว่ากลับจุดเริ่มไหม |
| #1094 Car Pooling | Medium | รับและส่งผู้โดยสารพร้อมจำกัดจำนวนที่นั่ง |
| #1103 Distribute Candies to People | Medium | แจกขนมวนตามลำดับและเพิ่มจำนวนแต่ละรอบ |
| #1252 Cells with Odd Values in a Matrix | Medium | กดเพิ่มแถวหรือคอลัมน์แล้วดูช่องเลขคี่ |
| #1260 Shift 2D Grid | Medium | เลื่อนช่องบนกระดานแบบวนรอบ |
| #1389 Create Target Array in the Given Order | Medium | แทรกการ์ดตามตำแหน่งที่สั่ง |
| #1409 Queries on a Permutation With Key | Medium | เรียกค่าจากแถวแล้วเลื่อนมาไว้หน้าสุด |
| #1441 Build an Array With Stack Operations | Medium | เลือกคำสั่ง push/pop เพื่อสร้างลำดับเป้าหมาย |
| #1518 Water Bottles | Medium | แลกขวดเปล่าเพื่อเล่นต่อให้นานที่สุด |
| #1646 Get Maximum in Generated Array | Medium | สร้างแถวตัวเลขตามกติกาแล้วตามหาค่าสูงสุด |
| #1688 Count of Matches in Tournament | Medium | จำลองสายแข่งจนเหลือผู้ชนะ |
| #1701 Average Waiting Time | Medium | จัดคิวลูกค้าและวัดเวลารอ |
| #2022 Convert 1D Array Into 2D Array | Medium | แจกค่าจากแถวลงตาราง |
| #2161 Partition Array According to Given Pivot | Medium | แบ่งการ์ดเป็นกลุ่มน้อยกว่า เท่ากับ และมากกว่า |
| #2243 Calculate Digit Sum of a String | Medium | รวมตัวเลขซ้ำตามรอบที่กำหนด |
| #2553 Separate the Digits in an Array | Medium | แยกการ์ดตัวเลขออกเป็นหลักย่อย |

| #122 Best Time to Buy and Sell Stock II | Medium | ซื้อขายได้หลายรอบแล้วเลือกจังหวะซื้อ/ขาย |
| #123 Best Time to Buy and Sell Stock III | Medium | ทำธุรกรรมได้ไม่เกินสองรอบ |
| #188 Best Time to Buy and Sell Stock IV | Medium | กำหนดจำนวนรอบซื้อขาย k เอง |
| #309 Best Time to Buy and Sell Stock with Cooldown | Medium | เว้นช่วงก่อนซื้อใหม่หลังขาย |
| #714 Best Time to Buy and Sell Stock with Transaction Fee | Medium | จ่ายค่าธรรมเนียมต่อธุรกรรม |
| #198 House Robber | Medium | เลือกบ้านที่ไม่ติดกันเพื่อเก็บเงินให้มากที่สุด |
| #213 House Robber II | Medium | วางแผนปล้นบ้านที่เรียงเป็นวงกลม |
| #279 Perfect Squares | Medium | ใช้ช่องสี่เหลี่ยมจัตุรัสให้น้อยที่สุดเพื่อรวมได้ค่าเป้าหมาย |
| #300 Longest Increasing Subsequence | Medium | เลือกตัวเลขที่เพิ่มขึ้นให้ได้ลำดับยาวที่สุด |
| #343 Integer Break | Medium | แบ่งตัวเลขเป็นชิ้นเพื่อทำผลคูณให้สูงที่สุด |
| #377 Combination Sum IV | Medium | เลือกตัวเลขเรียงลำดับเพื่อให้ได้ผลรวมเป้าหมาย |
| #416 Partition Equal Subset Sum | Medium | แบ่งไอเท็มเป็นสองทีมที่มีผลรวมเท่ากัน |
| #494 Target Sum | Medium | ใส่เครื่องหมายบวกหรือลบให้ได้คะแนนเป้าหมาย |
| #518 Coin Change II | Medium | เลือกเหรียญเพื่อสร้างยอดเงินและนับวิธี |
| #746 Min Cost Climbing Stairs | Medium | เลือกก้าวบนบันไดที่มีค่าใช้จ่ายเพื่อจ่ายให้น้อยที่สุด |
| #877 Stone Game | Medium | ผลัดกันหยิบกองหินจากปลายแถวเพื่อชนะคะแนน |
| #1025 Divisor Game | Medium | เลือกตัวหารแล้วส่งสถานะตัวเลขให้คู่แข่ง |
| #1049 Last Stone Weight II | Medium | แบ่งหินสองฝั่งให้เหลือน้ำหนักต่างกันน้อยที่สุด |
| #1155 Number of Dice Rolls With Target Sum | Medium | ทอยลูกเต๋าให้ได้ผลรวมเป้าหมาย |
| #1510 Stone Game IV | Medium | หยิบหินจำนวนกำลังสองเพื่อบังคับผลแพ้ชนะ |
| #486 Predict the Winner | Medium | หยิบตัวเลขจากปลายแถวและทายว่าผู้เล่นแรกชนะหรือไม่ |

| #853 Car Fleet | Medium | จำลองรถแข่งที่ความเร็วต่างกันและนับกลุ่มที่ถึงเส้นชัย |
| #885 Spiral Matrix III | Medium | สั่งตัวเดินกวาดพื้นที่เป็นเกลียว |
| #999 Available Captures for Rook | Medium | ขยับเรือบนกระดานหมากรุกเพื่อจับเป้าหมาย |
| #1006 Clumsy Factorial | Medium | เลือกเครื่องหมายตามลำดับการคำนวณ |
| #1222 Queens That Can Attack the King | Medium | วางหมากแล้วชี้ควีนที่โจมตีราชาได้ |
| #1503 Last Moment Before All Ants Fall Out of a Plank | Medium | ทายเวลาที่มดตัวสุดท้ายตกจากไม้ |
| #1560 Most Visited Sector in a Circular Track | Medium | วิ่งรอบสนามและนับจุดที่แวะบ่อยที่สุด |
| #1599 Maximum Profit of Operating a Centennial Wheel | Medium | ตัดสินใจเปิดเครื่องเล่นแต่ละรอบเพื่อทำกำไร |
| #1606 Find Servers That Handled Most Number of Requests | Medium | แจกงานให้เซิร์ฟเวอร์และดูภาระงาน |
| #1535 Find the Winner of an Array Game | Medium | จำลองการแข่งขันทีละคู่จนมีผู้ชนะต่อเนื่อง |
| #1700 Number of Students Unable to Eat Lunch | Medium | จำลองคิวโรงอาหารเมื่อนักเรียนเลือกแซนด์วิช |
| #2075 Decode the Slanted Ciphertext | Medium | อ่านข้อความตามแนวทแยง |

| #212 Word Search II | Medium | ค้นหาหลายคำบนกระดานด้วยการเดินผ่านตัวอักษร |
| #417 Pacific Atlantic Water Flow | Medium | ทดลองการไหลของน้ำบนแผนที่ความสูงไปยังมหาสมุทร |
| #433 Minimum Genetic Mutation | Medium | เปลี่ยนยีนทีละตัวเพื่อไปถึงเป้าหมายด้วยขั้นตอนน้อยที่สุด |
| #435 Non-overlapping Intervals | Medium | เลือกช่วงเวลาที่เก็บไว้และลบช่วงที่ชนกันให้น้อยที่สุด |
| #452 Minimum Number of Arrows to Burst Balloons | Medium | เล็งลูกศรให้โดนลูกโป่งหลายลูกด้วยจำนวนครั้งน้อยที่สุด |
| #542 01 Matrix | Medium | คำนวณระยะจากแต่ละช่องไปยังศูนย์ที่ใกล้ที่สุด |
| #547 Number of Provinces | Medium | เชื่อมเมืองและนับกลุ่มเมืองที่ไปถึงกันได้ |
| #621 Task Scheduler | Medium | จัดตารางงานพร้อมช่วงพักระหว่างงานชนิดเดียวกัน |
| #773 Sliding Puzzle | Medium | เลื่อนช่องว่างเพื่อเรียงแผ่นตัวเลขให้สำเร็จ |
| #1095 Find in Mountain Array | Medium | ค้นหาค่าในภูเขาโดยจำกัดจำนวนครั้งที่เปิดดู |
| #2596 Check Knight Tour Configuration | Medium | เดินหมากม้าแล้วตรวจว่าครบทุกช่องตามลำดับหรือไม่ |
| #1237 Find Positive Integer Solution for a Given Equation | Medium | ทดลองถามค่าฟังก์ชันเพื่อหาคู่ตัวเลขที่ตรงเป้า |

| #292 Nim Game | Medium | แข่งหยิบก้อนหินและลองหากลยุทธ์ที่ทำให้ชนะ |
| #464 Can I Win | Medium | เลือกตัวเลขที่ยังไม่ใช้เพื่อแตะผลรวมเป้าหมายก่อนคู่แข่ง |
| #403 Frog Jump | Medium | เลือกระยะกระโดดตามกติกาเพื่อข้ามแม่น้ำ |
| #1140 Stone Game II | Medium | เลือกจำนวนกองที่หยิบได้ตามค่า M ของรอบนั้น |
| #1406 Stone Game III | Medium | หยิบหินหนึ่งถึงสามกองแล้วเทียบคะแนนสองฝ่าย |
| #1686 Stone Game VI | Medium | เลือกหินที่ให้แต้มต่างกันกับผู้เล่นสองคน |
| #1690 Stone Game VII | Medium | เอาหินออกจากปลายแถวแล้วคิดผลต่างคะแนน |
| #2029 Stone Game IX | Medium | เลือกหินโดยพิจารณาผลรวม modulo 3 |
| #1696 Jump Game VI | Medium | กระโดดได้ไม่เกิน k ช่องเพื่อสะสมคะแนน |
| #1871 Jump Game VII | Medium | เคลื่อนที่บนแถวช่องว่างด้วยช่วงกระโดดที่กำหนด |
| #2770 Maximum Number of Jumps to Reach the Last Index | Medium | เลือกจุดกระโดดตามช่วงค่าที่อนุญาต |
| #337 House Robber III | Medium | เลือกโหนดในต้นไม้โดยห้ามเลือกพ่อกับลูกพร้อมกัน |
| #473 Matchsticks to Square | Medium | จัดไม้ขีดให้เป็นสี่ด้านเท่ากัน |
| #474 Ones and Zeroes | Medium | เลือกสตริงภายใต้งบจำนวนศูนย์และหนึ่ง |
| #698 Partition to K Equal Sum Subsets | Medium | แบ่งไอเท็มเป็น k กลุ่มที่น้ำหนักเท่ากัน |
| #983 Minimum Cost For Tickets | Medium | เลือกบัตรเดินทางรายวัน รายสัปดาห์ หรือรายปี |
| #1105 Filling Bookcase Shelves | Medium | จัดหนังสือลงชั้นให้ความสูงรวมต่ำที่สุด |
| #1770 Maximum Score from Performing Multiplication Operations | Medium | เลือกคูณจากปลายแถวเพื่อทำคะแนน |

| #3573 Best Time to Buy and Sell Stock V | Medium | เลือกเปิดสถานะ long หรือ short ภายใต้จำนวนธุรกรรมจำกัด |
| #3652 Best Time to Buy and Sell Stock using Strategy | Medium | ปรับช่วงคำสั่งในแผนซื้อ/ถือ/ขายเพื่อเพิ่มกำไร |
| #1563 Stone Game V | Medium | เลือกจุดแบ่งแถวหินเพื่อรักษาฝั่งที่ได้คะแนน |
| #1872 Stone Game VIII | Medium | เลือกจุดรวมกองและตัดสินใจว่าจะหยุดเมื่อใด |
| #174 Dungeon Game | Medium | วางเส้นทางผ่านห้องโดยรักษาพลังชีวิตให้รอด |
| #576 Out of Boundary Paths | Medium | เดินตัวหมากบนกริดภายในจำนวนก้าวที่จำกัด |
| #688 Knight Probability in Chessboard | Medium | ขยับม้าและดูโอกาสที่ยังอยู่บนกระดาน |
| #935 Knight Dialer | Medium | เดินม้าบนแป้นตัวเลขเพื่อสร้างรหัส |
| #1575 Count All Possible Routes | Medium | ขับรถระหว่างเมืองโดยมีน้ำมันจำกัด |
| #2267 Check if There Is a Valid Parentheses String Path | Medium | เดินบนกริดพร้อมรักษาวงเล็บให้สมดุล |
| #3418 Maximum Amount of Money Robot Can Earn | Medium | บังคับหุ่นยนต์เก็บเงินและใช้สิทธิ์ป้องกันกับดัก |
| #837 New 21 Game | Medium | จั่วแต้มและเลือกว่าจะหยุดก่อนเกินขีดจำกัดหรือไม่ |
| #1223 Dice Roll Simulation | Medium | ทอยลูกเต๋าโดยจำกัดจำนวนครั้งที่หน้าเดิมออกติดกัน |
| #1235 Maximum Profit in Job Scheduling | Medium | เลือกรับงานที่ไม่ทับช่วงเวลาเพื่อทำกำไร |
| #1335 Minimum Difficulty of a Job Schedule | Medium | แบ่งงานตามวันโดยลดวันที่ยากที่สุด |
| #1388 Pizza With 3n Slices | Medium | เลือกชิ้นพิซซ่าที่ไม่ติดกันเพื่อทำคะแนน |
| #1547 Minimum Cost to Cut a Stick | Medium | เลือกลำดับตัดไม้ให้เสียต้นทุนน้อยที่สุด |
| #1927 Sum Game | Medium | เติมเลขที่หายไปเพื่อทำให้ผลรวมสองฝั่งสมดุล |

## Randomized parameters

Every game can start a new randomized round. Generated values stay within the
original problem constraints, with smaller practical input sizes for large
arrays and grids so the game remains responsive. Most variable-size games
provide a maximum-size setting; randomized sizes range from at least half the
selected ceiling up to that ceiling, while respecting each game's minimum.
Generate Parentheses lets you choose an exact `n` and tracks submitted answers
against all valid combinations for that `n`. Fixed-size games keep their
designed board or item counts.

| LeetCode | Randomized parameters |
| --- | --- |
| #1 Two Sum | 50–100 numbers in `[-10^9, 10^9]`; target is a valid pair sum |
| #2 Add Two Numbers | Two linked lists with 3–8 digits; add one digit and carry at a time |
| #15 3Sum | Adjustable 3–100 values within ±10,000; each round has a zero-sum triplet |
| #45 Jump Game II | Adjustable 2–100 positions and maximum generated jump length 1–1,000; each round is generated with a reachable finish |
| #48 Rotate Image | Adjustable square matrix, 1×1–20×20; values 0–9 |
| #51 N-Queens | Adjustable square board, 1×1–9×9 |
| #62 Unique Paths | Adjustable grid, up to 20×20; click cells to calculate the DP table from top and left |
| #75 Sort Colors | Adjustable 1–100 values, each 0, 1, or 2 |
| #78 Subsets | Adjustable 1–10 distinct values; save all subsets for the selected set |
| #84 Largest Rectangle in Histogram | Adjustable 1–100 bars and height ceiling 1–10,000 |
| #130 Surrounded Regions | Adjustable square board, 1×1–20×20 |
| #155 Min Stack | Numeric values can be pushed and popped interactively |
| #622 Design Circular Queue | Adjustable capacity 1–100; values wrap around the slots |
| #682 Baseball Game | Score commands support integers, `+`, `D`, and `C` |
| #59 Spiral Matrix II | Adjustable square board, 1×1–20×20 |
| #63 Unique Paths II | Adjustable grid, 2×2–20×20, with obstacles; click cells to fill path counts from top and left |
| #64 Minimum Path Sum | Adjustable square grid, 1×1–20×20; click cells to fill accumulated minimum costs |
| #74 Search a 2D Matrix | Adjustable sorted matrix, up to 20×20 |
| #221 Maximal Square | Adjustable binary grid, up to 20×20 |
| #463 Island Perimeter | Adjustable grid, up to 20×20 |
| #94 Binary Tree Inorder Traversal | Adjustable complete binary tree, up to 31 nodes |
| #102 Binary Tree Level Order Traversal | Adjustable complete binary tree, up to 31 nodes |
| #103 Binary Tree Zigzag Level Order Traversal | Adjustable complete binary tree, up to 31 nodes |
| #104 Maximum Depth of Binary Tree | Random depth from 2 to 5 |
| #111 Minimum Depth of Binary Tree | Sample tree has a nearest leaf at depth 2 |
| #112 Path Sum | Fixed tree with target sum 22 |
| #113 Path Sum II | Fixed tree with two paths totaling 5 |
| #36 Valid Sudoku | Standard 9×9 puzzle, with rounds that may contain a duplicate |
| #37 Sudoku Solver | Fixed puzzle with a known complete solution |
| #85 Maximal Rectangle | Adjustable binary matrix, up to 20×20 |
| #240 Search a 2D Matrix II | Adjustable sorted square matrix, up to 20×20, with a target present |
| #378 Kth Smallest Element in a Sorted Matrix | Adjustable sorted square matrix, up to 20×20; rank selected from its cells |
| #498 Diagonal Traverse | Adjustable matrix, up to 20×20 |
| #566 Reshape the Matrix | Choose a new 1–12 row/column shape whose product stays 12 |
| #766 Toeplitz Matrix | Adjustable 2×2–20×20 matrix; rounds may include a diagonal mismatch |
| #807 Max Increase to Keep City Skyline | Adjustable square grid, 1×1–20×20; heights 1–8 |
| #840 Magic Squares In Grid | Adjustable grid, 3×3–20×20, with an embedded Lo Shu square |
| #931 Minimum Falling Path Sum | Adjustable square grid, 1×1–20×20; click cells to fill minimum costs from the row above |
| #329 Longest Increasing Path in a Matrix | Adjustable square grid, 1×1–20×20; values from 0 to 30 |
| #934 Shortest Bridge | Adjustable square board, 5×5–20×20, with two generated two-cell islands |
| #959 Regions Cut By Slashes | Adjustable square grid, 1×1–20×20, with blank, `/`, and `\\` cells |
| #1030 Matrix Cells in Distance Order | Adjustable grid, up to 20×20, with a center start cell |
| #835 Image Overlap | Adjustable square binary images, 2×2–20×20; shift image B in four directions |
| #1001 Grid Illumination | Adjustable square board, 1×1–20×20, with interactive lamp placement and queries |
| #1162 As Far from Land as Possible | Adjustable square map, 2×2–20×20, with land and water |
| #1034 Coloring A Border | Adjustable square grid, 1×1–20×20, with four selectable colors |
| #1074 Number of Submatrices That Sum to Target | Adjustable grid, up to 20×20; values from -2 to 2 |
| #1277 Count Square Submatrices with All Ones | Adjustable binary grid, up to 20×20; fill each DP square size and sum the table |
| #1284 Minimum Number of Flips to Convert Binary Matrix to Zero Matrix | Adjustable square board, 1×1–3×3; solvable states generated by applying random flips |
| #1293 Shortest Path in a Grid with Obstacles Elimination | Adjustable square grid, 2×2–20×20; `k` is editable within the board-cell count |
| #1380 Lucky Numbers in a Matrix | Adjustable matrix, up to 20×20, with a guaranteed lucky number |
| #1391 Check if There Is a Valid Path in a Grid | Adjustable 2×2–20×20 grid with a generated valid street path |
| #1572 Matrix Diagonal Sum | Adjustable square matrix, up to 20×20 |
| #1582 Special Positions in a Binary Matrix | Adjustable binary matrix, up to 20×20 |
| #1605 Find Valid Matrix Given Row and Column Sums | Adjustable allocation matrix, up to 20×20; row and column sums are generated together |
| #1765 Map of Highest Peak | Adjustable square map, 2×2–20×20, with water cells |
| #1631 Path With Minimum Effort | Adjustable square grid, up to 20×20; heights from 0 to 20 |
| #1727 Largest Submatrix With Rearrangements | Adjustable square binary matrix, up to 20×20 |
| #1861 Rotating the Box | Adjustable box, up to 20×20, with generated stones and obstacles |
| #1914 Cyclically Rotating a Grid | Adjustable square grid, 2×2–20×20 |
| #2946 Matrix Similarity After Cyclic Shifts | Adjustable grid up to 20×20 and generated shift k in 1..columns−1 |
| #116 Populating Next Right Pointers in Each Node | Fixed seven-node, three-level tree |
| #199 Binary Tree Right Side View | Fixed seven-node tree; choose the rightmost value on each level |
| #226 Invert Binary Tree | Fixed seven-node tree |
| #230 Kth Smallest Element in a BST | Seven-node BST with a randomized rank from 2 to 6 |
| #257 Binary Tree Paths | Fixed seven-node tree with four root-to-leaf paths |
| #133 Clone Graph | Four-node connected graph explored with BFS |
| #173 Binary Search Tree Iterator | Seven-node BST with seven next operations |
| #235 Lowest Common Ancestor of a Binary Search Tree | Fixed BST with one selected node from each side of the root |
| #297 Serialize and Deserialize Binary Tree | Fixed tree serialized with level-order null markers |
| #310 Minimum Height Trees | Six-node tree peeled layer by layer |
| #399 Evaluate Division | Four-variable ratio graph with four queries |
| #404 Sum of Left Leaves | Fixed binary tree; sum left leaves |
| #429 N-ary Tree Level Order Traversal | Six-node N-ary tree with three levels |
| #449 Serialize and Deserialize BST | Fixed seven-node BST serialized in preorder |
| #450 Delete Node in a BST | Fixed BST with a deletion target of 3 |
| #513 Find Bottom Left Tree Value | Fixed tree with a deeper leftmost leaf |
| #515 Find Largest Value in Each Tree Row | Fixed tree with three levels |
| #530 Minimum Absolute Difference in BST | Six sorted values with randomized positive gaps |
| #538 Convert BST to Greater Tree | Fixed nine-node BST |
| #543 Diameter of Binary Tree | Fixed seven-node balanced tree |
| #572 Subtree of Another Tree | Fixed main tree and matching subtree candidate |
| #617 Merge Two Binary Trees | Two fixed trees with overlapping and missing nodes |
| #637 Average of Levels in Binary Tree | Fixed three-level tree |
| #653 Two Sum IV - Input is a BST | Six BST values with a target of nine |
| #662 Maximum Width of Binary Tree | Fixed tree with a bottom-level gap |
| #589 N-ary Tree Preorder Traversal | Six-node N-ary tree with three levels |
| #590 N-ary Tree Postorder Traversal | Six-node N-ary tree with three levels |
| #669 Trim a Binary Search Tree | Fixed seven-value BST trimmed to [2, 6] |
| #700 Search in a Binary Search Tree | Seven-node BST with target value 6 |
| #701 Insert into a Binary Search Tree | Seven-node BST with value 8 inserted |
| #211 Design Add and Search Words Data Structure | Starts with three words and supports additions and wildcard searches |
| #303 Range Sum Query - Immutable | Adjustable array length up to 100; values from -10,000 to 10,000 |
| #304 Range Sum Query 2D - Immutable | Adjustable matrix up to 20×20; values from -4 to 9 |
| #352 Data Stream as Disjoint Intervals | Seven-value stream with overlapping adjacent ranges |
| #355 Design Twitter | Two users with posts, follow actions, and ordered feeds |
| #384 Shuffle an Array | Eight values shuffled with Fisher–Yates |
| #460 LFU Cache | Capacity three; ties use least recent access |
| #676 Implement Magic Dictionary | Starts with three words and supports additions and one-letter searches |
| #677 Map Sum Pairs | Starts with two words and supports value replacement and prefix sums |
| #705 Design HashSet | Numeric membership operations |
| #706 Design HashMap | String key/value operations |
| #707 Design Linked List | Starts with three nodes and supports indexed operations |
| #715 Range Module | Half-open numeric intervals with add, remove, and query controls |
| #729 My Calendar I | Half-open bookings; overlapping intervals are rejected |
| #731 My Calendar II | Half-open bookings; triple overlap is rejected |
| #732 My Calendar III | Half-open bookings; maximum simultaneous overlap is shown |
| #1352 Product of the Last K Numbers | Append nonnegative values and query any valid suffix length |
| #815 Bus Routes | Three fixed routes from stop 1 to stop 9 |
| #43 Multiply Strings | String multiplication with per-digit accumulation |
| #67 Add Binary | Binary addition with carry |
| #258 Add Digits | Repeated digit-sum rounds |
| #412 Fizz Buzz | Interactive sequence from 1 to 20 |
| #415 Add Strings | Decimal string addition with carry |
| #11 Container With Most Water | 50–100 line heights from 1 to 9 |
| #20 Valid Parentheses | 100–200 bracket characters |
| #22 Generate Parentheses | Select 1–8 pairs; unique valid answers are saved and counted against all Catalan combinations for the selected `n` |
| #42 Trapping Rain Water | 50–100 bars; heights from 0 to 8 |
| #54 Spiral Matrix | 6–10 rows and columns; values from 0 to 9 |
| #55 Jump Game | 50–100 positions; jumps up to 4, with reachable and unreachable rounds |
| #56 Merge Intervals | 25–50 intervals with endpoints from 0 to 35 |
| #70 Climbing Stairs | Random `n` from 23 to 45; custom `n` from 1 to 45 |
| #73 Set Matrix Zeroes | 10–20 rows and columns; values from 1 to 9 with 1–3 zeroes |
| #79 Word Search | 6×6 letter board; target word has 4–6 letters |
| #121 Best Time to Buy and Sell Stock | 50–100 days; prices from 0 to 10,000 |
| #146 LRU Cache | Capacity 15–30; 50–100 GET/PUT operations |
| #200 Number of Islands | 10–20 rows and columns; cells are land or water |
| #215 Kth Largest Element in an Array | 50–100 values in `[-10,000, 10,000]`; `k` is within the array |
| #278 First Bad Version | 500–1,000 versions; first bad version is between 1 and `n` |
| #374 Guess Number Higher or Lower | random `n` from 10 to 1,000; custom `n` supports the full constraint, 1 to `2^31 - 1` |
| #529 Minesweeper | Adjustable grid, 2×2–20×20; mine count is configurable from 1 to cells−1; first reveal is safe |
| #679 24 Game | Four cards, each from 1 to 9 |
| #695 Max Area of Island | 10–20 rows and columns; each cell is land with 43% probability |
| #733 Flood Fill | 10–20 rows and columns; four possible colors |
| #735 Asteroid Collision | 50–100 nonzero asteroids in `[-1,000, 1,000]` |
| #739 Daily Temperatures | 50–100 days; temperatures from 5 to 35 |
| #752 Open the Lock | Four-digit target and 50–100 forbidden codes; start is `0000` |
| #874 Walking Robot Simulation | 50–100 commands; 50–100 obstacles within coordinates `[-6, 6]` |
| #950 Reveal Cards In Increasing Order | 50–99 unique cards from 1 to 99 |
| #994 Rotting Oranges | 10–20 rows and columns; cells are empty, fresh, or rotten |
| #1091 Shortest Path in Binary Matrix | 10×10 to 20×20; a clear path is guaranteed |
| #1219 Path with Maximum Gold | 4×4 grid; gold values from 1 to 5 or empty cells |
| #1275 Find Winner on a Tic Tac Toe Game | 3×3 board; opening player is randomized |
| #1706 Where Will the Ball Fall | 10–20 rows and columns; panels slope left or right |


| #208 Implement Trie (Prefix Tree) | Fixed example values; edit the input to explore other cases |
| #225 Implement Stack using Queues | Fixed example values; edit the input to explore other cases |
| #232 Implement Queue using Stacks | Fixed example values; edit the input to explore other cases |
| #239 Sliding Window Maximum | Fixed example values; edit the input to explore other cases |
| #295 Find Median from Data Stream | Fixed example values; edit the input to explore other cases |
| #322 Coin Change | Fixed example values; edit the input to explore other cases |
| #394 Decode String | Fixed example values; edit the input to explore other cases |
| #641 Design Circular Deque | Fixed example values; edit the input to explore other cases |
| #703 Kth Largest Element in a Stream | Fixed example values; edit the input to explore other cases |
| #785 Is Graph Bipartite? | Fixed example values; edit the input to explore other cases |
| #841 Keys and Rooms | Fixed example values; edit the input to explore other cases |
| #1046 Last Stone Weight | Fixed example values; edit the input to explore other cases |
| #1249 Minimum Remove to Make Valid Parentheses | Fixed example values; edit the input to explore other cases |

| #495 Teemo Attacking | Fixed example values; edit the input to explore other cases |
| #592 Fraction Addition and Subtraction | Fixed example values; edit the input to explore other cases |
| #640 Solve the Equation | Fixed example values; edit the input to explore other cases |
| #657 Robot Return to Origin | Fixed example values; edit the input to explore other cases |
| #832 Flipping an Image | Fixed example values; edit the input to explore other cases |
| #844 Backspace String Compare | Fixed example values; edit the input to explore other cases |
| #867 Transpose Matrix | Fixed example values; edit the input to explore other cases |
| #946 Validate Stack Sequences | Fixed example values; edit the input to explore other cases |
| #1041 Robot Bounded In Circle | Fixed example values; edit the input to explore other cases |
| #1094 Car Pooling | Fixed example values; edit the input to explore other cases |
| #1103 Distribute Candies to People | Fixed example values; edit the input to explore other cases |
| #1252 Cells with Odd Values in a Matrix | Fixed example values; edit the input to explore other cases |
| #1260 Shift 2D Grid | Fixed example values; edit the input to explore other cases |
| #1389 Create Target Array in the Given Order | Fixed example values; edit the input to explore other cases |
| #1409 Queries on a Permutation With Key | Fixed example values; edit the input to explore other cases |
| #1441 Build an Array With Stack Operations | Fixed example values; edit the input to explore other cases |
| #1518 Water Bottles | Fixed example values; edit the input to explore other cases |
| #1646 Get Maximum in Generated Array | Fixed example values; edit the input to explore other cases |
| #1688 Count of Matches in Tournament | Fixed example values; edit the input to explore other cases |
| #1701 Average Waiting Time | Fixed example values; edit the input to explore other cases |
| #2022 Convert 1D Array Into 2D Array | Fixed example values; edit the input to explore other cases |
| #2161 Partition Array According to Given Pivot | Fixed example values; edit the input to explore other cases |
| #2243 Calculate Digit Sum of a String | Fixed example values; edit the input to explore other cases |
| #2553 Separate the Digits in an Array | Fixed example values; edit the input to explore other cases |

| #122 Best Time to Buy and Sell Stock II | Fixed small input; adjust values and parameters to explore |
| #123 Best Time to Buy and Sell Stock III | Fixed small input; adjust values and parameters to explore |
| #188 Best Time to Buy and Sell Stock IV | Fixed small input; adjust values and parameters to explore |
| #309 Best Time to Buy and Sell Stock with Cooldown | Fixed small input; adjust values and parameters to explore |
| #714 Best Time to Buy and Sell Stock with Transaction Fee | Fixed small input; adjust values and parameters to explore |
| #198 House Robber | Fixed small input; adjust values and parameters to explore |
| #213 House Robber II | Fixed small input; adjust values and parameters to explore |
| #279 Perfect Squares | Fixed small input; adjust values and parameters to explore |
| #300 Longest Increasing Subsequence | Fixed small input; adjust values and parameters to explore |
| #343 Integer Break | Fixed small input; adjust values and parameters to explore |
| #377 Combination Sum IV | Fixed small input; adjust values and parameters to explore |
| #416 Partition Equal Subset Sum | Fixed small input; adjust values and parameters to explore |
| #494 Target Sum | Fixed small input; adjust values and parameters to explore |
| #518 Coin Change II | Fixed small input; adjust values and parameters to explore |
| #746 Min Cost Climbing Stairs | Fixed small input; adjust values and parameters to explore |
| #877 Stone Game | Fixed small input; adjust values and parameters to explore |
| #1025 Divisor Game | Fixed small input; adjust values and parameters to explore |
| #1049 Last Stone Weight II | Fixed small input; adjust values and parameters to explore |
| #1155 Number of Dice Rolls With Target Sum | Fixed small input; adjust values and parameters to explore |
| #1510 Stone Game IV | Fixed small input; adjust values and parameters to explore |
| #486 Predict the Winner | Fixed small input; adjust values and parameters to explore |

| #853 Car Fleet | Fixed example input; edit values to explore |
| #885 Spiral Matrix III | Fixed example input; edit values to explore |
| #999 Available Captures for Rook | Fixed example input; edit values to explore |
| #1006 Clumsy Factorial | Fixed example input; edit values to explore |
| #1222 Queens That Can Attack the King | Fixed example input; edit values to explore |
| #1503 Last Moment Before All Ants Fall Out of a Plank | Fixed example input; edit values to explore |
| #1560 Most Visited Sector in a Circular Track | Fixed example input; edit values to explore |
| #1599 Maximum Profit of Operating a Centennial Wheel | Fixed example input; edit values to explore |
| #1606 Find Servers That Handled Most Number of Requests | Fixed example input; edit values to explore |
| #1535 Find the Winner of an Array Game | Fixed example input; edit values to explore |
| #1700 Number of Students Unable to Eat Lunch | Fixed example input; edit values to explore |
| #2075 Decode the Slanted Ciphertext | Fixed example input; edit values to explore |

| #212 Word Search II | Fixed example board or list; edit it to explore |
| #417 Pacific Atlantic Water Flow | Fixed example board or list; edit it to explore |
| #433 Minimum Genetic Mutation | Fixed example board or list; edit it to explore |
| #435 Non-overlapping Intervals | Fixed example board or list; edit it to explore |
| #452 Minimum Number of Arrows to Burst Balloons | Fixed example board or list; edit it to explore |
| #542 01 Matrix | Fixed example board or list; edit it to explore |
| #547 Number of Provinces | Fixed example board or list; edit it to explore |
| #621 Task Scheduler | Fixed example board or list; edit it to explore |
| #773 Sliding Puzzle | Fixed example board or list; edit it to explore |
| #1095 Find in Mountain Array | Fixed example board or list; edit it to explore |
| #2596 Check Knight Tour Configuration | Fixed example board or list; edit it to explore |
| #1237 Find Positive Integer Solution for a Given Equation | Fixed example board or list; edit it to explore |

| #292 Nim Game | Fixed example values; edit them to explore strategy |
| #464 Can I Win | Fixed example values; edit them to explore strategy |
| #403 Frog Jump | Fixed example values; edit them to explore strategy |
| #1140 Stone Game II | Fixed example values; edit them to explore strategy |
| #1406 Stone Game III | Fixed example values; edit them to explore strategy |
| #1686 Stone Game VI | Fixed example values; edit them to explore strategy |
| #1690 Stone Game VII | Fixed example values; edit them to explore strategy |
| #2029 Stone Game IX | Fixed example values; edit them to explore strategy |
| #1696 Jump Game VI | Fixed example values; edit them to explore strategy |
| #1871 Jump Game VII | Fixed example values; edit them to explore strategy |
| #2770 Maximum Number of Jumps to Reach the Last Index | Fixed example values; edit them to explore strategy |
| #337 House Robber III | Fixed example values; edit them to explore strategy |
| #473 Matchsticks to Square | Fixed example values; edit them to explore strategy |
| #474 Ones and Zeroes | Fixed example values; edit them to explore strategy |
| #698 Partition to K Equal Sum Subsets | Fixed example values; edit them to explore strategy |
| #983 Minimum Cost For Tickets | Fixed example values; edit them to explore strategy |
| #1105 Filling Bookcase Shelves | Fixed example values; edit them to explore strategy |
| #1770 Maximum Score from Performing Multiplication Operations | Fixed example values; edit them to explore strategy |

| #3573 Best Time to Buy and Sell Stock V | Fixed sample; edit the values or parameters to explore |
| #3652 Best Time to Buy and Sell Stock using Strategy | Fixed sample; edit the values or parameters to explore |
| #1563 Stone Game V | Fixed sample; edit the values or parameters to explore |
| #1872 Stone Game VIII | Fixed sample; edit the values or parameters to explore |
| #174 Dungeon Game | Fixed sample; edit the values or parameters to explore |
| #576 Out of Boundary Paths | Fixed sample; edit the values or parameters to explore |
| #688 Knight Probability in Chessboard | Fixed sample; edit the values or parameters to explore |
| #935 Knight Dialer | Fixed sample; edit the values or parameters to explore |
| #1575 Count All Possible Routes | Fixed sample; edit the values or parameters to explore |
| #2267 Check if There Is a Valid Parentheses String Path | Fixed sample; edit the values or parameters to explore |
| #3418 Maximum Amount of Money Robot Can Earn | Fixed sample; edit the values or parameters to explore |
| #837 New 21 Game | Fixed sample; edit the values or parameters to explore |
| #1223 Dice Roll Simulation | Fixed sample; edit the values or parameters to explore |
| #1235 Maximum Profit in Job Scheduling | Fixed sample; edit the values or parameters to explore |
| #1335 Minimum Difficulty of a Job Schedule | Fixed sample; edit the values or parameters to explore |
| #1388 Pizza With 3n Slices | Fixed sample; edit the values or parameters to explore |
| #1547 Minimum Cost to Cut a Stick | Fixed sample; edit the values or parameters to explore |
| #1927 Sum Game | Fixed sample; edit the values or parameters to explore |

Game metadata and links live in `catalog.js`. To add a game, add its metadata
and module, then register its lazy import in `play.js` (or create a dedicated
page like #679 when a game needs its own layout). The shared runner loads only
the selected game module.
The catalog supports search, problem-tag and difficulty filters, sorting,
selectable page sizes, and direct page navigation.

## Language

Use the language selector in the top bar to switch between Thai and English.
Your choice is saved in this browser.

## Typeface

The interface uses Sarabun for Thai and English, with Thonburi/Tahoma fallbacks.
Fonts are not loaded from an external network.
