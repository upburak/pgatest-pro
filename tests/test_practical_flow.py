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
