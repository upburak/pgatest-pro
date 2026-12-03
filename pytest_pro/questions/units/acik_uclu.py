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
