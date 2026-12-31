import json

from pytest_pro.questions import UNITS, catalog, grade, public_question


def test_book_order_counts_and_grading():
    assert [u["templates"] for u in catalog()] == [35, 140, 197, 75, 75]
    assert list(UNITS) == ["bilisim", "algoritma", "programlama", "test_etme", "ileri"]
    for unit in UNITS.values():
        assert len({g.name for g in unit.generators}) == len(unit.generators)
        for generator in unit.generators:
            q = generator()
            answer = json.dumps([a[0] for a in q["answer"]]) if q["type"] == "fill" else q["answer"]
            assert q["type"] in {"short", "tf", "algorithm", "diagram"}
            if q["type"] in {"algorithm", "diagram"}:
                assert grade(q, '{"v":1,"prog":[{"t":"out","v":"1"}],"funcs":[]}' if q["type"] == "diagram" else "örnek yanıt")[0] is None
                continue
            assert q["solution"] and grade(q, answer)[0], generator.name
            assert not grade(q, "")[0]
            assert "answer" not in public_question(q)


def test_short_unit_capacity(client):
    from conftest import TEACHER
    r = client.put("/api/settings", json={"units": ["bilisim"], "question_count": 30, "difficulty": "zor"}, headers=TEACHER)
    assert r.status_code == 400


def test_diagram_examples_cover_decisions_loops_and_are_connected():
    from pytest_pro.questions.units import diyagram_okuma
    questions = [g() for g in UNITS['algoritma'].generators if g.func.__module__.endswith('diyagram_okuma')]
    assert len(questions) == 6
    assert any(any(n['type'] == 'decision' for n in q['diagram']['nodes']) for q in questions)
    assert any(any(int(e['from']) > int(e['to']) for e in q['diagram']['edges']) for q in questions)
    for q in questions:
        ids = {n['id'] for n in q['diagram']['nodes']}
        assert all(e['from'] in ids and e['to'] in ids for e in q['diagram']['edges'])
        assert grade(q, q['answer'])[0] is True
        assert 'answer' not in public_question(q)
        assert public_question(q)['diagram'] == q['diagram']


def test_algorithm_examples_use_numbered_steps():
    questions = [g() for g in UNITS['algoritma'].generators if g()['type'] == 'algorithm']
    assert questions
    for question in questions:
        assert '1. Adım:' in question['answer']
        assert '\n2. Adım:' in question['answer']


def test_diagram_blank_accepts_equivalent_spacing_and_order():
    from pytest_pro.questions.units.diyagram_okuma import bos_islem_toplama
    question = bos_islem_toplama()
    for answer in ('Toplam = A+B', 'toplam=b + a', 'A + B'):
        assert grade(question, answer)[0] is True
    assert grade(question, 'A - B')[0] is False
    assert public_question(question)['diagram_blank_node'] == '3'


def test_diagram_reading_uses_separate_input_and_output_symbols():
    questions = [g() for g in UNITS['algoritma'].generators if g.func.__module__.endswith('diyagram_okuma')]
    for question in questions:
        for node in question['diagram']['nodes']:
            if node['text'].endswith(' yaz'):
                assert node['type'] == 'output'
            if node['text'].endswith(' oku'):
                assert node['type'] == 'input'


def test_completion_diagram_gives_atolye_starter_to_student():
    """Tamamlama sorusu öğrenciye Atölye biçiminde eksik bir program verir; öğrenci üstüne ekler."""
    q = next(g() for g in UNITS['algoritma'].generators if g.func.__name__ == 'akis_tamamla')
    starter = json.loads(q['starter'])
    assert [b['t'] for b in starter['prog']] == ['in', 'in'] and starter['funcs'] == []
    assert public_question(q)['starter'] == q['starter']
    assert q['tests'] and 'tests' not in public_question(q)


def test_operators_are_written_as_in_python():
    """Sorularda >=, <=, !=, /, * kullanılır; matematik simgeleri (≥ ≤ ≠ ÷ ×) kullanılmaz."""
    import re
    from pathlib import Path
    units = Path(__file__).resolve().parent.parent / "pytest_pro" / "questions" / "units"
    for f in [*units.glob("*.psv"), *units.glob("*.py")]:
        assert not re.search("[≥≤≠÷×]", f.read_text(encoding="utf-8")), f.name


def test_logic_questions_evaluate_to_their_answer_in_python():
    """'... işleminin sonucu nedir?' sorularının ifadesi Python'da çalıştırılınca cevapla aynı sonucu verir."""
    from pathlib import Path
    psv = Path(__file__).resolve().parent.parent / "pytest_pro" / "questions" / "units" / "programlama.psv"
    checked = 0
    for line in psv.read_text(encoding="utf-8").splitlines():
        text, answer, *_ = line.split("|") + ["", ""]
        if not text.endswith(" işleminin sonucu nedir?"):
            continue
        expr = text[: -len(" işleminin sonucu nedir?")]
        expr = expr.replace("Doğru", "True").replace("Yanlış", "False").replace("DEĞİL", " not ").replace("VEYA", " or ").replace("VE", " and ")
        value = eval(expr, {"__builtins__": {}})
        if answer.split("/")[0] in ("Doğru", "Yanlış"):
            assert value is (answer.startswith("Doğru")), text
        else:
            assert value == float(answer), text
        checked += 1
    assert checked >= 40


def test_logic_questions_accept_common_boolean_spellings():
    """Mantık sorularında 1/true/t/T/doğru ve 0/false/f/F/yanlış biçimleri kabul edilir."""
    checked = 0
    for g in UNITS["programlama"].generators:
        q = g()
        if q["type"] != "short" or q["answer"] not in ("Doğru", "Yanlış"):
            continue
        right, wrong = (["1", "true", "TRUE", "t", "T", "doğru", "Doğru", "D"], ["0", "false", "f", "yanlış", "Y"]) \
            if q["answer"] == "Doğru" else (["0", "false", "f", "F", "yanlış", "YANLIŞ", "Y"], ["1", "true", "t", "doğru"])
        assert all(grade(q, a)[0] for a in right), q["text"]
        assert not any(grade(q, a)[0] for a in wrong), q["text"]
        checked += 1
    assert checked == 57


def test_bank_asks_modulo_floor_division_and_power():
    """Kalan (%), tam bölme (//) ve üs alma (**) her zorluk düzeyinde sorulur."""
    items = [(g.func.difficulty, g()["text"]) for g in UNITS["programlama"].generators
             if g.topic == "Operatörler ve değişkenler · 84–90"]
    for op in ("%", "//", "**"):
        for level in ("basit", "orta", "zor"):
            assert any(d == level and f" {op} " in t for d, t in items), (op, level)
