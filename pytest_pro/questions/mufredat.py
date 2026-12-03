"""
Müfredat haritasını Markdown olarak üretir.

Kullanım: python -m pytest_pro.questions.mufredat > docs/MUFREDAT.md

(Modülün adı "catalog" değildir: öyle olsaydı içe aktarılınca paketteki `catalog()` fonksiyonunun
üstüne yazılırdı.)
"""
import random

from .registry import ordered_units

TYPE_NAMES = {"mc": "Çoktan seçmeli", "tf": "Doğru / Yanlış", "short": "Kısa cevap", "code": "Kod yazma",
              "fill": "Boşluk doldurma", "algorithm": "Algoritma yazma", "diagram": "Akış diyagramı"}
VERIFY_NAMES = {
    "output": "Kod çalıştırılıp çıktı karşılaştırılır",
    "error": "Kod çalıştırılıp hata türü karşılaştırılır",
    "outcome": "Kod çalıştırılıp çıktı ya da hata türü karşılaştırılır",
    "tf_output": "Kod çalıştırılıp iddia gerçek sonuçla karşılaştırılır",
    "code_one": "Her seçenek çalıştırılır; yalnızca doğrusu beklenen sonucu vermeli",
    "raises_one": "Her seçenek çalıştırılır",
    "identifier": "Python ad kurallarıyla denetlenir",
    "fill": "Doldurulmuş kod çalıştırılıp çıktı karşılaştırılır",
    None: "—",
}


def render():
    state = random.getstate()
    unit_list = ordered_units()
    total = sum(len(u.generators) for u in unit_list)
    lines = [
        "# Müfredat Haritası",
        "",
        "Bu dosya koddan otomatik üretilir; elle düzenlemeyin:",
        "`python -m pytest_pro.questions.mufredat > docs/MUFREDAT.md`",
        "",
        f"Toplam **{len(unit_list)} ünite**, **{total} soru örneği**.",
        "",
        "| # | Ünite | Seviye | Şablon |",
        "|---|---|---|---|",
    ]
    lines += [f"| {u.order} | {u.title} | {u.level} | {len(u.generators)} |" for u in unit_list]
    for u in unit_list:
        lines += ["", f"## {u.order}. {u.title}", "", f"**Seviye:** {u.level} · **Kimlik:** `{u.id}`", "",
                  u.description, "", "| Konu | Soru tipi | Zorluk | Cevap anahtarı doğrulaması |", "|---|---|---|---|"]
        for g in u.generators:
            random.seed(0)
            lines.append(f"| {g.topic} | {TYPE_NAMES[g()['type']]} | {g.func.difficulty} | {VERIFY_NAMES[g.verify]} |")
    random.setstate(state)
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    print(render(), end="")
