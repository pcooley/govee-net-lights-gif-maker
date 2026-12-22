const ttlMs = 24 * 60 * 60 * 1000;
const tokenPattern = /^[a-f0-9]{36}$/;

function canonicalJson(value) {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key =>
      JSON.stringify(key) + ':' + canonicalJson(value[key])
    ).join(',') + '}';
  }
  return JSON.stringify(value);
}

// Accepts a successful prepareAnimationPreview result and an authenticated owner.
// The staging transport will enforce sharing consent and quotas before calling this.
export async function storeAnimationPreview(db, owner, preview, now = Date.now()) {
  if (!owner || preview?.ok !== true) throw new TypeError('Expected an owner and a validated preview.');
  const { model, fps, frameCount, durationSeconds, animation, pixels } = preview;
  const recipe = canonicalJson({ model, fps, frameCount, animation });
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(recipe))).toHex();
  const token = crypto.getRandomValues(new Uint8Array(18)).toHex();
  const payload = JSON.stringify({
    model, fps, frameCount, durationSeconds, animation,
    pixels: { ...pixels, data: pixels.data.toBase64() }
  });
  // Return the original token and expiry for an active retry in the same statement.
  const row = await db.prepare(`
    INSERT INTO animation_previews (token, owner, recipe_digest, expires_at, payload)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(owner, recipe_digest) DO UPDATE SET
      token = CASE WHEN expires_at <= ? THEN excluded.token ELSE token END,
      payload = CASE WHEN expires_at <= ? THEN excluded.payload ELSE payload END,
      expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END
    RETURNING token, expires_at
  `).bind(token, owner, digest, now + ttlMs, payload, now, now, now).first();
  return { token: row.token, expiresAt: row.expires_at };
}

export async function readAnimationPreview(db, token, now = Date.now()) {
  if (typeof token !== 'string' || !tokenPattern.test(token)) return null;
  const row = await db.prepare(
    'SELECT payload FROM animation_previews WHERE token = ? AND expires_at > ?'
  ).bind(token, now).first();
  return row ? JSON.parse(row.payload) : null;
}
