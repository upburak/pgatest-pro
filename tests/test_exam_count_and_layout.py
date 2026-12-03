from conftest import TEACHER


def test_question_count_for_new_student_and_existing_attempt(client):
    old = client.post('/api/start', json={'name': 'Ayşe', 'no': '1'}).get_json()
    assert len(old['questions']) == 10
    assert client.put('/api/settings', json={'question_count': 20}, headers=TEACHER).status_code == 200
    resumed = client.post('/api/start', json={'name': 'Ayşe', 'no': '1'}).get_json()
    assert resumed['exam_id'] == old['exam_id'] and len(resumed['questions']) == 10
    new = client.post('/api/start', json={'name': 'Deniz', 'no': '2'}).get_json()
    assert len(new['questions']) == 20
    assert client.get('/api/status').get_json()['question_count'] == 20
