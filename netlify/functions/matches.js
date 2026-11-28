const COMPS = "PL,PD,BL1,SA,FL1,CL";
let cache = { at: 0, body: null };

const strength = (id) => ((id * 9301 + 49297) % 233280) / 233280; // 0..1, stable per team
function odds(hId, aId) {
  const sh = strength(hId), sa = strength(aId);
  const wH = 1.35 + sh * 2, wA = 1 + sa * 2, wD = 1.1 + (1 - Math.abs(sh - sa)) * 0.6;
  const t = wH + wA + wD;
  return [wH, wD, wA].map((w) => Math.max(1.05, +(0.93 / (w / t)).toFixed(2)));
}
const day = (d) => d.toISOString().slice(0, 10);

exports.handler = async () => {
  const key = process.env.FOOTBALL_DATA_KEY;
  if (!key) return out(500, { error: "Missing FOOTBALL_DATA_KEY environment variable." });
  if (cache.body && Date.now() - cache.at < 60 * 1000) return out(200, cache.body);
  const now = Date.now();
  const from = day(new Date(now - 3 * 864e5)), to = day(new Date(now + 6 * 864e5));
  try {
    const r = await fetch(
      `https://api.football-data.org/v4/matches?competitions=${COMPS}&dateFrom=${from}&dateTo=${to}`,
      { headers: { "X-Auth-Token": key } }
    );
    if (!r.ok) return out(502, { error: `Football API returned ${r.status}.` });
    const j = await r.json();
    const matches = (j.matches || []).map((m) => ({
      id: m.id,
      comp: m.competition.name,
      h: m.homeTeam.shortName || m.homeTeam.name,
      a: m.awayTeam.shortName || m.awayTeam.name,
      t: m.utcDate,
      st: m.status,
      w: m.status === "FINISHED" ? { HOME_TEAM: "1", DRAW: "X", AWAY_TEAM: "2" }[m.score.winner] || null : null,
      hs: m.score.fullTime.home,
      aw: m.score.fullTime.away,
      o: odds(m.homeTeam.id, m.awayTeam.id),
    }));
    cache = { at: Date.now(), body: { matches } };
    return out(200, cache.body);
  } catch (e) {
    return out(502, { error: "Could not reach the football API." });
  }
};
const out = (s, b) => ({
  statusCode: s,
  headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" },
  body: JSON.stringify(b),
});
