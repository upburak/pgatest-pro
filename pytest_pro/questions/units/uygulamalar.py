"""Programlamanın temel kavramları için değerleri değişen uygulamalar."""
from random import randint

from ..helpers import fill_question
from ..registry import UNITS

unit = UNITS["programlama"]
OPS, TYPES, USE, IF, LOOP, BOTH = unit.topics


def output(code, answer, solution, hint):
    return dict(type="short", text="Program ekrana ne yazar?", code=code,
                answer=str(answer), norm="metin", solution=solution, hint=hint)


@unit.question(OPS, verify="output")
def kalan():
    n = randint(11, 49)
    return output(f"kalem = {n}\nprint(kalem % 5)", n % 5,
                  f"{n} kalem beşerli paketlenince {n % 5} kalem artar.", "Tam paketlerden artanları düşün.")


@unit.question(OPS, verify="fill")
def carpma():
    n = randint(3, 12)
    return fill_question(f"print({n} ____ 4)", [["*"]], str(n * 4),
                         "Dört eş grubun toplamını veren çarpma operatörünü yaz.",
                         "Grup büyüklüğü ile grup sayısı çarpılır.")


@unit.question(OPS)
def alan():
    a, b = randint(2, 8), randint(9, 20)
    return dict(type="code", text=f"en değişkenine {a}, boy değişkenine {b} ata. Bu değişkenleri kullanarak dikdörtgenin alanını yazdır.",
                answer=f"en = {a}\nboy = {b}\nprint(en * boy)", solution="Alan iki kenarın çarpımıdır.",
                check=dict(kind="mult", v1="en", v2="boy", n1=a, n2=b))


@unit.question(TYPES, verify="output")
def metin_tekrari():
    n = randint(2, 6)
    return output(f"etiket = 'K'\nprint(etiket * {n})", "K" * n,
                  "Metin ile tam sayının çarpımı metni yineler.", "Sonucun türünü belirle.")


@unit.question(USE, verify="fill")
def sayiya():
    n = randint(10, 30)
    return fill_question(f"adet = '{n}'\nprint(____(adet) + 1)", [["int"]], str(n + 1),
                         "Metni tam sayıya dönüştüren yerleşik işlevin adını yaz.",
                         "int dönüşümünden sonra sayısal toplama yapılır.")


@unit.question(IF, verify="output")
def esik():
    n = randint(7, 13)
    return output(f"stok = {n}\nif stok < 10:\n    print('eksik')\nelse:\n    print('yeterli')",
                  "eksik" if n < 10 else "yeterli", "On ve daha büyük değerler ikinci dala gider.",
                  "Eşitliğin hangi dala gittiğini incele.")


@unit.question(LOOP, verify="output")
def sayac():
    n = randint(3, 8)
    return output(f"s = 1\nfor i in range({n}):\n    s += 2\nprint(s)", 1 + 2 * n,
                  f"Başlangıç değerine {n} kez iki eklenir.", "İlk değeri ve tur sayısını ayrı belirle.")


@unit.question(LOOP)
def numaralandir():
    a, b = randint(1, 4), randint(6, 10)
    return dict(type="code", text=f"Bir for döngüsüyle {a} ile {b} arasındaki tam sayıları iki uç dahil ayrı satırlara yazdır.",
                answer=f"for no in range({a}, {b + 1}):\n    print(no)", solution="range üst sınırı sonuçlara katmaz.",
                check=dict(kind="range_print", start=a, stop=b))


@unit.question(BOTH, verify="output")
def ciftler():
    n = randint(5, 15)
    return output(f"adet = 0\nfor i in range(1, {n + 1}):\n    if i % 2 == 0:\n        adet += 1\nprint(adet)",
                  n // 2, f"1 ile {n} arasındaki çift sayılar sayılır.", "Sayaç her turda mı artıyor?")


@unit.question(BOTH, verify="output")
def birikim():
    n = randint(6, 14)
    return output(f"kalan = {n}\ntur = 0\nwhile kalan >= 3:\n    kalan -= 3\n    tur += 1\nprint(tur)",
                  n // 3, f"{n} içinden üç çıkarılabilen tam tur sayısı {n // 3} olur.",
                  "Üçten az kalınca koşulu yeniden değerlendir.")
