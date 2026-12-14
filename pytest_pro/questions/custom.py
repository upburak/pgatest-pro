"""
Öğretmenin eklediği algoritma ve akış soruları. Veritabanında (custom_questions) saklanır,
uygulamalı seçimde yerleşik soru bankasıyla aynı havuza girer.

Test biçimi: her satır "girdi | beklenen". Birden çok girdi değeri ";" ile ayrılır
(ör. "3;4 | 7" → önce 3, sonra 4 okunur, çıktı 7 beklenir).
"""
import json
import types
from copy import deepcopy

KINDS = ("algorithm", "diagram")
MAX_TESTS = 20
MAX_TEXT = 1000
MAX_ANSWER = 2000
UNIT = "algoritma"  # uygulamalı sorular bu ünitede toplanır


def parse_tests(raw):
    tests = []
    for line in str(raw or "").splitlines():
        if not line.strip():
            continue
        if "|" not in line:
            raise ValueError("Her test satırı 'girdi | beklenen' biçiminde olmalı.")
        given, expected = line.rsplit("|", 1)
        values = [v.strip() for v in given.split(";")] if given.strip() else []
        tests.append({"i": "\n".join(values), "o": expected.strip()})
    if not tests:
        raise ValueError("En az bir test durumu girilmeli.")
    if len(tests) > MAX_TESTS:
        raise ValueError(f"En fazla {MAX_TESTS} test durumu girilebilir.")
    return tests


def validate(data):
    kind = data.get("kind")
    if kind not in KINDS:
        raise ValueError("Soru türü algorithm veya diagram olmalı.")
    topic = str(data.get("topic") or "").strip()[:80] or "Öğretmen sorusu"
    text = str(data.get("text") or "").strip()
    if not text:
        raise ValueError("Soru metni boş bırakılamaz.")
    if len(text) > MAX_TEXT:
        raise ValueError(f"Soru metni en fazla {MAX_TEXT} karakter olabilir.")
    answer = str(data.get("answer") or "").strip()
    if len(answer) > MAX_ANSWER:
        raise ValueError(f"Örnek çözüm en fazla {MAX_ANSWER} karakter olabilir.")
    tests = parse_tests(data.get("tests_text"))
    return {"kind": kind, "topic": topic, "text": text, "answer": answer, "tests": tests}


def to_question(row):
    """Veritabanı satırından, sınav sorusu biçiminde bir sözlük."""
    return {
        "type": row["kind"], "topic": row["topic"], "text": row["text"],
        "answer": row["answer"] or "Öğretmen tarafından eklendi; cevap öğretmen değerlendirmesiyle belirlenir.",
        "solution": row["answer"] or "", "tests": row["tests"], "trace": None,
        "unit": UNIT, "gen": f"custom.{row['id']}",
    }


def generator(row):
    """generate_questions'ın beklediği biçimde (çağrılabilir + func/unit/topic) bir kaynak."""
    template = to_question(row)
    func = types.SimpleNamespace(__module__=__name__, difficulty="orta", __name__=f"custom_{row['id']}")

    def make():
        return deepcopy(template)

    make.func = func
    make.unit = UNIT
    make.topic = template["topic"]
    make.name = f"custom.{row['id']}"
    return make


def load_generators(db):
    rows = db.execute("SELECT * FROM custom_questions ORDER BY id").fetchall()
    return [generator(_decode(r)) for r in rows]


def _decode(row):
    d = dict(row)
    d["tests"] = json.loads(d["tests"])
    return d
