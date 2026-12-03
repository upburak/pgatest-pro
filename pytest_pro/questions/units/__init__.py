"""Kitaptaki ünite ve konu sırasıyla özgün PGA soru bankası."""
from pathlib import Path
from ..registry import register_unit

CHAPTERS = [["bilisim","Bilişim Teknolojilerinin Programlamadaki Yeri","Başlangıç","12–39"],
    ["algoritma","Algoritma ile Problem Çözme ve Akış Diyagramı","Başlangıç","40–81"],
    ["programlama","Programlamanın Temel Kavramları","Orta","82–121"],
    ["test_etme","Algoritma ve Akış Diyagramını Test Etme","Orta","122–161"],
    ["ileri","İleri Düzey Algoritma Uygulamaları","İleri","162–193"]]


def register_item(unit, topic, number, text, key, solution):
    def item():
        if key in ("D", "Y"):
            answer, wrong = ("True", "False") if key == "D" else ("False", "True")
            return dict(type="tf", text=text, answer=answer, solution=solution, whys={wrong: solution})
        answer, *alternatives = key.split("/")
        return dict(type="short", text=text, answer=answer, accept=alternatives, solution=solution,
                    norm="sayi_degeri" if answer.isdigit() else "metin_esnek")

    item.difficulty = ("basit" if key in ("D", "Y") else
                       "zor" if any(x in text.lower() for x in ("adıma git", "geçiş", "döngü", "ikili arama", "sınır"))
                       else "orta")
    item.__name__ = f"soru_{number:02d}"
    unit.question(topic)(item)


for order, (slug, title, level, pages) in enumerate(CHAPTERS, 1):
    unit = register_unit(slug, title, level, f"Ders kitabı, s. {pages}.", order)
    number = 0
    for line in Path(__file__).with_name(slug + ".psv").read_text(encoding="utf-8").splitlines():
        if line.startswith("# "):
            topic = line[2:]
        elif line:
            number += 1
            register_item(unit, topic, number, *line.split("|"))

from . import acik_uclu
MODULES = (acik_uclu,)
