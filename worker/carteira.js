// Carteira conectada ao Telegram (opcional): uma cópia da carteira do site fica no KV do Cloudflare,
// ligada a UM chat do bot. Só quem tem o código secreto do navegador (token) ou o próprio chat consegue ler ou mudar.
// Chaves no KV:
//   cartcod:<código>  pedido de conexão feito no site (expira em 15 min)
//   cartk:<hash do token>  -> { chat }
//   cart:<chat>  -> { v, ts, dados: { posicoes, operacoes, cfg }, tks: [hash dos tokens ligados] }

const MAX_CORPO = 700_000;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
export const hashToken = async t => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("radar-cart|" + t))).slice(0, 40);
const aleatorio = n => hex(crypto.getRandomValues(new Uint8Array(n)));

const tickerOk = t => typeof t === "string" && /^[A-Z0-9^=.-]{1,20}$/.test(t);
const numOk = (v, max = 1e12) => typeof v === "number" && isFinite(v) && v >= 0 && v < max;

// só guarda o que o site usa, nos formatos esperados (nada de texto livre além da anotação)
export function limparDados(d) {
  const posicoes = (Array.isArray(d?.posicoes) ? d.posicoes : []).slice(0, 400)
    .filter(p => p && tickerOk(p.t) && numOk(p.q, 1e10) && p.q > 0 && numOk(p.pm ?? 0, 1e8))
    .map(p => ({ t: p.t, q: p.q, pm: p.pm || 0 }));
  const operacoes = (Array.isArray(d?.operacoes) ? d.operacoes : []).slice(0, 8000)
    .filter(o => o && tickerOk(o.t) && /^\d{4}-\d{2}-\d{2}$/.test(o.d) && ["I", "C", "V"].includes(o.tipo) && numOk(o.q, 1e10) && o.q > 0 && numOk(o.p, 1e8) && numOk(o.tx || 0, 1e8))
    .map(o => ({ id: String(o.id || "").replace(/[^a-z0-9]/gi, "").slice(0, 20) || aleatorio(5), d: o.d, t: o.t, tipo: o.tipo, q: o.q, p: o.p, tx: o.tx || 0, ...(o.ini ? { ini: true } : {}) }));
  const cfg = { unitsIsentas: !!d?.cfg?.unitsIsentas };
  return { posicoes, operacoes, cfg };
}

export const lerCarteira = (KV, chat) => KV.get("cart:" + chat, "json");
export async function gravarCarteira(KV, chat, dados, atual) {
  const c = atual || (await lerCarteira(KV, chat)) || { v: 0, tks: [] };
  const novo = { ...c, v: (c.v || 0) + 1, ts: Date.now(), dados: limparDados(dados) };
  await KV.put("cart:" + chat, JSON.stringify(novo));
  return novo;
}

// chamado pelo bot quando a pessoa abre o link "t.me/...?start=cart_<código>"
export async function confirmarConexao(KV, chat, codigo) {
  const k = "cartcod:" + String(codigo).replace(/[^a-z0-9]/gi, "").slice(0, 40);
  const p = await KV.get(k, "json");
  if (!p) return { ok: false };
  await KV.delete(k);
  const atual = await lerCarteira(KV, chat);
  let c;
  if (atual) {                         // esse chat já tinha carteira conectada (outro navegador): a do Telegram vale
    c = { ...atual, tks: [...new Set([...(atual.tks || []), p.th])].slice(-10) };
    await KV.put("cart:" + chat, JSON.stringify(c));
  } else {
    c = { v: 1, ts: Date.now(), dados: limparDados(p.dados), tks: [p.th] };
    await KV.put("cart:" + chat, JSON.stringify(c));
  }
  await KV.put("cartk:" + p.th, JSON.stringify({ chat }));
  return { ok: true, jaExistia: !!atual, n: c.dados.posicoes.length };
}

export async function desconectarChat(KV, chat) {
  const c = await lerCarteira(KV, chat);
  for (const th of c?.tks || []) await KV.delete("cartk:" + th);
  await KV.delete("cart:" + chat);
  return !!c;
}

let BOT_NOME = null;
async function nomeDoBot(env) {
  if (BOT_NOME) return BOT_NOME;
  try { const r = await (await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/getMe`)).json(); BOT_NOME = r?.result?.username || null; } catch (e) {}
  return BOT_NOME || "GeffMB_bot";
}

// POST /carteira  { acao: "conectar" | "ler" | "gravar" | "desconectar", token, ... }
export async function rotaCarteira(req, env, json) {
  if (!env.LIMITES || !env.TELEGRAM_TOKEN) return json({ erro: "Conexão com o Telegram não configurada." }, 503);
  const bruto = await req.text();
  if (bruto.length > MAX_CORPO) return json({ erro: "Carteira grande demais." }, 413);
  let d; try { d = JSON.parse(bruto); } catch { return json({ erro: "Pedido inválido." }, 400); }
  const KV = env.LIMITES;

  if (d.acao === "conectar") {
    // limite simples: no máximo 20 pedidos de conexão por hora por endereço
    const ip = req.headers.get("CF-Connecting-IP") || "?", kl = "cartlim:" + (await hashToken(ip)).slice(0, 16) + ":" + Math.floor(Date.now() / 36e5);
    const n = +(await KV.get(kl) || 0);
    if (n >= 20) return json({ erro: "Muitas tentativas. Tente de novo em 1 hora." }, 429);
    await KV.put(kl, String(n + 1), { expirationTtl: 3700 });
    const token = aleatorio(24), codigo = aleatorio(10), th = await hashToken(token);
    await KV.put("cartcod:" + codigo, JSON.stringify({ th, dados: limparDados(d.dados) }), { expirationTtl: 900 });
    return json({ token, link: `https://t.me/${await nomeDoBot(env)}?start=cart_${codigo}` });
  }

  const token = String(d.token || "");
  if (!/^[a-f0-9]{48}$/.test(token)) return json({ erro: "Código inválido." }, 400);
  const th = await hashToken(token), lig = await KV.get("cartk:" + th, "json");
  if (!lig) return json({ estado: "pendente" });           // ainda não abriu o link no Telegram (ou foi desconectado)
  const c = await lerCarteira(KV, lig.chat);
  if (!c || !(c.tks || []).includes(th)) { await KV.delete("cartk:" + th); return json({ estado: "desconectado" }); }

  if (d.acao === "ler") return json({ estado: "ok", v: c.v, ts: c.ts, dados: c.dados });
  if (d.acao === "gravar") {
    // se alguém (o bot ou outro navegador) mudou depois da versão que o site conhece, devolve a mais nova
    if (+d.base !== c.v && !(+d.editado > c.ts)) return json({ estado: "conflito", v: c.v, ts: c.ts, dados: c.dados }, 409);
    const novo = await gravarCarteira(KV, lig.chat, d.dados, c);
    return json({ estado: "ok", v: novo.v, ts: novo.ts });
  }
  if (d.acao === "desconectar") {
    const tks = (c.tks || []).filter(x => x !== th);
    await KV.delete("cartk:" + th);
    if (d.apagar || !tks.length) { for (const x of tks) await KV.delete("cartk:" + x); await KV.delete("cart:" + lig.chat); }
    else await KV.put("cart:" + lig.chat, JSON.stringify({ ...c, tks }));
    try {
      await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: lig.chat, text: "🔌 A carteira do site foi desconectada deste bot." + (d.apagar || !tks.length ? " A cópia guardada foi apagada." : "") }) });
    } catch (e) {}
    return json({ estado: "desconectado" });
  }
  return json({ erro: "Ação desconhecida." }, 400);
}
