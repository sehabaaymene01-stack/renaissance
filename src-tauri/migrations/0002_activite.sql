-- Version 2 : le type de l'activité principale devient « principal ». Toutes les autres colonnes sont reprises telles quelles.
CREATE TABLE "businesses_v2" (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  device TEXT NOT NULL,
  sealed TEXT,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('principal','second'))
);
INSERT INTO "businesses_v2" (id, created_at, updated_at, deleted, rev, device, sealed, "kind")
  SELECT id, created_at, updated_at, deleted, rev, device, sealed, CASE "kind" WHEN 'second' THEN 'second' ELSE 'principal' END FROM "businesses";
DROP TABLE "businesses";
ALTER TABLE "businesses_v2" RENAME TO "businesses";
