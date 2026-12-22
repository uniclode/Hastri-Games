CREATE TABLE IF NOT EXISTS users(username TEXT PRIMARY KEY,display_name TEXT,salt TEXT,pass_hash TEXT,created_at INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,username TEXT,created_at INTEGER);
CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,title TEXT,publisher TEXT,publisher_display TEXT,cat TEXT,game_mode TEXT,dimension TEXT,screen TEXT,maturity TEXT,description TEXT,image TEXT,screenshot TEXT,html TEXT,created_at INTEGER,base_likes INTEGER DEFAULT 0);
