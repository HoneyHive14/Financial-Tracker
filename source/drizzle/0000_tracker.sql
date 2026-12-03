CREATE TABLE tracker (
  owner TEXT PRIMARY KEY,
  revision INTEGER NOT NULL CHECK (revision > 0),
  records TEXT NOT NULL
);
