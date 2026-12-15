/* Öğrencinin çizimini {nodes, edges} olarak saklayan akış diyagramı editörü. */
'use strict';
window.PGADiagram = {
  render(host, saved, onChange, initial, readOnly = false) {
    let state;
    try { state = saved ? JSON.parse(saved) : structuredClone(initial || {nodes: [], edges: []}); }
    catch (_) { state = structuredClone(initial || {nodes: [], edges: []}); }
    if (!state || !Array.isArray(state.nodes) || !Array.isArray(state.edges)) state = {nodes: [], edges: []};
    const types = {start:'Başla / Bitir', input:'Girdi', output:'Çıktı', process:'İşlem', decision:'Karar'};
    const ports = {top:'Üst', right:'Sağ', bottom:'Alt', left:'Sol', topLeft:'Sol üst', topRight:'Sağ üst', bottomRight:'Sağ alt', bottomLeft:'Sol alt'};
    const ns = 'http://www.w3.org/2000/svg', W = 170, H = 100;
    const widthOf = n => Math.max(120, Math.min(500, Number(n.width) || W));
    const heightOf = n => Math.max(75, Math.min(350, Number(n.height) || H));
    const arrowId = 'arrow-' + Math.random().toString(36).slice(2);
    const emit = () => onChange(JSON.stringify(state));
    const toolbar = document.createElement('div'); toolbar.className = 'diagram-tools';
    const help = document.createElement('p'); help.className = 'diagram-help';
    help.textContent = 'Şekli başlığından taşı, sağ alt köşesinden boyutlandır. Ok oluşturmak için kaynak ve hedefi seç; ardından bağlantı noktalarını belirle.';
    const canvas = document.createElement('div'); canvas.className = 'diagram-canvas';
    const stage = document.createElement('div'); stage.className = 'diagram-stage';
    const svg = document.createElementNS(ns, 'svg'); svg.classList.add('diagram-lines');
    stage.append(svg); canvas.append(stage);
    const edgeList = document.createElement('div'); edgeList.className = 'diagram-edge-list';
    const status = document.createElement('p'); status.className = 'diagram-status'; status.setAttribute('aria-live','polite');
    let source = null, connecting = false;
    function button(text, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = text; b.addEventListener('click',fn); toolbar.append(b); return b; }
    function svgEl(tag, attrs) { const e = document.createElementNS(ns,tag); for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,String(v)); return e; }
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
      const coords=(maps[node.type] || maps.process)[side] || maps.process.bottom;
      return {x:Number(node.x)+coords[0]*widthOf(node)/W, y:Number(node.y)+coords[1]*heightOf(node)/H, normal:normals[side] || normals.bottom};
    }
    function drawLines() {
      svg.replaceChildren();
      const defs=svgEl('defs',{}), marker=svgEl('marker',{id:arrowId,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto'});
      marker.append(svgEl('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'#40546b'})); defs.append(marker); svg.append(defs);
      state.edges.forEach(edge => {
        const a=state.nodes.find(n=>n.id===edge.from), b=state.nodes.find(n=>n.id===edge.to); if(!a||!b)return;
        const automatic=autoPorts(a,b), from=port(a,edge.fromPort || automatic[0]), to=port(b,edge.toPort || automatic[1]);
        const sx=from.x+from.normal[0]*24, sy=from.y+from.normal[1]*24;
        const tx=to.x+to.normal[0]*24, ty=to.y+to.normal[1]*24;
        const mx=(sx+tx)/2, my=(sy+ty)/2;
        const vertical = Math.abs(from.normal[1]) > Math.abs(from.normal[0]);
        const middle=vertical ? `V ${my} H ${tx} V ${ty}` : `H ${mx} V ${ty} H ${tx}`;
        const d=`M ${from.x} ${from.y} L ${sx} ${sy} ${middle} L ${to.x} ${to.y}`;
        svg.append(svgEl('path',{d,fill:'none',stroke:'#40546b','stroke-width':2,'marker-end':`url(#${arrowId})`}));
        if(edge.label){ const t=svgEl('text',{x:mx+5,y:my-5,class:'diagram-line-label'});t.textContent=edge.label;svg.append(t); }
      });
    }
    function redraw() {
      stage.querySelectorAll('.diagram-node').forEach(n=>n.remove()); edgeList.replaceChildren();
      stage.style.width=Math.max(800,...state.nodes.map(n=>Number(n.x)+widthOf(n)+90))+'px';
      stage.style.height=Math.max(620,...state.nodes.map(n=>Number(n.y)+heightOf(n)+80))+'px';
      state.edges.forEach((edge,index)=>{
        const a=state.nodes.find(n=>n.id===edge.from), b=state.nodes.find(n=>n.id===edge.to);if(!a||!b)return;
        if(readOnly)return;
        const row=document.createElement('div'), caption=document.createElement('span');
        caption.textContent=(a.text || types[a.type])+' → '+(b.text || types[b.type]);
        const automatic=autoPorts(a,b);
        function portSelect(key, text, current) {
          const wrap=document.createElement('label'); wrap.className='diagram-port-select';
          const name=document.createElement('span'); name.textContent=text;
          const select=document.createElement('select');select.setAttribute('aria-label',text);
          Object.entries(ports).forEach(([value,title])=>{const option=document.createElement('option');option.value=value;option.textContent=title;select.append(option);});
          select.value=edge[key] || current;
          select.addEventListener('change',()=>{edge[key]=select.value;emit();drawLines();});
          wrap.append(name,select);return wrap;
        }
        const fromSelect=portSelect('fromPort','Başlangıç noktası',automatic[0]);
        const toSelect=portSelect('toPort','Varış noktası',automatic[1]);
        const label=document.createElement('input');label.value=edge.label||'';label.maxLength=40;label.placeholder='Ok etiketi (Evet / Hayır)';label.setAttribute('aria-label','Ok etiketi');
        label.addEventListener('input',()=>{edge.label=label.value;emit();drawLines();});
        const del=document.createElement('button');del.type='button';del.className='btn sm';del.textContent='Oku sil';del.addEventListener('click',()=>{state.edges.splice(index,1);emit();redraw();});
        row.append(caption,fromSelect,toSelect,label,del);edgeList.append(row);
      });
      state.nodes.forEach(node=>{
        const el=document.createElement('div');el.className='diagram-node diagram-'+node.type;el.dataset.nodeId=String(node.id);el.style.left=node.x+'px';el.style.top=node.y+'px';el.style.width=widthOf(node)+'px';el.style.height=heightOf(node)+'px';
        if(source===node.id)el.classList.add('selected');
        const shape=svgEl('svg',{viewBox:'0 0 170 100',preserveAspectRatio:'none',class:'diagram-shape','aria-hidden':'true'});
        if(node.type==='start')shape.append(svgEl('rect',{x:2,y:2,width:166,height:96,rx:48}));
        else if(node.type==='decision')shape.append(svgEl('polygon',{points:'85,2 168,50 85,98 2,50'}));
        else if(node.type==='input')shape.append(svgEl('polygon',{points:'24,2 168,2 146,98 2,98'}));
        else if(node.type==='output')shape.append(svgEl('path',{d:'M 2 2 H 168 V 88 C 110 76 60 105 2 88 Z'}));
        else shape.append(svgEl('rect',{x:2,y:2,width:166,height:96,rx:2}));
        const title=document.createElement('button');title.type='button';title.className='diagram-node-title';title.textContent=types[node.type]||'Şekil';title.title='Taşımak için sürükle; ok oluştururken seç';
        title.addEventListener('click',()=>{
          if(!connecting)return;
          if(source===null){source=node.id;status.textContent='Şimdi okun ulaşacağı şekli seç.';redraw();return;}
          if(source===node.id){source=null;status.textContent='Farklı bir hedef şekil seç.';redraw();return;}
          if(state.edges.length>=60){status.textContent='En fazla 60 ok eklenebilir.';return;}
          if(!state.edges.some(e=>e.from===source&&e.to===node.id)){state.edges.push({from:source,to:node.id,label:''});emit();}
          source=null;connecting=false;connectBtn.setAttribute('aria-pressed','false');status.textContent='Ok eklendi. Etiketini aşağıdan yazabilirsin.';redraw();
        });
        let drag=null;
        title.addEventListener('pointerdown',e=>{if(readOnly||connecting)return;drag={x:e.clientX,y:e.clientY,left:node.x,top:node.y};title.setPointerCapture(e.pointerId);});
        title.addEventListener('pointermove',e=>{if(!drag)return;node.x=Math.max(0,drag.left+e.clientX-drag.x);node.y=Math.max(0,drag.top+e.clientY-drag.y);el.style.left=node.x+'px';el.style.top=node.y+'px';drawLines();});
        title.addEventListener('pointerup',()=>{if(drag){drag=null;emit();redraw();}});
        const input=document.createElement('textarea');input.value=node.text||'';input.placeholder='Buraya yaz';input.maxLength=150;input.setAttribute('aria-label',(types[node.type]||'Şekil')+' metni');input.readOnly=readOnly;
        input.addEventListener('input',()=>{node.text=input.value;emit();});
        const del=document.createElement('button');del.type='button';del.className='diagram-delete';del.textContent='Şekli sil';del.setAttribute('aria-label',(types[node.type]||'Şekil')+' sil');
        del.addEventListener('click',()=>{state.nodes=state.nodes.filter(n=>n.id!==node.id);state.edges=state.edges.filter(e=>e.from!==node.id&&e.to!==node.id);emit();redraw();});
        el.append(shape,title,input);
        if (!readOnly) {
          const resize=document.createElement('button'); resize.type='button'; resize.className='diagram-resize';
          resize.setAttribute('aria-label',(types[node.type]||'Şekil')+' boyutunu değiştir');
          resize.title='Boyutlandırmak için sürükle; klavye ile ok tuşlarını kullan';
          resize.textContent='↘';
          let sizing=null;
          function applySize(width,height) {
            node.width=Math.max(120,Math.min(500,Math.round(width)));
            node.height=Math.max(75,Math.min(350,Math.round(height)));
            el.style.width=node.width+'px'; el.style.height=node.height+'px';
            stage.style.width=Math.max(800,...state.nodes.map(n=>Number(n.x)+widthOf(n)+90))+'px';
            stage.style.height=Math.max(620,...state.nodes.map(n=>Number(n.y)+heightOf(n)+80))+'px';
            drawLines();
          }
          resize.addEventListener('pointerdown',e=>{e.preventDefault();sizing={x:e.clientX,y:e.clientY,width:widthOf(node),height:heightOf(node)};resize.setPointerCapture(e.pointerId);});
          resize.addEventListener('pointermove',e=>{if(sizing)applySize(sizing.width+e.clientX-sizing.x,sizing.height+e.clientY-sizing.y);});
          resize.addEventListener('pointerup',()=>{if(sizing){sizing=null;emit();redraw();}});
          resize.addEventListener('pointercancel',()=>{if(sizing){sizing=null;emit();redraw();}});
          resize.addEventListener('keydown',e=>{
            const delta={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];
            if(delta){e.preventDefault();applySize(widthOf(node)+delta[0],heightOf(node)+delta[1]);emit();}
          });
          el.append(del,resize);
        }
        stage.append(el);
      });
      drawLines();
    }
    if(!readOnly)for(const [type,label] of Object.entries(types))button('+ '+label,()=>{
      if(state.nodes.length>=40){status.textContent='En fazla 40 şekil eklenebilir.';return;}
      const bottom=state.nodes.length?Math.max(...state.nodes.map(n=>Number(n.y)+heightOf(n)+55)):20;
      state.nodes.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),type,text:'',x:200,y:bottom});emit();redraw();canvas.scrollTop=canvas.scrollHeight;
    });
    const connectBtn=button('Ok oluştur',()=>{connecting=!connecting;source=null;connectBtn.setAttribute('aria-pressed',String(connecting));status.textContent=connecting?'Okun başlayacağı şekli seç.':'Ok oluşturma iptal edildi.';redraw();});connectBtn.setAttribute('aria-pressed','false');
    if(readOnly){toolbar.classList.add('hidden');help.classList.add('hidden');status.classList.add('hidden');}
    host.append(toolbar,help,status,canvas,edgeList);redraw();
  },
  renderReadOnly(host, saved, initial) { this.render(host,saved,()=>{},initial,true); },
  /* Öğrenci cevabı: Atölye akış cevabında Python kodu, eski cevapta salt okunur diyagram. */
  renderAnswer(host, saved) {
    let o = null;
    try { o = JSON.parse(saved); } catch (_) {}
    if (o && typeof o.py === 'string') {
      const pre = document.createElement('pre');
      pre.className = 'answer-code';
      pre.textContent = o.py || '# Kod boş';
      // Diyagramın kendisi istenirse tasarımcıda açılır (yalnızca görüntüleme; değişiklik kaydedilmez).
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
      host.append(pre, btn);
      return;
    }
    this.renderReadOnly(host, saved, null);
  }
};
