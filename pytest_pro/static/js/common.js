/* PGA Test Pro - sayfalar arasında ortak yardımcılar (window.PyTest) */
'use strict';
window.PyTest = (function () {
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function formatQuestion(text) {
    const value = String(text ?? '');
    if (!/^\s*1\.\s*Başla\b/i.test(value)) return value;
    return value.replace(/ {2,}(?=\d+\.\s)/g, '<br>')
      .replace(/(Bitir\.)\s+(?=Çıktı)/i, '$1<br>');
  }

  const tfLabel = (v) => (v === 'True' ? 'Doğru' : v === 'False' ? 'Yanlış' : v);
  /**
   * Boşluk doldurma cevabı -> boşluk değerleri listesi. Cevap anahtarı [["range"], ["1"]] (her boşluğun ilk
   * kabul edilen cevabı alınır), öğrenci cevabı '["range","1"]' JSON metnidir. Okunamazsa null.
   */
  function fillValues(v) {
    if (Array.isArray(v)) return v.map((a) => String((Array.isArray(a) ? a[0] : a) ?? ''));
    try {
      const a = JSON.parse(v);
      if (Array.isArray(a)) return a.map((x) => String(x ?? ''));
    } catch (e) { /* düz metin */ }
    return null;
  }
  const fmtFill = (v) => {
    const vals = fillValues(v);
    if (!vals) return String(v ?? '');
    return vals.map((x, i) => `${i + 1}) ${x.trim() === '' ? '(boş)' : x}`).join(' ');
  };
  const fmtAnswer = (type, v) => {
    if (type === 'tf') return tfLabel(v);
    if (type === 'fill') return fmtFill(v);
    if (type === 'algorithm') return String(v ?? '').split('\n').map((step, i) => /^\s*\d+\.\s*(?:Adım)?/i.test(step) ? step : `${i + 1}. Adım: ${step}`).join('\n');
    return v;
  };
  const LEVEL_CLASS = { 'Başlangıç': 'b-ok', 'Orta': 'b-time', 'İleri': 'b-live' };
  const levelBadge = (level) => `<span class="badge ${LEVEL_CLASS[level] || ''}">${esc(level)}</span>`;

  /** JSON isteği; ağ hatasında da {ok, status, data} döner (status 0). */
  async function request(url, opts) {
    try {
      const r = await fetch(url, opts);
      let data = {};
      try { data = await r.json(); } catch (e) { /* boş gövde */ }
      return { ok: r.ok, status: r.status, data };
    } catch (e) {
      return { ok: false, status: 0, data: { error: 'Sunucuya ulaşılamadı.' } };
    }
  }

  function post(url, body) {
    return request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }

  // ---------- Python sözdizimi renklendirme (yalnızca görünüm; kod çalıştırılmaz) ----------
  const KEYWORDS = new Set(('and as assert break class continue def del elif else except finally for from global if import ' +
    'in is lambda nonlocal not or pass raise return try while with yield True False None').split(' '));
  const BUILTINS = new Set(('print input int float str bool len range type list dict set tuple abs round min max sum ' +
    'sorted reversed enumerate zip map filter open isinstance chr ord').split(' '));
  const TOKEN = /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_À-ɏ][\wÀ-ɏ]*)/g;

  /** Kodu renklendirilmiş, satır satır HTML'e çevirir (her satır bir <span class="ln">). */
  function highlight(code) {
    code = String(code);
    let html = '';
    let last = 0;
    code.replace(TOKEN, (m, cm, st, nu, id, at) => {
      html += esc(code.slice(last, at));
      last = at + m.length;
      let cls = '';
      if (cm) cls = 'tk-cm';
      else if (st) cls = 'tk-st';
      else if (nu) cls = 'tk-nu';
      else if (KEYWORDS.has(id)) cls = 'tk-kw';
      else if (BUILTINS.has(id)) cls = 'tk-fn';
      // çok satırlı dizgiler satır sınırında kapanıp yeniden açılır
      html += cls ? esc(m).split('\n').map((part) => `<span class="${cls}">${part}</span>`).join('\n') : esc(m);
      return m;
    });
    html += esc(code.slice(last));
    return html.split('\n').map((line) => `<span class="ln">${line || ' '}</span>`).join('');
  }

  /** Salt okunur kod görünümü: satır numaralı ve renklendirilmiş. */
  function renderCode(el, code) {
    el.innerHTML = `<code class="codeview">${highlight(code)}</code>`;
  }

  // ---------- boşluk doldurma ----------
  const BLANK = /____/g;
  let fillHost = null; // renderQuestion'ın boşluklu kodu çizdiği yer; renderAnswer kutuları burada bağlar

  /** Boşluklu kodu renklendirir; her ____ yerine satırın içine gömülü bir metin kutusu koyar. */
  function renderFillCode(el, code) {
    let n = 0;
    const html = highlight(code).replace(BLANK, () => {
      n += 1;
      return `<input type="text" class="blank" data-blank="${n - 1}" aria-label="Boşluk ${n}" ` +
        'autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="100">';
    });
    el.innerHTML = `<code class="codeview">${html}</code>`;
  }

  /** Kutu yazılan metin kadar genişler (eş aralıklı yazıda 1ch = bir karakter). */
  function fitBlank(inp) {
    inp.style.width = Math.max(4, inp.value.length + 1) + 'ch';
  }

  /** Boşluk kutularını bağlar: kayıtlı değerler, Tab/Shift+Tab ve Enter ile gezinme, JSON metni olarak kayıt. */
  function bindBlanks(host, saved, onChange, focus) {
    const inputs = [...host.querySelectorAll('input.blank')];
    const vals = fillValues(saved) || [];
    // hepsi boşsa cevap yok sayılır (boş metin); yoksa JSON dizisi metni: '["range","1","6"]'
    const emit = () => {
      const v = inputs.map((x) => x.value);
      onChange(v.some((x) => x.trim()) ? JSON.stringify(v) : '');
    };
    inputs.forEach((inp, i) => {
      inp.value = vals[i] || '';
      fitBlank(inp);
      inp.addEventListener('input', () => { fitBlank(inp); emit(); });
      inp.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key !== 'Tab' && e.key !== 'Enter') return;
        const j = i + (e.shiftKey ? -1 : 1);
        if (j >= 0 && j < inputs.length) {
          e.preventDefault();
          inputs[j].focus();
          inputs[j].select();
        } else if (e.key === 'Enter') {
          e.preventDefault();
        }
      });
    });
    if (focus && inputs.length) (inputs.find((x) => !x.value) || inputs[0]).focus();
    return inputs;
  }

  /** Satır numaralı kod yazma alanı (kod sorusu). */
  function codeEditor(saved, onChange, focus) {
    const wrap = document.createElement('div');
    wrap.className = 'code-editor';
    const gutter = document.createElement('pre');
    gutter.className = 'gutter';
    gutter.setAttribute('aria-hidden', 'true');
    const ta = document.createElement('textarea');
    ta.className = 'code'; ta.value = saved; ta.spellcheck = false;
    ta.placeholder = '# Python kodunu buraya yaz...'; ta.setAttribute('aria-label', 'Python kodun');
    const lines = () => {
      const n = Math.max(ta.value.split('\n').length, 12);
      gutter.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n');
    };
    ta.addEventListener('input', () => { lines(); onChange(ta.value); });
    ta.addEventListener('scroll', () => { gutter.scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', (e) => { // Tab tuşu 4 boşluk eklesin
      if (e.key === 'Tab' && !e.shiftKey) {
        e.preventDefault();
        const s = ta.selectionStart;
        ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(ta.selectionEnd);
        ta.selectionStart = ta.selectionEnd = s + 4;
        lines();
        onChange(ta.value);
      }
    });
    lines();
    wrap.append(gutter, ta);
    if (focus) setTimeout(() => ta.focus(), 0);
    return wrap;
  }

  /**
   * Soru tipine göre cevap alanını çizer (çoktan seçmeli, doğru/yanlış, kısa cevap, kod, boşluk doldurma).
   * Kod sorusunda yazma alanı codeBox'a (ortadaki editör) çizilir. Boşluk doldurmada kutular renderQuestion'ın
   * çizdiği kodun içindedir; burada yalnızca bağlanır ve cevap panelinde kısa yönerge kalır.
   * onChange(değer) her değişiklikte çağrılır.
   */
  function renderAnswer(box, q, saved, onChange, focus, codeBox) {
    box.innerHTML = '';
    saved = saved || '';
    if (q.type === 'mc' || q.type === 'tf') {
      const opts = q.type === 'mc' ? q.options : ['True', 'False'];
      const letters = q.type === 'mc' ? 'ABCDE' : 'DY';
      const group = document.createElement('div');
      // kısa şıklar iki sütunda: göz ve fare daha az yol alır
      const short = opts.every((o) => String(o).length <= 26 && !String(o).includes('\n'));
      group.className = 'opts' + (short ? ' cols-2' : '');
      group.setAttribute('role', 'radiogroup');
      group.setAttribute('aria-label', 'Şıklar');
      opts.forEach((opt, i) => {
        const lab = document.createElement('label');
        lab.className = 'opt' + (q.type === 'tf' ? ' opt-tf' : '') + (saved === opt ? ' sel' : '');
        lab.dataset.key = letters[i];
        const inp = document.createElement('input');
        inp.type = 'radio'; inp.name = 'ans-' + q.id; inp.value = opt; inp.checked = saved === opt;
        inp.addEventListener('change', () => {
          group.querySelectorAll('.opt').forEach((l) => l.classList.toggle('sel', l.contains(inp)));
          onChange(opt);
        });
        const dot = document.createElement('span');
        dot.className = 'radio';
        dot.setAttribute('aria-hidden', 'true');
        const sp = document.createElement('span');
        sp.className = 'opt-text';
        sp.textContent = q.type === 'tf' ? tfLabel(opt) : opt;
        const key = document.createElement('kbd');
        key.textContent = letters[i];
        key.setAttribute('aria-hidden', 'true');
        lab.append(inp, dot, sp, key);
        group.appendChild(lab);
      });
      box.appendChild(group);
      return;
    }
    if (q.type === 'short' && q.diagram_blank_node) {
      const node = codeBox && [...codeBox.querySelectorAll('.diagram-node')].find(el => el.dataset.nodeId === String(q.diagram_blank_node));
      const input = node && node.querySelector('textarea');
      if (input) {
        node.classList.add('diagram-blank');
        input.readOnly = false; input.value = saved; input.placeholder = 'Eksik işlemi yaz';
        input.setAttribute('aria-label', 'Diyagramdaki boş şekil');
        input.addEventListener('input', () => onChange(input.value));
        box.textContent = 'Cevabını diyagramın içindeki boş şekle yaz.';
        if (focus) input.focus();
        return;
      }
    }
    if (q.type === 'short') {
      const lab = document.createElement('label');
      lab.className = 'field';
      lab.textContent = 'Cevabın';
      const inp = document.createElement('input');
      inp.type = 'text'; inp.value = saved; inp.className = 'mono short-answer'; inp.autocomplete = 'off';
      inp.placeholder = 'Buraya yaz';
      inp.addEventListener('input', (e) => onChange(e.target.value));
      lab.appendChild(inp);
      box.appendChild(lab);
      if (focus) inp.focus();
      return;
    }
    if (q.type === 'fill') {
      const note = document.createElement('p');
      note.className = 'pane-note';
      note.textContent = 'Koddaki boşlukları doldur. Tab ile sonraki boşluğa, Shift+Tab ile öncekine geçersin.';
      box.appendChild(note);
      let host = fillHost && fillHost.querySelector('input.blank') ? fillHost : null;
      if (!host) { // renderQuestion çağrılmadıysa kod cevap alanında gösterilir
        host = document.createElement('div');
        host.className = 'editor-body';
        renderFillCode(host, q.code || '');
        box.appendChild(host);
      }
      bindBlanks(host, saved, onChange, focus);
      return;
    }
    if (q.type === 'algorithm') {
      const target = codeBox || box;
      target.innerHTML = '';
      const list = document.createElement('div'); list.className = 'algorithm-steps';
      const hint = document.createElement('p'); hint.className = 'algorithm-hint';
      hint.textContent = 'Her kutuya bir adım yaz. Araya adım ekler veya silersen “adıma git” ifadelerindeki numaraları kontrol et.';
      const steps = saved ? saved.split('\n') : [''];
      const persist = () => onChange(steps.join('\n'));
      function draw(focusIndex) {
        list.replaceChildren();
        steps.forEach((value, index) => {
          const row = document.createElement('div'); row.className = 'algorithm-step';
          const number = document.createElement('span'); number.className = 'algorithm-number'; number.textContent = (index + 1) + '. Adım';
          const input = document.createElement('textarea'); input.rows = 2; input.value = value; input.placeholder = 'Bu adımda yapılacak işlemi yaz'; input.setAttribute('aria-label', (index + 1) + '. adım');
          input.addEventListener('input', () => { input.value = input.value.replace(/\r?\n/g, ' '); steps[index] = input.value; persist(); });
          input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); steps.splice(index+1, 0, ''); persist(); draw(index+1); } });
          const add = document.createElement('button'); add.type = 'button'; add.className = 'btn sm'; add.textContent = '+'; add.title = 'Bu adımın altına ekle'; add.setAttribute('aria-label', (index + 1) + '. adımın altına yeni adım ekle');
          add.addEventListener('click', () => { steps.splice(index+1, 0, ''); persist(); draw(index+1); });
          const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'btn sm'; remove.textContent = 'Sil'; remove.setAttribute('aria-label', (index + 1) + '. adımı sil');
          remove.addEventListener('click', () => { if (steps.length === 1) steps[0] = ''; else steps.splice(index,1); persist(); draw(Math.min(index,steps.length-1)); });
          row.append(number,input,add,remove); list.append(row);
        });
        if (focusIndex != null) list.querySelectorAll('textarea')[focusIndex].focus();
      }
      draw(null); target.append(hint,list);
      box.textContent = 'Algoritmanı numaralı adımlar hâlinde yaz. Koşul ve döngülerde hangi adıma gidileceğini belirt.';
      if (focus) setTimeout(() => { const first = list.querySelector('textarea'); if (first) first.focus(); }, 0);
      return;
    }
    if (q.type === 'diagram') {
      const target = codeBox || box;
      target.innerHTML = '';
      window.PGADiagram.render(target, saved, onChange, q.diagram);
      box.textContent = 'Şekilleri ekle, yazıları doldur ve oklarla bağla.';
      return;
    }
    if (q.type === 'code') {
      const note = document.createElement('p');
      note.className = 'pane-note';
      note.textContent = 'Tab tuşu 4 boşluk ekler. Kodun yazdıkça kaydedilir.';
      box.appendChild(note);
      const target = codeBox || box;
      target.innerHTML = '';
      target.appendChild(codeEditor(saved, onChange, focus));
    }
  }

  /**
   * Soruyu editör düzenine yerleştirir. els: {tab, code, prose, slot, text}
   * - kodlu soru: ortada renklendirilmiş kod, sağda soru metni
   * - kodsuz soru: soru metni ortada büyük, sağda kısa yönerge
   * - kod yazma sorusu: görev metni ve altında yazma alanı ortada, cevap panelinde kısa yönerge
   * - boşluk doldurma: ortada renklendirilmiş kod, her ____ yerinde satıra gömülü bir metin kutusu
   * Metin sunucunun şablonlardan ürettiği güvenli HTML'dir.
   */
  function renderQuestion(els, q, n) {
    const isCode = q.type === 'code' || q.type === 'algorithm' || q.type === 'diagram';
    const promptDiagram = !!q.diagram && q.type !== 'diagram';
    const ext = q.type === 'code' ? '.py' : '.txt';
    els.tab.textContent = (isCode ? 'cevap_' : 'soru_') + String(n).padStart(2, '0') + ext;
    els.code.classList.toggle('hidden', !q.code);
    els.prose.classList.toggle('hidden', !!q.code);
    els.prose.classList.toggle('task', isCode);
    els.slot.classList.toggle('hidden', !isCode && !promptDiagram);
    if (!isCode) els.slot.innerHTML = '';
    if (promptDiagram) {
      window.PGADiagram.renderReadOnly(els.slot, '', q.diagram);
    }
    // uzun görev metinleri başlık yazısıyla değil, okunaklı gövde yazısıyla gösterilir
    const plain = String(q.text).replace(/<[^>]*>/g, '');
    els.text.classList.toggle('long', plain.length > 90 && !!q.code);
    fillHost = q.type === 'fill' ? els.code : null;
    if (q.type === 'fill') {
      renderFillCode(els.code, q.code || '');
      els.text.innerHTML = formatQuestion(q.text);
    } else if (q.code) {
      renderCode(els.code, q.code);
      els.text.innerHTML = formatQuestion(q.text);
    } else if (isCode) {
      // görev editörün üstünde okunur, kod hemen altına yazılır
      els.prose.innerHTML = formatQuestion(q.text);
      els.text.textContent = q.type === 'diagram' ? 'Diyagramını yukarıdaki alanda oluştur.' : 'Algoritmanı yukarıdaki alana yaz.';
    } else {
      els.prose.innerHTML = formatQuestion(q.text);
      els.text.textContent = q.type === 'tf' ? 'Bu ifade doğru mu, yanlış mı?' : q.type === 'short' ? 'Cevabını yaz.' : 'Doğru cevabı seç.';
    }
  }

  /** Klavye kısayolu: yazı alanında değilken harf ya da rakamla şık seçer. true dönerse olay işlendi. */
  function pickByKey(box, e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    const t = e.target;
    if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && t.type !== 'radio'))) return false;
    const labels = [...box.querySelectorAll('.opt')];
    if (!labels.length) return false;
    const key = e.key.toLocaleUpperCase('tr');
    let i = labels.findIndex((l) => l.dataset.key === key);
    if (i < 0 && /^[1-5]$/.test(e.key)) i = Number(e.key) - 1;
    if (i < 0 || i >= labels.length) return false;
    const inp = labels[i].querySelector('input');
    inp.checked = true;
    inp.dispatchEvent(new Event('change'));
    inp.focus();
    return true;
  }

  return { esc, tfLabel, fmtAnswer, formatQuestion, levelBadge, request, post, highlight, renderCode, renderAnswer, renderQuestion, pickByKey };
})();
