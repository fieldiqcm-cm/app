/* FieldIQ · marcação da próxima sessão (o jogador propõe → a gestão aceita ou faz contraproposta)
   Cada passo é uma mensagem: sobre = "[[marcacao]]{...}" (dados) e texto = frase legível (é o que aparece no aviso).
   a: 'pedido' (jogador) · 'contra' (contraproposta, de qualquer lado) · 'aceite'
   Não aparece nas Dúvidas/Mensagens: tem o seu sítio (Agenda na gestão, Plano no jogador). */
(function(){
  var MARCA = '[[marcacao]]';
  var DIAS = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  var MES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  function lerTxt(t){ if (typeof t !== 'string' || t.indexOf(MARCA) !== 0) return null; try { var o = JSON.parse(t.slice(MARCA.length)); return o && o.a ? o : null; } catch(e){ return null; } }
  // aceita uma mensagem {sb, t} ou um texto
  function ler(m){ if (!m) return null; if (typeof m === 'string') return lerTxt(m); return lerTxt(m.sb) || lerTxt(m.t); }
  function eh(m){ return !!ler(m); }
  function data(o){ if (!o || !o.d) return null; var p = o.d.split('-'), q = (o.h || '00:00').split(':'); var x = new Date(+p[0], +p[1] - 1, +p[2], +q[0] || 0, +q[1] || 0); return isNaN(x) ? null : x; }
  function quando(o){ var x = data(o); if (!x) return ''; return DIAS[x.getDay()] + ', ' + x.getDate() + ' ' + MES[x.getMonth()] + ' · ' + String(x.getHours()).padStart(2, '0') + 'h' + String(x.getMinutes()).padStart(2, '0'); }
  function frase(o){ var q = quando(o); return (o.a === 'pedido' ? 'Pedido de sessão: ' : o.a === 'contra' ? 'Nova proposta de sessão: ' : 'Sessão marcada: ') + q + (o.n ? ' · ' + o.n : ''); }
  function criar(a, d, h, n){ var o = {a: a, d: d || '', h: h || ''}; if (n) o.n = String(n).slice(0, 200); return {sb: MARCA + JSON.stringify(o), t: frase(o)}; }
  function resumo(m){ var o = ler(m); return o ? frase(o) : ''; }
  // estado atual a partir da lista de mensagens [{de, sb, t, ts}] (de: 'cli' = jogador)
  function estado(msgs){
    for (var i = (msgs || []).length - 1; i >= 0; i--){
      var o = ler(msgs[i]);
      if (o) return {o: o, deJogador: msgs[i].de === 'cli', ts: msgs[i].ts || 0, id: msgs[i].id || '', data: data(o)};
    }
    return null;
  }
  function hoje(){ var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  // formulário de dia + hora + nota (mesmo HTML nas duas apps)
  function formHTML(o, ph){
    o = o || {};
    return '<div class="mc-form">' +
      '<div class="mc-campos"><label><span>Dia</span><input type="date" class="input mc-d" min="' + hoje() + '" value="' + esc(o.d || '') + '" required></label>' +
      '<label><span>Hora</span><input type="time" class="input mc-h" step="900" value="' + esc(o.h || '') + '" required></label></div>' +
      '<label class="mc-nl"><span>Nota (opcional)</span><input type="text" class="input mc-n" maxlength="200" placeholder="' + esc(ph || 'Ex.: só consigo depois do treino') + '"></label>' +
      '</div>';
  }
  function lerForm(root){
    var f = root && root.querySelector('.mc-form'); if (!f) return null;
    var d = f.querySelector('.mc-d').value, h = f.querySelector('.mc-h').value, n = f.querySelector('.mc-n').value.trim();
    if (!d || !h) return {erro: 'Escolhe o dia e a hora.'};
    var x = data({d: d, h: h}); if (!x || x < new Date()) return {erro: 'Escolhe um dia e hora que ainda não passaram.'};
    return {d: d, h: h, n: n};
  }
  function iso(x){ return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
  function hm(x){ return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); }
  window.FiqMarc = {MARCA: MARCA, eh: eh, ler: ler, criar: criar, data: data, quando: quando, resumo: resumo, estado: estado, formHTML: formHTML, lerForm: lerForm, iso: iso, hm: hm, DIAS: DIAS, MES: MES};
})();

/* FieldIQ · revisão do vídeo de melhores momentos
   O jogador marca no vídeo o que quer modificar, retirar ou acrescentar (ou aprova a versão).
   Mensagem: sobre = "[[revisao]]{an, v, t, k, id}" e texto = frase legível (é o que aparece no aviso ao analista).
   k: 'mod' | 'ret' | 'add' | 'ok'. O analista marca os pedidos feitos em analises.conteudo.rev_ok. */
(function(){
  var MARCA = '[[revisao]]';
  var NOME = {mod: 'Modificar', ret: 'Retirar', add: 'Acrescentar', ok: 'Aprovado'};
  function mmss(s){ s = Math.max(0, Math.floor(+s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function lerTxt(t){ if (typeof t !== 'string' || t.indexOf(MARCA) !== 0) return null; try { var o = JSON.parse(t.slice(MARCA.length)); return o && o.k ? o : null; } catch(e){ return null; } }
  function ler(m){ if (!m) return null; if (typeof m === 'string') return lerTxt(m); return lerTxt(m.sb) || lerTxt(m.t); }
  function frase(o, txt){
    if (o.k === 'ok') return 'Vídeo de melhores momentos · versão ' + o.v + ' aprovada' + (txt ? ': ' + txt : '');
    return 'Vídeo de melhores momentos · ' + NOME[o.k] + (o.t != null ? ' aos ' + mmss(o.t) : '') + (txt ? ': ' + txt : '');
  }
  function criar(an, v, k, t, txt){
    var o = {an: String(an), v: +v || 1, k: k, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6)};
    if (t != null && t >= 0) o.t = Math.floor(t);
    txt = String(txt || '').slice(0, 400);
    return {sb: MARCA + JSON.stringify(o), t: frase(o, txt), o: o, txt: txt};
  }
  // texto que o jogador escreveu (sem o prefixo)
  function texto(m){ var o = ler(m); if (!o) return ''; var t = String(m.t || ''), p = frase(o, ''); return t.indexOf(p) === 0 ? t.slice(p.length).replace(/^:\s*/, '') : t; }
  function lista(msgs, anId){ return (msgs || []).map(function(m){ var o = ler(m); return o && o.an === String(anId) ? {o: o, txt: texto(m), ts: m.ts || 0, de: m.de} : null; }).filter(Boolean); }
  window.FiqRev = {MARCA: MARCA, NOME: NOME, eh: function(m){ return !!ler(m); }, ler: ler, criar: criar, texto: texto, lista: lista, mmss: mmss};
})();
