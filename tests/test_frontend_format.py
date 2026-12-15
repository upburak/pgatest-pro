"""Ön yüzdeki cevap biçimlendirme: Node.js ile common.js içindeki fonksiyonlar çalıştırılır."""
import shutil
import subprocess

import pytest


def run_node(script):
    node = shutil.which("node")
    if not node:
        pytest.skip("JavaScript denetimi için Node.js yok")
    subprocess.run([node, "-e", script], check=True)


def test_algorithm_answer_is_shown_as_written():
    # Öğrencinin Atölye kodu "1. Adım:" önekleriyle bozulmamalı; numaralı örnek cevaplar da aynen kalmalı.
    run_node(r"""
const fs = require('fs'), vm = require('vm');
const ctx = {window: {}};
vm.runInNewContext(fs.readFileSync('pytest_pro/static/js/common.js', 'utf8'), ctx);
const f = ctx.window.PyTest.fmtAnswer;
const code = 'BASLA\nOKU a\nYAZ a\nBITIR';
if (f('algorithm', code) !== code) process.exit(1);
const steps = '1. Adım: Başla.\n2. Adım: Bitir.';
if (f('algorithm', steps) !== steps) process.exit(2);
""")
