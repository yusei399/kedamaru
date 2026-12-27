CREATE TABLE media_files (
  path TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  size INTEGER NOT NULL CHECK(size > 0 AND size <= 3145728)
);

CREATE TABLE media_chunks (
  path TEXT NOT NULL REFERENCES media_files(path) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  bytes BLOB NOT NULL,
  PRIMARY KEY (path, position)
);
