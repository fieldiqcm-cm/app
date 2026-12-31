// FieldIQ · avisos (notificações) para o telemóvel dos jogadores.
// GET  -> devolve a chave pública (o par de chaves é criado aqui na 1.ª vez e fica só no servidor).
// POST (gestão)  -> envia o aviso para os aparelhos do cliente.
// POST (jogador) -> {tipo:'pedido'|'mensagem'|'loja'|'pago'}: avisa o analista (texto feito aqui, a partir dos dados do servidor).
// POST (gestão) {teste:true} -> aviso de teste para os aparelhos do analista.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const GESTOR = "fieldiqcm@gmail.com";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
function resposta(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function chaves(): Promise<{ publicKey: string; privateKey: string }> {
  const { data, error } = await admin.from("config_privada").select("k,v").in("k", ["vapid_pub", "vapid_priv"]);
  // sem acesso à tabela: erro claro (nunca criar chaves novas, que desligariam todos os aparelhos)
  if (error) throw new Error("config_privada: " + error.message);
  const m: Record<string, string> = {};
  (data ?? []).forEach((r: { k: string; v: string }) => (m[r.k] = r.v));
  if (m.vapid_pub && m.vapid_priv) return { publicKey: m.vapid_pub, privateKey: m.vapid_priv };
  const novas = webpush.generateVAPIDKeys();
  const { error: e2 } = await admin.from("config_privada").upsert([{ k: "vapid_pub", v: novas.publicKey }, { k: "vapid_priv", v: novas.privateKey }]);
  if (e2) throw new Error("config_privada: " + e2.message);
  return novas;
}

// envia para todos os aparelhos do analista (telemóvel e PC); entrega prioritária, guarda até 24 h se o aparelho estiver desligado
async function avisarGestor(titulo: string, texto: string, abrir: string): Promise<number> {
  const { data: gs, error } = await admin.from("push_gestor").select("*");
  if (error) { console.error("push_gestor", error.message); throw new Error("push_gestor: " + error.message); }
  let n = 0;
  for (const s of gs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ titulo, texto, url: abrir }), { TTL: 86400, urgency: "high" });
      n++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      console.error("push gestor falhou", code, new URL(s.endpoint).host);
      if (code === 404 || code === 410) await admin.from("push_gestor").delete().eq("endpoint", s.endpoint);
    }
  }
  return n;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const k = await chaves();
    if (req.method === "GET") return resposta({ publicKey: k.publicKey });

    const quem = await createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } }).auth.getUser();
    const user = quem.data.user;
    if (!user) return resposta({ erro: "sem sessão" }, 401);
    const corpo = await req.json();
    webpush.setVapidDetails("mailto:" + GESTOR, k.publicKey, k.privateKey);

    // jogador -> analista
    if ((user.email ?? "").toLowerCase() !== GESTOR) {
      const { data: c, error: ec } = await admin.from("clientes").select("id,email,extra").eq("user_id", user.id).maybeSingle();
      if (ec) { console.error("clientes", ec.message); return resposta({ erro: "servidor sem acesso aos clientes: " + ec.message }, 500); }
      if (!c) return resposta({ erro: "sem permissão" }, 403);
      const { data: pf } = await admin.from("perfis").select("dados").eq("cliente_id", c.id).maybeSingle();
      const nome = (pf?.dados?.nome as string) || (c.extra?.nome as string) || c.email.split("@")[0];
      let titulo = "", texto = "", abrir = "./gestao#painel";
      if (corpo.tipo === "pedido") {
        const { data: a } = await admin.from("analises").select("jogo,nivel,data_txt").eq("cliente_id", c.id).order("criado_em", { ascending: false }).limit(1).maybeSingle();
        titulo = "Novo pedido de análise · " + nome;
        texto = [a?.jogo, a?.data_txt, a?.nivel].filter(Boolean).join(" · ") || "Abre a gestão para veres o pedido.";
        abrir = "./gestao#cliente-" + c.id;
      } else if (corpo.tipo === "mensagem") {
        const { data: m } = await admin.from("mensagens").select("texto,sobre").eq("cliente_id", c.id).eq("autor", "cliente").order("criado_em", { ascending: false }).limit(1).maybeSingle();
        const sobre = String(m?.sobre ?? "");
        if (sobre.startsWith("[[revisao]]")) {
          let k = "";
          try { k = JSON.parse(sobre.slice(11)).k ?? ""; } catch (_) { /* */ }
          titulo = (k === "ok" ? "Vídeo aprovado · " : "Pedido no vídeo · ") + nome;
          abrir = "./gestao#cliente-" + c.id;
        } else if (sobre.startsWith("[[marcacao]]")) {
          let a = "";
          try { a = JSON.parse(sobre.slice(12)).a ?? ""; } catch (_) { /* */ }
          titulo = (a === "aceite" ? "Sessão aceite · " : a === "contra" ? "Propõe outra data · " : "Pedido de marcação · ") + nome;
          abrir = "./gestao#agenda";
        } else {
          titulo = "Nova dúvida · " + nome;
          abrir = "./gestao#duvidas";
        }
        texto = String(m?.texto ?? "").slice(0, 120);
      } else if (corpo.tipo === "loja" || corpo.tipo === "pago") {
        const { data: pd } = await admin.from("pedidos").select("ref,produto,valor,estado").eq("id", corpo.pedido_id ?? "").eq("cliente_id", c.id).maybeSingle();
        if (!pd) return resposta({ erro: "pedido não encontrado" }, 404);
        titulo = (corpo.tipo === "loja" ? "Novo pedido na loja · " : "Diz que já pagou · ") + nome;
        texto = pd.produto + " · " + String(pd.valor).replace(".", ",") + " € · " + pd.ref;
        abrir = "./gestao#loja";
      } else return resposta({ erro: "tipo desconhecido" }, 400);
      const n = await avisarGestor(titulo, texto, abrir);
      return resposta({ enviados: n });
    }

    // analista: aviso de teste para os próprios aparelhos
    if (corpo.teste) {
      const n = await avisarGestor("Aviso de teste · FieldIQ", "Os avisos estão a chegar a este aparelho.", "./gestao#painel");
      const { count } = await admin.from("push_gestor").select("endpoint", { count: "exact", head: true });
      return resposta({ enviados: n, aparelhos: count ?? 0 });
    }
    // analista -> jogador
    if (corpo.chave) return resposta({ publicKey: k.publicKey });
    const { cliente_id, titulo, texto, abrir } = corpo;
    if (!cliente_id) return resposta({ erro: "falta o cliente" }, 400);
    const { data: subs } = await admin.from("push_subs").select("*").eq("cliente_id", cliente_id);
    let enviados = 0;
    const erros: unknown[] = [];
    for (const s of subs ?? []) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ titulo: titulo || "FieldIQ", texto: texto || "", url: abrir || "./#inicio" }),
          { TTL: 86400, urgency: "high" },
        );
        enviados++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        const info = { quando: new Date().toISOString(), servico: new URL(s.endpoint).host, code, body: String((e as { body?: string }).body ?? (e as Error).message ?? e).slice(0, 300) };
        console.error("push falhou", JSON.stringify(info));
        erros.push(info);
        if (code === 404 || code === 410) await admin.from("push_subs").delete().eq("endpoint", s.endpoint);
      }
    }
    if (erros.length) await admin.from("config_privada").upsert([{ k: "ultimo_erro_push", v: JSON.stringify(erros) }]);
    return resposta({ enviados, aparelhos: (subs ?? []).length, erros });
  } catch (e) {
    return resposta({ erro: String(e) }, 500);
  }
});
