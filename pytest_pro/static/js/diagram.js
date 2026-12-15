/* Soru metnindeki {nodes, edges} diyagramlarını salt okunur çizer; öğrencinin akış cevabını gösterir. */
'use strict';
window.PGADiagram = {
  renderReadOnly(host, saved, initial) {
    let state;
    try { state = saved ? JSON.parse(saved) : structuredClone(initial || {nodes: [], edges: []}); }
    catch (_) { state = structuredClone(initial || {nodes: [], edges: []}); }
    if (!state || !Array.isArray(state.nodes) || !Array.isArray(state.edges)) state = {nodes: [], edges: []};
    const types = {start:'Başla / Bitir', input:'Girdi', output:'Çıktı', process:'İşlem', decision:'Karar'};
    const ns = 'http://www.w3.org/2000/svg', W = 170, H = 100;
    const widthOf = n => Math.max(120, Math.min(500, Number(n.width) || W));
    const heightOf = n => Math.max(75, Math.min(350, Number(n.height) || H));
    const arrowId = 'arrow-' + Math.random().toString(36).slice(2);
    const canvas = document.createElement('div'); canvas.className = 'diagram-canvas';
    const stage = document.createElement('div'); stage.className = 'diagram-stage';
    const svg = document.createElementNS(ns, 'svg'); svg.classList.add('diagram-lines');
    stage.append(svg); canvas.append(stage);
    function svgEl(tag, attrs) { const e = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); return e; }
    function autoPorts(a, b) {
      const dx = (Number(b.x) + widthOf(b)/2) - (Number(a.x) + widthOf(a)/2), dy = (Number(b.y) + heightOf(b)/2) - (Number(a.y) + heightOf(a)/2);
      return Math.abs(dx) > Math.abs(dy) ? (dx >= 0 ? ['right','left'] : ['left','right']) : (dy >= 0 ? ['bottom','top'] : ['top','bottom']);
    }
    function port(node, side) {
      const maps = {
        process: {top:[85,2],right:[168,50],bottom:[85,98],left:[2,50],topLeft:[2,2],topRight:[168,2],bottomRight:[168,98],bottomLeft:[2,98]},
        input: {top:[96,2],right:[157,50],bottom:[74,98],left:[13,50],topLeft:[24,2],topRight:[168,2],bottomRight:[146,98],bottomLeft:[2,98]},
        output: {top:[85,2],right:[168,46],bottom:[85,91],left:[2,46],topLeft:[2,2],topRight:[168,2],bottomRight:[168,88],bottomLeft:[2,88]},
        decision: {top:[85,2],right:[168,50],bottom:[85,98],left:[2,50],topLeft:[43.5,26],topRight:[126.5,26],bottomRight:[126.5,74],bottomLeft:[43.5,74]},
        start: {top:[85,2],right:[168,50],bottom:[85,98],left:[2,50],topLeft:[26,16],topRight:[144,16],bottomRight:[144,84],bottomLeft:[26,84]}
      };
      const normals = {top:[0,-1],right:[1,0],bottom:[0,1],left:[-1,0],topLeft:[-1,-1],topRight:[1,-1],bottomRight:[1,1],bottomLeft:[-1,1]};
      const coords = (maps[node.type] || maps.process)[side] || maps.process.bottom;
      return {x: Number(node.x) + coords[0]*widthOf(node)/W, y: Number(node.y) + coords[1]*heightOf(node)/H, normal: normals[side] || normals.bottom};
    }
    const defs = svgEl('defs', {}), marker = svgEl('marker', {id: arrowId, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto'});
    marker.append(svgEl('path', {d: 'M 0 0 L 10 5 L 0 10 z', fill: '#40546b'})); defs.append(marker); svg.append(defs);
    state.edges.forEach(edge => {
      const a = state.nodes.find(n => n.id === edge.from), b = state.nodes.find(n => n.id === edge.to); if (!a || !b) return;
      const automatic = autoPorts(a, b), from = port(a, edge.fromPort || automatic[0]), to = port(b, edge.toPort || automatic[1]);
      const sx = from.x + from.normal[0]*24, sy = from.y + from.normal[1]*24;
      const tx = to.x + to.normal[0]*24, ty = to.y + to.normal[1]*24;
      const mx = (sx + tx)/2, my = (sy + ty)/2;
      const vertical = Math.abs(from.normal[1]) > Math.abs(from.normal[0]);
      const middle = vertical ? `V ${my} H ${tx} V ${ty}` : `H ${mx} V ${ty} H ${tx}`;
      svg.append(svgEl('path', {d: `M ${from.x} ${from.y} L ${sx} ${sy} ${middle} L ${to.x} ${to.y}`, fill: 'none', stroke: '#40546b', 'stroke-width': 2, 'marker-end': `url(#${arrowId})`}));
      if (edge.label) { const t = svgEl('text', {x: mx + 5, y: my - 5, class: 'diagram-line-label'}); t.textContent = edge.label; svg.append(t); }
    });
    stage.style.width = Math.max(800, ...state.nodes.map(n => Number(n.x) + widthOf(n) + 90)) + 'px';
    stage.style.height = Math.max(620, ...state.nodes.map(n => Number(n.y) + heightOf(n) + 80)) + 'px';
    state.nodes.forEach(node => {
      const el = document.createElement('div'); el.className = 'diagram-node diagram-' + node.type; el.dataset.nodeId = String(node.id);
      el.style.left = node.x + 'px'; el.style.top = node.y + 'px'; el.style.width = widthOf(node) + 'px'; el.style.height = heightOf(node) + 'px';
      const shape = svgEl('svg', {viewBox: '0 0 170 100', preserveAspectRatio: 'none', class: 'diagram-shape', 'aria-hidden': 'true'});
      if (node.type === 'start') shape.append(svgEl('rect', {x: 2, y: 2, width: 166, height: 96, rx: 48}));
      else if (node.type === 'decision') shape.append(svgEl('polygon', {points: '85,2 168,50 85,98 2,50'}));
      else if (node.type === 'input') shape.append(svgEl('polygon', {points: '24,2 168,2 146,98 2,98'}));
      else if (node.type === 'output') shape.append(svgEl('path', {d: 'M 2 2 H 168 V 88 C 110 76 60 105 2 88 Z'}));
      else shape.append(svgEl('rect', {x: 2, y: 2, width: 166, height: 96, rx: 2}));
      // Boşluklu sorularda bu alan öğrenciye açılır (common.js).
      const text = document.createElement('textarea'); text.value = node.text || ''; text.readOnly = true; text.maxLength = 150;
      text.setAttribute('aria-label', (types[node.type] || 'Şekil') + ' metni');
      el.append(shape, text); stage.append(el);
    });
    host.append(canvas);
  },
  /* Öğrencinin Atölye akış cevabı: Python kodu; istenirse diyagram tasarımcıda gösterilir. */
  renderAnswer(host, saved) {
    let o = null;
    try { o = JSON.parse(saved); } catch (_) {}
    const pre = document.createElement('pre');
    pre.className = 'answer-code';
    pre.textContent = o && typeof o.py === 'string' && o.py ? o.py : '# Cevap boş';
    host.append(pre);
    if (!o || !Array.isArray(o.prog)) return;
    // Görüntüleme amaçlı; tasarımcıda yapılan değişiklik kaydedilmez.
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn sm';
    btn.textContent = 'Diyagram olarak göster';
    btn.addEventListener('click', () => {
      btn.remove();
      const frame = document.createElement('iframe');
      frame.className = 'atolye-frame';
      frame.title = 'Akış diyagramı (görüntüleme)';
      frame.src = '/static/atolye/akis.html';
      frame.addEventListener('load', () => frame.contentWindow.postMessage({ kind: 'pga-yukle', value: saved }, location.origin));
      host.append(frame);
    });
    host.append(btn);
  }
};
