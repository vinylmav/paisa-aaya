// A small in-memory rate limiter. The demo is meant to be put on a public URL, and
// every /api/tts call spends a real Sarvam credit, so the expensive routes need a
// ceiling. One process, no dependency, resets itself.

const MAX_KEYS = 5000;

export function rateLimit({ name, windowMs = 60_000, max = 60 }) {
  const hits = new Map();

  return function limit(req, res, next) {
    const now = Date.now();
    if (hits.size > MAX_KEYS) hits.clear();
    const key = `${name}:${req.ip ?? 'local'}`;
    let rec = hits.get(key);
    if (!rec || now >= rec.reset) {
      rec = { count: 0, reset: now + windowMs };
      hits.set(key, rec);
    }
    rec.count += 1;
    const left = Math.max(0, max - rec.count);
    const retryAfter = Math.max(1, Math.ceil((rec.reset - now) / 1000));
    res.set('ratelimit-limit', String(max));
    res.set('ratelimit-remaining', String(left));
    if (rec.count > max) {
      res.set('retry-after', String(retryAfter));
      return res.status(429).json({ error: 'too_many_requests', retryAfter });
    }
    return next();
  };
}
