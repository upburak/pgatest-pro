import json
from conftest import TEACHER
from pytest_pro.questions import UNITS, generate_questions

def test_practical_selection_save_resume_and_review(client):
    r = client.put('/api/settings', json={'units': ['algoritma'], 'question_count': 5, 'include_practical': True}, headers=TEACHER)
    assert r.status_code == 200
    start = client.post('/api/start', json={'name': 'Ada', 'no': '123'}).get_json()
    assert {q['type'] for q in start['questions']} >= {'algorithm', 'diagram'}
    alg = next(q for q in start['questions'] if q['type'] == 'algorithm')
    diagram = next(q for q in start['questions'] if q['type'] == 'diagram')
    answer = json.dumps({'nodes':[{'id':'a','type':'start','text':'Başla','x':20,'y':30}], 'edges':[]})
    answers = {str(alg['id']): 'Başla\nSayıları oku\nTopla\nSonucu yaz\nBitir', str(diagram['id']): answer}
    exam = start['exam_id']
    assert client.post('/api/save', json={'exam_id':exam, 'answers':answers}).status_code == 200
    resumed = client.post('/api/resume', json={'exam_id':exam}).get_json()
    assert resumed['answers'] == answers
    result = client.post('/api/submit', json={'exam_id':exam, 'answers':answers}).get_json()
    assert result['pending'] == 2 and result['score'] is None
    assert client.get(f'/api/result/{exam}').get_json()['pending'] == 2
    r = client.put(f'/api/results/{exam}/review/{alg["id"]}', json={'correct':True}, headers=TEACHER)
    assert r.get_json()['rate'] is None
    r = client.put(f'/api/results/{exam}/review/{diagram["id"]}', json={'correct':True}, headers=TEACHER)
    assert r.get_json()['rate'] == 40
    d = client.get(f'/api/results/{exam}', headers=TEACHER).get_json()
    assert d['correct'] == 2 and d['score'] == 40
    assert client.get(f'/api/result/{exam}').get_json()['score'] == 40

def test_difficulty_selection(client):
    for level in ('basit', 'orta', 'zor'):
        generators = [g for g in UNITS['algoritma'].generators if getattr(g.func, 'difficulty', None) == level and not g.func.__module__.endswith('acik_uclu')]
        assert len(generators) >= 5
        questions = generate_questions(5, ['algoritma'], False, level)
        assert all(next(g for g in generators if g.name == q['gen']) for q in questions)

def test_difficulty_invalid_and_capacity(client):
    assert client.put('/api/settings', json={'difficulty':'imkansiz'}, headers=TEACHER).status_code == 400
    assert client.put('/api/settings', json={'difficulty':'zor', 'units':['bilisim'], 'question_count':30}, headers=TEACHER).status_code == 400


def test_choose_practical_counts_and_teacher_comment(client):
    settings = {'units': ['algoritma'], 'question_count': 5, 'include_practical': True,
                'algorithm_count': 2, 'diagram_count': 1, 'show_solutions': False}
    assert client.put('/api/settings', json=settings, headers=TEACHER).status_code == 200
    exam = client.post('/api/start', json={'name': 'Deniz', 'no': '33'}).get_json()
    assert sum(q['type'] == 'algorithm' for q in exam['questions']) == 2
    assert sum(q['type'] == 'diagram' for q in exam['questions']) == 1
    q = next(q for q in exam['questions'] if q['type'] == 'algorithm')
    client.post('/api/submit', json={'exam_id': exam['exam_id'], 'answers': {str(q['id']): 'Başla\nBitir'}})
    r = client.put(f'/api/results/{exam["exam_id"]}/review/{q["id"]}',
                   json={'correct': False, 'note': 'Toplama adımını da yaz.'}, headers=TEACHER)
    assert r.status_code == 200
    result = client.get(f'/api/result/{exam["exam_id"]}').get_json()
    detail = next(item for item in result['details'] if item['id'] == q['id'])
    assert detail['teacher_note'] == 'Toplama adımını da yaz.'
    assert client.put(f'/api/results/{exam["exam_id"]}/review/{q["id"]}',
                      json={'correct': True}, headers=TEACHER).status_code == 200
    updated = client.get(f'/api/result/{exam["exam_id"]}').get_json()
    assert next(item for item in updated['details'] if item['id'] == q['id'])['teacher_note'] == 'Toplama adımını da yaz.'
    assert 'answer' not in detail
    assert client.put(f'/api/results/{exam["exam_id"]}/review/{q["id"]}',
                      json={'correct': True, 'note': 'x' * 501}, headers=TEACHER).status_code == 400


def test_reject_practical_count_exceeding_available(client):
    r = client.put('/api/settings',
                   json={'units': ['algoritma'], 'question_count': 10, 'include_practical': True,
                         'algorithm_count': 29, 'diagram_count': 0}, headers=TEACHER)
    assert r.status_code == 400


def test_practical_counts_support_zero_and_mixed_levels(client):
    settings = {'units': ['algoritma'], 'question_count': 10, 'include_practical': True,
                'algorithm_count': 2, 'diagram_count': 0, 'difficulty': 'basit'}
    assert client.put('/api/settings', json=settings, headers=TEACHER).status_code == 200
    result = client.post('/api/start', json={'name': 'Öğrenci', 'no': '77'}).get_json()
    assert sum(q['type'] == 'algorithm' for q in result['questions']) == 2
    assert not any(q['type'] == 'diagram' for q in result['questions'])
    assert client.put('/api/settings', json={'algorithm_count': True}, headers=TEACHER).status_code == 400
    assert client.put('/api/settings', json={'algorithm_count': -1}, headers=TEACHER).status_code == 400
