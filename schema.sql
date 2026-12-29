CREATE TABLE publishers (fingerprint TEXT PRIMARY KEY, approved INTEGER NOT NULL);

CREATE TABLE rooms (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, snapshot TEXT NOT NULL,
 bytes INTEGER NOT NULL, mime TEXT NOT NULL, upload TEXT,
 version TEXT NOT NULL, published INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL
);

CREATE TABLE replies (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
 note TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL, nonce TEXT NOT NULL,
 UNIQUE(room, nonce)
);

CREATE INDEX replies_room ON replies(room,seq);

ALTER TABLE rooms ADD COLUMN owner_hash TEXT;

CREATE INDEX rooms_by_browser ON rooms(owner_hash,updated);

CREATE TABLE share_limits (slot TEXT PRIMARY KEY, period INTEGER NOT NULL, uploads INTEGER NOT NULL, bytes INTEGER NOT NULL);

CREATE TABLE guest_notes (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 room TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
 nonce TEXT NOT NULL, note TEXT NOT NULL, created INTEGER NOT NULL,
 UNIQUE(room,nonce)
);

CREATE INDEX guest_notes_by_room ON guest_notes(room,seq);

ALTER TABLE replies ADD COLUMN avatar INTEGER;

CREATE TABLE creator_profiles (
  owner_hash TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  avatar INTEGER NOT NULL,
  revision TEXT NOT NULL
);

ALTER TABLE rooms ADD COLUMN management_hash TEXT;

CREATE TABLE mail_accounts (address_hash TEXT PRIMARY KEY, owner TEXT NOT NULL UNIQUE);

CREATE TABLE mail_codes (address_hash TEXT PRIMARY KEY, proof TEXT NOT NULL, answer TEXT NOT NULL, sent INTEGER NOT NULL, attempts INTEGER NOT NULL);

CREATE TABLE mail_sessions (digest TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL);

CREATE TABLE mail_limits (slot TEXT PRIMARY KEY, used INTEGER NOT NULL, expires INTEGER NOT NULL);

ALTER TABLE rooms ADD COLUMN parent TEXT;

ALTER TABLE rooms ADD COLUMN cut INTEGER NOT NULL DEFAULT 1;

ALTER TABLE rooms ADD COLUMN guest_seen INTEGER NOT NULL DEFAULT 0;

ALTER TABLE rooms ADD COLUMN reply_seen INTEGER NOT NULL DEFAULT 0;

ALTER TABLE rooms ADD COLUMN activity TEXT NOT NULL DEFAULT '';

CREATE UNIQUE INDEX published_versions ON rooms(parent,cut) WHERE published=1;
