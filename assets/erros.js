/* FieldIQ · erros sempre visíveis (jogador e gestão)
   Qualquer falha a gravar, a avisar ou um erro inesperado do código aparece numa caixa vermelha
   que fica no ecrã até ser fechada. Nunca falha em silêncio. */
(function(){
  if (window.fiqErro) return;
  var css = '#fiq-erro{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:2147483000;width:min(560px,calc(100% - 24px));' +
    'background:#3A1512;border:1px solid #E0544A;color:#FBE9E7;border-radius:14px;box-shadow:0 14px 40px rgba(0,0,0,.45);padding:12px 12px 12px 14px;display:flex;gap:10px;align-items:flex-start;font:600 14px/1.45 Mulish,system-ui,sans-serif}' +
    '#fiq-erro[hidden]{display:none}' +
    '#fiq-erro .fe-i{flex:none;width:22px;height:22px;border-radius:50%;background:#E0544A;color:#fff;display:grid;place-items:center;font-weight:800;font-size:14px;margin-top:1px}' +
    '#fiq-erro .fe-t{flex:1;min-width:0}' +
    '#fiq-erro .fe-t b{display:block;font-weight:800;color:#fff}' +
    '#fiq-erro .fe-d{display:block;margin-top:3px;font-weight:400;font-size:12.5px;color:#F3C9C4;overflow-wrap:anywhere}' +
    '#fiq-erro .fe-n{display:block;margin-top:3px;font-weight:400;font-size:12px;color:#E7A8A1}' +
    '#fiq-erro button{flex:none;background:transparent;border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:999px;padding:5px 12px;font:700 13px Mulish,system-ui,sans-serif;cursor:pointer}' +
    '#fiq-erro button:focus-visible{outline:2px solid #fff;outline-offset:2px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var box = null, ult = '', ultT = 0, conta = 0;
  function el(){
    if (box) return box;
    box = document.createElement('div'); box.id = 'fiq-erro'; box.hidden = true;
    box.setAttribute('role', 'alert'); box.setAttribute('aria-live', 'assertive');
    box.innerHTML = '<span class="fe-i" aria-hidden="true">!</span><span class="fe-t"></span><button type="button">Fechar</button>';
    box.querySelector('button').addEventListener('click', function(){ box.hidden = true; conta = 0; });
    (document.body || document.documentElement).appendChild(box);
    return box;
  }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function texto(d){
    if (!d) return '';
    if (typeof d === 'string') return d;
    var m = d.message || d.error_description || d.msg || '';
    if (d.code && String(m).indexOf(d.code) < 0) m += ' (' + d.code + ')';
    if (!m) { try { m = JSON.stringify(d); } catch(e){ m = String(d); } }
    return m;
  }
  // titulo: o que falhou, em linguagem simples · detalhe: mensagem técnica (para o print)
  window.fiqErro = function(titulo, detalhe){
    var det = texto(detalhe).slice(0, 300), chave = titulo + '|' + det, ag = Date.now();
    try { console.error('[FieldIQ] ' + titulo, detalhe || ''); } catch(e){}
    if (chave === ult && ag - ultT < 4000) return; ult = chave; ultT = ag;
    var b = el(); conta = b.hidden ? 1 : conta + 1;
    b.querySelector('.fe-t').innerHTML = '<b>' + esc(titulo) + '</b>' + (det ? '<span class="fe-d">' + esc(det) + '</span>' : '') +
      '<span class="fe-n">Tenta outra vez. Se repetir, tira um print a esta caixa e manda-o.' + (conta > 1 ? ' · ' + conta + ' erros seguidos' : '') + '</span>';
    b.hidden = false;
  };
  // mensagens de falha que antes apareciam só 2 segundos
  window.fiqEhFalha = function(m){ return /^(Não foi possível|Não ficou|A mensagem não foi|A resposta não foi|O vídeo não abriu|Erro)|falhou/i.test(String(m || '')); };

  // erros inesperados do código: nunca ficam escondidos
  function ignorar(msg){ return /ResizeObserver|^Script error\.?$|FIQ_SEM_SESSAO|AbortError|The play\(\) request|NotAllowedError|Load failed|user aborted/i.test(msg); }
  window.addEventListener('error', function(e){
    if (!e || e.target && e.target !== window) return; // falha a carregar uma imagem/script: tratada por quem a pediu
    var f = e.filename || '';
    if (f && f.indexOf(location.origin) !== 0) return; // extensões, YouTube, etc.
    var m = (e.error && e.error.message) || e.message || '';
    if (ignorar(m)) return;
    window.fiqErro('Algo correu mal e esta ação pode não ter ficado feita.', m + (e.lineno ? ' · linha ' + e.lineno : ''));
  });
  window.addEventListener('unhandledrejection', function(e){
    var r = e && e.reason, m = texto(r);
    if (ignorar(m)) return;
    window.fiqErro('Algo correu mal e esta ação pode não ter ficado feita.', m);
  });
})();
