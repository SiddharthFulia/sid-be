// How much of the two free speech services this site uses, and how long a recording may be.
// Groq gives an account 10 requests a minute and 100 a day, 30 minutes of sound an hour and two hours a day
// (console.groq.com/docs/rate-limits). Cloudflare gives 10,000 neurons a day for everything, and a minute of sound
// costs 47 of them: an hour here leaves the rest to the agent chat (SWARM_CF_NEURONS) and the pictures.

import { int } from '../editor/config.js';

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;

export const MOST_SECONDS = 30 * 60;                                       // of one recording. Groq takes no more in an hour
export const VISITOR_SECONDS = int('STT_VISITOR_SECONDS_PER_DAY', 3600);   // of one address, so that nobody uses it up for all

const GROQ = {
  perMinute:      int('STT_GROQ_PER_MINUTE', 10),
  perDay:         int('STT_GROQ_PER_DAY', 100),
  secondsPerHour: int('STT_GROQ_SECONDS_PER_HOUR', 1800),
  secondsPerDay:  int('STT_GROQ_SECONDS_PER_DAY', 7200),
  least:          10,                                                      // what is shorter counts as ten seconds
};
const CLOUDFLARE = { secondsPerDay: int('STT_CF_SECONDS_PER_DAY', 3600) };

// The rules for take() in services/swarm/rateLimit.js, for a recording of so many seconds.
const sound = (name, ms, limit, cost) => ({ name: `listen:${name}:seconds`, ms, limit, cost: Math.max(1, Math.round(cost)) });
export const groqShare = (seconds) => {
  const cost = Math.max(GROQ.least, seconds);
  return [
    { name: 'listen:groq', ms: MINUTE, limit: GROQ.perMinute }, { name: 'listen:groq', ms: DAY, limit: GROQ.perDay },
    sound('groq', HOUR, GROQ.secondsPerHour, cost), sound('groq', DAY, GROQ.secondsPerDay, cost),
  ];
};
export const cloudflareShare = (seconds) => [sound('cloudflare', DAY, CLOUDFLARE.secondsPerDay, seconds)];
export const visitorShare = (who, seconds) => [sound(`ip:${who}`, DAY, VISITOR_SECONDS, seconds)];
