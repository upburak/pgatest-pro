"""Öğretmen incelemesi gerektiren algoritma ve diyagram soruları."""
import json

from ..registry import UNITS

unit = UNITS['algoritma']


@unit.question('Algoritma tasarlama · 53–58')
def adimlar_toplam():
    return {'type': 'algorithm', 'text': 'Girilen iki sayının toplamını bulan algoritmayı adım adım yaz.',
            'answer': '1. Adım: Başla.\n2. Adım: A ve B sayılarını oku.\n3. Adım: Toplam = A + B hesapla.\n4. Adım: Toplamı yaz.\n5. Adım: Bitir.',
            'solution': 'İki girdiyi alıp toplamlarını gösteren sonlu adımlar beklenir.',
            'tests': [{'i': '3\n4', 'o': '7'}, {'i': '10\n-2', 'o': '8'}]}


@unit.question('Algoritma tasarlama · 53–58')
def adimlar_karsilastirma():
    return {'type': 'algorithm', 'text': 'Girilen iki sayıdan büyük olanı bulan, eşitlik durumunu da ele alan algoritmayı yaz.',
            'answer': '1. Adım: Başla.\n2. Adım: A ve B sayılarını oku.\n3. Adım: A > B ise A sayısını yaz ve 6. adıma git.\n4. Adım: B > A ise B sayısını yaz ve 6. adıma git.\n5. Adım: Sayılar eşittir yaz.\n6. Adım: Bitir.',
            'solution': 'Her üç karşılaştırma sonucunun uygun biçimde ele alınması gerekir.',
            'tests': [{'i': '3\n7', 'o': '7'}, {'i': '9\n2', 'o': '9'}]}


@unit.question('Akış diyagramı tasarlama · 75–77')
def akis_toplam():
    return {'type': 'diagram', 'text': 'Girilen iki sayının toplamını hesaplayıp gösteren akış diyagramını çiz.',
            'answer': 'Başla → iki sayıyı oku → toplamı hesapla → sonucu yaz → Bitir',
            'solution': 'Girdi, işlem ve çıktı adımları uygun şekillerle birbirine bağlanır.',
            'tests': [{'i': '3\n4', 'o': '7'}, {'i': '10\n-2', 'o': '8'}]}


@unit.question('Akış diyagramı tamamlama · 75–77')
def akis_tamamla():
    # starter: öğrencinin tasarımcıda hazır bulacağı eksik program (Atölye proje biçimi)
    return {'type': 'diagram',
            'text': 'Diyagramda a ve b sayılarını okuyan adımlar hazır. Toplamlarını ekrana yazacak şekilde diyagramı tamamla.',
            'starter': json.dumps({'v': 1, 'funcs': [], 'prog': [
                {'t': 'in', 'v': 'a', 'ty': 'int', 'p': ''}, {'t': 'in', 'v': 'b', 'ty': 'int', 'p': ''}]}),
            'answer': 'Okunan iki sayının toplamını yazan çıktı adımını ekle.',
            'solution': 'İki sayı okunur, toplanır ve sonuç gösterilir.',
            'tests': [{'i': '3\n4', 'o': '7'}, {'i': '10\n-2', 'o': '8'}]}

for generator in unit.generators:
    if generator.func.__module__ == __name__:
        generator.func.difficulty = "basit" if generator.func.__name__ in ("adimlar_toplam", "akis_toplam", "akis_tamamla") else "orta"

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


# Öğretmen için alternatif doğru çözümler de kabul edilebilir.
ALGORITHM_EXAMPLES = {1: '1. Adım: Başla.\n2. Adım: Kısa kenarı ve uzun kenarı oku.\n3. Adım: Çevre = 2 * (kısa kenar + uzun kenar) hesapla.\n4. Adım: Çevreyi yaz.\n5. Adım: Bitir.', 2: '1. Adım: Başla.\n2. Adım: Adı ve sınıfı oku.\n3. Adım: Adı ve sınıfı yaz.\n4. Adım: Bitir.', 3: '1. Adım: Başla.\n2. Adım: Birim fiyatı ve miktarı oku.\n3. Adım: Tutar = birim fiyat * miktar hesapla.\n4. Adım: Tutarı yaz.\n5. Adım: Bitir.', 4: '1. Adım: Başla.\n2. Adım: Tam sayıyı oku.\n3. Adım: Sayı ikiye tam bölünüyorsa Çift yaz ve 5. adıma git.\n4. Adım: Tek yaz.\n5. Adım: Bitir.', 5: '1. Adım: Başla.\n2. Adım: Sayıyı oku.\n3. Adım: Sayı > 0 ise Pozitif yaz ve 6. adıma git.\n4. Adım: Sayı < 0 ise Negatif yaz ve 6. adıma git.\n5. Adım: Sıfır yaz.\n6. Adım: Bitir.', 6: '1. Adım: Başla.\n2. Adım: Birinci ve ikinci notu oku.\n3. Adım: Ortalama = (birinci not + ikinci not) / 2 hesapla.\n4. Adım: Ortalamayı yaz.\n5. Adım: Bitir.', 7: '1. Adım: Başla.\n2. Adım: A, B ve C sayılarını oku.\n3. Adım: En büyük = A yap.\n4. Adım: B > en büyük ise en büyük = B yap.\n5. Adım: C > en büyük ise en büyük = C yap.\n6. Adım: En büyük değerini yaz.\n7. Adım: Bitir.', 8: '1. Adım: Başla.\n2. Adım: Pozitif tam sayı N değerini oku.\n3. Adım: Toplam = 0 ve Sayaç = 1 yap.\n4. Adım: Sayaç > N ise 8. adıma git.\n5. Adım: Toplam = Toplam + Sayaç yap.\n6. Adım: Sayaç = Sayaç + 1 yap.\n7. Adım: 4. adıma git.\n8. Adım: Toplamı yaz.\n9. Adım: Bitir.', 9: '1. Adım: Başla.\n2. Adım: Pozitif sayısı = 0 ve Sayaç = 1 yap.\n3. Adım: Sayaç > 5 ise 8. adıma git.\n4. Adım: Bir sayı oku.\n5. Adım: Sayı > 0 ise pozitif sayısını 1 artır.\n6. Adım: Sayacı 1 artır.\n7. Adım: 3. adıma git.\n8. Adım: Pozitif sayısını yaz.\n9. Adım: Bitir.', 10: '1. Adım: Başla.\n2. Adım: Üç sınav notunu oku.\n3. Adım: Ortalama = (birinci not + ikinci not + üçüncü not) / 3 hesapla.\n4. Adım: Ortalama >= 50 ise Geçti yaz ve 6. adıma git.\n5. Adım: Kaldı yaz.\n6. Adım: Bitir.', 11: '1. Adım: Başla.\n2. Adım: Pozitif tam sayı N değerini oku.\n3. Adım: Basamak sayısı = 0 yap.\n4. Adım: N = 0 ise 8. adıma git.\n5. Adım: N değerini 10’a böl, bölümün tam kısmını N olarak al.\n6. Adım: Basamak sayısını 1 artır.\n7. Adım: 4. adıma git.\n8. Adım: Basamak sayısını yaz.\n9. Adım: Bitir.', 12: '1. Adım: Başla.\n2. Adım: Toplam = 0 yap.\n3. Adım: Bir sayı oku.\n4. Adım: Sayı = 0 ise 7. adıma git.\n5. Adım: Toplam = Toplam + sayı yap.\n6. Adım: 3. adıma git.\n7. Adım: Toplamı yaz.\n8. Adım: Bitir.'}


def register_exercise(number, kind, level, text, rubric):
    def make_question():
        return {'type': kind, 'text': text, 'answer': ALGORITHM_EXAMPLES.get(number, rubric), 'solution': rubric}
    make_question.__name__ = f'uygulama_{number:02d}'
    make_question.difficulty = level
    topic = 'Algoritma tasarlama · 53–58' if kind == 'algorithm' else 'Akış diyagramı tasarlama · 75–77'
    unit.question(topic)(make_question)


for number, exercise in enumerate(EXERCISES, 1):
    register_exercise(number, *exercise)
