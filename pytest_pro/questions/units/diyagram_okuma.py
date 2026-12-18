"""Doğrusal, karar ve döngü örnekleriyle akış diyagramı okuma."""
from ..registry import UNITS

unit = UNITS['algoritma']


def diagram(nodes, edges):
    return {'nodes': [dict(id=str(i), type=kind, text=text, x=x, y=y)
                      for i, kind, text, x, y in nodes],
            'edges': [dict(zip(('from', 'to', 'label'), (str(a), str(b), label)))
                      for a, b, label in edges]}


def node(i, kind, text, x, y):
    return (i, kind, text, x, y)


EXAMPLES = [
    ('basit', 'Bu diyagramda A = 4 ve B = 3 girildiğinde ekrana yazılan sonuç kaçtır?', '7', 'sayi_degeri',
     [node(1,'start','Başla',220,25), node(2,'input','A ve B oku',220,180), node(3,'process','Toplam = A + B',220,335), node(4,'output','Toplam yaz',220,490), node(5,'start','Bitir',220,645)],
     [(1,2,''),(2,3,''),(3,4,''),(4,5,'')], '4 ve 3 toplanır; sonuç 7 olur.'),
    ('orta', 'Sayı olarak 12 girilirse ekrana hangi sözcük yazılır?', 'Büyük', 'metin_esnek',
     [node(1,'start','Başla',240,25), node(2,'input','Sayı oku',240,180), node(3,'decision','Sayı > 10?',240,335), node(4,'output','Büyük yaz',40,500), node(5,'output','Küçük veya eşit yaz',440,500), node(6,'start','Bitir',240,665)],
     [(1,2,''),(2,3,''),(3,4,'Evet'),(3,5,'Hayır'),(4,6,''),(5,6,'')], '12, 10’dan büyük olduğu için Evet kolu izlenir.'),
    ('orta', 'Bu diyagramda sayı olarak 10 girilirse ekrana hangi sözcük yazılır?', 'Küçük veya eşit', 'metin_esnek',
     [node(1,'start','Başla',240,25), node(2,'input','Sayı oku',240,180), node(3,'decision','Sayı > 10?',240,335), node(4,'output','Büyük yaz',40,500), node(5,'output','Küçük veya eşit yaz',440,500), node(6,'start','Bitir',240,665)],
     [(1,2,''),(2,3,''),(3,4,'Evet'),(3,5,'Hayır'),(4,6,''),(5,6,'')], '10, 10’dan büyük değildir; Hayır kolu izlenir.'),
    ('zor', 'Diyagram sona erdiğinde ekrana yazılan toplam kaçtır?', '6', 'sayi_degeri',
     [node(1,'start','Başla',220,25), node(2,'process','Sayı = 1, Toplam = 0',220,180), node(3,'decision','Sayı <= 3?',220,335), node(4,'process','Toplam = Toplam + Sayı',30,500), node(5,'process','Sayı = Sayı + 1',30,655), node(6,'output','Toplam yaz',450,500), node(7,'start','Bitir',450,655)],
     [(1,2,''),(2,3,''),(3,4,'Evet'),(4,5,''),(5,3,''),(3,6,'Hayır'),(6,7,'')], '1, 2 ve 3 toplanır: 1 + 2 + 3 = 6.'),
    ('orta', 'Bu diyagramda kullanıcıdan kaç ayrı sayı alınmaktadır?', '2', 'sayi_degeri',
     [node(1,'start','Başla',220,25), node(2,'input','Kısa kenarı oku',220,180), node(3,'input','Uzun kenarı oku',220,335), node(4,'process','Alan = kısa * uzun',220,490), node(5,'output','Alan yaz',220,645), node(6,'start','Bitir',220,800)],
     [(1,2,''),(2,3,''),(3,4,''),(4,5,''),(5,6,'')], 'Kısa kenar ve uzun kenar olmak üzere iki sayı girilir.'),
]


def register_example(number, level, text, answer, norm, nodes, edges, solution):
    def make_question():
        return {'type':'short','text':text,'answer':answer,'solution':solution,
                'norm':norm,'diagram':diagram(nodes,edges)}
    make_question.__name__ = f'diyagram_okuma_{number:02d}'
    make_question.difficulty = level
    unit.question('Akış diyagramı okuma · 72–74')(make_question)


for number, example in enumerate(EXAMPLES, 1):
    register_example(number, *example)


@unit.question('Akış diyagramı tamamlama · 75–77')
def bos_islem_toplama():
    return {'type': 'short',
            'text': 'İki sayının toplamını hesaplamak için boş işlem şekline yazılması gereken ifadeyi tamamla.',
            'answer': 'Toplam = A + B', 'accept': ['A+B', 'B+A', 'Toplam=B+A', 'A+B=Toplam', 'B+A=Toplam'],
            'norm': 'ifade', 'solution': 'İşlem adımında A ve B toplanarak sonuç Toplam değişkenine aktarılır.',
            'diagram_blank_node': '3',
            'diagram': diagram([node(1,'start','Başla',220,25), node(2,'input','A ve B oku',220,180),
                                node(3,'process','',220,335), node(4,'output','Toplam yaz',220,490),
                                node(5,'start','Bitir',220,645)],
                               [(1,2,''),(2,3,''),(3,4,''),(4,5,'')])}


bos_islem_toplama.difficulty = 'orta'
