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
Game and Valid Parentheses also have dedicated pages at
<http://localhost:8000/game.html> and
<http://localhost:8000/valid-parentheses.html>.

The other games use the shared runner. For example:
<http://localhost:8000/play.html?problem=374>.

## Game catalog

| LeetCode | Difficulty | Game |
| --- | --- | --- |
| #1 Two Sum | Easy | Pick two cards that add up to the target |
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
| #529 Minesweeper | 8×8 board with 10 mines; first reveal is safe |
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

Game metadata and links live in `catalog.js`. To add a game, add its metadata
and module, then register its lazy import in `play.js` (or create a dedicated
page like #679 and #20). The shared runner loads only the selected game module.
The catalog supports search, problem-tag and difficulty filters, sorting,
selectable page sizes, and direct page navigation.

## Language

Use the language selector in the top bar to switch between Thai and English.
Your choice is saved in this browser.

## Typeface

The interface uses Sarabun for Thai and English, with Thonburi/Tahoma fallbacks.
Fonts are not loaded from an external network.
