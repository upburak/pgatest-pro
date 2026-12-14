"""Öğretmenin eklediği algoritma/akış soruları: doğrulama, API ve sınav havuzuna girişi."""
import random
from contextlib import closing

import pytest

from pytest_pro.db import connect
from pytest_pro.questions import generate_questions, public_question
from pytest_pro.questions import custom as cq
from pytest_pro.questions.registry import UNITS

from conftest import TEACHER

TESTS = [{"girdiler": ["3", "4"], "beklenen": "7"}, {"girdiler": ["10", "-2"], "beklenen": "8"}]
VALID = {"kind": "algorithm", "topic": "Toplama", "text": "İki sayının toplamını yaz.", "answer": "", "tests": TESTS}


def test_parse_tests_builds_inputs_and_expected_and_drops_empty_inputs():
    raw = [{"girdiler": ["3", "4", ""], "beklenen": "7"}, {"girdiler": [], "beklenen": "hello"}]
    assert cq.parse_tests(raw) == [{"i": "3\n4", "o": "7"}, {"i": "", "o": "hello"}]


@pytest.mark.parametrize("bad", [
    {"kind": "metin"},
    {"text": "   "},
    {"tests": []},
    {"tests": [{"girdiler": ["1"], "beklenen": " "}]},
])
def test_validate_rejects_bad_input(bad):
    with pytest.raises(ValueError):
        cq.validate({**VALID, **bad})


def test_api_add_list_delete_requires_teacher_key(client):
    assert client.get("/api/custom-questions").status_code == 401
    r = client.post("/api/custom-questions", json=VALID, headers=TEACHER)
    assert r.status_code == 201
    qid = r.get_json()["id"]
    listed = client.get("/api/custom-questions", headers=TEACHER).get_json()
    assert [q["id"] for q in listed] == [qid] and listed[0]["tests"][1] == {"i": "10\n-2", "o": "8"}
    assert client.post("/api/custom-questions", json={**VALID, "kind": "x"}, headers=TEACHER).status_code == 400
    assert client.delete(f"/api/custom-questions/{qid}", headers=TEACHER).status_code == 200
    assert client.delete(f"/api/custom-questions/{qid}", headers=TEACHER).status_code == 404


def test_custom_question_joins_practical_pool_and_hides_tests(app, client):
    client.post("/api/custom-questions", json=VALID, headers=TEACHER)
    with closing(connect(app.config["DB_PATH"])) as db:
        gens = cq.load_generators(db)
    assert len(gens) == 1
    seen = set()
    for seed in range(60):
        random.seed(seed)
        qs_ = generate_questions(1, ["algoritma"], True, "karma", {"algorithm": 1, "diagram": 0}, custom=gens)
        seen.add(qs_[0]["gen"])
    assert "custom.1" in seen  # öğretmen sorusu bank sorularıyla karışarak çıkıyor
    public = public_question({**gens[0](), "id": 1})
    assert "tests" not in public and "answer" not in public


def test_karsilastirma_has_auto_tests():
    gen = next(g for g in UNITS["algoritma"].generators if g.func.__name__ == "adimlar_karsilastirma")
    assert gen()["tests"] == [{"i": "3\n7", "o": "7"}, {"i": "9\n2", "o": "9"}]
