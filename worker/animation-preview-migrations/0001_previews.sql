CREATE TABLE animation_previews (
  token TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  recipe_digest TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  payload TEXT NOT NULL,
  UNIQUE (owner, recipe_digest)
);

CREATE INDEX animation_previews_expiry ON animation_previews (expires_at);
