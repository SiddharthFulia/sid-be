// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
export default {
  level: 'easy',
  sections: ['hashing', 'linked-lists'],
  call: {
    kind: 'class',
    name: 'NumberMap',
    takes: { calls: { type: 'calls', label: 'Calls, one after the other', min: 0, max: 1000000000, least: 1, upTo: 50000, most: 12 } },
    does: { put: { takes: { key: 'int', value: 'int' } }, get: { takes: { key: 'int' }, gives: 'int' }, remove: { takes: { key: 'int' } } },
  },
  examples: [
    { in: { calls: [['put', 3, 30], ['put', 7, 70], ['get', 7], ['put', 3, 31], ['put', 12, 5], ['put', 10, 1], ['put', 5, 9], ['get', 7], ['remove', 3], ['get', 3]] }, out: [null, null, 70, null, null, null, null, 70, null, -1], why: 'The 7 has the value 70, however many pairs join it. The 3 got a new value, and then it was taken out.' },
    { in: { calls: [['put', 2, 5], ['put', 6, 7], ['get', 2], ['get', 6], ['remove', 2], ['get', 6], ['get', 2]] }, out: [null, null, 5, 7, null, 7, -1], why: 'Taking out the 2 leaves the 6 where it is.' },
    { in: { calls: [['put', 8, 1], ['remove', 5], ['put', 8, 0], ['get', 8]] }, out: [null, null, null, 0], why: 'There is no 5 to take out, so nothing happens. 0 is a value like any other.' },
  ],
  cases: [
    { name: 'Reading and removing with nothing there', in: { calls: [['get', 4], ['remove', 4], ['get', 4]] } },
    { name: 'Key 0 and value 0', in: { calls: [['get', 0], ['put', 0, 0], ['get', 0], ['remove', 0], ['get', 0]] } },
    { name: 'Out and in again', in: { calls: [['put', 9, 1], ['remove', 9], ['put', 9, 2], ['get', 9], ['remove', 9], ['get', 9]] } },
    { name: 'A new value, then removed', in: { calls: [['put', 6, 1], ['put', 6, 2], ['remove', 6], ['get', 6]] } },
    { name: 'All keys leave the same remainder', in: { calls: [['put', 0, 1], ['put', 64, 2], ['put', 128, 3], ['remove', 0], ['get', 0], ['get', 64], ['get', 128], ['remove', 128], ['get', 64], ['get', 128]] } },
    { name: 'The middle one of three leaves', in: { calls: [['put', 1, 10], ['put', 65, 20], ['put', 129, 30], ['remove', 65], ['get', 1], ['get', 65], ['get', 129]] } },
    { name: 'Many pairs, then the first ones again', in: { calls: [['put', 4, 1], ['put', 5, 2], ['put', 6, 3], ['put', 7, 4], ['put', 8, 5], ['put', 9, 6], ['get', 4], ['get', 5], ['get', 6], ['get', 7], ['get', 8], ['get', 9]] } },
    { name: 'A new value after many pairs', in: { calls: [['put', 4, 1], ['put', 5, 2], ['put', 6, 3], ['put', 7, 4], ['put', 12, 5], ['put', 4, 6], ['get', 4], ['remove', 4], ['get', 4], ['get', 12]] } },
    { name: 'A missing key is removed, others stay', in: { calls: [['put', 1, 10], ['put', 65, 20], ['remove', 129], ['get', 65], ['get', 1], ['get', 129]] } },
    { name: 'The largest key and value', in: { calls: [['put', 1000000000, 1000000000], ['get', 1000000000], ['get', 999999999]] } },
    { name: 'Key 0 is not there', in: { calls: [['get', 0]] } },
    { name: 'Value 0 for two keys', in: { calls: [['put', 3, 0], ['put', 11, 0], ['get', 11], ['get', 3], ['get', 19]] } },
  ],
  large: [1000, 50000],
  random(r, n = r.int(4, 12)) {
    const keys = n > 12 ? r.list(n >> 1, () => r.int(0, 1000000000)) : r.list(5, () => r.int(0, 20))
    return { calls: r.list(n, () => { const key = r.pick(keys); return r.chance(0.5) ? ['put', key, r.int(0, 99)] : [r.chance(0.7) ? 'get' : 'remove', key] }) }
  },
  worst(n) {
    const half = Math.max(1, n >> 1)
    return { calls: Array.from({ length: n }, (_, i) => (i < half ? ['put', i, i] : ['get', half + i])) }
  },
  approaches: [{ code: { js: `
class NumberMap {
  constructor() {
    this.size = 0;                               //@ begin
    this.buckets = [[], [], [], []];             //@ begin
  }
  put(key, value) {
    const bucket = this.bucketOf(key);
    const i = this.placeIn(bucket, key);
    if (i >= 0) {
      bucket[i][1] = value;                      //@ change
      return;                                    //@ change
    }
    bucket.push([key, value]);                   //@ add
    this.size++;                                 //@ add
    if (this.size > this.buckets.length) this.grow();   //@ grow
  }
  get(key) {
    const bucket = this.bucketOf(key);
    const i = this.placeIn(bucket, key);
    return i >= 0 ? bucket[i][1] : -1;           //@ answer
  }
  remove(key) {
    const bucket = this.bucketOf(key);
    const i = this.placeIn(bucket, key);
    if (i < 0) return;
    bucket[i] = bucket[bucket.length - 1];       //@ remove
    bucket.pop();                                //@ remove
    this.size--;                                 //@ remove
  }
  bucketOf(key) {
    return this.buckets[key % this.buckets.length];   //@ bucket
  }
  placeIn(bucket, key) {
    for (let i = 0; i < bucket.length; i++) {    //@ search
      if (bucket[i][0] === key) return i;        //@ search found
    }
    return -1;                                   //@ missing
  }
  grow() {
    const old = this.buckets;                    //@ grow
    this.buckets = Array.from({ length: 2 * old.length }, () => []);   //@ grow
    for (const bucket of old) {                  //@ grow
      for (const pair of bucket) this.bucketOf(pair[0]).push(pair);   //@ grow
    }
  }
}
` } }],
}
