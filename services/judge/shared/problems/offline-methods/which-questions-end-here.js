// Cut from the file of the same name on the website by scripts/copy-algo.mjs. Change it there.
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)
export default {
  level: 'easy',
  sections: ['arrays'],
  call: {
    name: 'answeredIn',
    takes: {
      rooms: { type: 'int', label: 'Number of rooms', min: 1, max: 200000, most: 7 },
      questions: { type: 'int[][]', label: 'Questions: [first, last]', min: 0, max: 199999, least: 0, upTo: 200000, most: 6 },
    },
    gives: 'int[][]',
    valid({ rooms, questions }) {
      for (const q of questions) {
        if (q.length !== 2) return 'Questions: each one needs two rooms, the first and the last.'
        if (q[0] > q[1]) return `Questions: ${q[0]} to ${q[1]} ends before it begins.`
        if (q[1] >= rooms) return `Questions: there is no room ${q[1]}. The last one is ${rooms - 1}.`
      }
    },
  },
  examples: [
    { in: { rooms: 6, questions: [[1, 4], [0, 2], [3, 4], [2, 2], [0, 0]] }, out: [[4], [], [1, 3], [], [0, 2], []], why: 'Questions 1 and 3 both end with room 2, so she answers them there. That question 3 is about this one room only makes no difference. In rooms 1, 3 and 5 there is nothing to answer.' },
    { in: { rooms: 3, questions: [[0, 2], [2, 2], [1, 2]] }, out: [[], [], [0, 1, 2]], why: 'All three questions have to wait for the last room. There they keep the order in which they were handed in.' },
  ],
  hidden: [
    { name: 'No questions at all', in: { rooms: 3, questions: [] }, breaks: 'Returning an empty list. Three rooms need three entries, also when each of them is empty.', catches: ['Leaves out rooms without questions'] },
    { name: 'One room, two questions', in: { rooms: 1, questions: [[0, 0], [0, 0]] }, breaks: 'Keeping one question for each room. The second one pushes the first out of its place.', catches: ['Keeps only one question for each room'] },
    { name: 'All begin in the first room', in: { rooms: 4, questions: [[0, 3], [0, 1], [0, 2]] }, breaks: 'Filing by the first room. Then all three would be answered at the entrance, before anybody has seen a thing.', catches: ['Files each question under its first room'] },
    { name: 'Handed in backwards', in: { rooms: 4, questions: [[3, 3], [1, 2], [0, 0]] }, breaks: 'Sorting the questions by their last room and numbering them afterwards. Question 0 is the one of room 3, not that of room 0.', catches: ['Numbers the questions after sorting them'] },
    { name: 'Four in the same room', in: { rooms: 3, questions: [[1, 1], [0, 1], [1, 1], [0, 1]] }, breaks: 'Laying each question on top of the earlier ones. They come out with the newest first then.', catches: ['Lays the newest question on top'] },
    { name: 'Two rooms, two questions', in: { rooms: 2, questions: [[0, 0], [0, 1]] }, breaks: 'Making one empty list and giving the same one to every room. What goes into one drawer shows up in all.', catches: ['Gives all rooms the same drawer'] },
    { name: 'Gaps at both ends', in: { rooms: 7, questions: [[0, 3], [2, 5], [3, 3]] }, breaks: 'Listing only the rooms where something is asked. Rooms 0 and 6 and all between them need their own entry.', catches: ['Leaves out rooms without questions'] },
    { name: 'Largest size, one question in each room', size: 200000, make: 'worst', want: ({ rooms }) => range(0, rooms).map((room) => [rooms - 1 - room]), breaks: 'Searching all questions anew in each room. That makes 40 billion looks.', catches: ['search-in-every-room', 'Numbers the questions after sorting them'] },
    { name: 'Largest size, all in the last room', size: 200000, make: (r, n) => ({ rooms: n, questions: range(0, n).map((i) => [(i * 7) % n, n - 1]) }), want: ({ rooms, questions }) => range(0, rooms).map((room) => (room === rooms - 1 ? range(0, questions.length) : [])), breaks: 'Putting each question in front of the others by moving them all. One drawer holds 200,000 here.', catches: ['search-in-every-room', 'Lays the newest question on top'] },
    { name: 'Largest size, by chance', size: 200000, make: 'random', breaks: 'Every way that looks at all questions more than a few times. About a third of the rooms stay empty.', catches: ['search-in-every-room', 'Leaves out rooms without questions'] },
  ],
  random(r, n = r.int(1, 6)) {
    const rooms = n > 8 ? n : r.int(1, 7), count = n > 8 ? n : r.int(0, 6)
    return { rooms, questions: r.list(count, () => { const last = r.int(0, rooms - 1); return [r.chance(0.3) ? last : r.int(0, last), last] }) }
  },
  worst: (n) => ({ rooms: n, questions: range(0, n).map((i) => [Math.max(0, n - 1 - i - (i % 5)), n - 1 - i]) }),
  approaches: [{ code: { js: `
function answeredIn(rooms, questions) {
  const drawers = Array.from({ length: rooms }, () => []);      //@ empty
  questions.forEach(([first, last], number) => {
    drawers[last].push(number);                                 //@ file
  });
  return drawers;                                               //@ end
}
` } }],
}
