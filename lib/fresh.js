// How old the league data may get before a visit asks for a refresh.
// Game windows (US Central): Thu, Sat, Sun, Mon from 11 AM to 1 AM the next day: 10 minutes. Other times: 2 hours.
export function maxAgeMinutes(now = new Date()) {
  const ct = new Date(now.toLocaleString("en-US", { timeZone: "America/Chicago" }));
  const d = ct.getDay(), h = ct.getHours();
  const gameDay = [4, 6, 0, 1];
  const inWindow = (gameDay.includes(d) && h >= 11) || (gameDay.includes((d + 6) % 7) && h < 1);
  return inWindow ? 10 : 120;
}
