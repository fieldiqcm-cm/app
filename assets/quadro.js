/* FieldIQ · Quadro tático nas dúvidas
   - A gestão desenha um lance (peças, setas, zonas, passos) e envia-o como mensagem.
   - A mensagem guarda o quadro em texto: "[[quadro]]" + JSON. A app do jogador mostra-o animado.
   - Usado em gestao.html (editor + mensagens) e index.html (mensagens). */
(function(){
  'use strict';
  var MARCA = '[[quadro]]';
  var W = 300, H = 380, R = 11;
  var COR = {tu:'#C9A453', col:'#9A9488', adv:'#E0544A', bola:'#FFFFFF'};
  var uid = 1; function nid(){ return 'p' + (uid++) + Math.random().toString(36).slice(2, 6); }
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function cl(x){ return Math.max(0, Math.min(1, x)); }
  function ease(t){ return t < .5 ? 2*t*t : 1 - Math.pow(-2*t + 2, 2) / 2; }
  function PASSO(o){ var p = {pecas:[], setas:[], zonas:[], linhas:[], txt:''}; for (var k in o) p[k] = o[k]; return p; }

  // ---------- estilos (só uma vez) ----------
  var CSS = '.fq-board{position:relative;border-radius:14px;overflow:hidden;background:#13201A;border:1px solid #24382d;touch-action:none}' +
  '.fq-board svg{display:block;width:100%;height:auto;user-select:none;-webkit-user-select:none}' +
  '.fq-msg{width:min(100%,340px);background:#23201C;border:1px solid rgba(201,164,83,.45);border-radius:16px;overflow:hidden;color:#F2EEE2;font-family:Mulish,system-ui,sans-serif}' +
  '.fq-msg .fq-board{border:0;border-radius:0}' +
  '.fq-dots{display:flex;gap:4px;padding:8px 12px 0}.fq-dots i{height:3px;flex:1;border-radius:2px;background:#3a352d}.fq-dots i.on{background:#C9A453}' +
  '.fq-bar{display:flex;align-items:center;gap:10px;padding:10px 12px}' +
  '.fq-play{width:40px;height:40px;border-radius:50%;border:0;background:#C9A453;color:#1B1815;display:grid;place-items:center;flex:none;cursor:pointer}' +
  '.fq-tx{font-size:14px;line-height:1.35;flex:1;min-width:0}' +
  '.fq-ctl{display:flex;gap:6px;flex:none}.fq-ctl button{width:36px;height:36px;border-radius:10px;border:1px solid #2F2B25;background:#12110F;color:#B8B2A4;display:grid;place-items:center;cursor:pointer}' +
  '.fq-msg.fq-full{position:fixed;inset:0;z-index:9999;width:auto;border-radius:0;display:flex;flex-direction:column;justify-content:center;background:#0B0A09;padding:max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom))}' +
  '.fq-msg.fq-full .fq-board,.fq-msg:fullscreen .fq-board{max-width:min(100%,calc((100vh - 150px)*.79));margin:0 auto;width:100%}' +
  '.fq-msg:fullscreen{display:flex;flex-direction:column;justify-content:center;background:#0B0A09;padding:12px}' +
  '.fq-ov{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,.72);display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:max(10px,env(safe-area-inset-top)) 10px 30px}' +
  '.fq-ed{width:min(100%,560px);background:#1B1916;border:1px solid #2F2B25;border-radius:20px;padding:14px;color:#F2EEE2;font-family:Mulish,system-ui,sans-serif}' +
  '.fq-ed h3{font-family:"Playfair Display",Georgia,serif;font-size:22px;margin:0}.fq-ed h3 em{color:#E2C27A}' +
  '.fq-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}' +
  '.fq-x{width:40px;height:40px;border-radius:12px;border:1px solid #2F2B25;background:#23201C;color:#F2EEE2;font-size:20px;cursor:pointer}' +
  '.fq-seg{display:flex;flex-wrap:wrap;gap:4px;padding:4px;border-radius:14px;background:#12110F;border:1px solid #2F2B25;margin-bottom:8px}' +
  '.fq-seg button{flex:1 1 auto;min-height:38px;padding:0 8px;border:0;border-radius:10px;background:none;color:#B8B2A4;font:800 12.5px Mulish,sans-serif;cursor:pointer}' +
  '.fq-seg button[aria-pressed=true]{background:#23201C;color:#E2C27A;box-shadow:inset 0 0 0 1px rgba(201,164,83,.45)}' +
  '.fq-pre{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 8px;font-size:12.5px;color:#8B8478}' +
  '.fq-pre button{min-height:34px;padding:0 11px;border-radius:99px;border:1px dashed #4a4236;background:none;color:#B8B2A4;font:700 12.5px Mulish,sans-serif;cursor:pointer}' +
  '.fq-pre .fq-meu{border-style:solid;border-color:rgba(201,164,83,.45);color:#E2C27A}.fq-pre .fq-mx{width:28px;padding:0;margin-left:-4px;border:0;color:#8B8478}' +
  '.fq-tools{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px}' +
  '.fq-tl{display:flex;align-items:center;gap:6px;min-height:40px;padding:0 10px;border-radius:12px;border:1px solid #2F2B25;background:#23201C;color:#F2EEE2;font:700 13px Mulish,sans-serif;cursor:pointer}' +
  '.fq-tl[aria-pressed=true]{background:#C9A453;color:#1B1815;border-color:#C9A453}.fq-tl svg{width:17px;height:17px;flex:none}' +
  '.fq-ed .fq-board{max-width:420px;margin:0 auto}' +
  '.fq-steps{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 8px}' +
  '.fq-st{min-height:38px;padding:0 13px;border-radius:99px;border:1px solid #2F2B25;background:#23201C;color:#F2EEE2;font:800 13px Mulish,sans-serif;cursor:pointer}' +
  '.fq-st[aria-current=true]{border-color:#C9A453;color:#E2C27A}.fq-st.fq-add{color:#E2C27A}' +
  '.fq-in{width:100%;min-height:44px;border-radius:12px;border:1px solid #2F2B25;background:#12110F;color:#F2EEE2;font:16px Mulish,sans-serif;padding:0 12px;box-sizing:border-box}' +
  '.fq-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
  '.fq-bt{min-height:44px;padding:0 15px;border-radius:14px;border:1px solid #2F2B25;background:#23201C;color:#F2EEE2;font:800 14px Mulish,sans-serif;cursor:pointer}' +
  '.fq-bt.fq-gold{background:#C9A453;color:#1B1815;border-color:#C9A453;margin-left:auto}' +
  '.fq-gq{display:flex;gap:8px;margin-top:10px}' +
  '.fq-dica{font-size:12.5px;color:#8B8478;margin:8px 0 0;line-height:1.45}' +
  '.fq-lab{position:absolute;width:64px;height:38px;margin:-19px 0 0 -32px;border-radius:10px;border:2px solid #C9A453;background:#12110F;color:#F2EEE2;font:800 16px Mulish,sans-serif;text-align:center;z-index:3}' +
  '@media (prefers-reduced-motion:reduce){.fq-board *{animation:none!important}}';
  function poeCss(){ if (document.getElementById('fq-css')) return; var s = document.createElement('style'); s.id = 'fq-css'; s.textContent = CSS; document.head.appendChild(s); }

  // ---------- desenho ----------
  function campo(tipo){
    var s = '<rect width="'+W+'" height="'+H+'" fill="#13201A"/>' + [0,1,2,3,4,5,6].map(function(i){ return '<rect x="0" y="'+(i*56)+'" width="'+W+'" height="28" fill="#162519"/>'; }).join('') +
      '<g fill="none" stroke="#E8E2D0" stroke-opacity=".32" stroke-width="1.4"><rect x="8" y="8" width="'+(W-16)+'" height="'+(H-16)+'"/>';
    function area(y, dir, a, b, c){ return '<rect x="'+(150-a/2)+'" y="'+(dir>0?y:y-b)+'" width="'+a+'" height="'+b+'"/><rect x="'+(150-c/2)+'" y="'+(dir>0?y:y-b*.38)+'" width="'+c+'" height="'+(b*.38)+'"/><path d="M'+(150-b*.55)+' '+(y+dir*b)+'a'+(b*.62)+' '+(b*.62)+' 0 0 '+(dir>0?0:1)+' '+(b*1.1)+' 0"/>'; }
    if (tipo === 'int') s += area(8,1,140,46,66) + area(H-8,-1,140,46,66) + '<path d="M8 '+(H/2)+'h'+(W-16)+'"/><circle cx="150" cy="'+(H/2)+'" r="30"/>';
    else if (tipo === 'def') s += area(H-8,-1,160,64,76) + '<path d="M110 8a40 40 0 0 0 80 0"/>';
    else s += area(8,1,160,64,76) + '<path d="M110 '+(H-8)+'a40 40 0 0 1 80 0"/>';
    return s + '</g>';
  }
  function defs(u){ return '<defs><marker id="mp'+u+'" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#E2C27A"/></marker><marker id="mc'+u+'" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#F2EEE2"/></marker></defs>'; }
  function eBola(t){ return t === 'passe' || t === 'cruz'; }
  function ponto(s, u){
    if (s.t === 'passe' || s.t === 'reta' || s.t === 'cond') return {x: s.x1+(s.x2-s.x1)*u, y: s.y1+(s.y2-s.y1)*u};
    var k = s.t === 'cruz' ? .32 : .18, mx = (s.x1+s.x2)/2, my = (s.y1+s.y2)/2, dx = s.x2-s.x1, dy = s.y2-s.y1, cx = mx-dy*k, cy = my+dx*k, v = 1-u;
    return {x: v*v*s.x1+2*v*u*cx+u*u*s.x2, y: v*v*s.y1+2*v*u*cy+u*u*s.y2};
  }
  function traco(s, u){ var p = ponto(s, u); if (s.t !== 'cond') return p; var L = Math.hypot(s.x2-s.x1, s.y2-s.y1) || 1, nx = -(s.y2-s.y1)/L, ny = (s.x2-s.x1)/L, o = 4.5*Math.sin(u*Math.PI*Math.max(3, L/14))*Math.min(1, u*6, (1-u)*6); return {x: p.x+nx*o, y: p.y+ny*o}; }
  function seta(s, i, op, f, u){
    if (f <= 0) return ''; var c = eBola(s.t), n = Math.max(2, Math.round((s.t === 'cond' ? 60 : 24)*f)), d = '';
    for (var k = 0; k <= n; k++){ var p = traco(s, f*k/n); d += (k ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1); }
    return '<path data-k="s'+i+'" d="'+d+'" fill="none" stroke="'+(c?'#E2C27A':'#F2EEE2')+'" stroke-width="2.4" '+(c||s.t==='cond'?'':'stroke-dasharray="6 5"')+' marker-end="url(#'+(c?'mp':'mc')+u+')" opacity="'+op+'" stroke-linecap="round" stroke-linejoin="round" style="cursor:pointer"/>';
  }
  // cada seta leva a peça onde começa (corridas e condução: jogador; passe e cruzamento: bola). Na condução a bola vai colada.
  function liga(P){
    var m = {}, usados = {};
    // 1.º os passes e cruzamentos ficam com a bola; 2.º as corridas e conduções ficam com o jogador
    function escolhe(i, s){ var best = null, bd = 26; P.pecas.forEach(function(p){ if (eBola(s.t) !== (p.t === 'bola')) return; var d = Math.hypot(p.x-s.x1, p.y-s.y1); if (d < bd && !usados[p.id]){ bd = d; best = p.id; } }); if (best){ m[i] = {id: best}; usados[best] = 1; } }
    P.setas.forEach(function(s, i){ if (eBola(s.t)) escolhe(i, s); });
    P.setas.forEach(function(s, i){ if (!eBola(s.t)) escolhe(i, s); });
    // quem corre ou conduz com a bola junto aos pés leva-a com ele (se a bola não for passada nesse passo)
    P.setas.forEach(function(s, i){ if (eBola(s.t) || !m[i]) return; var j = P.pecas.filter(function(p){ return p.id === m[i].id; })[0];
      var b = P.pecas.filter(function(p){ return p.t === 'bola' && !usados[p.id]; }).sort(function(a, c){ return Math.hypot(a.x-j.x, a.y-j.y) - Math.hypot(c.x-j.x, c.y-j.y); })[0];
      if (b && Math.hypot(b.x-j.x, b.y-j.y) < 26){ m[i].bola = b.id; m[i].bdx = b.x-j.x; m[i].bdy = b.y-j.y; usados[b.id] = 1; } });
    return m;
  }
  // tempos de cada seta no passo (0..1): as corridas vão de 0 a .75; um passe que acaba onde uma corrida acaba chega ao mesmo tempo que o jogador
  function janela(P, i){
    var s = P.setas[i];
    if (!eBola(s.t)) return [0, .75];
    var encontro = P.setas.some(function(r){ return !eBola(r.t) && Math.hypot(r.x2-s.x2, r.y2-s.y2) < 34; });
    return encontro ? [.3, .75] : [.4, 1];
  }
  function fimPos(P){ var m = liga(P), pos = {}; P.pecas.forEach(function(p){ pos[p.id] = {x: p.x, y: p.y}; });
    Object.keys(m).forEach(function(i){ var s = P.setas[i], o = m[i]; pos[o.id] = {x: s.x2, y: s.y2}; if (o.bola) pos[o.bola] = {x: s.x2+o.bdx, y: s.y2+o.bdy}; });
    // bola passada para onde um colega chega: fica aos pés dele (ligeiramente ao lado, para se ver o número)
    Object.keys(m).forEach(function(i){ var s = P.setas[i]; if (!eBola(s.t)) return; var r = P.setas.filter(function(r){ return !eBola(r.t) && Math.hypot(r.x2-s.x2, r.y2-s.y2) < 34; })[0]; if (r) pos[m[i].id] = {x: r.x2+8, y: r.y2-8}; });
    return pos; }
  function peca(p, x, y){
    var c = COR[p.t];
    if (p.t === 'bola') return '<g data-id="'+esc(p.id)+'" style="cursor:grab"><circle cx="'+x+'" cy="'+y+'" r="6" fill="#fff" stroke="#111" stroke-width="1.2"/><circle cx="'+x+'" cy="'+y+'" r="10" fill="transparent"/></g>';
    var adv = p.t === 'adv', lab = String(p.n || (p.t === 'tu' ? 'TU' : '')).slice(0, 3), fs = lab.length > 2 ? 8 : (p.t === 'tu' && !p.n ? 9 : 11);
    return '<g data-id="'+esc(p.id)+'" style="cursor:grab">' + (p.foco ? '<circle cx="'+x+'" cy="'+y+'" r="'+(R+6)+'" fill="none" stroke="#E2C27A" stroke-width="2"><animate attributeName="r" values="'+(R+4)+';'+(R+9)+';'+(R+4)+'" dur="1.6s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values="1;.35;1" dur="1.6s" repeatCount="indefinite"/></circle>' : '') +
      '<circle cx="'+x+'" cy="'+y+'" r="'+R+'" fill="'+(adv?'#1A0F0E':c)+'" stroke="'+(adv?c:'#0b0a09')+'" stroke-width="'+(adv?2.6:1.5)+'"/>' +
      (lab ? '<text x="'+x+'" y="'+(y+fs*.38)+'" text-anchor="middle" font-family="Mulish,sans-serif" font-weight="800" font-size="'+fs+'" fill="'+(adv?c:'#1B1815')+'">'+esc(lab)+'</text>' : '') +
      '<circle cx="'+x+'" cy="'+y+'" r="20" fill="transparent"/></g>';
  }
  var nSvg = 0;
  // passo k: ta (0..1) anima as setas do passo; t (0..1) leva para o passo seguinte
  function svg(q, k, ta, t, ed){
    var a = q.passos[k], b = q.passos[k+1], u = 'q' + (++nSvg % 1e6);
    var s = '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Quadro tático, passo '+(k+1)+'">' + defs(u) + campo(q.campo);
    var fz = ta == null ? 1 : cl(ta*3);
    a.zonas.forEach(function(z, i){ s += '<rect data-k="z'+i+'" x="'+z.x+'" y="'+z.y+'" width="'+z.w+'" height="'+z.h+'" rx="7" fill="#C9A453" fill-opacity="'+(.12*fz)+'" stroke="#C9A453" stroke-opacity="'+fz+'" stroke-dasharray="5 4" stroke-width="1.6"/>'; });
    var m = liga(a), quem = {}; Object.keys(m).forEach(function(i){ quem[m[i].id] = {i: +i}; if (m[i].bola) quem[m[i].bola] = {i: +i, dx: m[i].bdx, dy: m[i].bdy}; });
    function tr(i){ var w = janela(a, i); return cl((ta-w[0])/(w[1]-w[0])); }
    var fp = fimPos(a), pos = {};
    a.pecas.forEach(function(p){ var x = p.x, y = p.y, q2 = quem[p.id];
      if (q2 && ta != null){ var pp = ponto(a.setas[q2.i], ease(tr(q2.i))); x = pp.x+(q2.dx||0); y = pp.y+(q2.dy||0); }
      if (t > 0){ x = fp[p.id].x; y = fp[p.id].y; var n = b && b.pecas.filter(function(r){ return r.id === p.id; })[0]; if (n){ var e = ease(t); x += (n.x-x)*e; y += (n.y-y)*e; } }
      pos[p.id] = {x: x, y: y}; });
    (a.linhas || []).forEach(function(l, i){ var pts = l.map(function(id){ return pos[id]; }).filter(Boolean); if (pts.length > 1) s += '<polyline data-k="l'+i+'" points="'+pts.map(function(p){ return p.x.toFixed(1)+','+p.y.toFixed(1); }).join(' ')+'" fill="none" stroke="#E0544A" stroke-opacity=".75" stroke-width="2.2" stroke-linejoin="round" style="cursor:pointer"/>'; });
    if (ed && ed.linhaNova && ed.linhaNova.length){ var pts = ed.linhaNova.map(function(id){ return pos[id]; }).filter(Boolean); if (pts.length) s += '<polyline points="'+pts.map(function(p){ return p.x+','+p.y; }).join(' ')+'" fill="none" stroke="#E0544A" stroke-width="2.2" stroke-dasharray="3 3"/>'; }
    a.setas.forEach(function(x, i){ s += seta(x, i, t > 0 ? Math.max(0, 1-t*2) : 1, ta == null ? 1 : tr(i), u); });
    var ord = ['adv','col','tu','bola'];
    a.pecas.slice().sort(function(p, r){ return ord.indexOf(p.t) - ord.indexOf(r.t); }).forEach(function(p){ s += peca(p, pos[p.id].x, pos[p.id].y); });
    if (ed && ['mover','apagar','foco','linha'].indexOf(ed.tool) < 0) s += '<rect width="'+W+'" height="'+H+'" fill="transparent"/>';
    return s + '</svg>';
  }
  // animação: corre do passo "de" até ao fim
  function toca(box, q, de, cb){
    var ctl = {parar: false}, k = de || 0, DA = 1700, DT = 1000, PAUSA = 1200;
    function anima(dur, fn, fim){ var t0 = performance.now(); function f(n){ if (ctl.parar) return; var t = Math.min(1, (n-t0)/dur); fn(t); if (t < 1) requestAnimationFrame(f); else fim(); } requestAnimationFrame(f); }
    function espera(ms, fn){ setTimeout(function(){ if (!ctl.parar) fn(); }, ms); }
    function passo(){ if (cb.passo) cb.passo(k); var tem = q.passos[k].setas.length > 0; box.innerHTML = svg(q, k, 0, 0);
      espera(450, function(){ anima(tem ? DA : 1, function(ta){ box.innerHTML = svg(q, k, ta, 0); }, function(){
        if (k >= q.passos.length-1){ if (cb.fim) cb.fim(); return; }
        espera(PAUSA, function(){ anima(DT, function(t){ box.innerHTML = svg(q, k, 1, t); }, function(){ k++; passo(); }); }); }); }); }
    passo(); return ctl;
  }

  // ---------- mensagem com o quadro (gestão e jogador) ----------
  var IC = {ant:'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>', seg:'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>', play:'<svg width="16" height="16" viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z" fill="currentColor"/></svg>', rep:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg>', full:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>'};
  function valido(q){ return q && Array.isArray(q.passos) && q.passos.length && q.passos.every(function(p){ return Array.isArray(p.pecas) && Array.isArray(p.setas); }); }
  function ler(t){ if (!ehQuadro(t)) return null; try { var q = JSON.parse(String(t).slice(MARCA.length)); if (!valido(q)) return null; q.passos = q.passos.map(PASSO); return q; } catch(e){ return null; } }
  function ehQuadro(t){ return typeof t === 'string' && t.indexOf(MARCA) === 0; }
  function mensagem(q){
    poeCss();
    var m = document.createElement('div'); m.className = 'fq-msg';
    m.innerHTML = '<div class="fq-board"></div><div class="fq-dots">' + q.passos.map(function(){ return '<i></i>'; }).join('') + '</div><div class="fq-bar"><button type="button" class="fq-play" aria-label="Ver o lance">'+IC.play+'</button><span class="fq-tx"></span><span class="fq-ctl"><button type="button" data-q="ant" aria-label="Passo anterior">'+IC.ant+'</button><button type="button" data-q="seg" aria-label="Passo seguinte">'+IC.seg+'</button><button type="button" data-q="full" aria-label="Ecrã inteiro">'+IC.full+'</button></span></div>';
    var box = m.querySelector('.fq-board'), tx = m.querySelector('.fq-tx'), dots = [].slice.call(m.querySelectorAll('.fq-dots i')), pl = m.querySelector('.fq-play'), k = 0, ctl = null;
    if (q.passos.length < 2) m.querySelector('.fq-dots').hidden = true;
    function marca(i){ k = i; tx.textContent = q.passos[i].txt || (i === 0 ? 'Toca ▶ para ver o lance.' : ''); dots.forEach(function(d, j){ d.classList.toggle('on', j <= i); }); }
    function mostra(i){ if (ctl) ctl.parar = true; ctl = null; marca(i); box.innerHTML = svg(q, i, null, 0); pl.innerHTML = IC.play; pl.setAttribute('aria-label', 'Ver o lance'); }
    function fim(){ ctl = null; }
    function joga(){ if (ctl) ctl.parar = true; var de = k >= q.passos.length-1 ? 0 : k; pl.innerHTML = IC.rep; pl.setAttribute('aria-label', 'Repetir'); ctl = toca(box, q, de, {passo: marca, fim: fim}); }
    pl.addEventListener('click', joga);
    m.querySelector('.fq-ctl').addEventListener('click', function(e){ var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.q === 'ant') mostra(Math.max(0, k-1));
      if (b.dataset.q === 'seg' && k < q.passos.length-1){ if (ctl) ctl.parar = true; ctl = toca(box, q, k, {passo: marca, fim: fim}); }
      if (b.dataset.q === 'full'){
        if (document.fullscreenElement){ document.exitFullscreen().catch(function(){}); return; }
        if (m.classList.contains('fq-full')){ m.classList.remove('fq-full'); return; }
        var r = m.requestFullscreen ? m.requestFullscreen() : null; if (r && r.catch) r.catch(function(){ m.classList.add('fq-full'); }); else if (!r) m.classList.add('fq-full'); } });
    mostra(0);
    return {el: m, joga: joga};
  }
  // troca, dentro de "root", cada [data-fq] (texto da mensagem) pelo quadro animado
  function montar(root){
    [].slice.call((root || document).querySelectorAll('[data-fq]')).forEach(function(el){
      var q = ler(el.getAttribute('data-fq')); el.removeAttribute('data-fq');
      if (!q){ el.textContent = 'Lance no quadro tático (não foi possível abrir).'; return; }
      el.textContent = ''; el.appendChild(mensagem(q).el);
    });
  }

  // ---------- modelos prontos ----------
  var PRE = {
    vazio: function(){ return {campo:'ofe', passos:[PASSO({pecas:[{id:nid(),t:'tu',x:150,y:250}]})]}; },
    lateral: function(){ var L=nid(),T=nid(),B=nid(),C=nid(),a1=nid(),a2=nid(),a3=nid();
      var p1 = PASSO({pecas:[{id:L,t:'col',n:'2',x:262,y:250},{id:B,t:'bola',x:270,y:236},{id:T,t:'tu',x:150,y:230,foco:true},{id:C,t:'col',n:'9',x:140,y:110},{id:a1,t:'adv',x:236,y:196},{id:a2,t:'adv',x:180,y:170},{id:a3,t:'adv',x:118,y:160}],txt:'A bola chega ao lateral. Repara onde estás.'});
      var p2 = PASSO({pecas:p1.pecas.map(function(p){ var o = clone(p); o.foco = false; return o; }),setas:[{t:'corrida',x1:150,y1:230,x2:212,y2:188}],zonas:[{x:190,y:160,w:52,h:44}],txt:'Aproxima-te por dentro: dás-lhe uma linha de passe curta.'});
      var p3 = PASSO({pecas:p2.pecas.map(function(p){ var o = clone(p); if (o.id === T){ o.x = 212; o.y = 188; } return o; }),setas:[{t:'passe',x1:270,y1:236,x2:214,y2:180},{t:'cond',x1:212,y1:188,x2:170,y2:132}],txt:'Recebes orientado para dentro e conduzes para o espaço.'});
      return {campo:'ofe', passos:[p1,p2,p3]}; },
    pressao: function(){ var T=nid(),B=nid(),D=nid(),c1=nid(),a1=nid(),a2=nid();
      var p1 = PASSO({pecas:[{id:D,t:'adv',n:'4',x:110,y:60},{id:B,t:'bola',x:120,y:70},{id:a2,t:'adv',n:'5',x:200,y:58},{id:a1,t:'adv',n:'8',x:150,y:120},{id:T,t:'tu',x:150,y:170},{id:c1,t:'col',x:230,y:150}],linhas:[[D,a2]],txt:'O central adversário tem a bola. Onde pressionas?'});
      var p2 = PASSO({pecas:clone(p1.pecas),setas:[{t:'corrida',x1:150,y1:170,x2:132,y2:98}],zonas:[{x:170,y:36,w:60,h:44}],txt:'Corres em curva: tapas o passe para o outro central e empurras para fora.'});
      return {campo:'ofe', passos:[p1,p2]}; },
    linha: function(){ var a=[nid(),nid(),nid(),nid()],T=nid(),B=nid(),c=nid();
      var p1 = PASSO({pecas:[{id:a[0],t:'adv',x:60,y:96},{id:a[1],t:'adv',x:120,y:90},{id:a[2],t:'adv',x:180,y:90},{id:a[3],t:'adv',x:240,y:96},{id:c,t:'col',n:'8',x:150,y:200},{id:B,t:'bola',x:158,y:192},{id:T,t:'tu',x:212,y:130,n:'9'}],linhas:[a],txt:'Repara na linha defensiva: o espaço entre o 3.º e o 4.º.'});
      var p2 = PASSO({pecas:clone(p1.pecas),linhas:[a],setas:[{t:'reta',x1:212,y1:130,x2:212,y2:52},{t:'passe',x1:158,y1:192,x2:214,y2:58}],txt:'Atacas a profundidade nas costas da linha e o 8 mete a bola.'});
      return {campo:'ofe', passos:[p1,p2]}; }
  };

  // ---------- editor (gestão) ----------
  var TOOLS = [
    ['mover','Mover','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/></svg>'],
    ['tu','Tu','<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#C9A453"/></svg>'],
    ['col','Colega','<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#9A9488"/></svg>'],
    ['adv','Adversário','<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="#E0544A" stroke-width="2.5"/></svg>'],
    ['bola','Bola','<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#fff"/></svg>'],
    ['passe','Passe','<svg viewBox="0 0 24 24" fill="none" stroke="#E2C27A" stroke-width="2"><path d="M3 20L19 6"/><path d="M13 6h6v6"/></svg>'],
    ['cruz','Cruzamento','<svg viewBox="0 0 24 24" fill="none" stroke="#E2C27A" stroke-width="2"><path d="M3 18C6 4 16 3 21 12"/><path d="M21 6v6h-6"/></svg>'],
    ['corrida','Corrida','<svg viewBox="0 0 24 24" fill="none" stroke="#F2EEE2" stroke-width="2"><path d="M3 20C8 18 10 9 19 6" stroke-dasharray="3 3"/><path d="M13 5l6 1-2 6"/></svg>'],
    ['reta','Corrida reta','<svg viewBox="0 0 24 24" fill="none" stroke="#F2EEE2" stroke-width="2"><path d="M12 21V5" stroke-dasharray="3 3"/><path d="M7 9l5-5 5 5"/></svg>'],
    ['cond','Condução','<svg viewBox="0 0 24 24" fill="none" stroke="#F2EEE2" stroke-width="2"><path d="M3 19c2-1 1-4 4-5s2-4 5-5 2-4 5-4"/><circle cx="20" cy="4" r="2.2" fill="#fff" stroke="none"/></svg>'],
    ['zona','Zona','<svg viewBox="0 0 24 24" fill="none" stroke="#C9A453" stroke-width="2" stroke-dasharray="3 3"><rect x="4" y="5" width="16" height="14" rx="2"/></svg>'],
    ['foco','Foco','<svg viewBox="0 0 24 24" fill="none" stroke="#E2C27A" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="#C9A453" stroke="none"/></svg>'],
    ['linha','Linha defensiva','<svg viewBox="0 0 24 24" fill="none" stroke="#E0544A" stroke-width="2"><path d="M3 14l6-3 6 2 6-4"/></svg>'],
    ['apagar','Apagar','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>']
  ];
  // abrir({para: 'nome do jogador', guardados: {ler, gravar}, enviar: function(texto){}})
  function abrir(op){
    poeCss(); op = op || {};
    var Q = PRE.lateral(), cur = 0, hist = [], drag = null, E = {tool: 'mover', linhaNova: []}, meus = [];
    var ov = document.createElement('div'); ov.className = 'fq-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Quadro tático');
    ov.innerHTML = '<div class="fq-ed"><div class="fq-top"><h3>Quadro <em>tático</em>' + (op.para ? ' · ' + esc(op.para) : '') + '</h3><button type="button" class="fq-x" data-f="fechar" aria-label="Fechar">×</button></div>' +
      '<div class="fq-seg" role="group" aria-label="Campo"><button type="button" data-campo="ofe">Meio-campo ofensivo</button><button type="button" data-campo="def">Meio-campo defensivo</button><button type="button" data-campo="int">Campo inteiro</button></div>' +
      '<div class="fq-pre fq-meus" hidden></div>' +
      '<div class="fq-pre">Começar de: <button type="button" data-pre="vazio">Campo vazio</button><button type="button" data-pre="lateral">Bola no lateral</button><button type="button" data-pre="pressao">Pressão alta</button><button type="button" data-pre="linha">Atacar a linha</button></div>' +
      '<div class="fq-tools" role="toolbar" aria-label="Ferramentas">' + TOOLS.map(function(t){ return '<button type="button" class="fq-tl" data-tool="'+t[0]+'" aria-pressed="'+(t[0]==='mover')+'">'+t[2]+t[1]+'</button>'; }).join('') + '</div>' +
      '<div class="fq-board fq-edb"></div><div class="fq-steps"></div>' +
      '<input class="fq-in fq-cap" maxlength="140" placeholder="Texto deste passo (opcional)" aria-label="Texto deste passo">' +
      '<div class="fq-acts"><button type="button" class="fq-bt" data-f="ver">▶ Ver</button><button type="button" class="fq-bt" data-f="desf">Desfazer</button>' + (op.guardados ? '<button type="button" class="fq-bt" data-f="guardar">Guardar nos meus quadros</button>' : '') + '<button type="button" class="fq-bt fq-gold" data-f="enviar">Enviar ao jogador</button></div>' +
      '<div class="fq-gq" hidden><input class="fq-in fq-gqn" maxlength="40" placeholder="Nome do quadro (ex.: Apoio ao lateral)" aria-label="Nome do quadro"><button type="button" class="fq-bt fq-gold" data-f="gq-ok">Guardar</button></div>' +
      '<p class="fq-dica">Escolhe uma peça e toca no campo. As setas de corrida (curva, reta ou condução) levam o jogador onde começam; passe e cruzamento levam a bola. “+ Passo” continua o lance de onde as setas acabaram. Em Mover, toca num jogador (sem arrastar) para lhe mudar o número. Linha defensiva: toca nos adversários pela ordem e depois no relvado.</p></div>';
    document.body.appendChild(ov);
    var $ = function(s){ return ov.querySelector(s); }, ed = $('.fq-edb'), prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    function guarda(){ hist.push(clone(Q)); if (hist.length > 40) hist.shift(); }
    function desenha(){
      ed.innerHTML = svg(Q, cur, null, 0, E); ligaSvg();
      $('.fq-steps').innerHTML = Q.passos.map(function(p, i){ return '<button type="button" class="fq-st" data-st="'+i+'" aria-current="'+(i===cur)+'">Passo '+(i+1)+'</button>'; }).join('') + (Q.passos.length < 6 ? '<button type="button" class="fq-st fq-add" data-st="mais">+ Passo</button>' : '') + (Q.passos.length > 1 ? '<button type="button" class="fq-st" data-st="menos" aria-label="Apagar este passo">− Passo</button>' : '');
      $('.fq-cap').value = Q.passos[cur].txt || '';
      [].forEach.call(ov.querySelectorAll('[data-campo]'), function(b){ b.setAttribute('aria-pressed', b.dataset.campo === (Q.campo || 'ofe')); });
    }
    function pt(e){ var r = ed.querySelector('svg').getBoundingClientRect(); return {x: Math.round((e.clientX-r.left)/r.width*W), y: Math.round((e.clientY-r.top)/r.height*H)}; }
    function fechaLinha(){ if (E.linhaNova.length > 1){ guarda(); var P = Q.passos[cur]; (P.linhas = P.linhas || []).push(E.linhaNova.slice()); } E.linhaNova = []; }
    function editaNumero(p){
      var r = ed.querySelector('svg').getBoundingClientRect(), b = ed.getBoundingClientRect(), i = document.createElement('input');
      i.className = 'fq-lab'; i.maxLength = 3; i.value = p.n || (p.t === 'tu' ? 'TU' : ''); i.setAttribute('aria-label', 'Número ou letra do jogador');
      i.style.left = (r.left-b.left+p.x/W*r.width) + 'px'; i.style.top = (r.top-b.top+p.y/H*r.height) + 'px';
      var feito = false, pronto = false;
      setTimeout(function(){ ed.appendChild(i); i.focus(); i.select(); setTimeout(function(){ pronto = true; }, 250); }, 60);
      function ok(){ if (feito) return; feito = true; guarda(); var v = i.value.trim().toUpperCase().slice(0, 3); p.n = (p.t === 'tu' && v === 'TU') ? '' : v; desenha(); }
      i.addEventListener('keydown', function(e){ if (e.key === 'Enter') ok(); if (e.key === 'Escape'){ feito = true; desenha(); } });
      i.addEventListener('blur', function(){ if (pronto) ok(); else setTimeout(function(){ i.focus(); }, 0); });
    }
    function ligaSvg(){
      var s = ed.querySelector('svg');
      s.addEventListener('pointerdown', function(e){
        var P = Q.passos[cur], p = pt(e), g = e.target.closest('[data-id]'), k = e.target.getAttribute('data-k'), tool = E.tool;
        if (tool === 'apagar'){ guarda();
          if (g){ var id = g.dataset.id; P.pecas = P.pecas.filter(function(x){ return x.id !== id; }); (P.linhas || []).forEach(function(l){ var j = l.indexOf(id); if (j >= 0) l.splice(j, 1); }); P.linhas = (P.linhas || []).filter(function(l){ return l.length > 1; }); }
          else if (k && k[0] === 's') P.setas.splice(+k.slice(1), 1); else if (k && k[0] === 'z') P.zonas.splice(+k.slice(1), 1); else if (k && k[0] === 'l') P.linhas.splice(+k.slice(1), 1); else hist.pop();
          desenha(); return; }
        if (tool === 'foco'){ if (!g) return; guarda(); var o = P.pecas.filter(function(x){ return x.id === g.dataset.id; })[0]; o.foco = !o.foco; desenha(); return; }
        if (tool === 'linha'){ var o2 = g && P.pecas.filter(function(x){ return x.id === g.dataset.id; })[0]; if (o2 && o2.t === 'adv'){ if (E.linhaNova.indexOf(o2.id) < 0) E.linhaNova.push(o2.id); } else fechaLinha(); desenha(); return; }
        if (tool === 'mover' && g){ guarda(); drag = {id: g.dataset.id, x0: p.x, y0: p.y, moveu: false};
          // ao arrastar um jogador com a bola junto aos pés, a bola vai com ele (de passo para passo)
          var jd = P.pecas.filter(function(x){ return x.id === g.dataset.id; })[0];
          if (jd && jd.t !== 'bola'){ var bd = P.pecas.filter(function(x){ return x.t === 'bola' && Math.hypot(x.x-jd.x, x.y-jd.y) < 26; })[0]; if (bd){ drag.bola = bd.id; drag.bdx = bd.x-jd.x; drag.bdy = bd.y-jd.y; } }
          s.setPointerCapture(e.pointerId); return; }
        if (['tu','col','adv','bola'].indexOf(tool) >= 0){ guarda(); if (tool === 'tu') P.pecas = P.pecas.filter(function(x){ return x.t !== 'tu'; });
          var n = tool === 'col' ? String(P.pecas.filter(function(x){ return x.t === 'col'; }).length + 1) : ''; P.pecas.push({id: nid(), t: tool, n: n, x: p.x, y: p.y}); desenha(); return; }
        if (['passe','cruz','corrida','reta','cond'].indexOf(tool) >= 0){ guarda(); P.setas.push({t: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y}); drag = {seta: P.setas.length-1}; s.setPointerCapture(e.pointerId); return; }
        if (tool === 'zona'){ guarda(); P.zonas.push({x: p.x, y: p.y, w: 1, h: 1, ox: p.x, oy: p.y}); drag = {zona: P.zonas.length-1}; s.setPointerCapture(e.pointerId); }
      });
      s.addEventListener('pointermove', function(e){
        if (!drag) return; var P = Q.passos[cur], p = pt(e);
        if (drag.id){ if (!drag.moveu && Math.hypot(p.x-drag.x0, p.y-drag.y0) < 4) return; drag.moveu = true; var o = P.pecas.filter(function(x){ return x.id === drag.id; })[0]; if (o){ o.x = Math.max(10, Math.min(W-10, p.x)); o.y = Math.max(10, Math.min(H-10, p.y)); if (drag.bola){ var bb = P.pecas.filter(function(x){ return x.id === drag.bola; })[0]; if (bb){ bb.x = o.x+drag.bdx; bb.y = o.y+drag.bdy; } } } }
        else if (drag.seta != null){ var a = P.setas[drag.seta]; a.x2 = p.x; a.y2 = p.y; }
        else if (drag.zona != null){ var z = P.zonas[drag.zona]; z.x = Math.min(z.ox, p.x); z.y = Math.min(z.oy, p.y); z.w = Math.abs(p.x-z.ox); z.h = Math.abs(p.y-z.oy); }
        ed.innerHTML = svg(Q, cur, null, 0, E); ligaSvg();
      });
      function fim(){ if (!drag) return; var P = Q.passos[cur], d = drag; drag = null;
        if (d.id && !d.moveu){ hist.pop(); var o = P.pecas.filter(function(x){ return x.id === d.id; })[0]; if (o && o.t !== 'bola'){ desenha(); editaNumero(o); return; } }
        if (d.seta != null){ var a = P.setas[d.seta]; if (Math.hypot(a.x2-a.x1, a.y2-a.y1) < 12) P.setas.splice(d.seta, 1); }
        if (d.zona != null){ var z = P.zonas[d.zona]; delete z.ox; delete z.oy; if (z.w < 12 || z.h < 12) P.zonas.splice(d.zona, 1); }
        desenha(); }
      s.addEventListener('pointerup', fim); s.addEventListener('pointercancel', fim);
    }
    function poeTool(t){ if (E.tool === 'linha' && t !== 'linha') fechaLinha(); E.tool = t; [].forEach.call(ov.querySelectorAll('[data-tool]'), function(x){ x.setAttribute('aria-pressed', x.dataset.tool === t); }); desenha(); }
    function mostraMeus(){ var el = $('.fq-meus'); el.hidden = !meus.length; el.innerHTML = meus.length ? 'Os meus quadros: ' + meus.map(function(q, i){ return '<button type="button" class="fq-meu" data-meu="'+i+'">'+esc(q.nome)+'</button><button type="button" class="fq-mx" data-meux="'+i+'" aria-label="Apagar '+esc(q.nome)+'">×</button>'; }).join('') : ''; }
    if (op.guardados) Promise.resolve(op.guardados.ler()).then(function(l){ meus = Array.isArray(l) ? l : []; mostraMeus(); }).catch(function(){});
    function fechar(){ document.body.style.overflow = prevOverflow; ov.remove(); document.removeEventListener('keydown', teclas); }
    function teclas(e){ if (e.key === 'Escape' && !ov.querySelector('.fq-lab')) fechar(); }
    document.addEventListener('keydown', teclas);
    ov.addEventListener('click', function(e){
      if (e.target === ov){ return; }
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.tool){ poeTool(b.dataset.tool); return; }
      if (b.dataset.campo){ guarda(); Q.campo = b.dataset.campo; desenha(); return; }
      if (b.dataset.pre){ guarda(); Q = PRE[b.dataset.pre](); cur = 0; E.linhaNova = []; desenha(); return; }
      if (b.dataset.meu != null){ guarda(); Q = clone(meus[+b.dataset.meu].q); cur = 0; desenha(); return; }
      if (b.dataset.meux != null){ meus.splice(+b.dataset.meux, 1); mostraMeus(); Promise.resolve(op.guardados.gravar(meus)).catch(function(){}); return; }
      if (b.dataset.st != null){ fechaLinha();
        if (b.dataset.st === 'mais'){ guarda(); var fp = fimPos(Q.passos[cur]), n = clone(Q.passos[cur]); n.pecas.forEach(function(p){ p.x = Math.round(fp[p.id].x); p.y = Math.round(fp[p.id].y); }); n.setas = []; n.zonas = []; n.txt = ''; Q.passos.splice(cur+1, 0, n); cur++; poeTool('mover'); return; }
        if (b.dataset.st === 'menos'){ guarda(); Q.passos.splice(cur, 1); cur = Math.max(0, cur-1); }
        else cur = +b.dataset.st;
        desenha(); return; }
      var f = b.dataset.f;
      if (f === 'fechar') fechar();
      if (f === 'desf' && hist.length){ Q = hist.pop(); cur = Math.min(cur, Q.passos.length-1); E.linhaNova = []; desenha(); }
      if (f === 'ver'){ fechaLinha(); var was = cur, cap = $('.fq-cap'); toca(ed, Q, 0, {passo: function(k){ cap.value = Q.passos[k].txt || ''; }, fim: function(){ setTimeout(function(){ cur = was; desenha(); }, 1200); }}); }
      if (f === 'guardar'){ var gq = $('.fq-gq'); gq.hidden = false; $('.fq-gqn').focus(); }
      if (f === 'gq-ok') guardaMeu();
      if (f === 'enviar'){ fechaLinha(); if (!Q.passos.some(function(p){ return p.pecas.length; })) return; var txt = MARCA + JSON.stringify(Q); if (op.enviar) op.enviar(txt); fechar(); }
    });
    function guardaMeu(){ var n = $('.fq-gqn').value.trim(); if (!n){ $('.fq-gqn').focus(); return; } fechaLinha(); meus.unshift({nome: n, q: clone(Q)}); meus = meus.slice(0, 30); $('.fq-gqn').value = ''; $('.fq-gq').hidden = true; mostraMeus(); Promise.resolve(op.guardados.gravar(meus)).catch(function(){}); }
    $('.fq-gqn').addEventListener('keydown', function(e){ if (e.key === 'Enter') guardaMeu(); });
    $('.fq-cap').addEventListener('input', function(e){ Q.passos[cur].txt = e.target.value; });
    desenha();
    return {fechar: fechar};
  }

  window.FiqQuadro = {
    MARCA: MARCA,
    ehQuadro: ehQuadro,
    resumo: function(t){ return ehQuadro(t) ? 'Lance no quadro tático' : t; },
    mensagem: function(t){ var q = typeof t === 'string' ? ler(t) : t; return q ? mensagem(q) : null; },
    montar: montar,
    abrir: abrir
  };
})();
