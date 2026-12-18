"""Sınavı konu bazında daraltma: kapatılan konulardan soru gelmez."""
from conftest import TEACHER
from pytest_pro.questions import UNITS

OPS = "Operatörler ve değişkenler · 84–90"


def others():
    return sorted({g.topic for g in UNITS["programlama"].generators} - {OPS})


def test_only_operator_topic(client, secrets_of):
    r = client.put("/api/settings", json={"units": ["programlama"], "excluded_topics": others(),
                                         "question_count": 30}, headers=TEACHER)
    assert r.status_code == 200 and r.get_json()["excluded_topics"] == others()
    exam = client.post("/api/start", json={"name": "Ada", "no": "1"}).get_json()["exam_id"]
    assert {q["topic"] for q in secrets_of(exam)} == {OPS}


def test_capacity_and_validation(client):
    ops_count = sum(g.topic == OPS for g in UNITS["programlama"].generators)
    hidden = others() + [OPS]
    r = client.put("/api/settings", json={"units": ["programlama"], "excluded_topics": hidden}, headers=TEACHER)
    assert r.status_code == 400 and "toplam 0 farklı soru" in r.get_json()["error"]
    assert client.put("/api/settings", json={"excluded_topics": ["Yok böyle konu"]}, headers=TEACHER).status_code == 400
    assert client.put("/api/settings", json={"excluded_topics": "x"}, headers=TEACHER).status_code == 400
    assert ops_count >= 30


def test_catalog_lists_selectable_topics(client):
    units = client.get("/api/info", headers=TEACHER).get_json()["units"]
    prog = next(u for u in units if u["id"] == "programlama")
    assert prog["quiz_topics"][OPS] >= 30
    alg = next(u for u in units if u["id"] == "algoritma")
    assert "Algoritma tasarlama · 53–58" not in alg["quiz_topics"]  # yalnızca uygulamalı soru, ayrı ayarlanır
