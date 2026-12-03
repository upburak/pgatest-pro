import json

from pytest_pro.questions import UNITS, catalog, grade, public_question


def test_book_order_counts_and_grading():
    assert [u["templates"] for u in catalog()] == [35, 139, 91, 75, 75]
    assert list(UNITS) == ["bilisim", "algoritma", "programlama", "test_etme", "ileri"]
    for unit in UNITS.values():
        assert len({g.name for g in unit.generators}) == len(unit.generators)
        for generator in unit.generators:
            q = generator()
            answer = json.dumps([a[0] for a in q["answer"]]) if q["type"] == "fill" else q["answer"]
            assert q["type"] in {"short", "tf", "algorithm", "diagram"}
            if q["type"] in {"algorithm", "diagram"}:
                assert grade(q, '{"nodes":[{"id":"1"}],"edges":[]}' if q["type"] == "diagram" else "örnek yanıt")[0] is None
                continue
            assert q["solution"] and grade(q, answer)[0], generator.name
            assert not grade(q, "")[0]
            assert "answer" not in public_question(q)


def test_short_unit_capacity(client):
    from conftest import TEACHER
    r = client.put("/api/settings", json={"units": ["bilisim"], "question_count": 30, "difficulty": "zor"}, headers=TEACHER)
    assert r.status_code == 400
