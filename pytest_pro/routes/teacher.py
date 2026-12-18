"""Öğretmen API'si (şifreli)."""
import csv
import io
import json
import math
from datetime import datetime

from flask import Blueprint, Response, current_app, jsonify, request

from .. import clock, exams, sessions, settings
from .. import questions as qs
from ..auth import teacher_required
from ..db import get_db
from ..questions import custom as custom_q
from ..questions.tracer import trace
from .common import error, json_body, student_url

bp = Blueprint("teacher", __name__, url_prefix="/api")


class BadFilter(ValueError):
    pass


def _session_filter():
    """?oturum=<numara> verilmişse o sınavın kayıtları, verilmemişse tümü."""
    raw = request.args.get("oturum")
    if raw is None:
        return None
    try:
        return int(raw)
    except ValueError:
        raise BadFilter("Geçersiz sınav numarası.") from None


@bp.errorhandler(BadFilter)
def _bad_filter(exc):
    return error(str(exc), 400)


@bp.get("/info")
@teacher_required
def info():
    return jsonify({"url": student_url(), "settings": settings.get_settings(get_db()),
                    "units": qs.catalog(), "count_choices": list(settings.COUNT_CHOICES),
                    "desktop": "pga_kapat" in current_app.extensions})


@bp.post("/kapat")
@teacher_required
def shutdown():
    """Masaüstü modunda sunucuyu panelden kapatır (terminal penceresi yok)."""
    stop = current_app.extensions.get("pga_kapat")
    if stop is None:
        return error("Bu sunucu panelden kapatılamaz.", 404)
    stop()
    return jsonify({"ok": True})


@bp.put("/settings")
@teacher_required
def update_settings():
    try:
        updates = settings.validate(request.get_json(silent=True))
    except ValueError as exc:
        return error(str(exc), 400)
    db = get_db()
    before = settings.get_settings(db)
    proposed = {**before, **updates}
    excluded = set(proposed["excluded_topics"])
    capacity = sum(sum(not g.func.__module__.endswith("acik_uclu") and g.topic not in excluded and (proposed["difficulty"] == "karma" or g.func.difficulty == proposed["difficulty"]) for g in qs.UNITS[u].generators) for u in proposed["units"])
    if proposed["include_practical"] and "algoritma" in proposed["units"]:
        requested = {"algorithm": proposed["algorithm_count"], "diagram": proposed["diagram_count"]}
        generators = [g for u in proposed["units"] for g in qs.UNITS[u].generators
                      if g.func.__module__.endswith("acik_uclu")
                      and (proposed["difficulty"] == "karma" or g.func.difficulty == proposed["difficulty"])]
        for kind, count in requested.items():
            available = sum(g()["type"] == kind for g in generators)
            if count > available:
                label = "Algoritma" if kind == "algorithm" else "Diyagram"
                return error(f"{label} için en fazla {available} soru seçilebilir.", 400)
        if sum(requested.values()) > proposed["question_count"]:
            return error("Uygulamalı soru sayısı toplam soru sayısını aşamaz.", 400)
        capacity += sum(requested.values())
    if proposed["include_practical"] and not any(u == "algoritma" for u in proposed["units"]):
        return error("Uygulamalı sorular için 2. üniteyi seçin.", 400)
    if proposed["question_count"] > capacity:
        return error(f"Seçilen ünite ve konularda toplam {capacity} farklı soru var.", 400)
    settings.save(db, updates)
    after = settings.get_settings(db)
    sessions.apply_settings_change(db, before, after, clock.now())
    db.commit()
    return jsonify(after)


@bp.get("/sessions")
@teacher_required
def session_list():
    db = get_db()
    exams.finalize_expired(db)
    return jsonify({"sessions": sessions.listing(db)})


@bp.delete("/sessions/<int:session_id>")
@teacher_required
def session_delete(session_id):
    db = get_db()
    exams.finalize_expired(db)
    try:
        deleted = sessions.delete(db, session_id)
    except sessions.StillRunning:
        return error("Bu sınavda süren öğrenciler var. Önce sınavı kapatın ve öğrencilerin bitirmesini bekleyin.", 409)
    if deleted is None:
        return error("Sınav bulunamadı.", 404)
    return jsonify({"status": "ok", "deleted": deleted})


@bp.get("/qr.svg")
def qr():
    import qrcode
    import qrcode.image.svg
    img = qrcode.make(student_url(), image_factory=qrcode.image.svg.SvgPathImage, box_size=10, border=2)
    buf = io.BytesIO()
    img.save(buf)
    return Response(buf.getvalue(), mimetype="image/svg+xml")


@bp.get("/results")
@teacher_required
def results():
    db = get_db()
    exams.finalize_expired(db)
    session_id = _session_filter()
    t = clock.now()
    rows = []
    for r, attempt in exams.rows_with_attempts(db, session_id):
        done = r["submitted_at"] is not None
        rows.append({
            "id": r["id"], "no": r["no"], "name": r["name"], "title": r["title"], "session": r["session_id"],
            "attempt": attempt,
            "started": exams.fmt(r["started_at"], "%d.%m %H:%M:%S"),
            "submitted": exams.fmt(r["submitted_at"], "%H:%M:%S"),
            "correct": r["correct"], "wrong": r["wrong"], "score": r["score"],
            "status": "bitti" if done else "sinavda",
            "auto": bool(r["auto_submitted"]),
            "remaining": None if done else int(exams.remaining(r, t)),
            "answered": len(json.loads(r["answers"] or "{}")),
            "total": len(json.loads(r["questions"])),
        })
    rows.reverse()

    done = [r for r in rows if r["status"] == "bitti" and r["score"] is not None]
    summary = {
        "done": sum(r["status"] == "bitti" for r in rows),
        "live": sum(r["status"] == "sinavda" for r in rows),
        "average": round(sum(r["score"] for r in done) / len(done), 1) if done else None,
        "pass_rate": round(sum(r["score"] >= 50 for r in done) * 100 / len(done)) if done else None,
    }
    return jsonify({"rows": rows, "summary": summary, "topics": exams.topic_stats(db, session_id)})


@bp.get("/results/<exam_id>")
@teacher_required
def result_detail(exam_id):
    db = get_db()
    exams.finalize_expired(db)
    row = exams.get(db, exam_id)
    if row is None:
        return error("Kayıt bulunamadı.", 404)
    if row["submitted_at"] is None:
        return error("Bu öğrencinin sınavı henüz bitmedi.", 409)
    questions = json.loads(row["questions"])
    answers = json.loads(row["answers"] or "{}")
    details = []
    for q, res in zip(questions, exams.results_of(row, questions, answers)):
        details.append({"id": q["id"], "type": q["type"], "unit": qs.unit_title(q.get("unit")), "topic": q["topic"],
                        "text": q["text"], "code": q.get("code"), "diagram": q.get("diagram"), "user_answer": answers.get(str(q["id"]), ""),
                        "answer": q["answer"], "correct": res["correct"], "note": res["note"], "teacher_note": res.get("teacher_note", ""),
                        "why": exams.why_of(q, answers.get(str(q["id"]), ""), res["correct"]),
                        "has_trace": bool(qs.trace_source(q)), "tests": q.get("tests") or []})
    return jsonify({"id": row["id"], "name": row["name"], "no": row["no"], "title": row["title"],
                    "score": row["score"], "correct": row["correct"], "wrong": row["wrong"],
                    "auto": bool(row["auto_submitted"]), "started": exams.fmt(row["started_at"], "%d.%m.%Y %H:%M"),
                    "submitted": exams.fmt(row["submitted_at"], "%H:%M"), "details": details})


@bp.put("/results/<exam_id>/review/<int:question_id>")
@teacher_required
def review_answer(exam_id, question_id):
    """Öğretmenin kararını kaydet ve sonuç özetini aynı işlemde güncelle."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or type(data.get("correct")) is not bool:
        return error("Doğruluk değeri gerekli.", 400)
    note = data.get("note")
    if note is not None and (not isinstance(note, str) or len(note) > 500):
        return error("Öğretmen notu en fazla 500 karakter olmalı.", 400)
    db = get_db()
    db.execute("BEGIN IMMEDIATE")
    row = exams.get(db, exam_id)
    if row is None:
        db.rollback()
        return error("Kayıt bulunamadı.", 404)
    if row["submitted_at"] is None:
        db.rollback()
        return error("Sınav henüz bitmedi.", 409)
    questions = json.loads(row["questions"])
    index = next((i for i, q in enumerate(questions) if q["id"] == question_id), None)
    if index is None:
        db.rollback()
        return error("Soru bulunamadı.", 404)
    answers = json.loads(row["answers"] or "{}")
    results = exams.results_of(row, questions, answers)
    teacher_note = results[index].get("teacher_note", "") if note is None else note.strip()
    results[index] = {"correct": data["correct"], "note": "Öğretmen tarafından değerlendirildi.",
                      "teacher_note": teacher_note}
    count = sum(item["correct"] is True for item in results)
    pending = sum(item["correct"] is None for item in results)
    total = len(questions)
    db.execute("UPDATE exams SET results=?, correct=?, wrong=?, score=? WHERE id=?",
               (json.dumps(results, ensure_ascii=False), count, total-count-pending,
                None if pending else round(count * 100 / total) if total else 0, exam_id))
    db.commit()
    return jsonify({"correct": count, "total": total, "rate": None if pending else round(count * 100 / total) if total else 0})


@bp.get("/results/<exam_id>/trace/<question_id>")
@teacher_required
def result_trace(exam_id, question_id):
    db = get_db()
    row = exams.get(db, exam_id)
    if row is None:
        return error("Kayıt bulunamadı.", 404)
    if row["submitted_at"] is None:
        return error("Bu öğrencinin sınavı henüz bitmedi.", 409)
    q = exams.question_by_id(row, question_id)
    source = qs.trace_source(q) if q else None
    if not source:
        return error("Bu soru için adım adım izlenecek kod yok.", 404)
    return jsonify(trace(source["code"], source.get("stdin", "")))


@bp.delete("/results/<exam_id>")
@teacher_required
def delete_one(exam_id):
    db = get_db()
    cur = db.execute("DELETE FROM exams WHERE id = ?", (exam_id,))
    db.commit()
    if cur.rowcount == 0:
        return error("Kayıt bulunamadı.", 404)
    return jsonify({"status": "ok"})


@bp.delete("/results")
@teacher_required
def delete_many():
    """Tüm kayıtları ve sınavları siler (bir sınavı silmek için /api/sessions/<numara>)."""
    db = get_db()
    exams.finalize_expired(db)
    try:
        deleted = sessions.delete_all(db)
    except sessions.StillRunning:
        return error("Sınavı süren öğrenciler var. Önce sınavı kapatın ve öğrencilerin bitirmesini bekleyin.", 409)
    return jsonify({"status": "ok", "deleted": deleted})


def csv_safe(value):
    """Excel'in hücreyi formül olarak çalıştırmasını engeller (CSV enjeksiyonu)."""
    if isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


@bp.get("/results.csv")
@teacher_required
def export_csv():
    db = get_db()
    exams.finalize_expired(db)
    rows = [(r, a) for r, a in exams.rows_with_attempts(db, _session_filter()) if r["submitted_at"] is not None]
    rows.sort(key=lambda ra: (ra[0]["title"], int(ra[0]["no"]) if ra[0]["no"].isdigit() else math.inf,
                              ra[0]["no"], ra[1]))

    buf = io.StringIO()
    w = csv.writer(buf, delimiter=";")  # Türkçe Excel ; ayırıcı kullanır
    w.writerow(["Sınav", "Okul No", "Ad Soyad", "Deneme", "Başlama", "Bitiş", "Süre (dk)",
                "Doğru", "Yanlış", "Başarı (%)", "Gönderim"])
    for r, attempt in rows:
        minutes = f"{(r['submitted_at'] - r['started_at']) / 60:.1f}".replace(".", ",")
        w.writerow([
            csv_safe(r["title"]), csv_safe(r["no"]), csv_safe(r["name"]), attempt,
            exams.fmt(r["started_at"], "%d.%m.%Y %H:%M"), exams.fmt(r["submitted_at"], "%H:%M"), minutes,
            r["correct"], r["wrong"], r["score"], "Otomatik" if r["auto_submitted"] else "Öğrenci",
        ])
    data = "﻿" + buf.getvalue()  # BOM: Excel'de Türkçe karakterler bozulmaz
    fname = f"pga_sinav_{datetime.now():%Y%m%d_%H%M}.csv"
    return Response(data.encode("utf-8"), mimetype="text/csv",
                    headers={"Content-Disposition": f"attachment; filename={fname}"})


@bp.get("/custom-questions")
@teacher_required
def list_custom_questions():
    rows = get_db().execute("SELECT * FROM custom_questions ORDER BY id").fetchall()
    return jsonify([_custom_public(r) for r in rows])


@bp.post("/custom-questions")
@teacher_required
def add_custom_question():
    try:
        data = custom_q.validate(json_body())
    except ValueError as exc:
        return error(str(exc), 400)
    db = get_db()
    cur = db.execute(
        "INSERT INTO custom_questions (kind, topic, text, answer, tests, created_at) VALUES (?,?,?,?,?,?)",
        (data["kind"], data["topic"], data["text"], data["answer"], json.dumps(data["tests"], ensure_ascii=False),
         clock.now()))
    db.commit()
    row = db.execute("SELECT * FROM custom_questions WHERE id = ?", (cur.lastrowid,)).fetchone()
    return jsonify(_custom_public(row)), 201


@bp.delete("/custom-questions/<int:question_id>")
@teacher_required
def delete_custom_question(question_id):
    db = get_db()
    cur = db.execute("DELETE FROM custom_questions WHERE id = ?", (question_id,))
    db.commit()
    if cur.rowcount == 0:
        return error("Soru bulunamadı.", 404)
    return jsonify({"ok": True})


def _custom_public(row):
    return {"id": row["id"], "kind": row["kind"], "topic": row["topic"], "text": row["text"],
            "answer": row["answer"], "tests": json.loads(row["tests"]), "created_at": row["created_at"]}
