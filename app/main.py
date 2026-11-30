import csv
import io
import os
import random
import urllib.request
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import db

HEADER_WORDS = {"term", "meaning", "word", "a", "b", "單字", "意思", "单词", "意味"}
COLS = "id, term, meaning, correct_count, wrong_count, last_seen_at, image"
IMAGE_DIR = Path(os.getenv("IMAGE_DIR", "images"))
IMAGE_DIR.mkdir(parents=True, exist_ok=True)
MAX_IMAGE = 5 * 1024 * 1024
MAGIC = {b"\x89PNG": ".png", b"\xff\xd8\xff": ".jpg", b"GIF8": ".gif", b"RIFF": ".webp"}


@asynccontextmanager
async def lifespan(_app):
    db.init()
    yield


app = FastAPI(title="Vocab Trainer", lifespan=lifespan)


def parse_csv(raw: bytes):
    """Return ([(term, meaning, image_url_or_None), ...], invalid_row_count). Skips blank rows and a header row."""
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(400, "CSV 必須是 UTF-8 編碼")
    rows, bad = [], 0
    for i, row in enumerate(csv.reader(io.StringIO(text))):
        cells = [c.strip() for c in row]
        if not any(cells):
            continue
        if len(cells) < 2 or not cells[0] or not cells[1]:
            bad += 1
            continue
        if i == 0 and cells[0].lower() in HEADER_WORDS and cells[1].lower() in HEADER_WORDS:
            continue
        url = cells[2] if len(cells) > 2 and cells[2] else None
        rows.append((cells[0][:255], cells[1][:255], url))
    return rows, bad


def save_image(raw: bytes) -> str:
    """Store an uploaded image as-is after checking its file signature; returns the file name."""
    if len(raw) > MAX_IMAGE:
        raise HTTPException(400, "圖片太大（上限 5 MB）")
    ext = next((e for sig, e in MAGIC.items() if raw.startswith(sig)), None)
    if not ext or (ext == ".webp" and raw[8:12] != b"WEBP"):
        raise HTTPException(400, "只支援 PNG / JPG / GIF / WebP 圖片")
    name = uuid.uuid4().hex + ext
    (IMAGE_DIR / name).write_bytes(raw)
    return name


def remove_image(name):
    if name:
        (IMAGE_DIR / name).unlink(missing_ok=True)


def set_image(word_id: int, name):
    """Point a word at a new image (or None) and delete the old file."""
    rows = db.query("SELECT image FROM words WHERE id = %s", (word_id,))
    if not rows:
        remove_image(name)
        raise HTTPException(404, "not found")
    db.execute("UPDATE words SET image = %s WHERE id = %s", (name, word_id))
    remove_image(rows[0]["image"])


def download_image(url: str) -> str:
    if not url.lower().startswith(("http://", "https://")):
        raise ValueError("only http(s)")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=10) as res:
        return save_image(res.read(MAX_IMAGE + 1))


def with_extras(words):
    for w in words:
        w["weight"] = round(weight(w), 2)
        w["image_url"] = f"/images/{w['image']}" if w["image"] else None
    return words


def weight(word) -> float:
    """Words answered wrong show up more; words answered right show up less."""
    w = (1 + 2 * word["wrong_count"]) / (1 + word["correct_count"])
    return min(max(w, 0.1), 10.0)


def weighted_pick(words, n):
    """Weighted sampling without replacement (Efraimidis–Spirakis)."""
    keyed = [(random.random() ** (1 / weight(w)), w) for w in words]
    keyed.sort(key=lambda kw: kw[0], reverse=True)
    return [w for _, w in keyed[:n]]


@app.post("/api/import")
def import_csv(file: UploadFile):  # sync on purpose: image downloads block, so run in the threadpool
    rows, bad = parse_csv(file.file.read())
    # Skip rows whose meaning already exists in the DB or earlier in this file.
    seen = {r["meaning"] for r in db.query("SELECT meaning FROM words")}
    new_rows = []
    for term, meaning, _ in rows:
        if meaning not in seen:
            seen.add(meaning)
            new_rows.append((term, meaning))
    inserted = db.insert_many(new_rows)
    ok = failed = 0
    for term, meaning, url in rows:
        if not url:
            continue
        found = db.query("SELECT id, image FROM words WHERE term = %s AND meaning = %s", (term, meaning))
        if not found or found[0]["image"]:
            continue  # keep an image the user already set
        try:
            db.execute("UPDATE words SET image = %s WHERE id = %s", (download_image(url), found[0]["id"]))
            ok += 1
        except Exception:
            failed += 1
    return {"inserted": inserted, "skipped": len(rows) - inserted, "invalid": bad,
            "images_ok": ok, "images_failed": failed}


@app.get("/api/words")
def list_words():
    return with_extras(db.query(f"SELECT {COLS} FROM words ORDER BY id"))


@app.get("/api/words/pick")
def pick_words(n: int = 8):
    n = max(1, min(n, 200))
    return with_extras(weighted_pick(db.query(f"SELECT {COLS} FROM words"), n))


class Result(BaseModel):
    correct: bool


@app.post("/api/words/{word_id}/result")
def record_result(word_id: int, result: Result):
    col = "correct_count" if result.correct else "wrong_count"
    if not db.execute(f"UPDATE words SET {col} = {col} + 1, last_seen_at = NOW() WHERE id = %s", (word_id,)):
        raise HTTPException(404, "not found")
    return {"ok": True}


@app.post("/api/words/{word_id}/image")
def upload_image(word_id: int, file: UploadFile):
    name = save_image(file.file.read(MAX_IMAGE + 1))
    set_image(word_id, name)
    return {"image_url": f"/images/{name}"}


@app.delete("/api/words/{word_id}/image")
def delete_image(word_id: int):
    set_image(word_id, None)
    return {"ok": True}


@app.post("/api/stats/reset")
def reset_stats():
    db.execute("UPDATE words SET correct_count = 0, wrong_count = 0, last_seen_at = NULL")
    return {"ok": True}


@app.delete("/api/words/{word_id}")
def delete_word(word_id: int):
    rows = db.query("SELECT image FROM words WHERE id = %s", (word_id,))
    if not rows:
        raise HTTPException(404, "not found")
    db.execute("DELETE FROM words WHERE id = %s", (word_id,))
    remove_image(rows[0]["image"])
    return {"ok": True}


@app.delete("/api/words")
def delete_all():
    images = db.query("SELECT image FROM words WHERE image IS NOT NULL")
    db.execute("DELETE FROM words")
    for r in images:
        remove_image(r["image"])
    return {"ok": True}


app.mount("/images", StaticFiles(directory=IMAGE_DIR), name="images")
app.mount("/", StaticFiles(directory=Path(__file__).parent / "static", html=True), name="static")
