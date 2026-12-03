"""Öğretmen incelemesi gerektiren algoritma ve diyagram soruları."""
from ..registry import UNITS

unit = UNITS['algoritma']


@unit.question('Algoritma tasarlama · 53–58')
def adimlar_toplam():
    return {'type': 'algorithm', 'text': 'Girilen iki sayının toplamını bulan algoritmayı adım adım yaz.',
            'answer': 'Başla; iki sayıyı oku; toplamlarını hesapla; sonucu yaz; bitir.',
            'solution': 'İki girdiyi alıp toplamlarını gösteren sonlu adımlar beklenir.'}


@unit.question('Algoritma tasarlama · 53–58')
def adimlar_karsilastirma():
    return {'type': 'algorithm', 'text': 'Girilen iki sayıdan büyük olanı bulan, eşitlik durumunu da ele alan algoritmayı yaz.',
            'answer': 'Başla; sayıları oku; karşılaştır; büyük olanı veya eşitliği yaz; bitir.',
            'solution': 'Her üç karşılaştırma sonucunun uygun biçimde ele alınması gerekir.'}


@unit.question('Akış diyagramı tasarlama · 75–77')
def akis_toplam():
    return {'type': 'diagram', 'text': 'Girilen iki sayının toplamını hesaplayıp gösteren akış diyagramını çiz.',
            'answer': 'Başla → iki sayıyı oku → toplamı hesapla → sonucu yaz → Bitir',
            'solution': 'Girdi, işlem ve çıktı adımları uygun şekillerle birbirine bağlanır.'}


@unit.question('Akış diyagramı tamamlama · 75–77')
def akis_tamamla():
    return {'type': 'diagram', 'text': 'Eksik diyagramı iki sayının toplamını göstererek tamamla. Gerekli şekilleri ve okları ekle.',
            'diagram': {'nodes': [{'id': 'basla', 'type': 'start', 'text': 'Başla', 'x': 180, 'y': 20},
                                  {'id': 'oku', 'type': 'input', 'text': 'İki sayıyı oku', 'x': 180, 'y': 135}],
                        'edges': [{'from': 'basla', 'to': 'oku', 'label': ''}]},
            'answer': 'İşlem ve çıktı şekillerini, bitişi ve bağlantıları ekle.',
            'solution': 'İki sayı okunur, toplanır ve sonuç gösterilir.'}

for generator in unit.generators:
    if generator.func.__module__ == __name__:
        generator.func.difficulty = "zor"

# Her görev farklı bir kazanımı ölçer; cevap, öğretmenin kullanacağı değerlendirme ölçütüdür.
EXERCISES = [
    ('algorithm', 'basit', 'Dikdörtgenin iki kenarı verildiğinde çevresini bulan algoritmayı adım adım yaz.',
     'İki kenarı oku, toplamlarını ikiyle çarp ve sonucu göster.'),
    ('algorithm', 'basit', 'Bir öğrencinin adını ve sınıfını alıp ekrana gösteren algoritmayı yaz.',
     'İki girdiyi oku ve ikisini de göster.'),
    ('algorithm', 'basit', 'Bir ürünün fiyatını ve alınan miktarı okuyup toplam tutarı gösteren algoritmayı yaz.',
     'Birim fiyat ve miktarı oku, çarp ve sonucu göster.'),
    ('algorithm', 'orta', 'Bir sayının çift mi tek mi olduğunu belirleyen algoritmayı yaz.',
     'Sayıyı oku, ikiye bölümünden kalanı sınayıp uygun sonucu göster.'),
    ('algorithm', 'orta', 'Girilen sayının pozitif, negatif veya sıfır olduğunu belirleyen algoritmayı yaz.',
     'Üç durumu birbirinden ayır ve her biri için uygun çıktı üret.'),
    ('algorithm', 'orta', 'Bir öğrencinin iki sınav notunun ortalamasını hesaplayan algoritmayı yaz.',
     'İki notu oku, toplamlarını ikiye böl ve ortalamayı göster.'),
    ('algorithm', 'orta', 'Üç sayının en büyüğünü bulan algoritmayı yaz. Eşitlik durumlarını göz önünde bulundur.',
     'Üç sayıyı oku, karşılaştır ve en büyük değeri göster.'),
    ('algorithm', 'zor', '1 ile girilen pozitif tam sayı arasındaki tam sayıların toplamını hesaplayan algoritmayı yaz.',
     'Toplam ve sayacı başlat, sayacı artırarak toplamı güncelle, sonunda toplamı göster.'),
    ('algorithm', 'zor', 'Girilen beş sayıdan pozitif olanların sayısını bulan algoritmayı yaz.',
     'Beş girdi al, her pozitif sayı için sayacı artır ve sonunda sayacı göster.'),
    ('algorithm', 'zor', 'Girilen üç notun ortalamasını bulup 50 ve üzeri için geçti, diğer durumlarda kaldı yazan algoritmayı yaz.',
     'Üç notu oku, ortalamayı hesapla ve sınır değeri dahil ederek karar ver.'),
    ('algorithm', 'zor', 'Girilen pozitif tam sayının basamak sayısını bulan algoritmayı yaz.',
     'Sayıyı basamakları tükenecek biçimde küçültürken sayaç tut ve sonucu göster.'),
    ('algorithm', 'zor', 'Bir öğrencinin girdiği sayıları sıfır girilene kadar toplayan algoritmayı yaz.',
     'Toplamı başlat, sıfır gelene kadar girdileri topla ve toplamı göster.'),
    ('diagram', 'basit', 'Bir sayıyı okuyup iki katını gösteren akış diyagramını çiz.',
     'Başlangıç, giriş, ikiyle çarpma, çıktı ve bitiş şekillerini doğru bağla.'),
    ('diagram', 'basit', 'Dikdörtgenin iki kenarını alıp alanını gösteren akış diyagramını çiz.',
     'İki kenarı oku, çarp, sonucu göster ve bitir.'),
    ('diagram', 'basit', 'Bir kişinin adını alıp adı ekranda gösteren akış diyagramını çiz.',
     'Başlangıç, ad girdisi, ad çıktısı ve bitiş birbirine bağlanır.'),
    ('diagram', 'orta', 'Girilen sayının sıfırdan büyük olup olmadığını belirleyen akış diyagramını çiz.',
     'Sayıyı oku, karar kutusunda karşılaştır, evet ve hayır kollarında uygun sonucu göster.'),
    ('diagram', 'orta', 'Girilen iki sayı eşitse eşit, değilse farklı yazan akış diyagramını çiz.',
     'İki girdiyi oku, eşitliği sınayıp iki kolda uygun çıktıyı ver.'),
    ('diagram', 'orta', 'Bir ürünün toplam tutarı 500 ve üzerindeyse indirimli, değilse indirimsiz yazan diyagramı çiz.',
     'Toplamı oku, 500 dahil karşılaştır ve iki çıkışı uygun biçimde bağla.'),
    ('diagram', 'zor', '1’den 5’e kadar sayıları sırayla yazdıran döngülü akış diyagramını çiz.',
     'Sayacı başlat, sınırı denetle, göster, artır ve döngüye dön; sonunda bitir.'),
    ('diagram', 'zor', 'Girilen sayılardan sıfır gelene kadar toplam alan akış diyagramını çiz.',
     'Toplamı başlat, girdi al, sıfır koşuluyla döngüyü bitir ve toplamı göster.'),
]


def register_exercise(number, kind, level, text, rubric):
    def make_question():
        return {'type': kind, 'text': text, 'answer': rubric, 'solution': rubric}
    make_question.__name__ = f'uygulama_{number:02d}'
    make_question.difficulty = level
    topic = 'Algoritma tasarlama · 53–58' if kind == 'algorithm' else 'Akış diyagramı tasarlama · 75–77'
    unit.question(topic)(make_question)


for number, exercise in enumerate(EXERCISES, 1):
    register_exercise(number, *exercise)
