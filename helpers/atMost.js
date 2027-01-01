// The whole body of an answer from elsewhere, but no more than `most` bytes of it. res.arrayBuffer() takes what comes, and
// somebody else's server decides how much that is.
export async function atMost(res, most) {
  const pieces = [];
  let size = 0;
  for await (const piece of res.body ?? []) {       // an error in here also tells the other side to stop
    if ((size += piece.length) > most) throw new Error(`an answer of more than ${Math.round(most / 1024 / 1024)} MB`);
    pieces.push(piece);
  }
  const bytes = new Uint8Array(size);
  size = 0;
  for (const piece of pieces) { bytes.set(piece, size); size += piece.length; }
  return bytes;
}
