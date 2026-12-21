"""Pratikte soru gösterimi ve cevap kontrolü."""
from conftest import TEACHER
from pytest_pro.questions import UNITS


def test_practice_answers(client, app):
    client.put("/api/settings", json={"practice_open": True}, headers=TEACHER)
    response = client.post("/api/practice/next", json={"unit": "bilisim", "gen": "bilisim.soru_02"})
    assert response.status_code == 200
    data = response.get_json()
    assert "answer" not in data["question"]
    q = app.extensions["pytest_pro_practice"].get(data["token"])
    wrong = "False" if q["answer"] == "True" else "True"
    result = client.post("/api/practice/check", json={"token": data["token"], "answer": wrong}).get_json()
    assert result["correct"] is False and result["why"]
    result = client.post("/api/practice/check", json={"token": data["token"], "answer": q["answer"]}).get_json()
    assert result["correct"] is True


def test_practice_catalog(client):
    client.put("/api/settings", json={"practice_open": True}, headers=TEACHER)
    units = client.get("/api/practice/units").get_json()
    assert [u["templates"] for u in units] == [35, 116, 165, 75, 75]
    avoid = [g.name for g in UNITS["ileri"].generators]
    assert client.post("/api/practice/next", json={"unit": "ileri", "avoid": avoid}).status_code == 200
    assert client.post("/api/practice/next", json={"unit": "bilisim", "gen": "algoritma.soru_01"}).status_code == 400
