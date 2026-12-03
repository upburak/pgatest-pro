/* Öğrencinin çizimini {nodes, edges} olarak saklayan akış diyagramı editörü. */
'use strict';
window.PGADiagram = {
  render(host, saved, onChange, initial, readOnly = false) {
    let state;
    try { state = saved ? JSON.parse(saved) : structuredClone(initial || {nodes: [], edges: []}); }
    catch (_) { state = structuredClone(initial || {nodes: [], edges: []}); }
    if (!state || !Array.isArray(state.nodes) || !Array.isArray(state.edges)) state = {nodes: [], edges: []};
    const types = {start:'Başla / Bitir', input:'Girdi / Çıktı', process:'İşlem', decision:'Karar'};
    const ns = 'http://www.w3.org/2000/svg', W = 170, H = 100;
    const arrowId = 'arrow-' + Math.random().toString(36).slice(2);
    const emit = () => onChange(JSON.stringify(state));
    const toolbar = document.createElement('div'); toolbar.className = 'diagram-tools';
    const help = document.createElement('p'); help.className = 'diagram-help';
    help.textContent = 'Şekil ekle, içini yaz ve başlığından sürükle. Ok oluştur için önce kaynak, sonra hedef şekli seç.';
    const canvas = document.createElement('div'); canvas.className = 'diagram-canvas';
    const stage = document.createElement('div'); stage.className = 'diagram-stage';
    const svg = document.createElementNS(ns, 'svg'); svg.classList.add('diagram-lines');
    stage.append(svg); canvas.append(stage);
    const edgeList = document.createElement('div'); edgeList.className = 'diagram-edge-list';
    const status = document.createElement('p'); status.className = 'diagram-status'; status.setAttribute('aria-live','polite');
    let source = null, connecting = false;
    function button(text, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = text; b.addEventListener('click',fn); toolbar.append(b); return b; }
    function svgEl(tag, attrs) { const e = document.createElementNS(ns,tag); for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,String(v)); return e; }
    function drawLines() {
      svg.replaceChildren();
      const defs=svgEl('defs',{}), marker=svgEl('marker',{id:arrowId,viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:7,markerHeight:7,orient:'auto'});
      marker.append(svgEl('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'#40546b'})); defs.append(marker); svg.append(defs);
      state.edges.forEach(edge => {
        const a=state.nodes.find(n=>n.id===edge.from), b=state.nodes.find(n=>n.id===edge.to); if(!a||!b)return;
        let x1,y1,x2,y2,d,lx,ly;
        if (b.y >= a.y + H) {
          x1=a.x+W/2; y1=a.y+H; x2=b.x+W/2; y2=b.y;
          const mid=(y1+y2)/2; d=`M ${x1} ${y1} V ${mid} H ${x2} V ${y2}`; lx=x1+5; ly=mid-5;
        } else {
          const right=Math.max(a.x,b.x)+W+35; x1=a.x+W; y1=a.y+H/2; x2=b.x+W; y2=b.y+H/2;
          d=`M ${x1} ${y1} H ${right} V ${y2} H ${x2}`; lx=right+5; ly=(y1+y2)/2;
        }
        svg.append(svgEl('path',{d,fill:'none',stroke:'#40546b','stroke-width':2,'marker-end':`url(#${arrowId})`}));
        if(edge.label){ const t=svgEl('text',{x:lx,y:ly,class:'diagram-line-label'});t.textContent=edge.label;svg.append(t); }
      });
    }
    function redraw() {
      stage.querySelectorAll('.diagram-node').forEach(n=>n.remove()); edgeList.replaceChildren();
      stage.style.width=Math.max(800,...state.nodes.map(n=>Number(n.x)+W+90))+'px';
      stage.style.height=Math.max(620,...state.nodes.map(n=>Number(n.y)+H+80))+'px';
      state.edges.forEach((edge,index)=>{
        const a=state.nodes.find(n=>n.id===edge.from), b=state.nodes.find(n=>n.id===edge.to);if(!a||!b)return;
        if(readOnly)return;
        const row=document.createElement('label'), caption=document.createElement('span');
        caption.textContent=(a.text || types[a.type])+' → '+(b.text || types[b.type]);
        const label=document.createElement('input');label.value=edge.label||'';label.maxLength=40;label.placeholder='Ok etiketi (Evet / Hayır)';label.setAttribute('aria-label','Ok etiketi');
        label.addEventListener('input',()=>{edge.label=label.value;emit();drawLines();});
        const del=document.createElement('button');del.type='button';del.className='btn sm';del.textContent='Oku sil';del.addEventListener('click',()=>{state.edges.splice(index,1);emit();redraw();});
        row.append(caption,label,del);edgeList.append(row);
      });
      state.nodes.forEach(node=>{
        const el=document.createElement('div');el.className='diagram-node diagram-'+node.type;el.dataset.nodeId=String(node.id);el.style.left=node.x+'px';el.style.top=node.y+'px';
        if(source===node.id)el.classList.add('selected');
        const shape=svgEl('svg',{viewBox:'0 0 170 100',class:'diagram-shape','aria-hidden':'true'});
        if(node.type==='start')shape.append(svgEl('rect',{x:2,y:2,width:166,height:96,rx:48}));
        else if(node.type==='decision')shape.append(svgEl('polygon',{points:'85,2 168,50 85,98 2,50'}));
        else if(node.type==='input')shape.append(svgEl('polygon',{points:'24,2 168,2 146,98 2,98'}));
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
        el.append(shape,title,input);if(!readOnly)el.append(del);stage.append(el);
      });
      drawLines();
    }
    if(!readOnly)for(const [type,label] of Object.entries(types))button('+ '+label,()=>{
      if(state.nodes.length>=40){status.textContent='En fazla 40 şekil eklenebilir.';return;}
      const bottom=state.nodes.length?Math.max(...state.nodes.map(n=>Number(n.y)+H+55)):20;
      state.nodes.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),type,text:'',x:200,y:bottom});emit();redraw();canvas.scrollTop=canvas.scrollHeight;
    });
    const connectBtn=button('Ok oluştur',()=>{connecting=!connecting;source=null;connectBtn.setAttribute('aria-pressed',String(connecting));status.textContent=connecting?'Okun başlayacağı şekli seç.':'Ok oluşturma iptal edildi.';redraw();});connectBtn.setAttribute('aria-pressed','false');
    if(readOnly){toolbar.classList.add('hidden');help.classList.add('hidden');status.classList.add('hidden');}
    host.append(toolbar,help,status,canvas,edgeList);redraw();
  },
  renderReadOnly(host, saved, initial) { this.render(host,saved,()=>{},initial,true); }
};
