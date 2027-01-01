// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'very hard',
  sections: ['design', 'range-queries'],
  call: {
    name: 'askThePlans',
    takes: {
      steps: { type: 'int[][]', label: 'Steps', min: 0, max: 100000, least: 1, upTo: 100000, most: 8 },
    },
    gives: 'int[]',
    valid({ steps }) {
      let plans = 1
      for (const step of steps) {
        const [kind, p, x] = step
        if (step.length !== 3 || kind < 1 || kind > 4) return 'Each step has three numbers, and the first one is 1, 2, 3 or 4.'
        if (p >= plans) return `There is no plan ${p} yet when it is used.`
        if (x < 1) return 'The third number of a step is at least 1.'
        if (kind < 3) plans++
      }
    },
  },
  examples: [
    { in: { steps: [[1, 0, 5], [1, 1, 2], [3, 2, 2], [1, 1, 7], [3, 3, 2], [2, 2, 5], [3, 4, 2], [4, 2, 6]] }, out: [5, 7, -1, 2], why: 'Plan 1 shows 5, plan 2 shows 2 and 5, plan 3 shows 5 and 7, and plan 4 only 2. Plan 2 is asked again at the end and still has both of its pictures.' },
    { in: { steps: [[1, 0, 3], [1, 1, 3], [2, 0, 3], [3, 2, 1], [3, 3, 1]] }, out: [3, -1], why: '3 hangs in plan 1 already, so plan 2 looks the same. Plan 3 is the empty wall without 3, so it is empty too.' },
    { in: { steps: [[1, 0, 4], [1, 1, 9], [4, 2, 9], [4, 2, 10], [4, 0, 10]] }, out: [1, 2, 0], why: 'Plan 2 shows 4 and 9. Only 4 is smaller than 9, but both are smaller than 10. In plan 0 nothing hangs.' },
  ],
  hidden: [
    { name: 'Nothing but the empty wall', in: { steps: [[3, 0, 1]] }, breaks: 'Looking for a picture where none hangs. The empty wall has no 1st one either.', catches: ['Takes the last picture if there are too few'] },
    { name: 'The older plan once more', in: { steps: [[1, 0, 8], [2, 1, 8], [3, 1, 1], [3, 2, 1]] }, breaks: 'Changing something that an older plan still uses. 8 is taken down in plan 2, but in plan 1 it goes on hanging.', catches: ['Changes the older plan too'] },
    { name: 'Two plans from the same one', in: { steps: [[1, 0, 6], [1, 1, 3], [1, 1, 9], [3, 3, 1], [3, 2, 2]] }, breaks: 'Making each plan from the one before it. Plan 3 comes from plan 1, where 3 never hung.', catches: ['Makes each plan from the last one'] },
    { name: 'A plan that changes nothing', in: { steps: [[1, 0, 4], [1, 1, 4], [1, 1, 2], [3, 2, 1]] }, breaks: 'Leaving out a plan because it looks like an older one. Then all later plans have the wrong number.', catches: ['Gives no number if nothing changes', 'Changes the older plan too'] },
    { name: 'The same picture twice', in: { steps: [[1, 0, 4], [1, 1, 4], [1, 2, 7], [3, 3, 2], [4, 3, 7]] }, breaks: 'Counting a picture twice that was hung up twice. There is only one with the number 4.', catches: ['Hangs the same picture twice'] },
    { name: 'Taking down what is not there', in: { steps: [[1, 0, 3], [2, 1, 1], [1, 2, 5], [4, 3, 10], [3, 3, 2]] }, breaks: 'Counting one picture less although 1 never hung there. Then plan 3 seems to have only one.', catches: ['Takes down what is not there'] },
    { name: 'The number itself', in: { steps: [[1, 0, 7], [4, 1, 7], [4, 1, 8]] }, breaks: 'Counting picture 7 among those that are smaller than 7.', catches: ['Counts the number itself'] },
    { name: 'Down and up again', in: { steps: [[1, 0, 5], [2, 1, 5], [1, 2, 5], [3, 3, 1], [3, 2, 1]] }, breaks: 'Letting an early change win over a later one for the same picture.', catches: ['Believes the oldest change'] },
    { name: 'Back to an old plan', in: { steps: [[1, 0, 2], [1, 1, 4], [1, 2, 6], [2, 0, 4], [1, 4, 3], [4, 5, 7], [3, 5, 1]] }, breaks: 'Going on from the newest plan. Plan 4 begins with the empty wall again, so plan 5 shows nothing but 3.', catches: ['Makes each plan from the last one'] },
    { name: 'Up twice, down once', in: { steps: [[1, 0, 6], [1, 1, 6], [1, 2, 8], [3, 3, 2], [2, 3, 6], [4, 4, 9]] }, breaks: 'Keeping a second 6. After it is taken down once, only 8 is left.', catches: ['Hangs the same picture twice'] },
    { name: 'Largest size, by chance', size: 100000, make: 'random', breaks: 'Writing every plan down in full, and mixing up which plan comes from which.' },
    { name: 'Largest size, one long line of plans', size: 100000, make: 'worst', breaks: 'Going back through the changes. Each of 50,000 questions has 50,000 changes behind it.', catches: ['back-through-the-changes'] },
    { name: 'Largest size, the same ten up and down', size: 100000, make: (r, n) => ({ steps: range(0, n).map((i) => (i < n >> 1 ? [1 + (Math.floor(i / 10) % 2), i, (i % 10) * 9999 + 1] : [r.int(3, 4), n >> 1, r.int(1, 12)])) }), breaks: 'Going back until every picture is settled. Only ten are ever named, but nobody knows that before the end of the way.', catches: ['back-through-the-changes'] },
    { name: 'Largest size, many plans from one', size: 100000, make: (r, n) => {
      const full = Math.max(1, Math.floor(n * 0.3)), all = r.shuffle(range(1, 100001))
      let plans = full
      return { steps: range(0, n).map((i) => {
        if (i < full) return [1, i, all[i]]
        if ((i - full) % 2) return [r.int(3, 4), plans, r.int(1, full)]
        plans++
        return [r.int(1, 2), full, all[r.int(0, full + 50)]]
      }) }
    }, breaks: 'Copying the wall for every plan. 35,000 plans come from one with 30,000 pictures.', catches: ['back-through-the-changes'] },
    { name: 'Largest size, changes only', size: 100000, make: (r, n) => ({ steps: [...r.shuffle(range(1, 100001)).slice(0, n - 1).map((x, i) => [1, i, x]), [4, n - 1, 100000]] }), breaks: 'Too little room for new nodes, or recursion from plan to plan. Each of the 99,999 plans hangs below the one before.' },
  ],
  random(r, n = r.int(1, 8)) {
    const few = n < 20, top = few ? r.pick([3, 9]) : 100000
    let plans = 0
    return { steps: range(0, n).map((i) => {
      const p = r.chance(few ? 0.5 : 0.9) ? plans : r.int(0, plans)
      if (i === n - 1 || r.chance(few ? 0.35 : 0.5)) return [r.int(3, 4), p, r.int(1, few ? top : r.chance(0.5) ? 100 : top)]
      plans++
      return [r.chance(0.65) ? 1 : 2, p, r.int(1, top)]
    }) }
  },
  worst(n) {
    const half = n >> 1
    return { steps: range(0, n).map((i) => (i < half ? [1, i, ((i * 7919) % 100000) + 1] : [3 + (i % 2), half, ((i * 31) % Math.max(1, half)) + 1])) }
  },
  approaches: [{ code: { js: `
function askThePlans(steps) {
  const size = [0], left = [0], right = [0], plans = [0], out = [];   //@ begin
  let levels = 0;                                  //@ begin
  for (const [, , x] of steps) while (x >> levels) levels++;   //@ begin

  function smaller(node, x) {
    let fewer = 0;
    for (let level = levels - 1; level >= 0; level--) {
      if ((x >> level) & 1) {
        fewer += size[left[node]];                 //@ add
        node = right[node];                        //@ add
      } else {
        node = left[node];                         //@ on
      }
    }
    return fewer;                                  //@ fewer
  }

  function place(node, k) {
    if (k > size[node]) return -1;
    let number = 0;
    for (let level = levels - 1; level >= 0; level--) {
      const few = size[left[node]];                //@ few
      if (k <= few) {
        node = left[node];                         //@ enough
      } else {
        k -= few;                                  //@ skip
        number += 1 << level;                      //@ skip
        node = right[node];                        //@ skip
      }
    }
    return number;                                 //@ found
  }

  function change(node, x, wanted) {
    let old = node;
    for (let level = levels - 1; level >= 0; level--) {
      old = (x >> level) & 1 ? right[old] : left[old];   //@ look
    }
    const by = wanted - size[old], top = size.length;   //@ look
    if (by === 0) return node;
    for (let level = levels - 1; level >= 0; level--) {
      size.push(size[node] + by);                  //@ copy
      if ((x >> level) & 1) {
        left.push(left[node]);                     //@ right
        right.push(size.length);                   //@ right
        node = right[node];                        //@ right
      } else {
        left.push(size.length);                    //@ left
        right.push(right[node]);                   //@ left
        node = left[node];                         //@ left
      }
    }
    size.push(size[node] + by);                    //@ leaf
    left.push(0);                                  //@ leaf
    right.push(0);                                 //@ leaf
    return top;
  }

  for (const [kind, plan, x] of steps) {
    if (kind === 3) out.push(place(plans[plan], x));   //@ found none
    else if (kind === 4) out.push(smaller(plans[plan], x));   //@ fewer
    else plans.push(change(plans[plan], x, kind === 1 ? 1 : 0));   //@ same copy
  }
  return out;                                      //@ done
}
` } }],
}
