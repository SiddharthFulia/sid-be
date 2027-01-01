// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i)
export default {
  level: 'easy',
  call: {
    name: 'bySensor',
    takes: {
      values: { type: 'int[]', label: 'Values, hour by hour', min: 0, max: 999, least: 1, upTo: 50000, most: 10 },
      sensors: { type: 'int', label: 'Number of sensors', min: 1, max: 25000, most: 5 },
    },
    gives: 'int[]',
    valid: ({ values, sensors }) => (values.length % sensors ? `Values: every hour needs one value of each sensor, and ${values.length} cannot be divided by ${sensors}.` : undefined),
  },
  examples: [
    { in: { values: [14, 60, 3, 8, 17, 52, 5, 9], sensors: 4 }, out: [14, 17, 60, 52, 3, 5, 8, 9], why: 'Two hours with four values each. Sensor 0 has measured 14 and then 17, sensor 1 has measured 60 and 52. Two rows of four become four rows of two.' },
    { in: { values: [5, 1, 9, 2, 7, 4], sensors: 2 }, out: [5, 9, 7, 1, 2, 4], why: 'Three hours with two values each. Sensor 0 has the values 5, 9 and 7, sensor 1 has 1, 2 and 4.' },
    { in: { values: [6, 8, 7], sensors: 1 }, out: [6, 8, 7], why: 'With a single sensor the list is in the right order already.' },
  ],
  cases: [
    { name: 'A single value', in: { values: [7], sensors: 1 } },
    { name: 'A single hour', in: { values: [3, 1, 2], sensors: 3 } },
    { name: 'As many hours as sensors', in: { values: [1, 2, 3, 4, 5, 6, 7, 8, 9], sensors: 3 } },
    { name: 'Two hours, three sensors', in: { values: [10, 20, 30, 40, 50, 60], sensors: 3 } },
    { name: 'Two hours, five sensors', in: { values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], sensors: 5 } },
    { name: 'Five hours, two sensors', in: { values: [11, 21, 12, 22, 13, 23, 14, 24, 15, 25], sensors: 2 } },
    { name: 'Four hours, six sensors', in: { values: range(24, 1), sensors: 6 } },
  ],
  large: [1000, 50000],
  random(r, n) {
    const sensors = n ? r.int(2, Math.floor(Math.sqrt(n))) : r.int(1, 5), rows = n ? Math.floor(n / sensors) : r.int(1, Math.floor(10 / sensors))
    return { values: r.ints(rows * sensors, 0, n ? 999 : 30), sensors }
  },
  worst(n) {
    const sensors = Math.max(1, Math.floor(n / 2)), size = n > 1 ? 2 * sensors : 1
    return { values: range(size).map((i) => (i * 37 + 5) % 1000), sensors }
  },
  approaches: [{ code: { js: `
function bySensor(values, sensors) {
  const n = values.length;
  const hours = n / sensors;                //@ begin
  const done = Array(n).fill(false);        //@ begin
  for (let start = 0; start < n; start++) {
    if (done[start]) continue;
    let lifted = values[start], place = start;               //@ lift
    while (!done[start]) {
      const goal = (place % sensors) * hours + Math.floor(place / sensors);   //@ carry
      [values[goal], lifted] = [lifted, values[goal]];       //@ carry
      done[goal] = true;                                     //@ carry
      place = goal;
    }
  }
  return values;                            //@ end
}
` } }],
}
