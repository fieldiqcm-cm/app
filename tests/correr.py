#!/usr/bin/env python3
"""FieldIQ · testes automáticos das duas apps (jogador e gestão), em PC e telemóvel.

Correm sempre antes de publicar (ver tests/LEIA-ME.md). Usam só o modo de exemplo:
sem Supabase, sem dados reais. Falham se aparecer um erro do código, a caixa vermelha
de erro, ou se um passo não fizer o que deve.

    python3 tests/correr.py            # todos
    python3 tests/correr.py --so pc    # só PC (ou: tel)
"""
import asyncio, json, os, socket, subprocess, sys, time, argparse

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ECRAS = {'pc': (1300, 900), 'tel': (390, 844)}
LINK_DRIVE = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456/view?usp=sharing'

try:
    from playwright.async_api import async_playwright
except ImportError:
    print('Falta o Playwright: pip install playwright && playwright install chromium'); sys.exit(2)


def porta_livre():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


class Falha(Exception):
    pass


def garante(cond, msg):
    if not cond:
        raise Falha(msg)


class Relatorio:
    def __init__(self):
        self.ok = 0; self.falhas = []

    def passou(self, nome):
        self.ok += 1; print('  \u2713 ' + nome)

    def falhou(self, nome, msg):
        self.falhas.append((nome, msg)); print('  \u2717 ' + nome + '\n      ' + str(msg).replace('\n', '\n      '))


async def contexto(b, ecra, base):
    w, h = ECRAS[ecra]
    ctx = await b.new_context(viewport={'width': w, 'height': h}, service_workers='block', locale='pt-PT', timezone_id='Europe/Lisbon')
    # modo de exemplo: sem configuração do Supabase; nada sai para fora (YouTube, Drive, tipos de letra)
    async def externo(r):
        u = r.request.url
        if '/fiq-config.js' in u:
            await r.fulfill(body='', content_type='text/javascript')
        elif 'supabase-js@' in u or 'fonts.g' in u:
            await r.abort()
        elif u.startswith(base) or u.startswith('data:') or u.startswith('blob:'):
            await r.continue_()
        elif 'cdnjs.cloudflare.com' in u or 'cdn.jsdelivr.net' in u:
            await r.continue_()
        elif r.request.resource_type in ('document', 'subdocument'):
            await r.fulfill(body='<p>externo</p>', content_type='text/html')
        else:
            await r.abort()
    await ctx.route('**/*', externo)
    await ctx.add_init_script("try{sessionStorage.setItem('fiq-abertura','1')}catch(e){}")
    return ctx


async def pagina(ctx, erros, rotulo):
    pg = await ctx.new_page(); pg.set_default_timeout(6000)
    pg.on('pageerror', lambda e: erros.append(rotulo + ': ' + str(e).split('\n')[0]))
    return pg


async def sem_erro_visivel(pg):
    box = pg.locator('#fiq-erro')
    if await box.count() and await box.is_visible():
        t = (await box.inner_text()).replace('\n', ' · ')
        await pg.click('#fiq-erro button')
        raise Falha('Caixa de erro no ecrã: ' + t)


async def passo(rel, nome, erros, pgs, coro):
    antes = len(erros)
    try:
        await coro()
        for pg in pgs:
            await sem_erro_visivel(pg)
        garante(len(erros) == antes, 'Erro do código: ' + ' | '.join(erros[antes:]))
        rel.passou(nome)
    except Exception as e:  # noqa
        novos = erros[antes:]
        rel.falhou(nome, (str(e) or e.__class__.__name__) + (' | erros: ' + ' | '.join(novos) if novos and 'Erro do código' not in str(e) else ''))
        del erros[antes:]


async def links(g):
    return json.loads(await g.evaluate("localStorage.getItem('fiq-demo-links')||'{}'"))


async def entrar_gestao(g, base):
    await g.goto(base + '/gestao.html'); await g.wait_for_timeout(700)
    await g.fill('input[type=email]', 'fieldiqcm@gmail.com'); await g.fill('input[type=password]', 'x')
    await g.click('text=Entrar >> nth=-1'); await g.wait_for_timeout(800)


async def abrir_primeira_an(g):
    det = g.locator('details.an').first
    await det.evaluate('d=>d.open=true')
    return det


async def suite(b, ecra, base, rel):
    print('\n[' + ('PC' if ecra == 'pc' else 'Telemóvel') + ']')
    ctx = await contexto(b, ecra, base)
    erros = []
    g = await pagina(ctx, erros, 'gestão')
    j = None
    estado = {}

    # ---------------- GESTÃO ----------------
    async def g_login():
        await entrar_gestao(g, base)
        garante('painel' in await g.evaluate('location.hash') or await g.locator('text=A FAZER').count(), 'Não entrou no Painel')
    await passo(rel, 'Gestão · entrar e abrir o Painel', erros, [g], g_login)

    async def g_vistas():
        for h in ['clientes', 'duvidas', 'loja', 'agenda', 'financas', 'painel']:
            await g.evaluate("location.hash='" + h + "'"); await g.wait_for_timeout(350)
            txt = await g.evaluate("(document.querySelector('main')||document.body).innerText.trim().length")
            garante(txt > 30, 'Ecrã vazio: #' + h)
    await passo(rel, 'Gestão · todas as páginas abrem', erros, [g], g_vistas)

    async def g_separadores():
        for cid in ['bruno', 'tiago', 'rui']:
            await g.evaluate("location.hash='cliente-" + cid + "'"); await g.wait_for_timeout(400)
            tabs = g.locator('.secnav [role=tab]')
            n = await tabs.count(); garante(n >= 5, 'Ficha ' + cid + ' sem separadores')
            for i in range(n):
                await tabs.nth(i).click(); await g.wait_for_timeout(120)
    await passo(rel, 'Gestão · fichas de cliente e todos os separadores', erros, [g], g_separadores)

    async def g_sessao(cid):
        await g.evaluate("location.hash='cliente-" + cid + "'"); await g.wait_for_timeout(400)
        n0 = len([k for k in await links(g) if k.startswith(cid + '|')])
        await g.click('[data-acao="nova-menu"]'); await g.click('[data-acao="nova-analise"]'); await g.wait_for_timeout(300)
        det = await abrir_primeira_an(g)
        jg = det.locator('input[id^="jg-"]')
        if await jg.count(): await jg.fill('vs. Teste FC')
        await det.locator('button[data-guardar][data-so]').click(); await g.wait_for_timeout(400)
        L = await links(g); n1 = len([k for k in L if k.startswith(cid + '|')])
        garante(n1 == n0 + 1, 'A sessão nova não ficou gravada (' + str(n0) + ' → ' + str(n1) + ')')
    await passo(rel, 'Gestão · nova sessão e Guardar (cliente sem pack)', erros, [g], lambda: g_sessao('bruno'))
    await passo(rel, 'Gestão · nova sessão e Guardar (cliente com pack)', erros, [g], lambda: g_sessao('tiago'))

    async def g_mm(cid, fmt, pag):
        await g.evaluate("location.hash='cliente-" + cid + "'"); await g.wait_for_timeout(400)
        await g.click('[data-acao="nova-menu"]'); await g.click('[data-acao="nova-mm"]'); await g.wait_for_timeout(300)
        det = await abrir_primeira_an(g)
        garante(await det.locator('input[id^="jg-"]').count() == 0, 'O vídeo de melhores momentos mostra o campo Jogo')
        ops = await det.locator('select[data-estado] option').all_inner_texts()
        garante('Versão 1 em avaliação' in ops and 'Concluída' in ops, 'Estados dos melhores momentos errados: ' + ', '.join(ops))
        await det.locator('[data-anfmt$="|' + fmt + '"]').click()
        await det.locator('select[id^="pg-"]').select_option(pag)
        await det.locator('select[data-estado]').select_option('Versão 1 em avaliação'); await g.wait_for_timeout(250)
        det = await abrir_primeira_an(g)
        await det.locator('input[id^="yt-"]').fill(LINK_DRIVE)
        await det.locator('button[data-guardar]:not([data-so])').click(); await g.wait_for_timeout(450)
        L = await links(g)
        k = [x for x in L if x.startswith(cid + '|') and L[x].get('mm')]
        garante(k, 'O vídeo de melhores momentos não ficou gravado')
        a = L[[x for x in k if x not in estado.get('mm_vistos', [])][-1]] if [x for x in k if x not in estado.get('mm_vistos', [])] else L[k[-1]]
        garante(a.get('yt') == LINK_DRIVE, 'O link da Drive não ficou gravado')
        garante(a.get('estado') == 'Versão 1 em avaliação', 'O estado não ficou gravado (' + str(a.get('estado')) + ')')
        det = await abrir_primeira_an(g)
        garante(await det.locator('[data-anfmt$="|' + fmt + '"]').get_attribute('aria-pressed') == 'true', 'O formato não ficou gravado')
        garante(await det.locator('select[id^="pg-"]').input_value() == pag, 'O pagamento não ficou gravado')
        novos = [x for x in k if x not in estado.get('mm_vistos', [])]
        estado.setdefault('mm_vistos', []).extend(k)
        estado['mm_' + cid] = novos[-1] if novos else k[-1]
    await passo(rel, 'Gestão · melhores momentos: formato, pagamento, estado, link da Drive, Guardar e avisar (sem pack)', erros, [g], lambda: g_mm('bruno', 'Época', 'Pago · MB WAY'))
    await passo(rel, 'Gestão · melhores momentos: Guardar e avisar (cliente com pack)', erros, [g], lambda: g_mm('tiago', 'Completo', 'Por pagar'))

    async def g_versao():
        await g.evaluate("location.hash='cliente-bruno'"); await g.wait_for_timeout(400)
        det = await abrir_primeira_an(g)
        await det.locator('[data-rev-nova]').click(); await det.locator('[data-rev-nova]').click(); await g.wait_for_timeout(350)
        det = await abrir_primeira_an(g)
        v = await det.locator('select[data-estado]').input_value()
        garante(v == 'Versão 2 em avaliação', 'Publicar versão 2 não mudou o estado (' + v + ')')
    await passo(rel, 'Gestão · Publicar versão 2 muda o estado', erros, [g], g_versao)

    async def g_financas():
        await g.evaluate("location.hash='financas'"); await g.wait_for_timeout(400)
        await g.click('[data-fin-aba="vendas"]'); await g.wait_for_timeout(300)
        t = await g.locator('main').inner_text()
        garante('Melhores momentos · Época' in t and 'Melhores momentos · Completo' in t, 'Os vídeos da ficha não aparecem nas Vendas')
        await g.click('[data-fin-aba="painel"]'); await g.wait_for_timeout(200)
    await passo(rel, 'Gestão · Finanças mostram os vídeos de melhores momentos', erros, [g], g_financas)

    async def g_agenda():
        await g.evaluate("location.hash='agenda'"); await g.wait_for_timeout(400)
        n0 = await g.locator('.ag-ev.eu').count()
        await g.click('[data-ag-novo="eu"]'); await g.wait_for_timeout(250)
        await g.click('#ag-dlg button:has-text("Guardar")'); await g.wait_for_timeout(300)
        garante(await g.locator('.ag-ev.eu').count() == n0 + 1, 'A marcação "Só para mim" não apareceu na agenda')
        await g.locator('.ag-ev.eu').last.click(); await g.wait_for_timeout(200)
        await g.click('[data-ag-del]'); await g.click('[data-ag-del]'); await g.wait_for_timeout(250)
        garante(await g.locator('.ag-ev.eu').count() == n0, 'Não apagou a marcação')
    await passo(rel, 'Gestão · Agenda: marcar só para mim e apagar', erros, [g], g_agenda)

    # ---------------- JOGADOR ----------------
    j = await pagina(ctx, erros, 'jogador')

    async def j_entrar():
        await j.goto(base + '/index.html'); await j.wait_for_timeout(1000)
        await j.click('#demo-entrar'); await j.wait_for_timeout(700)
        garante(await j.locator('#s-inicio').is_visible(), 'Não abriu o Início')
    await passo(rel, 'Jogador · entrar (exemplo)', erros, [j], j_entrar)

    async def j_ecras():
        for h in ['inicio', 'analises', 'pack', 'duvidas', 'perfil', 'loja', 'inicio']:
            await j.evaluate("location.hash='" + h + "'"); await j.wait_for_timeout(350)
            garante(await j.locator('#s-' + h).is_visible(), 'Não abriu #' + h)
    await passo(rel, 'Jogador · todos os ecrãs abrem', erros, [j], j_ecras)

    async def j_desafio():
        await j.evaluate("location.hash='inicio'"); await j.wait_for_timeout(300)
        if not await j.locator('#q-start').count():
            return
        await j.locator('#q-start').scroll_into_view_if_needed(); await j.click('#q-start')
        await j.wait_for_selector('#q-opts button', state='visible', timeout=9000)
        await j.locator('#q-opts button').first.click(); await j.wait_for_timeout(500)
        garante(len((await j.inner_text('#q-veredito')).strip()) > 5, 'O desafio não mostrou a resposta')
    await passo(rel, 'Jogador · desafio da semana', erros, [j], j_desafio)

    async def j_duvida():
        await j.evaluate("location.hash='duvidas'"); await j.wait_for_timeout(300)
        await j.fill('#duv-txt', 'Teste automático: no lance 03, o que devia ter feito?')
        await j.click('#s-duvidas button[type=submit]'); await j.wait_for_timeout(400)
        garante('Teste automático' in await j.inner_text('#s-duvidas'), 'A dúvida não apareceu na conversa')
    await passo(rel, 'Jogador · enviar dúvida', erros, [j], j_duvida)

    async def j_marcar():
        await j.evaluate("location.hash='pack'"); await j.wait_for_timeout(400)
        card = j.locator('#mc-card'); garante(await card.count(), 'Sem cartão "Próxima sessão" no Plano')
        ped = card.locator('[data-mc="pedir"]')
        if await ped.count(): await ped.first.click(); await j.wait_for_timeout(250)
        d = card.locator('[data-mcd]:not([disabled])')
        garante(await d.count(), 'A agenda para marcar não aparece')
        await d.nth(2).click(); await j.wait_for_timeout(150)
        await card.locator('[data-mch]').first.click(); await j.wait_for_timeout(150)
        await card.locator('[data-mc="enviar"]').click(); await j.wait_for_timeout(400)
    await passo(rel, 'Jogador · propor dia e hora da próxima sessão', erros, [j], j_marcar)

    async def j_revisao():  # o jogador de exemplo é o Tiago: usa o vídeo criado na ficha dele
        k = estado.get('mm_tiago'); garante(k, 'Sem vídeo de melhores momentos criado na gestão')
        await j.evaluate("window.__fiqChave=function(){return " + json.dumps(k) + "}; location.hash='analise'"); await j.wait_for_timeout(700)
        garante(await j.locator('#rev').is_visible(), 'A caixa de revisão do vídeo não aparece')
        await j.click('#yt-btn'); await j.wait_for_timeout(400)
        src = await j.evaluate("(document.querySelector('#yt-wrap iframe')||{}).src||''")
        garante('/preview' in src, 'O vídeo da Drive não abriu dentro da app')
        await j.click('[data-rev="mod"]'); await j.wait_for_timeout(150)
        await j.fill('#rev-min', '1:25'); await j.fill('#rev-txt', 'Teste automático: cortar mais cedo')
        await j.click('[data-rev="enviar"]'); await j.wait_for_timeout(350)
        garante('1:25' in await j.inner_text('#rev'), 'O pedido com o minuto não apareceu')
        await j.evaluate("location.hash='analises'"); await j.wait_for_timeout(300)
    await passo(rel, 'Jogador · revisão do vídeo (Drive, minuto escrito)', erros, [j], j_revisao)

    async def g_recebe():
        await g.bring_to_front()
        await g.evaluate("location.hash='cliente-tiago'"); await g.wait_for_timeout(700)
        det = await abrir_primeira_an(g)
        txt = await det.inner_text()
        if 'cortar mais cedo' not in txt:
            dv = await g.evaluate("localStorage.getItem('fiq-demo-duvidas')||''")
            raise Falha('O pedido do jogador não chegou à gestão · ' + txt[:200].replace('\n', ' / ') + ' · duvidas: ' + dv[-300:])
    await passo(rel, 'Gestão · recebe o pedido de revisão do jogador', erros, [g, j], g_recebe)

    await ctx.close()


async def principal(so):
    porta = porta_livre(); base = 'http://localhost:' + str(porta)
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(porta), '--bind', '127.0.0.1'], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    rel = Relatorio(); t0 = time.time()
    try:
        for _ in range(50):
            try:
                socket.create_connection(('127.0.0.1', porta), timeout=0.2).close(); break
            except OSError:
                time.sleep(0.1)
        async with async_playwright() as p:
            b = await p.chromium.launch()
            for ecra in (so or ['pc', 'tel']):
                await suite(b, ecra, base, rel)
            await b.close()
    finally:
        srv.terminate()
    print('\n%d passos certos, %d com falhas (%.0f s)' % (rel.ok, len(rel.falhas), time.time() - t0))
    if rel.falhas:
        print('NÃO PUBLICAR: corrigir primeiro.')
    return 1 if rel.falhas else 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--so', choices=['pc', 'tel'], action='append')
    sys.exit(asyncio.run(principal(ap.parse_args().so)))
