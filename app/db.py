import os
import time

import pymysql

SCHEMA = """
CREATE TABLE IF NOT EXISTS words (
  id INT AUTO_INCREMENT PRIMARY KEY,
  term VARCHAR(255) NOT NULL,
  meaning VARCHAR(255) NOT NULL,
  reading VARCHAR(255) NULL,
  correct_count INT NOT NULL DEFAULT 0,
  wrong_count INT NOT NULL DEFAULT 0,
  last_seen_at TIMESTAMP NULL,
  image VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_term_meaning (term, meaning)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
"""


def connect():
    return pymysql.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.getenv("DB_USER", "vocab"),
        password=os.getenv("DB_PASSWORD", "vocabpass"),
        database=os.getenv("DB_NAME", "vocab"),
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=True,
    )


def query(sql, params=()):
    with connect() as conn, conn.cursor() as cur:
        cur.execute(sql, params)
        return cur.fetchall()


def execute(sql, params=()):
    with connect() as conn, conn.cursor() as cur:
        return cur.execute(sql, params)


def insert_many(rows):
    """Insert (term, meaning, reading) rows, skipping duplicates. Returns number inserted."""
    if not rows:
        return 0
    with connect() as conn, conn.cursor() as cur:
        return cur.executemany("INSERT IGNORE INTO words (term, meaning, reading) VALUES (%s, %s, %s)", rows)


def init(retries=30):
    """Create the table, waiting for MariaDB to accept connections."""
    for attempt in range(retries):
        try:
            execute(SCHEMA)
            # Upgrade databases created before images existed.
            execute("ALTER TABLE words ADD COLUMN IF NOT EXISTS image VARCHAR(64) NULL")
            execute("ALTER TABLE words ADD COLUMN IF NOT EXISTS reading VARCHAR(255) NULL AFTER meaning")
            return
        except pymysql.err.OperationalError:
            if attempt == retries - 1:
                raise
            time.sleep(2)
