"""Şekilleriyle birlikte sunulan akış diyagramı yorumlama soruları."""
from ..registry import UNITS

unit = UNITS['algoritma']


def diagram(*steps):
    nodes = []
    edges = []
    for index, (kind, text) in enumerate(steps):
        node_id = str(index + 1)
        nodes.append({'id': node_id, 'type': kind, 'text': text, 'x': 180, 'y': 20 + 105 * index})
        if index:
            edges.append({'from': str(index), 'to': node_id, 'label': ''})
    return {'nodes': nodes, 'edges': edges}


EXAMPLES = [
    ('orta', 'Diyagramın ekrana yazdığı sayı kaçtır?', '7',
     [('start', 'Başla'), ('process', 'X = 4'), ('process', 'X = X + 3'),
      ('input', 'X yaz'), ('start', 'Bitir')], 'Önce 4 değerine 3 eklenir.'),
    ('orta', 'Diyagramın ekrana yazdığı sayı kaçtır?', '10',
     [('start', 'Başla'), ('process', 'X = 5'), ('process', 'X = X × 2'),
      ('input', 'X yaz'), ('start', 'Bitir')], '5 ikiyle çarpılır.'),
    ('orta', 'Diyagramın ekrana yazdığı sayı kaçtır?', '2',
     [('start', 'Başla'), ('process', 'X = 9'), ('process', 'X = X − 7'),
      ('input', 'X yaz'), ('start', 'Bitir')], '9 değerinden 7 çıkarılır.'),
    ('zor', 'Diyagramın sonunda ekrana yazılan sayı kaçtır?', '9',
     [('start', 'Başla'), ('process', 'X = 2'), ('process', 'X = X + 1'),
      ('process', 'X = X × 3'), ('input', 'X yaz'), ('start', 'Bitir')],
     'Önce 2 bir artırılır, sonra sonuç 3 ile çarpılır.'),
    ('zor', 'Diyagramın sonunda ekrana yazılan sayı kaçtır?', '7',
     [('start', 'Başla'), ('process', 'A = 4'), ('process', 'B = A + 2'),
      ('process', 'B = B + 1'), ('input', 'B yaz'), ('start', 'Bitir')],
     'B önce 6, ardından 7 olur.'),
]


def register_example(number, level, text, answer, steps, solution):
    def make_question():
        return {'type': 'short', 'text': text, 'answer': answer, 'solution': solution,
                'norm': 'sayi_degeri', 'diagram': diagram(*steps)}
    make_question.__name__ = f'diyagram_okuma_{number:02d}'
    make_question.difficulty = level
    unit.question('Akış diyagramı okuma · 72–74')(make_question)


for number, example in enumerate(EXAMPLES, 1):
    register_example(number, *example)
