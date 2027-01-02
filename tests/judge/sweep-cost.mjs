// What the sweep after each test adds to a run with 24 small tests: node sweep-cost.mjs <tree> [python]
import { mkdirSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
const [tree, python = 'python'] = process.argv.slice(2), { judged } = await import(pathToFileURL(`${tree}/src/algorithms/code/judged.js`))
const p = { slug: 'small', call: { name: 'addUp', takes: { nums: { type: 'int[]' } }, gives: 'int' }, examples: [] }
const code = 'from collections import *\nfrom functools import *\nfrom heapq import *\nfrom itertools import *\nfrom typing import *\nimport math, re, random, bisect\ndef add_up(nums):\n    @cache\n    def go(i):\n        return 0 if i == len(nums) else nums[i] + go(i + 1)\n    return go(0)'
const at = fileURLToPath(new URL('./t-small', import.meta.url)); mkdirSync(at, { recursive: true })
const main = judged('python', p, code).files['main.py'], input = `T\n${'[[1,2,3,4,5,6,7,8]]\n'.repeat(24)}`
const mid = (l) => l.sort((a, b) => a - b)[l.length >> 1]
for (const [name, text] of [['without', main.replace('> 2000000', '> 1e18')], ['with', main], ['every time', main.replace('> 2000000', '> 0')]]) {
  writeFileSync(`${at}/main.py`, text)
  const walls = [], wholes = [], spents = []
  for (let k = 0; k < 15; k++) { const t = performance.now(), r = spawnSync(python, ['-I', `${at}/main.py`], { input, encoding: 'utf8' }); walls.push(performance.now() - t); const a = [...r.stdout.matchAll(/^@T (\d+) (\d+) =36/gm)]; if (a.length !== 24) throw new Error(r.stdout + r.stderr); wholes.push(a.reduce((s, x) => s + +x[2], 0) / 1000); spents.push(a.reduce((s, x) => s + +x[1], 0) / 1000) }
  console.log(name, `whole run ${mid(walls).toFixed(0)} ms, 24 tests ${mid(wholes).toFixed(1)} ms, of them the calls ${mid(spents).toFixed(2)} ms`)
}
