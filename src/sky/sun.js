const RAD = Math.PI / 180;

// Low-precision solar position (good to ~0.5°). Azimuth is from north, clockwise; both in radians.
export function sunPosition(date, lat, lon) {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = (gmst * 15 + lon) * RAD - ra;
  const phi = lat * RAD;
  const elevation = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha));
  let azimuth = Math.atan2(-Math.cos(dec) * Math.sin(ha), Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.cos(ha) * Math.sin(phi));
  if (azimuth < 0) azimuth += 2 * Math.PI;
  return { elevation, azimuth };
}

const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });

export function laTime(date) {
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return { hours: Number(parts.hour) % 24, minutes: Number(parts.minute) };
}

// Returns a clock function. With a valid "HH:MM", the clock runs from that LA time today.
export function devClock(hhmm, now = () => new Date()) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  if (!m) return now;
  const start = now();
  const cur = laTime(start);
  const shiftMin = Number(m[1]) * 60 + Number(m[2]) - (cur.hours * 60 + cur.minutes);
  return () => new Date(now().getTime() + shiftMin * 60000);
}
