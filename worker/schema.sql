-- 印の表。名前がそのまま並びの鍵になる（WITHOUT ROWID）ので、別の索引の書き込みが要らない。
CREATE TABLE IF NOT EXISTS marks (name TEXT PRIMARY KEY, own INTEGER NOT NULL, t INTEGER NOT NULL) WITHOUT ROWID;
-- 変更の番号。印が変わるたびに 1 つ増やし、読み直しのときに変わったかどうかだけを 1 行で調べる。
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL) WITHOUT ROWID;
INSERT OR IGNORE INTO meta (k, v) VALUES ('rev', 0);
