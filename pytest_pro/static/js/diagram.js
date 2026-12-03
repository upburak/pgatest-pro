/* Akış diyagramı düzenleyicisi; tüm veri yalnızca JSON olarak saklanır. */
'use strict';
window.PGADiagram = {
  render(host, saved, onChange, initial) {
    let state;
    try { state = saved ? JSON.parse(saved) : structuredClone(initial || {nodes: [], edges: []}); }
    catch (_) { state = structuredClone(initial || {nodes: [], edges: []}); }
    if (!Array.isArray(state.nodes) || !Array.isArray(state.edges)) state = {nodes: [], edges: []};
    const emit = () => onChange(JSON.stringify(state));
    const toolbar = document.createElement('div');
    toolbar.className = 'diagram-tools';
    const canvas = document.createElement('div');
    canvas.className = 'diagram-canvas';
    const stage = document.createElement('div');
    stage.className = 'diagram-stage';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'diagram-lines');
    stage.appendChild(svg);
    canvas.appendChild(stage);
    const edgeList = document.createElement('div');
    edgeList.className = 'diagram-edge-list';
    let source = null;
    const types = {start: 'Başla / Bitir', input: 'Girdi / Çıktı', process: 'İşlem', decision: 'Karar'};
    const button = (name, action) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn sm'; b.textContent = name;
      b.addEventListener('click', action); toolbar.appendChild(b);
    };
    const renderLines = () => {
      svg.replaceChildren();
      state.edges.forEach((edge, index) => {
        const a = state.nodes.find(n => n.id === edge.from);
        const b = state.nodes.find(n => n.id === edge.to);
        if (!a || !b) return;
        const line = document.createElementNS(svg.namespaceURI, 'line');
        const dx = b.x - a.x, dy = b.y - a.y;
        const scale = Math.max(Math.abs(dx) / 80, Math.abs(dy) / 45, 1);
        line.setAttribute('x1', a.x + 75 + dx / scale); line.setAttribute('y1', a.y + 35 + dy / scale);
        line.setAttribute('x2', b.x + 75 - dx / scale); line.setAttribute('y2', b.y + 35 - dy / scale);
        line.setAttribute('stroke', '#45556e'); line.setAttribute('stroke-width', '2');
        line.setAttribute('marker-end', 'url(#diagram-arrow)');
        svg.appendChild(line);
        const label = document.createElementNS(svg.namespaceURI, 'text');
        label.setAttribute('x', (a.x+b.x)/2+75); label.setAttribute('y', (a.y+b.y)/2+30);
        label.textContent = edge.label || ''; svg.appendChild(label);
      });
      const defs = document.createElementNS(svg.namespaceURI, 'defs');
      const marker = document.createElementNS(svg.namespaceURI, 'marker');
      marker.id = 'diagram-arrow'; marker.setAttribute('viewBox', '0 0 10 10');
      marker.setAttribute('refX', '8'); marker.setAttribute('refY', '5');
      marker.setAttribute('markerWidth', '6'); marker.setAttribute('markerHeight', '6');
      marker.setAttribute('orient', 'auto-start-reverse');
      const arrow = document.createElementNS(svg.namespaceURI, 'path');
      arrow.setAttribute('d', 'M 0 0 L 10 5 L 0 10 z'); arrow.setAttribute('fill', '#45556e');
      marker.appendChild(arrow); defs.appendChild(marker); svg.prepend(defs);
    };
    const redraw = () => {
      stage.querySelectorAll('.diagram-node').forEach(n => n.remove());
      stage.style.height = Math.max(620, ...state.nodes.map(n => n.y + 120)) + 'px';
      edgeList.replaceChildren();
      state.edges.forEach((edge, index) => {
        const from = state.nodes.find(n => n.id === edge.from);
        const to = state.nodes.find(n => n.id === edge.to);
        if (!from || !to) return;
        const row = document.createElement('div');
        const description = document.createElement('span');
        description.textContent = (from.text || types[from.type]) + ' → ' + (to.text || types[to.type]) +
          (edge.label ? ' (' + edge.label + ')' : '');
        const edit = document.createElement('button');
        edit.type = 'button'; edit.className = 'btn sm'; edit.textContent = 'Etiketi düzenle';
        edit.addEventListener('click', () => {
          const value = prompt('Ok etiketi', edge.label || '');
          if (value !== null) { edge.label = value.slice(0, 40); emit(); redraw(); }
        });
        const remove = document.createElement('button');
        remove.type = 'button'; remove.className = 'btn sm'; remove.textContent = 'Oku sil';
        remove.addEventListener('click', () => { state.edges.splice(index, 1); emit(); redraw(); });
        row.append(description, edit, remove); edgeList.appendChild(row);
      });
      state.nodes.forEach(node => {
        const el = document.createElement('div');
        el.className = 'diagram-node diagram-' + node.type;
        el.style.left = node.x + 'px'; el.style.top = node.y + 'px';
        const title = document.createElement('button');
        title.type = 'button'; title.className = 'diagram-node-title';
        title.textContent = types[node.type] || node.type;
        title.title = 'Taşı veya bağlantı için seç';
        let dragged = false;
        title.addEventListener('click', () => {
          if (dragged) { dragged = false; return; }
          if (source === null) { source = node.id; title.textContent = 'Hedef şekli seç'; return; }
          if (source !== node.id) {
            if (state.edges.length >= 60) { alert('En fazla 60 bağlantı eklenebilir.'); source = null; redraw(); return; }
            const label = prompt('Ok etiketi (ör. Evet veya Hayır)', '');
            if (label === null) { source = null; redraw(); return; }
            state.edges.push({from: source, to: node.id, label: label.slice(0,40)});
            emit();
          }
          source = null; redraw();
        });
        let start;
        title.addEventListener('pointerdown', e => {
          start = {x: e.clientX, y: e.clientY, left: node.x, top: node.y, moved: false};
          title.setPointerCapture(e.pointerId);
        });
        title.addEventListener('pointermove', e => {
          if (!start) return;
          const dx = e.clientX-start.x, dy=e.clientY-start.y;
          if (Math.abs(dx)+Math.abs(dy)>4) start.moved = true;
          if (start.moved) {
            node.x = Math.max(0, Math.min(stage.clientWidth-150, start.left+dx));
            node.y = Math.max(0, Math.min(stage.clientHeight-70, start.top+dy));
            el.style.left=node.x+'px'; el.style.top=node.y+'px'; renderLines();
          }
        });
        title.addEventListener('pointerup', e => {
          if (start && start.moved) { dragged = true; emit(); e.preventDefault(); }
          start = null;
        });
        const input = document.createElement('textarea');
        input.value = node.text || ''; input.placeholder = 'Metin'; input.maxLength = 150;
        input.setAttribute('aria-label', types[node.type] + ' metni');
        input.addEventListener('input', () => { node.text=input.value; emit(); });
        const del = document.createElement('button');
        del.type='button'; del.textContent='Sil'; del.className='diagram-delete';
        del.addEventListener('click', () => {
          state.nodes = state.nodes.filter(n => n.id !== node.id);
          state.edges = state.edges.filter(e => e.from !== node.id && e.to !== node.id);
          emit(); redraw();
        });
        el.append(title,input,del); stage.appendChild(el);
      });
      renderLines();
    };
    for (const [type, label] of Object.entries(types)) {
      button(label, () => {
        if (state.nodes.length >= 40) { alert('En fazla 40 şekil eklenebilir.'); return; }
        state.nodes.push({id: Date.now().toString(36)+Math.random().toString(36).slice(2,8),
          type, text:'', x: 30 + (state.nodes.length%3)*170, y: 25 + Math.floor(state.nodes.length/3)*100});
        emit(); redraw();
      });
    }
    host.append(toolbar,canvas,edgeList);
    const help = document.createElement('p');
    help.textContent = 'Bağlantı için önce kaynak şeklin, sonra hedef şeklin başlığına tıkla. Şeklin başlığını sürükleyerek taşı.';
    host.appendChild(help); redraw();
  },
  renderReadOnly(host, saved, initial) {
    this.render(host, saved, () => {}, initial);
    host.querySelectorAll('button, textarea').forEach(el => { el.disabled = true; });
    host.querySelectorAll('.diagram-tools, .diagram-delete, .diagram-edge-list').forEach(el => el.classList.add('hidden'));
    const help = host.lastElementChild;
    if (help && help.tagName === 'P') help.classList.add('hidden');
  },
};
