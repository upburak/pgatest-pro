/* PGA Test Pro - öğretmen paneli */
'use strict';
(function () {
  const P = window.PyTest;
  const { esc, fmtAnswer, levelBadge } = P;
  const $ = (id) => document.getElementById(id);
  const KEY = 'pga_ogretmen_sifre';
  const SESSION_KEY = 'pga_ogretmen_sinav';
  const POLL_MS = 3000;

  let pw = '';
  let poll = null;
  let rows = [];
  let settings = null;
  let settingsSaved = false;
  let detailId = null;
  let sessionList = [];   // /api/sessions
  let current = null;     // seçili sınavın numarası; null = sınav listesi
  let countSave = Promise.resolve();
  let countSaveError = null;

  const mmss = (sec) => String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
  const titleLabel = (t) => (t ? t : 'Başlıksız sınav');
  const sessionById = (id) => sessionList.find((s) => s.id === id);

  function remember() {
    try {
      if (current === null) sessionStorage.removeItem(SESSION_KEY);
      else sessionStorage.setItem(SESSION_KEY, String(current));
    } catch (e) { /* yok say */ }
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({}, opts.headers || {}, { 'X-Ogretmen-Sifre': pw });
    const r = await fetch(path, Object.assign({}, opts, { headers }));
    if (r.status === 401) { logout('Şifre hatalı.'); throw new Error('Şifre hatalı'); }
    if (!r.ok) {
      let msg = 'Sunucu hatası (' + r.status + ')';
      try { const d = await r.json(); if (d.error) msg = d.error; } catch (e) { /* JSON değil */ }
      throw new Error(msg);
    }
    return r;
  }

  // ---------- giriş / çıkış ----------
  async function login(ev) {
    if (ev) ev.preventDefault();
    const typed = $('pw').value.trim();
    if (typed) pw = typed;
    $('login-err').textContent = '';
    if (!pw) { $('login-err').textContent = 'Şifreyi gir.'; return; }
    try {
      const info = await (await api('/api/info')).json();
      try { sessionStorage.setItem(KEY, pw); } catch (e) { /* yok say */ }
      $('pw').value = '';
      $('login-stage').classList.add('hidden');
      $('panel').classList.remove('hidden');
      $('top-tools').classList.remove('hidden');
      $('url').textContent = $('url').href = info.url;
      $('practice-url').textContent = $('practice-url').href = info.url + '/pratik';
      settingsSaved = false;
      $('qr').src = '/api/qr.svg';
      buildSettingsForm(info);
      applySettings(info.settings);
      loadCustom();
      $('btn-shutdown').classList.toggle('hidden', !info.desktop);
      $('teacher-key').textContent = '••••••';
      $('btn-show-key').textContent = 'Göster';
      try { const saved = sessionStorage.getItem(SESSION_KEY); current = saved ? Number(saved) : null; } catch (e) { current = null; }
      showLevel();
      startPolling();
    } catch (e) {
      if (e.message !== 'Şifre hatalı') $('login-err').textContent = 'Giriş başarısız: ' + e.message;
    }
  }

  function logout(message) {
    stopPolling();
    pw = '';
    try { sessionStorage.removeItem(KEY); } catch (e) { /* yok say */ }
    $('panel').classList.add('hidden');
    $('top-tools').classList.add('hidden');
    closeDetail();
    $('login-stage').classList.remove('hidden');
    $('login-err').textContent = typeof message === 'string' ? message : '';
  }

  function startPolling() { stopPolling(); refresh(); poll = setInterval(refresh, POLL_MS); }
  function stopPolling() { clearInterval(poll); poll = null; }

  // ---------- ayarlar ----------
  function buildSettingsForm(info) {
    $('set-count').innerHTML = info.count_choices.map((c) => `<option value="${c}">${c} soru</option>`).join('');
    $('set-units').innerHTML = info.units.map((u) => {
      const topics = Object.entries(u.quiz_topics || {});
      // Konu listesi: işareti kaldırılan konudan sınavda soru gelmez.
      const box = topics.length > 1 ? `
        <details class="unit-topics">
          <summary data-topic-summary></summary>
          ${topics.map(([t, n]) => `<label class="check"><input type="checkbox" data-topic="${esc(t)}" checked>
            <span>${esc(t)} <span class="muted small">(${n} soru)</span></span></label>`).join('')}
        </details>` : '';
      return `<div class="unit-pick">
        <label class="unit-check" title="${esc(u.description)}">
          <input type="checkbox" data-unit value="${esc(u.id)}">
          <span><b>${u.order}. ${esc(u.title)}</b> ${levelBadge(u.level)}
          <span class="muted small">${u.templates} soru şablonu, ${u.topics.length} konu</span></span>
        </label>${box}
      </div>`;
    }).join('');
  }

  function updateTopicSummaries() {
    $('set-units').querySelectorAll('.unit-topics').forEach((d) => {
      const all = d.querySelectorAll('input[data-topic]');
      const on = d.querySelectorAll('input[data-topic]:checked').length;
      d.querySelector('[data-topic-summary]').textContent =
        on === all.length ? `Konuları seç (tüm ${all.length} konu)` : `Konuları seç (${on} / ${all.length} konu seçili)`;
    });
  }

  function applySettings(s) {
    settings = s;
    $('set-title').value = s.title;
    $('set-count').value = String(s.question_count);
    $('set-difficulty').value = s.difficulty;
    $('set-duration').value = s.duration_min;
    $('set-solutions').checked = s.show_solutions;
    $('set-retake').checked = s.allow_retake;
    $('set-practice').checked = s.practice_open;
    $('set-practical').checked = s.include_practical;
    $('set-algorithm-count').value = String(s.algorithm_count);
    $('set-diagram-count').value = String(s.diagram_count);
    togglePracticalCounts();
    $('set-units').querySelectorAll('input[data-unit]').forEach((i) => { i.checked = s.units.includes(i.value); });
    $('set-units').querySelectorAll('input[data-topic]').forEach((i) => {
      i.checked = !(s.excluded_topics || []).includes(i.dataset.topic);
    });
    updateTopicSummaries();
    applyOpenState(s);
  }

  function togglePracticalCounts() {
    const disabled = !$('set-practical').checked;
    $('set-algorithm-count').disabled = disabled;
    $('set-diagram-count').disabled = disabled;
  }

  function applyOpenState(s) {
    $('open-state').className = 'badge ' + (s.exam_open ? 'b-ok' : 'b-no');
    $('open-state').textContent = s.exam_open ? 'Sınav açık' : 'Sınav kapalı';
    $('btn-toggle-open').textContent = s.exam_open ? 'Yeni girişleri kapat' : 'Sınavı aç';
    updateStartButton();
  }

  // "Sınavı başlat" yalnızca ayarlar kaydedildikten sonra ve form değişmediyse açılır.
  function updateStartButton() {
    const b = $('btn-start-exam');
    b.disabled = !settingsSaved || !settings || settings.exam_open;
    b.textContent = settings && settings.exam_open ? 'Sınav açık' : 'Sınavı başlat';
    b.title = !settingsSaved ? 'Önce ayarları kaydedin' : '';
  }

  function settingsChanged() {
    settingsSaved = false;
    updateStartButton();
  }

  async function startExam() {
    await countSave;
    if (!settingsSaved) return;
    try {
      const r = await api('/api/settings', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam_open: true }),
      });
      settings = await r.json();
      applyOpenState(settings);
      $('settings-msg').textContent = '✓ Sınav başladı, öğrenciler girebilir';
    } catch (e) { $('settings-msg').textContent = '✘ ' + e.message; }
  }

  async function putSettings(body) {
    const r = await api('/api/settings', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    applySettings(await r.json());
  }

  function formSettings() {
    return {
      title: $('set-title').value,
      question_count: parseInt($('set-count').value, 10),
      difficulty: $('set-difficulty').value,
      duration_min: parseInt($('set-duration').value, 10),
      units: [...$('set-units').querySelectorAll('input[data-unit]:checked')].map((i) => i.value),
      excluded_topics: [...$('set-units').querySelectorAll('input[data-topic]:not(:checked)')].map((i) => i.dataset.topic),
      show_solutions: $('set-solutions').checked,
      allow_retake: $('set-retake').checked,
      practice_open: $('set-practice').checked,
      include_practical: $('set-practical').checked,
      algorithm_count: Number($('set-algorithm-count').value),
      diagram_count: Number($('set-diagram-count').value),
    };
  }

  async function saveSettings(ev) {
    ev.preventDefault();
    const msg = $('settings-msg');
    await countSave;
    const values = formSettings();
    if (!values.units.length) { msg.textContent = '✘ En az bir ünite seç.'; return; }
    try {
      await putSettings(values);
      countSaveError = null;
      settingsSaved = true;
      updateStartButton();
      msg.textContent = '✓ Kaydedildi';
    } catch (e) {
      msg.textContent = '✘ ' + e.message;
    }
  }

  function saveQuestionCount() {
    const count = parseInt($('set-count').value, 10);
    const msg = $('settings-msg');
    msg.textContent = 'Soru sayısı kaydediliyor…';
    countSave = countSave.then(async () => {
      try {
        const r = await api('/api/settings', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question_count: count }),
        });
        settings = await r.json();
        countSaveError = null;
        applyOpenState(settings);
        if (Number($('set-count').value) === count) msg.textContent = '✓ Soru sayısı kaydedildi';
      } catch (e) {
        countSaveError = e.message;
        if (Number($('set-count').value) === count) $('set-count').value = String(settings.question_count);
        msg.textContent = '✘ Soru sayısı kaydedilemedi: ' + e.message;
      }
    });
  }

  async function toggleOpen() {
    await countSave;
    try {
      if (!settings.exam_open) {
        if (countSaveError) throw new Error('Soru sayısı kaydedilemedi. Önce ayarları yeniden kaydedin.');
        const values = formSettings();
        if (!values.units.length) throw new Error('En az bir ünite seç.');
        await putSettings({ ...values, exam_open: true });
        $('settings-msg').textContent = '✓ Ayarlar kaydedildi, sınav açıldı';
      } else {
        const r = await api('/api/settings', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ exam_open: false }),
        });
        settings = await r.json();
        applyOpenState(settings);
      }
    } catch (e) { $('settings-msg').textContent = '✘ ' + e.message; }
  }

  // ---------- sınavlar ve sonuçlar ----------
  async function refresh() {
    try {
      sessionList = (await (await api('/api/sessions')).json()).sessions;
      if (current !== null && !sessionById(current)) { current = null; remember(); showLevel(); }
      renderSessions();
      const live = sessionList.reduce((n, x) => n + x.live, 0);
      $('live-note').textContent = `${sessionList.length} sınav · ${live} öğrenci şu an sınavda · 3 saniyede bir yenilenir`;
      if (current !== null) {
        const data = await (await api('/api/results?oturum=' + current)).json();
        rows = data.rows;
        const sess = sessionById(current);
        $('session-name').textContent = titleLabel(sess.title);
        $('ov-title').textContent = titleLabel(sess.title);
        $('ov-meta').textContent = `${sess.opened}${sess.open ? ' · şu an açık' : ''} · ${sess.students} öğrenci`;
        const s = data.summary;
        $('s-done').textContent = s.done;
        $('s-live').textContent = s.live;
        $('s-avg').textContent = s.average === null ? '—' : s.average.toFixed(1);
        $('s-pass').textContent = s.pass_rate === null ? '—' : '%' + s.pass_rate;
        renderTable();
        renderTopics(data.topics);
      }
      $('net-err').textContent = '';
    } catch (e) {
      if (pw) $('net-err').textContent = 'Bağlantı sorunu: ' + e.message;
    }
  }

  /** Sol liste ve orta alan: sınav seçili değilse sınav listesi, seçiliyse öğrenciler. */
  function showLevel() {
    const inSession = current !== null;
    $('sessions-view').classList.toggle('hidden', inSession);
    $('students-view').classList.toggle('hidden', !inSession);
    $('pick').classList.toggle('hidden', inSession || detailId !== null);
    $('overview').classList.toggle('hidden', !inSession || detailId !== null);
  }

  function renderSessions() {
    const box = $('session-list');
    if (!sessionList.length) {
      box.innerHTML = '<p class="files-empty">Henüz sınav yok. İlk öğrenci girdiğinde sınav burada görünür.</p>';
      return;
    }
    box.innerHTML = sessionList.map((x) => {
      const parts = [x.opened, `${x.students} öğrenci`];
      if (x.average !== null) parts.push(`ort. ${x.average.toFixed(1)}`);
      if (x.live) parts.push(`${x.live} sınavda`);
      return `<div class="session-row">
        <button type="button" class="student" data-id="${x.id}">
          <span class="student-name">${esc(titleLabel(x.title))}</span>
          ${x.open ? '<span class="badge b-ok">Açık</span>' : '<span></span>'}
          <span class="student-sub">${esc(parts.join(' · '))}</span>
        </button>
        <button type="button" class="row-del" data-del="${x.id}" aria-label="${esc(titleLabel(x.title))} (${esc(x.opened)}) sınavını sil" title="Bu sınavı sil">✕</button>
      </div>`;
    }).join('');
    box.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => openSession(Number(b.dataset.id))));
    box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => deleteSession(Number(b.dataset.del))));
  }

  function openSession(id) {
    current = id;
    remember();
    rows = [];
    $('tiles').innerHTML = '';
    $('search').value = '';
    closeDetail();
    refresh();
  }

  function backToSessions() {
    current = null;
    remember();
    closeDetail();
    refresh();
    const first = $('session-list').querySelector('button');
    if (first) first.focus();
  }

  async function deleteSession(id) {
    const x = sessionById(id);
    if (!x) return;
    if (!confirm(`"${titleLabel(x.title)}" (${x.opened}) ve ${x.students} öğrencinin sonuçları kalıcı olarak silinecek. Emin misin?`)) return;
    try {
      await api('/api/sessions/' + id, { method: 'DELETE' });
      if (current === id) backToSessions(); else refresh();
    } catch (e) { alert('Silinemedi: ' + e.message); }
  }

  function renderTable() {
    const box = $('tiles');
    const q = $('search').value.trim().toLocaleLowerCase('tr');
    const list = q ? rows.filter((r) => (r.name + ' ' + r.no).toLocaleLowerCase('tr').includes(q)) : rows;
    if (!list.length) {
      box.innerHTML = `<p class="files-empty">${rows.length ? 'Aramaya uyan öğrenci yok.' : 'Bu sınavda öğrenci kaydı kalmadı.'}</p>`;
      return;
    }
    const live = list.filter((r) => r.status === 'sinavda');
    const done = list.filter((r) => r.status !== 'sinavda');
    const sub = (r) => [`No ${esc(r.no)}`, r.attempt > 1 ? `Deneme #${r.attempt}` : '']
      .filter(Boolean).join(' · ');
    let html = '';
    if (live.length) {
      html += `<p class="group-label">Sınavda (${live.length})</p>` + live.map((r) => {
        const pct = r.total ? Math.round(r.answered * 100 / r.total) : 0;
        return `<div class="student"><span class="student-name">${esc(r.name)}</span>
          <span class="muted small">${mmss(r.remaining)}</span>
          <span class="student-meter" role="img" aria-label="${r.answered} / ${r.total} soru cevaplandı"><span data-w="${pct}"></span></span>
          <span class="student-sub">${r.answered} / ${r.total} cevaplandı · ${sub(r)}</span></div>`;
      }).join('');
    }
    if (done.length) {
      html += `<p class="group-label">Bitirdi (${done.length})</p>` + done.map((r) => `
        <button type="button" class="student${r.id === detailId ? ' current' : ''}" data-id="${esc(r.id)}">
          <span class="student-name">${esc(r.name)}</span>
          <span class="student-score${r.score !== null && r.score < 50 ? ' low' : ''}">${r.score === null ? 'İnceleme bekliyor' : '%' + r.score}</span>
          <span class="student-sub">${r.correct} D · ${r.wrong} Y${r.auto ? ' · otomatik' : ''} · ${sub(r)}</span>
        </button>`).join('');
    }
    box.innerHTML = html;
    box.querySelectorAll('[data-w]').forEach((el) => { el.style.width = el.dataset.w + '%'; });
    box.querySelectorAll('button.student').forEach((b) => b.addEventListener('click', () => detail(b.dataset.id)));
  }

  function renderTopics(topics) {
    const box = $('topics');
    box.innerHTML = '';
    if (!topics.length) {
      box.innerHTML = '<p class="muted">Henüz tamamlanan sınav yok.</p>';
      return;
    }
    topics.forEach((t) => {
      const row = document.createElement('div');
      row.className = 'topic-row';
      const name = document.createElement('span');
      name.innerHTML = `${esc(t.topic)}<span class="muted small block">${esc(t.unit)}</span>`;
      const bar = document.createElement('div');
      bar.className = 'meter ' + (t.rate < 50 ? 'low' : t.rate < 75 ? 'mid' : '');
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', `%${t.rate} doğru`);
      const fill = document.createElement('span');
      fill.style.width = t.rate + '%';
      bar.appendChild(fill);
      const val = document.createElement('span');
      val.className = 'muted';
      val.textContent = `%${t.rate} (${t.correct}/${t.total})`;
      row.append(name, bar, val);
      if (t.common_wrong) {
        const cw = document.createElement('div');
        cw.className = 'common-wrong';
        cw.innerHTML = `En sık yanlış: %${t.common_wrong.share} <span class="ans">"${esc(t.common_wrong.answer)}"</span> cevabını verdi.`
          + (t.common_wrong.why ? P.whyNote(t.common_wrong.why) : '');
        row.appendChild(cw);
      }
      box.appendChild(row);
    });
  }

  async function detail(id) {
    try {
      const d = await (await api('/api/results/' + encodeURIComponent(id))).json();
      detailId = d.id;
      $('m-title').textContent = `${d.name} (${d.no}), ${d.score === null ? 'İnceleme bekleniyor' : d.correct + '/' + d.details.length + ' · %' + d.score + ' başarı'}${d.auto ? ', otomatik gönderildi' : ''}`;
      $('tab-detail-name').textContent = `ogrenci_${d.no}.txt`;
      $('m-body').innerHTML = `<p class="muted">${d.title ? esc(d.title) + '. ' : ''}Başlama ${esc(d.started)}, bitiş ${esc(d.submitted)}. ${d.correct} doğru, ${d.wrong} yanlış ya da boş.</p>` +
        d.details.map((q, i) => `
        <div class="sol ${q.correct === null ? 'pending' : q.correct ? 'ok' : 'no'}">
          <div class="sol-head"><span>Soru ${i + 1}: ${esc(q.topic)} <span class="muted small">${esc(q.unit)}</span></span><span class="mark">${q.correct === null ? 'İnceleme bekliyor' : q.correct ? 'Doğru' : 'Yanlış'}</span></div>
          <div class="sol-text">${P.formatQuestion(q.text)}</div>
        ${q.diagram && q.type !== 'diagram' ? `<div data-prompt-diagram="${q.id}"></div>` : ''}
          <label class="field">Öğretmen notu <textarea maxlength="500" data-review-note="${q.id}">${esc(q.teacher_note || '')}</textarea></label>
          ${q.correct !== null ? `<button type="button" class="btn sm" data-review="${q.id}" data-value="${q.correct}">Notu kaydet</button>` : ''}
          <button type="button" class="btn sm" data-review="${q.id}" data-value="${!q.correct}"> ${q.correct ? "Yanlış olarak işaretle" : "Doğru olarak işaretle"}</button>
          ${q.correct === null ? `<button type="button" class="btn sm" data-review="${q.id}" data-value="false">Yanlış olarak işaretle</button>` : ''}
          ${q.code ? `<pre class="snippet"><code class="codeview">${P.highlight(q.code)}</code></pre>` : ''}
          <div class="sol-meta"><b>Öğrenci:</b> <span class="ans">${q.type === "diagram" && q.user_answer ? 'Diyagram aşağıda gösterilir' : esc(q.user_answer ? fmtAnswer(q.type, q.user_answer) : 'Boş')}</span></div>
          ${q.type === "diagram" && q.user_answer ? `<div data-diagram="${q.id}"></div>` : ''}
          ${hasAutoTest(q) ? `<div class="autotest" data-autotest="${q.id}"></div>` : ''}
          ${!q.correct && q.why ? P.whyNote(q.why) : ''}
          ${!q.correct ? `<div class="sol-meta"><b>${q.type === 'algorithm' || q.type === 'diagram' ? 'Örnek yanıt / değerlendirme ölçütü:' : 'Doğru:'}</b> <span class="ans green-t">${esc(fmtAnswer(q.type, q.answer))}</span></div>` : ''}
          ${q.note ? `<div class="muted">${esc(q.note)}</div>` : ''}
          ${q.has_trace ? `<div class="row trace-row"><button type="button" class="btn sm${q.correct ? ' subtle' : ''}" data-trace="${q.id}">Kodu adım adım izle</button></div>
          <div class="trace-box hidden" data-trace-box="${q.id}"></div>` : ''}
        </div>`).join('');
      const examId = d.id;
      d.details.filter(q => q.diagram && q.type !== 'diagram').forEach(q => {
        const host = $('m-body').querySelector('[data-prompt-diagram="' + q.id + '"]');
        window.PGADiagram.renderReadOnly(host, '', q.diagram);
      });
      d.details.filter(q => q.type === 'diagram' && q.user_answer).forEach(q => {
        const host = $('m-body').querySelector('[data-diagram="' + q.id + '"]');
        window.PGADiagram.renderAnswer(host, q.user_answer);
      });
      d.details.filter(hasAutoTest).forEach(q => {
        const host = $('m-body').querySelector('[data-autotest="' + q.id + '"]');
        if (host) runAutoTest(host, q);
      });
      $('m-body').querySelectorAll('[data-review]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api('/api/results/' + encodeURIComponent(examId) + '/review/' + btn.dataset.review, {
              method: 'PUT', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({correct: btn.dataset.value === 'true', note: $('m-body').querySelector(`[data-review-note="${btn.dataset.review}"]`).value}),
            });
            await detail(examId);
          } catch (e) { $('net-err').textContent = 'Değerlendirme kaydedilemedi: ' + e.message; }
        });
      });
      $('m-body').querySelectorAll('[data-trace]').forEach((btn) => {
        const box = $('m-body').querySelector(`[data-trace-box="${btn.dataset.trace}"]`);
        P.traceToggle(btn, box, async () => {
          try {
            const r = await api(`/api/results/${encodeURIComponent(examId)}/trace/${btn.dataset.trace}`);
            return { ok: true, status: r.status, data: await r.json() };
          } catch (e) {
            return { ok: false, status: 0, data: { error: e.message } };
          }
        });
      });
      $('overview').classList.add('hidden');
      $('pick').classList.add('hidden');
      $('detail').classList.remove('hidden');
      $('detail').scrollTop = 0;
      $('tab-detail').classList.remove('hidden');
      $('tab-detail').classList.add('active');
      $('tab-overview').classList.remove('active');
      renderTable();
    } catch (e) {
      $('net-err').textContent = 'Ayrıntı alınamadı: ' + e.message;
    }
  }

  function closeDetail() {
    detailId = null;
    $('detail').classList.add('hidden');
    $('tab-detail').classList.add('hidden');
    $('tab-detail').classList.remove('active');
    $('tab-overview').classList.add('active');
    showLevel();
    if (current !== null) renderTable();
  }

  async function deleteOne() {
    if (!detailId || !confirm('Bu öğrencinin sınav kaydı kalıcı olarak silinecek. Emin misin?')) return;
    try {
      await api('/api/results/' + encodeURIComponent(detailId), { method: 'DELETE' });
      closeDetail();
      refresh();
    } catch (e) { alert('Silinemedi: ' + e.message); }
  }

  async function downloadCSV(all) {
    try {
      const r = await api('/api/results.csv' + (all || current === null ? '' : '?oturum=' + current));
      const blob = await r.blob();
      const name = (r.headers.get('Content-Disposition') || '').split('filename=')[1] || 'sonuclar.csv';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) { alert('İndirilemedi: ' + e.message); }
  }

  async function clearAll() {
    const students = sessionList.reduce((n, x) => n + x.students, 0);
    if (!confirm(`${sessionList.length} sınav ve ${students} öğrencinin TÜM kayıtları kalıcı olarak silinecek. Emin misin?`)) return;
    if (!confirm("Bu işlem geri alınamaz. Önce \"Tümünü Excel'e al\" ile yedek aldın mı? Silmeye devam?")) return;
    try { await api('/api/results', { method: 'DELETE' }); backToSessions(); }
    catch (e) { alert('Silinemedi: ' + e.message); }
  }

  // ---------- kendi soruların ----------
  const KIND_LABEL = { algorithm: 'Algoritma yazma', diagram: 'Akış diyagramı' };

  async function loadCustom() {
    if (!$('cq-tests-list').children.length) addTestRow();
    try {
      const list = await (await api('/api/custom-questions')).json();
      $('custom-list').innerHTML = list.length
        ? list.map((q) => `<li class="custom-item">
            <div><b>${esc(KIND_LABEL[q.kind])}</b> · ${esc(q.topic)} · ${q.tests.length} test
            <p class="muted small">${esc(q.text)}</p></div>
            <button type="button" class="btn sm danger" data-custom-del="${q.id}">Sil</button></li>`).join('')
        : '<li class="muted small">Henüz soru eklemediniz.</li>';
    } catch (e) {
      $('custom-msg').textContent = 'Sorular yüklenemedi: ' + e.message;
    }
  }

  function testRow() {
    const row = document.createElement('div');
    row.className = 'test-row';
    row.innerHTML = `
      <label class="field">Girdi 1 <input type="text" data-girdi maxlength="40"></label>
      <label class="field">Girdi 2 <input type="text" data-girdi maxlength="40"></label>
      <label class="field">Girdi 3 <input type="text" data-girdi maxlength="40"></label>
      <label class="field">Beklenen çıktı <input type="text" data-beklenen maxlength="80"></label>
      <button type="button" class="btn sm subtle" data-test-del aria-label="Testi sil">Sil</button>`;
    return row;
  }

  function addTestRow() {
    if ($('cq-tests-list').children.length >= 20) { $('custom-msg').textContent = 'En fazla 20 test eklenebilir.'; return; }
    $('cq-tests-list').append(testRow());
  }

  function readTests() {
    return [...$('cq-tests-list').children].map((row) => ({
      girdiler: [...row.querySelectorAll('[data-girdi]')].map((i) => i.value.trim()).filter(Boolean),
      beklenen: row.querySelector('[data-beklenen]').value.trim(),
    }));
  }

  async function addCustom(ev) {
    ev.preventDefault();
    $('custom-msg').textContent = '';
    const body = {
      kind: $('cq-kind').value, topic: $('cq-topic').value, text: $('cq-text').value,
      answer: $('cq-answer').value, tests: readTests(),
    };
    try {
      await api('/api/custom-questions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      $('custom-form').reset();
      $('cq-tests-list').innerHTML = '';
      addTestRow();
      $('custom-msg').textContent = 'Soru eklendi.';
      loadCustom();
    } catch (e) {
      if (e.message !== 'Şifre hatalı') $('custom-msg').textContent = e.message;
    }
  }

  async function deleteCustom(id) {
    if (!confirm('Bu soru silinsin mi?')) return;
    try {
      await api('/api/custom-questions/' + id, { method: 'DELETE' });
      loadCustom();
    } catch (e) {
      if (e.message !== 'Şifre hatalı') $('custom-msg').textContent = e.message;
    }
  }

  // ---------- olaylar ----------
  $('custom-form').addEventListener('submit', addCustom);
  $('cq-add-test').addEventListener('click', addTestRow);
  $('cq-tests-list').addEventListener('click', (ev) => {
    const del = ev.target.closest('[data-test-del]');
    if (del) del.closest('.test-row').remove();
  });
  $('custom-list').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-custom-del]');
    if (btn) deleteCustom(btn.dataset.customDel);
  });
  $('login').addEventListener('submit', login);
  $('btn-logout').addEventListener('click', () => logout(''));
  $('settings-form').addEventListener('submit', saveSettings);
  $('set-count').addEventListener('change', saveQuestionCount);
  $('set-practical').addEventListener('change', togglePracticalCounts);
  $('btn-toggle-open').addEventListener('click', toggleOpen);
  $('btn-start-exam').addEventListener('click', startExam);
  $('settings-form').addEventListener('input', settingsChanged);
  $('settings-form').addEventListener('change', settingsChanged);
  $('set-units').addEventListener('change', updateTopicSummaries);
  $('search').addEventListener('input', renderTable);
  $('btn-csv').addEventListener('click', () => downloadCSV(false));
  $('btn-csv-all').addEventListener('click', () => downloadCSV(true));
  $('btn-clear').addEventListener('click', clearAll);
  $('btn-back').addEventListener('click', backToSessions);
  $('btn-delete-session').addEventListener('click', () => { if (current !== null) deleteSession(current); });
  $('m-close').addEventListener('click', closeDetail);
  $('tab-overview').addEventListener('click', closeDetail);
  $('m-delete').addEventListener('click', deleteOne);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.target.tagName === 'INPUT') return;
    if (detailId) closeDetail(); else if (current !== null) backToSessions();
  });
  document.addEventListener('visibilitychange', () => {
    if (!pw || $('panel').classList.contains('hidden')) return;
    if (document.hidden) stopPolling(); else startPolling();
  });

  // Şifre gizli tutulur (panel tahtaya yansıtılabilir); istenince gösterilir.
  $('btn-show-key').addEventListener('click', () => {
    const shown = $('teacher-key').textContent !== '••••••';
    $('teacher-key').textContent = shown ? '••••••' : pw;
    $('btn-show-key').textContent = shown ? 'Göster' : 'Gizle';
  });

  // Masaüstü modu: sunucuyu panelden kapat (terminal penceresi yok).
  $('btn-shutdown').addEventListener('click', async () => {
    if (!confirm('Sunucu kapatılsın mı? Sınavdaki öğrenciler cevap gönderemez.')) return;
    try {
      await api('/api/kapat', { method: 'POST' });
    } catch (e) {
      if (e.message !== 'Şifre hatalı') alert('Sunucu kapatılamadı: ' + e.message);
      return;
    }
    stopPolling();
    try { sessionStorage.removeItem(KEY); } catch (e) { /* yok say */ }
    ['panel', 'top-tools', 'login-stage'].forEach((id) => $(id).classList.add('hidden'));
    $('stopped-stage').classList.remove('hidden');
  });

  // "PGA Test Pro" başlatıcısı şifreyi adres parçasında (#sifre=...) verir; okunur ve adresten silinir.
  const fromLauncher = /^#sifre=(.+)$/.exec(location.hash);
  if (fromLauncher) {
    history.replaceState(null, '', location.pathname + location.search);
    pw = decodeURIComponent(fromLauncher[1]);
    login();
  } else {
    try {
      const saved = sessionStorage.getItem(KEY);
      if (saved) { pw = saved; login(); }
    } catch (e) { /* yok say */ }
  }
/* Otomatik test: öğrenci cevabı gizli bir Atölye aracında çalışır. Sonuç öğretmene bilgi amaçlıdır; not öğretmen onayıyla verilir. */
function hasAutoTest(q) {
  return (q.type === 'algorithm' || q.type === 'diagram') && !!q.user_answer && Array.isArray(q.tests) && q.tests.length > 0;
}
const autoTests = new Map();
window.addEventListener('message', e => {
  if (!e.data || e.data.kind !== 'pga-sonuc') return;
  for (const [frame, done] of autoTests) {
    if (e.source === frame.contentWindow) { autoTests.delete(frame); done(e.data.sonuc || []); return; }
  }
});
function runAutoTest(host, q) {
  host.innerHTML = '<p class="muted small">Otomatik test çalışıyor…</p>';
  const frame = document.createElement('iframe');
  frame.className = 'hidden';
  frame.title = 'Otomatik test';
  frame.src = q.type === 'algorithm' ? '/static/atolye/algoritma.html' : '/static/atolye/akis.html';
  frame.addEventListener('load', () => {
    frame.contentWindow.postMessage({ kind: 'pga-yukle', value: q.user_answer }, location.origin);
    frame.contentWindow.postMessage({ kind: 'pga-test', tests: q.tests }, location.origin);
  });
  document.body.append(frame);
  autoTests.set(frame, sonuc => {
    frame.remove();
    const gecen = sonuc.filter(s => s.gecti).length;
    const satirlar = sonuc.map((s, i) => `<li class="${s.gecti ? 'okk' : 'bad'}">Test ${i + 1}: ${s.gecti ? 'geçti' : 'kaldı'}${s.ayrinti ? ' — ' + esc(s.ayrinti) : ''}</li>`).join('');
    host.innerHTML = `<div class="sol-meta"><b>Otomatik test:</b> ${gecen} / ${sonuc.length} geçti <span class="muted small">(bilgi amaçlı, not değildir)</span></div><ul class="autotest-list">${satirlar}</ul>`;
  });
}

})();

