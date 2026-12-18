/* FieldIQ · marcação da próxima sessão (pedido do jogador → aceitar / contraproposta)
   Cada passo é uma mensagem "[[marcacao]]{...}" na conversa. O estado é a última delas.
   a: 'pedido' (jogador) · 'contra' (contraproposta, de qualquer lado) · 'aceite' */
(function(){
  var MARCA = '[[marcacao]]';
  var DIAS = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  var MES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  function eh(t){ return typeof t === 'string' && t.indexOf(MARCA) === 0; }
  function ler(t){ if (!eh(t)) return null; try { var o = JSON.parse(t.slice(MARCA.length)); return o && o.a ? o : null; } catch(e){ return null; } }
  function criar(a, d, h, n){ var o = {a: a, d: d || '', h: h || ''}; if (n) o.n = String(n).slice(0, 300); return MARCA + JSON.stringify(o); }
  function data(o){ if (!o || !o.d) return null; var p = o.d.split('-'), q = (o.h || '00:00').split(':'); var x = new Date(+p[0], +p[1] - 1, +p[2], +q[0] || 0, +q[1] || 0); return isNaN(x) ? null : x; }
  function quando(o){ var x = data(o); if (!x) return ''; return DIAS[x.getDay()] + ', ' + x.getDate() + ' ' + MES[x.getMonth()] + ' · ' + String(x.getHours()).padStart(2, '0') + 'h' + String(x.getMinutes()).padStart(2, '0'); }
  // texto de uma mensagem, do ponto de vista de quem a lê (eu = quem escreveu é o próprio leitor)
  function texto(t, deJogador){
    var o = ler(t); if (!o) return 'Marcação da sessão';
    var q = quando(o), nt = o.n ? '\n' + o.n : '';
    if (o.a === 'pedido') return 'Pedido de sessão: ' + q + nt;
    if (o.a === 'contra') return (deJogador ? 'Outra proposta do jogador: ' : 'Contraproposta: ') + q + nt;
    if (o.a === 'aceite') return 'Sessão marcada ✓ ' + q + nt;
    return 'Marcação da sessão';
  }
  function resumo(t, deJogador){ return texto(t, deJogador).split('\n')[0]; }
  // estado atual a partir da lista de mensagens [{de, t, ts}] (de: 'cli' = jogador)
  function estado(msgs){
    for (var i = (msgs || []).length - 1; i >= 0; i--){
      var o = ler(msgs[i] && msgs[i].t);
      if (o) return {o: o, deJogador: msgs[i].de === 'cli', ts: msgs[i].ts || 0, id: msgs[i].id || '', data: data(o)};
    }
    return null;
  }
  function hoje(){ var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  // formulário de data + hora + nota (mesmo HTML nas duas apps)
  function formHTML(pref, o){
    o = o || {};
    return '<div class="mc-form" data-mc-form="' + pref + '">' +
      '<div class="mc-campos"><label><span>Dia</span><input type="date" class="input mc-d" min="' + hoje() + '" value="' + (o.d || '') + '" required></label>' +
      '<label><span>Hora</span><input type="time" class="input mc-h" step="900" value="' + (o.h || '') + '" required></label></div>' +
      '<label class="mc-nl"><span>Nota (opcional)</span><input type="text" class="input mc-n" maxlength="200" placeholder="Ex.: só consigo depois do treino"></label>' +
      '</div>';
  }
  function lerForm(root){
    var f = root.querySelector('.mc-form'); if (!f) return null;
    var d = f.querySelector('.mc-d').value, h = f.querySelector('.mc-h').value, n = f.querySelector('.mc-n').value.trim();
    if (!d || !h) return {erro: 'Escolhe o dia e a hora.'};
    var x = data({d: d, h: h}); if (!x || x < new Date()) return {erro: 'Escolhe um dia e hora que ainda não passaram.'};
    return {d: d, h: h, n: n};
  }
  window.FiqMarc = {MARCA: MARCA, eh: eh, ler: ler, criar: criar, data: data, quando: quando, texto: texto, resumo: resumo, estado: estado, formHTML: formHTML, lerForm: lerForm};
})();
