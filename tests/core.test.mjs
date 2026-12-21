import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAddStringsSteps, validateNumberString } from '../games/add-strings-core.js';
import { classifyNumber } from '../games/fizz-buzz-core.js';
import { createProblem } from '../games/coin-change-ii-core.js';
import { solveTargetSum } from '../games/target-sum-core.js';
import { reshapeMatrix } from '../games/reshape-matrix-core.js';
import { isValidStackSequence } from '../games/validate-stack-core.js';
import { buildCarPoolingSteps } from '../games/car-pooling-core.js';
import { countProvinces } from '../games/number-of-provinces-core.js';
import { solveDivisorGame } from '../games/divisor-game-core.js';
import { solveCanIWin } from '../games/can-i-win-core.js';
import { solvePredictWinner } from '../games/predict-winner-core.js';
import { solveTeemo } from '../games/teemo-core.js';

test('decimal addition agrees with BigInt, including carries and leading zeros', () => {
  for (const a of ['0','1','9','99','999999999999999999','000123']) {
    for (const b of ['0','1','9','999','123456789012345678']) {
      assert.equal(buildAddStringsSteps(a,b).at(-1).answer, String(BigInt(a)+BigInt(b)));
    }
  }
  assert.equal(validateNumberString('12x').ok, false);
});

test('Fizz Buzz classification covers divisibility combinations', () => {
  for (let n=1;n<=200;n++) {
    const expected = (n%3===0?'Fizz':'') + (n%5===0?'Buzz':'') || String(n);
    assert.equal(classifyNumber(n).output, expected);
  }
  assert.throws(()=>classifyNumber(0));
});

test('coin combinations agree with recursive enumeration', () => {
  function count(coins, amount, index=0) {
    if (amount===0) return 1;
    if (amount<0 || index===coins.length) return 0;
    return count(coins,amount,index+1)+count(coins,amount-coins[index],index);
  }
  for (const coins of [[1,2,5],[2,3],[2,4,7],[1]]) {
    for(let amount=0;amount<=15;amount++) {
      assert.equal(createProblem(coins,amount).answer,count(coins,amount));
    }
  }
});

test('target sum agrees with all sign assignments', () => {
  for (const nums of [[1],[1,1,1],[1,2,3,4],[2,2,3,1]]) {
    for(let target=-12;target<=12;target++) {
      let ways=0;
      for(let mask=0;mask<2**nums.length;mask++) {
        const sum=nums.reduce((s,n,i)=>s+((mask>>i)&1?n:-n),0);
        if(sum===target) ways++;
      }
      const result=solveTargetSum({nums,target});
      assert.equal(result.ways,ways);
      if(result.sample) assert.equal(result.sample.sum,target);
    }
  }
  assert.throws(()=>solveTargetSum({nums:[],target:0}));
});

test('matrix reshape preserves order and rejects incompatible sizes', () => {
  const matrix=[[1,2,3],[4,5,6]];
  assert.deepEqual(reshapeMatrix(matrix,3,2),{possible:true,result:[[1,2],[3,4],[5,6]]});
  assert.deepEqual(reshapeMatrix(matrix,2,2),{possible:false,result:matrix});
});

test('stack sequence examples and invalid order', () => {
  assert.equal(isValidStackSequence([1,2,3,4,5],[4,5,3,2,1]),true);
  assert.equal(isValidStackSequence([1,2,3,4,5],[4,3,5,1,2]),false);
});

test('car pooling handles simultaneous pickup and drop-off', () => {
  for(const [trips,capacity] of [[[[2,1,5],[3,5,7]],3],[[[2,1,5],[3,3,7]],4],[[[1,0,2]],0]]) {
    const stops=[...new Set(trips.flatMap(([,a,b])=>[a,b]))];
    const possible=stops.every(stop=>trips.reduce((sum,[n,a,b])=>sum+(a<=stop&&stop<b?n:0),0)<=capacity);
    assert.equal(buildCarPoolingSteps(trips,capacity).at(-1).possible,possible);
  }
});

test('province counts include isolated nodes', () => {
  assert.equal(countProvinces([[1,1,0],[1,1,0],[0,0,1]]),2);
  assert.equal(countProvinces([[1,0],[0,1]]),2);
  assert.equal(countProvinces([]),0);
});

test('divisor game agrees with parity', () => {
  for(let n=1;n<=30;n++) assert.equal(solveDivisorGame(n).answer,n%2===0);
});

test('can I win agrees with exhaustive game search', () => {
  function wins(max,remaining,used=0) {
    for(let n=1;n<=max;n++) {
      if(used&(1<<n)) continue;
      if(n>=remaining || !wins(max,remaining-n,used|(1<<n))) return true;
    }
    return false;
  }
  for(let max=1;max<=7;max++) {
    for(let goal=1;goal<=max*(max+1)/2+2;goal++) {
      const expected=max*(max+1)/2<goal?false:wins(max,goal);
      assert.equal(solveCanIWin(max,goal).canWin,expected);
    }
  }
});

test('predict winner agrees with recursive score difference', () => {
  function diff(nums) {
    if(!nums.length) return 0;
    return Math.max(nums[0]-diff(nums.slice(1)),nums.at(-1)-diff(nums.slice(0,-1)));
  }
  for(const nums of [[1],[1,5,2],[1,5,233,7].map(x=>Math.min(x,20)),[0,0],[2,4,6,8]]) {
    assert.equal(solvePredictWinner(nums).answer,diff(nums)>=0);
  }
});

test('poison duration equals union of time intervals', () => {
  for(const timeSeries of [[0],[1,2],[1,5],[1,1,2,8]]) {
    for(let duration=1;duration<=5;duration++) {
      const seconds=new Set();
      for(const t of timeSeries) for(let i=t;i<t+duration;i++) seconds.add(i);
      const result=solveTeemo({timeSeries,duration});
      assert.equal(result.total,seconds.size);
    }
  }
});

import { solveOnesZeroes } from '../games/ones-zeroes-core.js';
import { solveSquare } from '../games/matchsticks-core.js';
import { computeTable } from '../games/partition-equal-subset-sum-core.js';
import { diagonalOrder } from '../games/diagonal-traverse-core.js';

test('binary knapsack agrees with subset enumeration', () => {
  const strings=['0','1','01','00','11','001'];
  for(let m=0;m<=4;m++) for(let n=0;n<=4;n++) {
    let best=0;
    for(let mask=0;mask<2**strings.length;mask++) {
      const selected=strings.filter((_,i)=>(mask>>i)&1).join('');
      const zeros=[...selected].filter(c=>c==='0').length;
      const ones=selected.length-zeros;
      if(zeros<=m&&ones<=n) best=Math.max(best,strings.filter((_,i)=>(mask>>i)&1).length);
    }
    assert.equal(solveOnesZeroes({m,n,strings}).answer,best);
  }
});

test('square construction uses every stick and equal side lengths', () => {
  for(const sticks of [[1,1,2,2,2],[1,1,2,2,2,2],[3,3,3,3],[1,1,1,1,2]]) {
    const groups=solveSquare(sticks);
    if(groups) {
      assert.deepEqual(groups.flat().sort((a,b)=>a-b),sticks.slice().sort((a,b)=>a-b));
      assert.equal(new Set(groups.map(g=>g.reduce((a,b)=>a+b,0))).size,1);
    }
  }
  assert.equal(solveSquare([3,3,3,3,4]),null);
});

test('subset table agrees with exhaustive subset sums', () => {
  for(const values of [[1,2,3,4],[2,2,3,5],[1,1,1]]) {
    const {target,rows}=computeTable(values);
    for(let sum=0;sum<=target;sum++) {
      let reachable=false;
      for(let mask=0;mask<2**values.length;mask++) {
        if(values.reduce((s,v,i)=>s+(((mask>>i)&1)?v:0),0)===sum) reachable=true;
      }
      assert.equal(rows.at(-1)[sum],reachable);
    }
  }
});

test('diagonal traversal covers each cell once', () => {
  const matrix=[[1,2,3],[4,5,6],[7,8,9]];
  assert.deepEqual(diagonalOrder(matrix).order.map(cell=>cell.value),[1,2,4,7,5,3,6,8,9]);
});
