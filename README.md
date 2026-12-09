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
| #20 Valid Parentheses | Easy | Match brackets with a stack simulation |
| #70 Climbing Stairs | Easy | Try paths and count ways to reach the top |
| #121 Best Time to Buy and Sell Stock | Easy | Choose buy and sell days to maximize profit |
| #200 Number of Islands | Medium | Explore a map and count connected islands |
| #215 Kth Largest Element in an Array | Medium | Choose the value ranked kth from largest |
| #289 Game of Life | Medium | Set up a board and predict its next generation |
| #374 Guess Number Higher or Lower | Easy | Find the hidden number with higher/lower hints |
| #679 24 Game | Hard | Combine number cards step by step |
| #735 Asteroid Collision | Medium | Simulate asteroid collisions one at a time |
| #994 Rotting Oranges | Medium | Simulate the spread minute by minute |

## Randomized parameters

Every game can start a new randomized round. Generated values stay within the
original problem constraints, with smaller practical input sizes for large
arrays and grids so the game remains responsive.

| LeetCode | Randomized parameters |
| --- | --- |
| #1 Two Sum | 2–10 numbers in `[-10^9, 10^9]`; target is a valid pair sum |
| #20 Valid Parentheses | 1–60 bracket characters |
| #70 Climbing Stairs | `n` from 1 to 45 |
| #121 Best Time to Buy and Sell Stock | 2–8 days; prices from 0 to 10,000 |
| #200 Number of Islands | 2–12 rows and columns; cells are land or water |
| #215 Kth Largest Element in an Array | 2–12 values in `[-10,000, 10,000]`; `k` is within the array |
| #289 Game of Life | 3–12 rows and columns |
| #374 Guess Number Higher or Lower | random `n` from 10 to 1,000; custom `n` supports the full constraint, 1 to `2^31 - 1` |
| #679 24 Game | Four cards, each from 1 to 9 |
| #735 Asteroid Collision | 2–12 nonzero asteroids in `[-1,000, 1,000]` |
| #994 Rotting Oranges | 2–8 rows and columns; cells are empty, fresh, or rotten |

Game metadata and links live in `catalog.js`. To add a game, add its metadata
and module, then connect the module in `play.js` (or create a dedicated page
like #679 and #20). The catalog supports search, difficulty and status filters,
sorting, and pagination.

## Language

Use the language selector in the top bar to switch between Thai and English.
Your choice is saved in this browser.

## Typeface

The interface uses Sarabun for Thai and English, with Thonburi/Tahoma fallbacks.
Fonts are not loaded from an external network.
