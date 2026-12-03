def test_teacher_reviews_answer(client, correct_answers):
    started = client.post('/api/start', json={'name': 'Ada', 'no': '99'}).get_json()
    exam_id = started['exam_id']
    client.post('/api/submit', json={'exam_id': exam_id, 'answers': correct_answers(exam_id)})
    path = f'/api/results/{exam_id}/review/1'
    assert client.put(path, json={'correct': False}).status_code == 401
    headers = {'X-Ogretmen-Sifre': '1234'}
    response = client.put(path, json={'correct': False}, headers=headers)
    assert response.status_code == 200
    assert response.get_json() == {'correct': 9, 'total': 10, 'rate': 90}
    data = client.get(f'/api/results/{exam_id}', headers=headers).get_json()
    assert data['score'] == 90 and data['details'][0]['correct'] is False
    assert client.put(path, json={'correct': 'yes'}, headers=headers).status_code == 400
