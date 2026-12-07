"use strict";
/* Carteira conectada ao Telegram (opcional, só liga quando a pessoa aperta "Conectar").
   Sem conexão, nada sai deste navegador. Conectada, uma cópia fica no Cloudflare do dono do site,
   ligada ao chat do bot: o que muda aqui vai para lá, e o que muda no bot volta para cá.
   Usa recarregarCarteira() e aviso() do carteira.js. */
const Sincronia = (() => {
  const API = "https://radar-assistente.gefersonmarques.workers.dev/carteira";
  const K = { token: "radar-cart-token", v: "radar-cart-v", sujo: "radar-cart-sujo", backup: "radar-carteira-backup" };
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
  const lerJ = (k, p) => { try { return JSON.parse(ls.get(k) || "null") ?? p; } catch (e) { return p; } };
  let timer = null, esperando = null, ocupado = false;

  async function chamar(corpo) {
    const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok && r.status !== 409) throw new Error(j.erro || "falha " + r.status);
    return j;
  }
  const dadosLocais = () => ({ posicoes: lerJ("radar-carteira", []), operacoes: lerJ("radar-operacoes", []), cfg: lerJ("radar-ir-cfg", {}) });
  function aplicar(d, v) {          // grava no navegador o que veio do Telegram (sem disparar envio de volta)
    ls.set("radar-carteira", JSON.stringify(d.posicoes || []));
    ls.set("radar-operacoes", JSON.stringify(d.operacoes || []));
    ls.set("radar-ir-cfg", JSON.stringify(d.cfg || {}));
    ls.set(K.v, String(v)); ls.del(K.sujo);
    recarregarCarteira();
  }
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // ------------------------------------------------------------ envio das mudanças daqui
  function mudouAqui() {
    if (!ls.get(K.token) || esperando) return;      // ainda esperando a confirmação no Telegram
    ls.set(K.sujo, String(Date.now()));
    estado("enviando");
    clearTimeout(timer); timer = setTimeout(enviar, 1500);
  }
  async function enviar() {
    const token = ls.get(K.token); if (!token || ocupado) return;
    ocupado = true;
    try {
      const r = await chamar({ acao: "gravar", token, base: +(ls.get(K.v) || 0), editado: +(ls.get(K.sujo) || Date.now()), dados: dadosLocais() });
      if (r.estado === "ok") { ls.set(K.v, String(r.v)); ls.del(K.sujo); estado("ok"); }
      else if (r.estado === "conflito") { aplicar(r.dados, r.v); estado("ok"); aviso("A carteira tinha mudado no Telegram: carreguei a versão mais nova."); }
      else if (r.estado === "desconectado") desligadoLaFora();
    } catch (e) { estado("erro"); }
    finally { ocupado = false; }
  }
  // ------------------------------------------------------------ busca do que mudou no bot
  async function buscar() {
    const token = ls.get(K.token); if (!token || document.hidden || ocupado) return;
    if (ls.get(K.sujo)) return enviar();
    try {
      const r = await chamar({ acao: "ler", token });
      if (r.estado === "ok") {
        if (r.v !== +(ls.get(K.v) || 0)) {
          const mudou = !igual(r.dados, dadosLocais());
          if (mudou) { aplicar(r.dados, r.v); aviso("💼 Carteira atualizada com o que você registrou no Telegram."); } else ls.set(K.v, String(r.v));
        }
        estado("ok");
      } else if (r.estado === "desconectado") desligadoLaFora();
      else if (r.estado === "pendente" && !esperando) esperar(token);
    } catch (e) { estado("erro"); }
  }
  function desligadoLaFora() {
    ls.del(K.token); ls.del(K.v); ls.del(K.sujo);
    estado("desligado"); aviso("A carteira foi desconectada do Telegram. Ela continua aqui no navegador.");
  }

  // ------------------------------------------------------------ conectar / desconectar
  async function conectar() {
    const b = $("tg-conectar"); b.disabled = true;
    try {
      const r = await chamar({ acao: "conectar", dados: dadosLocais() });
      ls.set(K.token, r.token); ls.del(K.v);
      $("tg-link").href = r.link; $("tg-link").hidden = false;
      estado("aguardando");
      window.open(r.link, "_blank", "noopener");
      esperar(r.token);
    } catch (e) { $("tg-status").textContent = "Não consegui conectar agora: " + e.message; }
    finally { b.disabled = false; }
  }
  function esperar(token) {
    const fim = Date.now() + 15 * 60e3;
    estado("aguardando");
    clearInterval(esperando);
    esperando = setInterval(async () => {
      if (Date.now() > fim) { clearInterval(esperando); esperando = null; ls.del(K.token); estado("desligado"); return; }
      try {
        const x = await chamar({ acao: "ler", token });
        if (x.estado === "ok") {
          clearInterval(esperando); esperando = null;
          const local = dadosLocais();
          if (!igual(x.dados, local)) { ls.set(K.backup, JSON.stringify({ quando: new Date().toISOString(), ...local })); aplicar(x.dados, x.v); }
          else ls.set(K.v, String(x.v));
          estado("ok"); aviso("✅ Carteira conectada ao Telegram.");
        } else if (x.estado === "desconectado") { clearInterval(esperando); esperando = null; desligadoLaFora(); }
      } catch (e) {}
    }, 3000);
  }
  async function desconectar(apagar) {
    const token = ls.get(K.token);
    try { if (token) await chamar({ acao: "desconectar", token, apagar }); } catch (e) {}
    ls.del(K.token); ls.del(K.v); ls.del(K.sujo);
    estado("desligado"); aviso(apagar ? "Carteira desconectada e cópia do Telegram apagada. Ela continua aqui no navegador." : "Este navegador foi desconectado.");
  }

  function estado(e) {
    const st = $("tg-status"); if (!st) return;
    const ligado = ["ok", "enviando", "erro"].includes(e);
    $("tg-conectar").hidden = ligado || e === "aguardando";
    $("tg-desligar").hidden = !ligado;
    $("tg-link").hidden = e !== "aguardando";
    $("tg-cx").classList.toggle("ligado", ligado);
    st.textContent = {
      desligado: "Desligado: a carteira fica só neste navegador.",
      aguardando: "Abra o link no Telegram e toque em INICIAR. Esta página confirma sozinha em alguns segundos.",
      ok: "✅ Conectada: o que mudar aqui aparece no bot, e o contrário também.",
      enviando: "⏳ Enviando a mudança para o Telegram…",
      erro: "⚠️ Sem conexão com o Telegram agora. Tento de novo sozinho; suas mudanças ficam guardadas aqui.",
    }[e] || "";
  }

  function iniciar() {
    if (!$("tg-cx")) return;
    $("tg-conectar").onclick = conectar;
    $("tg-desligar").onclick = () => { $("tg-confirma").hidden = false; };
    $("tg-nao").onclick = () => { $("tg-confirma").hidden = true; };
    $("tg-sim").onclick = () => { $("tg-confirma").hidden = true; desconectar(true); };
    window.addEventListener("radar-carteira-mudou", mudouAqui);
    estado(ls.get(K.token) ? "ok" : "desligado");
    if (ls.get(K.token)) buscar();
    setInterval(buscar, 60e3);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) buscar(); });
  }
  return { iniciar };
})();
