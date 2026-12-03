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


def test_algorithm_steps_render_on_separate_lines():
    import shutil
    import subprocess
    import pytest

    node = shutil.which('node')
    if not node:
        pytest.skip('JavaScript denetimi için Node.js yok')
    script = r"""
const fs = require('fs');
const vm = require('vm');
const context = {window: {}};
vm.runInNewContext(fs.readFileSync('pytest_pro/static/js/common.js', 'utf8'), context);
const format = context.window.PyTest.formatQuestion;
const question = "1. Başla  2. X = 3  3. X, 5'ten büyükse 5. adıma git  4. Bitir. Çıktı nedir?";
const result = format(question);
if ((result.match(/<br>/g) || []).length !== 4 || !result.includes('5. adıma git')) process.exit(1);
if (format('2. Ünite  15. soruya bak') !== '2. Ünite  15. soruya bak') process.exit(2);
"""
    subprocess.run([node, '-e', script], check=True)
