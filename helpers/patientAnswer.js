// An answer that may take minutes. The web server in front of the API gives up when a minute passes
// without a byte. So after 15 seconds the head goes out, and with it a space, and one more every 15 seconds
// until the JSON comes, which may have spaces in front. What is ready sooner goes out as always, with its
// own status. Afterwards the status is 200 whatever happens, and only the body says what went wrong:
// { status: false, code, message }. Compression would hold the spaces back, `no-transform` keeps it away.

const EVERY = Number(process.env.PATIENT_ANSWER_MS) || 15_000;

/** Watches over an answer that goes out with res.json(). Gives a function that says whether its head is out already. */
export function patientAnswer(res, every = EVERY) {
  const json = res.json;
  let begun = false;
  const timer = setInterval(() => {
    if (!begun && res.headersSent) { clearInterval(timer); return; }
    if (!begun) res.status(200).set({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
    begun = true;
    res.write(' ');
  }, every);
  const over = () => clearInterval(timer);
  res.once('close', over);                                  // also when the visitor leaves
  res.json = (body) => {
    over();
    res.json = json;
    if (!begun) return res.json(body);
    res.end(JSON.stringify(body));
    return res;
  };
  return () => begun;
}
