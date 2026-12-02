"""Sınav sonuçlarında açıklama ve konu istatistikleri."""
import json
import sqlite3

from conftest import TEACHER


def test_wrong_answers_and_solution_visibility(client, app):
    response = client.put("/api/settings", json={"units": ["bilisim"], "question_count": 25}, headers=TEACHER)
    assert response.status_code == 200
    data = client.post("/api/start", json={"name": "Ali", "no": "1"}).get_json()
    with sqlite3.connect(app.config["DB_PATH"]) as db:
        questions = json.loads(db.execute("SELECT questions FROM exams WHERE id=?", (data["exam_id"],)).fetchone()[0])
    answers = {str(q["id"]): ("False" if q["answer"] == "True" else "True")
               for q in questions if q["type"] == "tf"}
    result = client.post("/api/submit", json={"exam_id": data["exam_id"], "answers": answers}).get_json()
    true_false = [q for q in result["details"] if q["type"] == "tf"]
    assert true_false and all(q["why"] for q in true_false)
    topics = client.get("/api/results", headers=TEACHER).get_json()["topics"]
    assert any(t["common_wrong"] for t in topics)
