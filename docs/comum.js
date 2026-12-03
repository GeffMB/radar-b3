"use strict";
/* Funções compartilhadas pelas páginas do Radar B3: formatação, logos, minigráficos, menu "Mercados" e busca do topo. */
(function () {
  const nf = d => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const f0 = nf(0), f1 = nf(1), f2 = nf(2);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pct = (x, d = 1) => x == null || !isFinite(x) ? "–" : nf(d).format(x * 100) + "%";
  const sinal = (x, d = 1) => x == null || !isFinite(x) ? "–" : (x > 0 ? "+" : "") + nf(d).format(x * 100) + "%";
  const brl = x => x == null ? "–" : "R$ " + f2.format(x);
  const big = x => {
    if (x == null) return "–"; const a = Math.abs(x);
    if (a >= 1e12) return "R$ " + f2.format(x / 1e12) + " tri";
    if (a >= 1e9) return "R$ " + f1.format(x / 1e9) + " bi";
    return "R$ " + f0.format(x / 1e6) + " mi";
  };
  // número com casas conforme a grandeza (cotações de 0,03 a 200.000)
  const numero = x => {
    if (x == null || !isFinite(x)) return "–";
    const a = Math.abs(x);
    return nf(a >= 1000 ? 2 : a >= 1 ? 2 : a >= 0.1 ? 3 : 4).format(x);
  };
  const tickerOk = t => /^[A-Z0-9]{2,7}$/.test(String(t || ""));
  const idOk = t => /^[A-Z0-9-]{1,12}$/.test(String(t || ""));

  // Logo do ativo (arquivo do próprio site) ou monograma colorido quando não há logo.
  function logo(a, tamanho) {
    const t = String(a.t || "");
    const st = tamanho ? ` style="--ls:${tamanho}px"` : "";
    const arq = a.logo ? t : a.logo_de;
    if (arq && tickerOk(arq)) return `<span class="logo"${st}><img src="logos/${arq}.svg" alt="" loading="lazy" decoding="async"></span>`;
    let h = 0; for (const c of t.slice(0, 4)) h = (h * 31 + c.charCodeAt(0)) % 360;
    return `<span class="logo mono" style="--h:${h};${tamanho ? `--ls:${tamanho}px` : ""}" aria-hidden="true">${esc(t.replace(/[^A-Z0-9]/g, "").slice(0, 2))}</span>`;
  }

  // Minigráfico em SVG; a cor segue o resultado do período.
  function spark(v, w = 96, h = 30) {
    const s = (v || []).filter(x => x != null && isFinite(x));
    if (s.length < 3) return `<span class="na">–</span>`;
    const min = Math.min(...s), max = Math.max(...s), r = max - min || 1;
    const pts = s.map((y, i) => [(i / (s.length - 1)) * (w - 4) + 2, h - 3 - ((y - min) / r) * (h - 6)]);
    const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
    const up = s[s.length - 1] >= s[0];
    const cor = up ? "var(--good)" : "var(--bad)";
    const [lx, ly] = pts[pts.length - 1];
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">
      <path d="${d}L${(w - 2).toFixed(1)} ${h}L2 ${h}Z" fill="${cor}" fill-opacity=".10"/>
      <path d="${d}" fill="none" stroke="${cor}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2.2" fill="${cor}"/></svg>`;
  }

  // ---------------------------------------------------------------- categorias e ícones
  const IC = {
    acoes: '<path d="M3 17l5-5 4 4 8-8"/><path d="M15 8h5v5"/>',
    fiis: '<path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6"/><path d="M9 10h.01M15 10h.01"/>',
    stocks: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    etfs: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
    bdrs: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
    indices: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    moedas: '<circle cx="9" cy="9" r="6"/><path d="M15.5 9.5a6 6 0 1 1-6 6"/><path d="M9 6.5v5M7.5 7.5h2.2a1.1 1.1 0 0 1 0 2.2H8.3a1.1 1.1 0 0 0 0 2.2h2.2"/>',
    commodities: '<path d="M7 3h10M8 3v4a6 6 0 0 0-2 4.5V19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-7.5A6 6 0 0 0 16 7V3"/><path d="M6 14h12"/>',
    rendafixa: '<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9.5 9.5h.01M14.5 14.5h.01"/>',
    tesouro: '<path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-6 10 6z"/>',
    divida: '<path d="M3 20h18"/><path d="M5 20V9l7-5 7 5v11"/><path d="M12 10v6M9.5 12.2c0-1 1.1-1.7 2.5-1.7s2.5.7 2.5 1.6-1.1 1.4-2.5 1.4-2.5.6-2.5 1.5 1.1 1.6 2.5 1.6 2.5-.7 2.5-1.7"/>',
    reservas: '<rect x="3" y="4" width="18" height="15" rx="2"/><circle cx="12" cy="11.5" r="3.5"/><path d="M12 8v1.2M12 13.8V15M8.5 11.5h1.2M14.3 11.5h1.2M6 19v2M18 19v2"/>',
    agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2M11 17.5h2"/>',
    movimentos: '<path d="M2 14c2.5-4 6-6 10-6 3.2 0 5.6 1.2 7.5 3.2L22 9v6l-2.5-1.6C17.6 15.3 15 17 12 17c-4 0-7.5-1.2-10-3z"/><path d="M8.5 11.5h.01M12 17c0 2 1 3.5 2.5 4"/>',
    comparar: '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/>',
    carteira: '<path d="M3 7h18v12H3z"/><path d="M3 7l2-3h14l2 3"/><path d="M16 13h2"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    seta: '<path d="M9 6l6 6-6 6"/>',
  };
  const icone = (k, cls = "") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || ""}</svg>`;
  const CATS = [
    { id: "acoes", l: "Ações", d: "Empresas listadas na B3", href: "./" },
    { id: "fiis", l: "Fundos Imobiliários", d: "Renda mensal com imóveis e CRIs", href: "mercado.html?c=fiis" },
    { id: "stocks", l: "Stocks", d: "Ações nas bolsas dos EUA", href: "mercado.html?c=stocks" },
    { id: "etfs", l: "ETFs", d: "Fundos de índice da B3", href: "mercado.html?c=etfs" },
    { id: "bdrs", l: "BDRs", d: "Empresas de fora, negociadas em reais", href: "mercado.html?c=bdrs" },
    { id: "indices", l: "Índices", d: "Bolsas do mundo e moedas", href: "mercado.html?c=indices" },
    { id: "commodities", l: "Commodities", d: "Petróleo, ouro, soja, café…", href: "mercado.html?c=commodities" },
    { id: "moedas", l: "Moedas", d: "Câmbio em reais e conversor", href: "mercado.html?c=moedas" },
    { id: "rendafixa", l: "Renda Fixa", d: "Selic, CDI, IPCA e simulador", href: "renda-fixa.html" },
    { id: "tesouro", l: "Tesouro Direto", d: "Títulos públicos à venda hoje", href: "tesouro.html" },
    { id: "divida", l: "Dívida Pública", d: "Bruta e líquida, em R$ e % do PIB", href: "divida.html" },
    { id: "reservas", l: "Reservas Internacionais", d: "Dólares do BC e se ele compra ou vende", href: "reservas.html" },
    { id: "agenda", l: "Agenda Econômica", d: "Copom, IPCA, payroll, Fed e proventos", href: "agenda.html" },
    { id: "movimentos", l: "Movimentos Grandes", d: "Controladores, diretores e quem passou de 5%", href: "movimentos.html" },
  ];
  const linkAtivo = (classe, t) => classe === "acoes" ? `acao.html?t=${encodeURIComponent(t)}` : `ativo.html?c=${classe}&t=${encodeURIComponent(t)}`;

  let MENU = null, BUSCA = null;
  // Quem é dono: grandes acionistas, perfil (pessoas físicas, fundos…) e posições dos fundos brasileiros
  async function desenharDonos(el, ticker) {
    const raiz = ticker.slice(0, 4), d = await carregar(`mercado/donos/${raiz}.json`);
    if (!d) { el.remove(); return; }
    const e = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const n0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }), n1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const din = v => { const a = Math.abs(v), s = v < 0 ? "−" : ""; return a >= 1e9 ? `${s}R$ ${n1.format(a / 1e9)} bi` : a >= 999.5e3 ? `${s}R$ ${n1.format(a / 1e6)} mi` : a >= 1e3 ? `${s}R$ ${n0.format(a / 1e3)} mil` : `${s}R$ ${n0.format(a)}`; };
    const qtd = v => v >= 1e9 ? n1.format(v / 1e9) + " bi" : v >= 1e6 ? n1.format(v / 1e6) + " mi" : n0.format(v);
    const pc = v => v == null ? "–" : n1.format(v) + "%";
    const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"], mes = m => `${MES[+m.slice(4, 6) - 1]}/${m.slice(2, 4)}`;
    const titulo = n => e(n).toLowerCase().replace(/(^|[\s(\/-])(\p{L})/gu, (x, a, b) => a + b.toUpperCase()).replace(/\b(Fif|Fic|Fi|Fia|Ii|Iii|Iv|Bdr|Etf|Ltda|S\.a\.|Sa|Bndes|Bndespar|Btg|Xp|Itau|Bb)\b/g, x => x.toUpperCase());
    const ehOutros = a => /^outros$/i.test(a.n.trim());
    const A = (d.acionistas || []).filter(a => !(/tesouraria/i.test(a.n) && !(a.tot > 0))).map(a => ehOutros(a) ? { ...a, n: "Demais acionistas (negociadas na bolsa)" , _o: 1 } : a).sort((x, y) => (x._o || 0) - (y._o || 0) || (y.tot || 0) - (x.tot || 0)), cap = d.capital, ant = d.capital_ant, F = d.fundos?.[ticker] || Object.values(d.fundos || {})[0];
    const base = A.find(a => a.q > 0 && a.tot > 0), total = base ? base.q / (base.tot / 100) : null;
    let h = `<div class="ph"><div><h2>👥 Quem é dono</h2><p class="note">Grandes acionistas, quantas pessoas físicas têm a ação e o que os fundos brasileiros fizeram.</p></div></div>`;
    if (A.length) {
      h += `<h3 class="dn-h">Grandes acionistas</h3><div class="tablebox"><table class="ctab dn-tab"><thead><tr><th>Acionista</th><th>ON</th><th>PN</th><th>Total</th></tr></thead><tbody>
        ${A.slice(0, 12).map(a => `<tr><td style="text-align:left">${titulo(a.n)}${a.ctrl ? ' <span class="tag good">controlador</span>' : ""}${a.ext ? ' <span class="tag">exterior</span>' : ""}</td><td>${pc(a.on)}</td><td>${pc(a.pn)}</td><td><b>${pc(a.tot)}</b></td></tr>`).join("")}
        </tbody></table></div><p class="small">Quem tem 5% ou mais, informado pela empresa à CVM${A[0]?.alt ? ` (última alteração em ${A.map(a => a.alt).filter(Boolean).sort().pop().split("-").reverse().join("/")})` : ""}. Mudanças depois disso aparecem nos avisos de participação relevante.</p>`;
    }
    if (cap) {
      const varPF = ant?.pf && cap.pf && ant.ref !== cap.ref ? (cap.pf / ant.pf - 1) * 100 : null;
      h += `<h3 class="dn-h">Perfil dos acionistas</h3><div class="dn-tiles">
        <div><span class="label">Pessoas físicas</span><b>${cap.pf != null ? n0.format(cap.pf) : "–"}</b>${varPF != null ? `<small class="${varPF >= 0 ? "pos" : "neg"}">${varPF >= 0 ? "+" : ""}${n1.format(varPF)}% no ano</small>` : ""}</div>
        <div><span class="label">Empresas</span><b>${cap.pj != null ? n0.format(cap.pj) : "–"}</b></div>
        <div><span class="label">Institucionais</span><b>${cap.inst != null ? n0.format(cap.inst) : "–"}</b><small>fundos, previdência…</small></div>
        <div><span class="label">Ações livres no mercado</span><b>${pc(cap.free)}</b><small>o resto está com donos e tesouraria</small></div></div>`;
    }
    if (F) {
      const pTot = total ? F.q / total * 100 : null;
      const lista = (L, campo) => L?.length ? `<ul class="dn-lista">${L.map(x => `<li><span>${titulo(x.n)}${x.pl != null && campo === "vl" ? `<small>${n1.format(x.pl)}% do fundo</small>` : ""}</span><b class="${campo === "vliq" ? (x.vliq >= 0 ? "pos" : "neg") : ""}">${campo === "vliq" ? (x.vliq > 0 ? "+" : "") + din(x.vliq) : din(x.vl)}</b></li>`).join("")}</ul>` : '<p class="small">Nenhum.</p>';
      h += `<h3 class="dn-h">Fundos brasileiros — carteira de ${mes(F.mes)}</h3>
        <div class="dn-tiles">
          <div><span class="label">Fundos com a ação</span><b>${n0.format(F.n)}</b></div>
          <div><span class="label">Valor nos fundos</span><b>${din(F.vl)}</b>${pTot != null ? `<small>${n1.format(pTot)}% de todas as ações</small>` : ""}</div>
          <div><span class="label">No mês</span><b class="${F.vliq >= 0 ? "pos" : "neg"}">${F.vliq > 0 ? "+" : ""}${din(F.vliq)}</b><small>${n0.format(F.aumentaram)} compraram · ${n0.format(F.reduziram)} venderam</small></div></div>
        ${F.recentes?.length ? `<p class="small"><b>Meses mais novos</b> (parciais: muitos fundos ainda escondem a carteira): ${F.recentes.map(([m, n, v, c, vd]) => `${mes(m)}: <span class="${v >= 0 ? "pos" : "neg"}">${v > 0 ? "+" : ""}${din(v)}</span> entre ${n0.format(n)} fundos que já mostraram (${n0.format(c)} compraram, ${n0.format(vd)} venderam)`).join(" · ")}</p>` : ""}
        <div class="dn-cols"><div><h4>Maiores posições</h4>${lista(F.maiores?.slice(0, 8), "vl")}</div><div><h4>🟢 Mais compraram no mês</h4>${lista(F.compraram?.slice(0, 6), "vliq")}</div><div><h4>🔴 Mais venderam no mês</h4>${lista(F.venderam?.slice(0, 6), "vliq")}</div></div>
        <p class="small">Fonte: CVM (carteira mensal dos fundos, incluindo ETFs). Uso o mês mais recente em que a maioria dos fundos já mostrou a carteira, porque eles podem escondê-la por alguns meses. Fundos estrangeiros não entram aqui (só aparecem nos grandes acionistas, se tiverem 5% ou mais).</p>`;
    }
    el.innerHTML = h; el.hidden = false;
  }
  const fonteBalanco = f => f === "Yahoo" ? "data divulgada (Yahoo Finance)" : f === "Yahoo (estimada)" ? "estimativa do Yahoo Finance"
    : f === "prazo da CVM" ? "estimativa pelo prazo da CVM" : "estimativa pela data do ano passado";
  const carregar = (url) => fetch(url, { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null);
  const menuDados = () => MENU || (MENU = carregar("mercado/menu.json"));
  const buscaDados = () => BUSCA || (BUSCA = carregar("mercado/busca.json"));

  function listaPopulares(cat, dados) {
    if (!dados) return `<p class="mm-vazio">Carregando…</p>`;
    if (cat === "rendafixa") {
      const rf = dados.rendafixa || {};
      const lin = (n, v) => `<div class="mm-rate"><span>${n}</span><b>${v == null ? "–" : f2.format(v) + "% a.a."}</b></div>`;
      return lin("Selic (meta)", rf.selic_meta) + lin("CDI", rf.cdi) + lin("IPCA 12 meses", rf.ipca12) + lin("Poupança", rf.poupanca);
    }
    if (cat === "movimentos") return '<p class="mm-quando">O "rastreio de baleias" da bolsa: compras e vendas de controladores e diretores (CVM), investidores que passaram de 5% de uma empresa e ações com volume fora do normal.</p>';
    if (cat === "agenda") {
      const agora = new Date(), hoje = new Date(agora - agora.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), hh = agora.toTimeString().slice(0, 5);
      const ev = (dados.agenda || []).filter(e => e.d > hoje || (e.d === hoje && (e.h || "23:59") >= hh));
      if (!ev.length) return '<p class="mm-quando">A agenda chega na próxima atualização.</p>';
      return ev.map(e => `<div class="mm-rate"><span>${e.d.slice(8, 10)}/${e.d.slice(5, 7)}${e.h ? " " + e.h : ""} · ${e.pais}</span><b>${esc(e.n)}</b></div>`).join("");
    }
    if (cat === "reservas") {
      const rv = dados.reservas || {};
      const bi = v => v == null ? "–" : `US$ ${f1.format(Math.abs(v) / 1e3)} bi`;
      const mes = rv.mes ? ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][+rv.mes.slice(5) - 1] + "/" + rv.mes.slice(0, 4) : "";
      const lin = (n, v, c = "") => `<div class="mm-rate"><span>${n}</span><b${c ? ` class="${c}"` : ""}>${v}</b></div>`;
      const acao = v => v == null ? "–" : v > 0 ? "Comprou " + bi(v) : v < 0 ? "Vendeu " + bi(v) : "Não atuou";
      const dia = rv.hoje ? rv.hoje[0].split("-").reverse().join("/") : "";
      return lin("Reservas" + (dia ? ` em ${dia}` : ""), rv.hoje ? bi(rv.hoje[1]) : "–")
        + (mes ? lin(`BC à vista em ${mes}`, acao(rv.vista_mes), rv.vista_mes > 0 ? "pos" : rv.vista_mes < 0 ? "neg" : "") : "")
        + (rv.linhas_mes ? lin(`Linhas em ${mes}`, bi(rv.linhas_mes)) : "")
        + (rv.vista_12m != null ? lin("BC à vista em 12 meses", (rv.vista_12m > 0 ? "+" : rv.vista_12m < 0 ? "−" : "") + bi(rv.vista_12m), rv.vista_12m > 0 ? "pos" : rv.vista_12m < 0 ? "neg" : "") : "");
    }
    if (cat === "divida") {
      const dv = dados.divida || {};
      const pib = x => x ? `${f1.format(x[1])}% do PIB` : "–", tri = x => x ? `R$ ${f2.format(x[1] / 1e6)} tri` : "–";
      const ref = dv.dbgg_pib?.[0];
      const mes = ref ? ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][+ref.slice(5) - 1] + "/" + ref.slice(0, 4) : "";
      const lin = (n, v) => `<div class="mm-rate"><span>${n}</span><b>${v}</b></div>`;
      return lin("Dívida bruta", pib(dv.dbgg_pib)) + lin("Dívida bruta em reais", tri(dv.dbgg_brl)) + lin("Dívida líquida", pib(dv.dlsp_pib)) + lin("Dívida líquida em reais", tri(dv.dlsp_brl))
        + (mes ? `<p class="mm-quando">Dado de ${mes} · divulgação mensal do Banco Central</p>` : "");
    }
    if (cat === "tesouro") {
      const ts = dados.tesouro || [];
      if (!ts.length) return `<p class="mm-vazio">Sem dados agora.</p>`;
      return ts.map(t => `<a class="mm-it mm-td" href="tesouro.html"><span class="mm-nm">${esc(t.nome)}</span><b>${esc(t.taxa)}</b></a>`).join("");
    }
    const it = dados[cat] || [];
    if (!it.length) return `<p class="mm-vazio">Sem dados agora.</p>`;
    return it.map(a => {
      const v = a.var, cls = v == null ? "" : v >= 0 ? "up" : "down";
      const preco = a.un && a.un !== "R$" ? numero(a.preco) : a.moeda === "USD" ? "US$ " + numero(a.preco) : "R$ " + numero(a.preco);
      if (cat === "moedas") return `<a class="mm-it" href="${linkAtivo(cat, a.t)}"><span class="logo mono" style="--ls:26px;--h:150" aria-hidden="true">${esc(a.t)}</span><span class="mm-tk">${esc(a.n)}</span><span class="mm-pr">R$ ${numero(a.preco)}</span><span class="mm-var ${cls}">${sinal(v, 2)}</span></a>`;
      return `<a class="mm-it" href="${linkAtivo(cat, a.t)}">${logo(a, 26)}<span class="mm-tk">${esc(a.t)}</span><span class="mm-pr">${preco}</span><span class="mm-var ${cls}">${sinal(v, 2)}</span></a>`;
    }).join("");
  }

  function montarMenu() {
    const nav = document.querySelector(".topbar .nav");
    if (!nav || nav.dataset.montado) return;
    nav.dataset.montado = "1";
    const atual = nav.dataset.atual || "";
    const cats = CATS.map(c => `<li><a href="${c.href}" data-cat="${c.id}"${c.id === atual ? ' aria-current="page"' : ""}>${icone(c.id, "mm-ic")}<span><b>${c.l}</b><small>${c.d}</small></span></a></li>`).join("");
    nav.innerHTML = `
      <div class="mm">
        <button class="mm-btn" type="button" aria-expanded="false" aria-controls="mm-pan">Mercados ${icone("chev", "mm-chev")}</button>
        <div class="mm-pan" id="mm-pan" hidden>
          <ul class="mm-cats">${cats}
            <li class="mm-sep" aria-hidden="true"></li>
            <li><a href="carteira.html" data-cat="carteira"${atual === "carteira" ? ' aria-current="page"' : ""}>${icone("carteira", "mm-ic")}<span><b>Minha carteira</b><small>Renda passiva e simulador</small></span></a></li>
            <li><a href="comparar.html" data-cat="comparar"${atual === "comparar" ? ' aria-current="page"' : ""}>${icone("comparar", "mm-ic")}<span><b>Comparar ações</b><small>Até 4 lado a lado</small></span></a></li>
          </ul>
          <div class="mm-pop" aria-live="polite"><h3 id="mm-tit">Mais negociados</h3><div class="mm-list" id="mm-list"></div><a class="btn mm-ver" id="mm-ver" href="./">Ver todos ${icone("seta", "mm-seta")}</a></div>
        </div>
      </div>
      <a class="nav-l" href="./"${atual === "acoes" ? ' aria-current="page"' : ""}>Ações</a>
      <a class="nav-l" href="mercado.html?c=fiis"${atual === "fiis" ? ' aria-current="page"' : ""}>FIIs</a>
      <a class="nav-l" href="carteira.html"${atual === "carteira" ? ' aria-current="page"' : ""}>Carteira</a>
      <a class="nav-l" href="comparar.html"${atual === "comparar" ? ' aria-current="page"' : ""}>Comparar</a>`;

    const btn = nav.querySelector(".mm-btn"), pan = nav.querySelector(".mm-pan");
    const lista = nav.querySelector("#mm-list"), tit = nav.querySelector("#mm-tit"), ver = nav.querySelector("#mm-ver");
    let catAtiva = CATS.some(c => c.id === atual) ? atual : "acoes";
    const mostrar = async cat => {
      catAtiva = cat;
      const c = CATS.find(x => x.id === cat);
      nav.querySelectorAll(".mm-cats a").forEach(a => a.classList.toggle("ativo", a.dataset.cat === cat));
      tit.textContent = cat === "rendafixa" ? "Taxas de hoje" : cat === "divida" ? "Último mês divulgado" : cat === "reservas" ? "Banco Central" : cat === "agenda" ? "Próximos eventos importantes" : cat === "movimentos" ? "Grandes investidores" : cat === "tesouro" ? "Títulos à venda" : cat === "indices" || cat === "commodities" || cat === "moedas" ? "Principais" : "Mais negociados";
      ver.href = c.href; ver.firstChild.textContent = cat === "rendafixa" ? "Abrir renda fixa " : cat === "divida" ? "Abrir dívida pública " : cat === "reservas" ? "Abrir reservas " : cat === "agenda" ? "Abrir agenda " : cat === "movimentos" ? "Abrir movimentos " : `Ver ${c.l.toLowerCase()} `;
      lista.innerHTML = listaPopulares(cat, null);
      const d = await menuDados();
      if (catAtiva === cat) lista.innerHTML = listaPopulares(cat, d || {});
      vivoMenu(cat, d);
    };
    // cotações do menu: busca ao abrir/trocar de categoria e repete a cada minuto enquanto o menu está aberto
    const quandoMenu = {};
    const vivoMenu = async (cat, d, forcar) => {
      const itens = (d || {})[cat];
      if (!Array.isArray(itens) || !itens.length) return;
      if (!forcar && quandoMenu[cat] && Date.now() - quandoMenu[cat] < 55e3) return mostrarQuando(cat);
      quandoMenu[cat] = Date.now();
      const q = await cotacoesAgora(itens.map(a => simbolo(cat, a)));
      let n = 0;
      itens.forEach(a => { if (aplicarCotacao(a, q[simbolo(cat, a)])) n++; });
      if (!n) { delete quandoMenu[cat]; return; }
      quandoMenu[cat] = Date.now();
      if (catAtiva === cat && !pan.hidden) { lista.innerHTML = listaPopulares(cat, d); mostrarQuando(cat); }
    };
    const mostrarQuando = cat => { if (catAtiva === cat && quandoMenu[cat] && !lista.querySelector(".mm-quando")) lista.insertAdjacentHTML("beforeend", `<p class="mm-quando">${rotuloVivo(new Date(quandoMenu[cat]))}</p>`); };
    setInterval(async () => { if (!pan.hidden && !document.hidden) vivoMenu(catAtiva, await menuDados(), true); }, 60e3);
    const abrir = () => { if (!pan.hidden) return; const tb = document.querySelector(".topbar"); if (tb) pan.style.setProperty("--mm-top", Math.round(tb.getBoundingClientRect().bottom) + "px"); pan.hidden = false; btn.setAttribute("aria-expanded", "true"); document.body.classList.add("mm-aberto"); mostrar(catAtiva); };
    const fechar = () => { if (pan.hidden) return; pan.hidden = true; btn.setAttribute("aria-expanded", "false"); document.body.classList.remove("mm-aberto"); };
    btn.addEventListener("click", () => pan.hidden ? abrir() : fechar());
    const fino = matchMedia("(hover: hover) and (pointer: fine)");
    let t;
    nav.querySelector(".mm").addEventListener("pointerenter", () => { if (fino.matches && innerWidth > 760) { clearTimeout(t); t = setTimeout(abrir, 120); } });
    nav.querySelector(".mm").addEventListener("pointerleave", () => { if (fino.matches && innerWidth > 760) { clearTimeout(t); t = setTimeout(fechar, 220); } });
    nav.querySelectorAll(".mm-cats a[data-cat]").forEach(a => {
      const c = a.dataset.cat;
      if (c === "comparar" || c === "carteira") return;
      a.addEventListener("pointerenter", () => { if (innerWidth > 760) mostrar(c); });
      a.addEventListener("focus", () => { if (innerWidth > 760) mostrar(c); });
    });
    document.addEventListener("click", e => { if (!nav.contains(e.target)) fechar(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !pan.hidden) { fechar(); btn.focus(); } });
  }

  // ---------------------------------------------------------------- busca do topo (todas as classes)
  // Lista própria de sugestões (a <datalist> do navegador quase não funciona no iPhone e diferencia acentos).
  // Ignora acentos e maiúsculas: "itausa", "Itaúsa" e "ITSA" acham a Itaúsa.
  const sem = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const ROT_CLASSE = { acoes: "Ação", fiis: "FII", etfs: "ETF", bdrs: "BDR", stocks: "Stock", indices: "Índice", commodities: "Commodity", moedas: "Moeda" };
  function procurar(indice, texto, max = 8) {
    const q = sem(texto).trim(); if (!q) return [];
    const qt = q.replace(/[^A-Z0-9^=.-]/g, "");
    const out = [], ORD = { acoes: 0, fiis: 1, moedas: 2, indices: 3, commodities: 4, etfs: 5, bdrs: 6, stocks: 7 };
    for (const [pos, it] of indice.entries()) {
      const t = sem(it[0]), n = sem(it[1]);
      let p = -1;
      if (qt && t === qt) p = 0;
      else if (qt && t.startsWith(qt)) p = 1 + (t.length - qt.length) / 100;
      else if (n.startsWith(q)) p = 2;
      else if ((" " + n).includes(" " + q)) p = 3;
      else if (n.includes(q)) p = 4;
      else if (qt.length >= 3 && t.includes(qt)) p = 5;
      if (p >= 0) out.push([Math.floor(p) === 1 ? p : p + (ORD[it[2]] ?? 8) / 10, pos, it]);   // empate: ações antes, depois a ordem da lista (mais negociados primeiro)
    }
    return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, max).map(x => x[2]);
  }
  // Liga uma lista de sugestões a um campo. op: { indice: () => [[ticker, nome, classe]], escolher(item), max }
  // Devolve resolver(texto) -> melhor item (ou null), para usar ao enviar o formulário.
  let nSug = 0;
  function sugerir(i, op) {
    const caixa = i.parentElement;
    if (getComputedStyle(caixa).position === "static") caixa.style.position = "relative";
    const dl = i.getAttribute("list"); i.removeAttribute("list"); if (dl) document.getElementById(dl)?.remove();
    i.setAttribute("autocomplete", "off"); i.setAttribute("autocorrect", "off"); i.setAttribute("autocapitalize", "characters"); i.setAttribute("spellcheck", "false");
    const id = "sug-" + (++nSug);
    i.setAttribute("role", "combobox"); i.setAttribute("aria-autocomplete", "list"); i.setAttribute("aria-expanded", "false"); i.setAttribute("aria-controls", id);
    const ul = document.createElement("ul"); ul.id = id; ul.className = "jump-sug"; ul.setAttribute("role", "listbox"); ul.hidden = true;
    i.after(ul);
    let itens = [], sel = -1;
    const fechar = () => { ul.hidden = true; i.setAttribute("aria-expanded", "false"); sel = -1; };
    const marcar = () => ul.querySelectorAll("li[data-k]").forEach((li, k) => { li.setAttribute("aria-selected", String(k === sel)); if (k === sel) li.scrollIntoView({ block: "nearest" }); });
    const escolher = it => { fechar(); op.escolher(it); };
    const desenhar = () => {
      if (!i.value.trim()) return fechar();
      itens = procurar(op.indice(), i.value, op.max || 8); sel = itens.length ? 0 : -1;
      ul.innerHTML = itens.length
        ? itens.map((it, k) => `<li role="option" data-k="${k}" aria-selected="${k === 0}"><b>${esc(it[0])}</b><span>${esc(it[1])}</span><em>${ROT_CLASSE[it[2]] || ""}</em></li>`).join("")
        : `<li class="nada">Nada encontrado para “${esc(i.value.trim())}”</li>`;
      ul.hidden = false; i.setAttribute("aria-expanded", "true");
    };
    i.addEventListener("input", desenhar);
    i.addEventListener("focus", () => { if (i.value.trim()) desenhar(); });
    i.addEventListener("keydown", e => {
      if (ul.hidden || !itens.length) return;
      if (e.key === "ArrowDown") { e.preventDefault(); sel = (sel + 1) % itens.length; marcar(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = (sel - 1 + itens.length) % itens.length; marcar(); }
      else if (e.key === "Escape") fechar();
      else if (e.key === "Tab" && sel >= 0) escolher(itens[sel]);
    });
    // mousedown/touchstart: escolhe antes de o campo perder o foco (no iPhone o blur pode chegar antes do clique)
    let toque = null;
    ul.addEventListener("mousedown", e => { e.preventDefault(); const li = e.target.closest("li[data-k]"); if (li) escolher(itens[+li.dataset.k]); });
    ul.addEventListener("touchstart", e => { toque = { y: e.touches[0].clientY, li: e.target.closest("li[data-k]") }; }, { passive: true });
    ul.addEventListener("touchend", e => { const y = e.changedTouches[0].clientY; if (toque?.li && Math.abs(y - toque.y) < 10) { e.preventDefault(); escolher(itens[+toque.li.dataset.k]); } toque = null; });
    i.addEventListener("blur", () => setTimeout(fechar, 200));
    return texto => { const t = texto ?? i.value; if (!ul.hidden && sel >= 0 && itens[sel]) return itens[sel]; return procurar(op.indice(), t, 1)[0] || null; };
  }

  function ligarBusca(acoes) {
    const f = document.getElementById("jump"), i = document.getElementById("jump-t");
    if (!f || !i) return;
    if (!ligarBusca.indice || (acoes || []).length > ligarBusca.indice.length && ligarBusca.indice.length < 300) ligarBusca.indice = (acoes || []).map(a => [a.t, a.n, "acoes"]);
    buscaDados().then(b => { if (Array.isArray(b) && b.length) ligarBusca.indice = b; });
    if (f.dataset.ligado) return;
    f.dataset.ligado = "1";
    const ir = it => { location.href = linkAtivo(it[2], it[0]); };
    const resolver = sugerir(i, { indice: () => ligarBusca.indice || [], escolher: ir });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      if (!i.value.trim()) return;
      if ((ligarBusca.indice || []).length < 300) { const b = await buscaDados(); if (Array.isArray(b) && b.length) ligarBusca.indice = b; }
      const it = resolver();
      if (it) return ir(it);
      const t = sem(i.value).replace(/[^A-Z0-9-]/g, "");
      if (t) location.href = "acao.html?t=" + encodeURIComponent(t);
    });
  }

  // ---------------------------------------------------------------- placar de sinais (0 a 10)
  // Dez critérios simples, um ponto cada. O mesmo cálculo existe no bot do Telegram (worker/bot.js).
  function placar(o, alvo = dyAlvo()) {
    const b = barsi(o, alvo), c = b.crit;
    const itens = [
      ["best", "Setor perene (BEST)", c.best],
      ["reg", "Paga proventos com regularidade", c.reg],
      ["teto", "Cotação abaixo do preço-teto", c.teto],
      ["margem", "Margem de segurança de 20% ou mais até o teto", b.desconto == null ? null : b.desconto >= 0.2],
      ["dy", `DY de 12 meses de pelo menos ${nf(1).format(alvo * 100).replace(",0", "")}%`, o.dy == null ? null : o.dy >= alvo],
      ["lucro", "Lucro consistente", c.lucro],
      ["roe", "ROE de 10% ou mais", o.roe == null ? null : o.roe >= 0.10],
      ["divida", "Dívida controlada", c.divida],
      ["pl", "P/L entre 0 e 15", o.pl == null ? null : o.pl > 0 && o.pl <= 15],
      ["pvp", "P/VP de até 1,5", o.pvp == null ? null : o.pvp > 0 && o.pvp <= 1.5],
    ].map(([k, rot, ok]) => ({ k, rot, ok }));
    return { n: itens.filter(i => i.ok === true).length, sem: itens.filter(i => i.ok == null).length, itens };
  }

  // ---------------------------------------------------------------- avisos de preço
  // Ficam neste navegador (localStorage). Com a página aberta, são conferidos a cada minuto e avisam por
  // notificação do navegador. Com o celular ligado (app ntfy), uma cópia vai para o servidor do site,
  // que confere a cada 5 minutos mesmo com o site fechado.
  const URL_AVISOS = "https://radar-assistente.gefersonmarques.workers.dev/avisos";
  const lerJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch (e) { return d; } };
  const gravarJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const avisosLista = () => lerJSON("radar-avisos", []);
  const canalNtfy = () => { try { return localStorage.getItem("radar-ntfy") || ""; } catch (e) { return ""; } };
  async function sincronizarAvisos(lista = avisosLista(), canal = canalNtfy()) {
    if (!canal) return { ok: true, local: true };
    try {
      const r = await fetch(URL_AVISOS, { method: "POST", referrerPolicy: "no-referrer", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topico: canal, avisos: lista.map(({ id, t, sym, cond, p, nota }) => ({ id, t, sym, cond, p, nota })) }) });
      const j = await r.json().catch(() => ({}));
      return r.ok ? { ok: true } : { ok: false, erro: j.erro || "Falha ao sincronizar com o celular." };
    } catch (e) { return { ok: false, erro: "Sem conexão com o servidor do site." }; }
  }
  function salvarAvisos(lista) { gravarJSON("radar-avisos", lista); sincronizarAvisos(lista); document.dispatchEvent(new CustomEvent("radar:avisos")); }
  function novoAviso({ t, classe, sym: simb, cond, p, nota }) {
    const sym = simb || simbolo(classe || "acoes", { t });
    if (!sym || !(p > 0)) return null;
    const a = { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4), t, classe: classe || "acoes", sym, cond: cond === "<=" ? "<=" : ">=", p: +p, nota: String(nota || "").slice(0, 80), criado: new Date().toISOString() };
    salvarAvisos([...avisosLista(), a]);
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    return a;
  }
  function removerAviso(id) { salvarAvisos(avisosLista().filter(a => a.id !== id)); }
  function toast(msg) {
    let el = document.getElementById("toast-aviso");
    if (!el) { el = document.createElement("div"); el.id = "toast-aviso"; el.className = "toast-aviso"; el.setAttribute("role", "alert"); document.body.append(el); }
    el.innerHTML = msg + '<button type="button" aria-label="Fechar">✕</button>';
    el.hidden = false; el.querySelector("button").onclick = () => { el.hidden = true; };
  }
  // aviso de preço que bateu: faixa vermelha no topo (fica até fechar), bipe curto e título da aba piscando
  let piscar = null;
  function alertaDestacado(t, txt, nota) {
    let box = document.getElementById("alerta-dest");
    if (!box) { box = document.createElement("div"); box.id = "alerta-dest"; box.className = "alerta-dest"; box.setAttribute("role", "alert"); document.body.append(box); }
    const item = document.createElement("div"); item.className = "ad-item";
    item.innerHTML = `<span class="ad-sirene" aria-hidden="true">🚨</span><div><b class="ad-tit">ALERTA DE PREÇO · ${esc(t)}</b><span>${esc(txt)}</span>${nota ? `<small>📝 ${esc(nota)}</small>` : ""}</div>
      <a class="ad-ver" href="${/^[A-Z]{4}\d{1,2}$/.test(t) ? "acao" : "ativo"}.html?t=${encodeURIComponent(t)}">Ver</a><button type="button" aria-label="Fechar alerta">✕</button>`;
    item.querySelector("button").onclick = () => { item.remove(); if (!box.children.length) parar(); };
    box.prepend(item);
    try {   // bipe curto (3 toques), sem arquivo de som externo
      const C = window.AudioContext || window.webkitAudioContext, ctx = new C();
      [0, 0.28, 0.56].forEach(i => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, ctx.currentTime + i); g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i + 0.2);
        o.start(ctx.currentTime + i); o.stop(ctx.currentTime + i + 0.22); });
    } catch (e) {}
    const orig = document.title.replace(/^🚨 [^·]+· /, "");
    clearInterval(piscar); let v = false;
    piscar = setInterval(() => { v = !v; document.title = v ? `🚨 ${t} bateu o preço · ${orig}` : orig; }, 1000);
    function parar() { clearInterval(piscar); document.title = orig; }
  }
  async function conferirAvisos() {
    const lista = avisosLista();
    if (!lista.length || document.hidden) return;
    const q = await cotacoesAgora(lista.map(a => a.sym));
    const bateram = lista.filter(a => { const p = q[a.sym]?.p; return p > 0 && (a.cond === ">=" ? p >= a.p : p <= a.p); });
    if (!bateram.length) return;
    const fmt = v => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: v < 1 ? 4 : 2 });
    for (const a of bateram) {
      const p = q[a.sym].p, txt = `${a.t} está em ${fmt(p)} (aviso: ${a.cond === ">=" ? "acima de" : "abaixo de"} ${fmt(a.p)})${a.nota ? ". " + a.nota : ""}`;
      try { if ("Notification" in window && Notification.permission === "granted") new Notification(`Radar B3: ${a.t}`, { body: txt, tag: "radar-" + a.id }); } catch (e) {}
      alertaDestacado(a.t, `${a.cond === ">=" ? "Subiu a" : "Caiu a"} ${fmt(p)} (você pediu: ${a.cond === ">=" ? "acima de" : "abaixo de"} ${fmt(a.p)})`, a.nota);
    }
    const ids = new Set(bateram.map(a => a.id));
    const hist = lerJSON("radar-avisos-hist", []);
    gravarJSON("radar-avisos-hist", [...bateram.map(a => ({ ...a, disparou: new Date().toISOString(), preco: q[a.sym].p })), ...hist].slice(0, 30));
    salvarAvisos(lista.filter(a => !ids.has(a.id)));
  }
  setTimeout(conferirAvisos, 4000); setInterval(conferirAvisos, 60e3);

  // janela "Avisar quando..." usada nas páginas de ativos
  function janelaAviso({ t, classe, sym, preco, teto, formatar }) {
    let dlg = document.getElementById("aviso-dlg");
    if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "aviso-dlg"; dlg.className = "rel-dlg aviso-dlg"; document.body.append(dlg); }
    const fmt = formatar || (v => "R$ " + f2.format(v));
    const num = v => String(+(+v).toFixed(v < 1 ? 4 : 2)).replace(".", ",");
    const atalhos = [preco ? ["−5%", preco * 0.95, "<="] : null, preco ? ["−10%", preco * 0.9, "<="] : null, preco ? ["+5%", preco * 1.05, ">="] : null, preco ? ["+10%", preco * 1.1, ">="] : null,
      teto ? [`Preço-teto ${fmt(teto)}`, teto, "<="] : null].filter(Boolean);
    const meus = avisosLista().filter(a => a.t === t);
    dlg.innerHTML = `<div class="rel-topo"><h2>🔔 Avisar sobre ${esc(t)}</h2><button type="button" class="rel-x" aria-label="Fechar">✕</button></div>
      <p class="rel-nota">Cotação agora: <b>${preco ? fmt(preco) : "–"}</b>. O aviso dispara uma vez e depois some.</p>
      <form class="aviso-form" id="aviso-form">
        <label>Quando o preço ficar <select id="av-cond"><option value="<=">abaixo de ou igual a</option><option value=">=">acima de ou igual a</option></select></label>
        <label>Preço <input id="av-p" inputmode="decimal" required value="${preco ? num(preco * 0.95) : ""}"></label>
        <label class="largo">Anotação (opcional) <input id="av-nota" maxlength="80" placeholder="ex.: comprar mais 100"></label>
        <div class="aviso-atalhos">${atalhos.map(([r, v, c]) => `<button type="button" class="sec" data-v="${v}" data-c="${c}">${esc(r)}</button>`).join("")}</div>
        <div class="rel-acoes"><span id="av-status" role="status"></span><button type="submit" class="btn">Criar aviso</button></div>
      </form>
      ${meus.length ? `<div class="aviso-lista"><b>Avisos ativos de ${esc(t)}</b>${meus.map(a => `<div><span>${a.cond === ">=" ? "Acima de" : "Abaixo de"} ${fmt(a.p)}${a.nota ? " · " + esc(a.nota) : ""}</span><button type="button" class="sec" data-del="${a.id}">Apagar</button></div>`).join("")}</div>` : ""}
      <p class="rel-nota">${canalNtfy() ? "📱 Também chega no celular (app ntfy), mesmo com o site fechado." : 'Com o site aberto, o aviso aparece aqui e como notificação do navegador. Para receber no celular com o site fechado, ligue em <a href="carteira.html#avisos">Minha carteira → Avisos</a>.'}</p>`;
    dlg.querySelector(".rel-x").onclick = () => dlg.close();
    dlg.onclick = e => {
      if (e.target === dlg) dlg.close();
      const b = e.target.closest("button[data-v]"); if (b) { dlg.querySelector("#av-p").value = num(+b.dataset.v); dlg.querySelector("#av-cond").value = b.dataset.c; }
      const d = e.target.closest("button[data-del]"); if (d) { removerAviso(d.dataset.del); janelaAviso({ t, classe, sym, preco, teto, formatar }); }
    };
    dlg.querySelector("#aviso-form").onsubmit = e => {
      e.preventDefault();
      const bruto = String(dlg.querySelector("#av-p").value).trim().replace(/^R\$\s*/, "");
      const p = parseFloat(bruto.includes(",") ? bruto.replace(/\./g, "").replace(",", ".") : bruto);
      if (!(p > 0)) { dlg.querySelector("#av-status").textContent = "Digite um preço válido."; return; }
      const cond = dlg.querySelector("#av-cond").value;
      if (preco && ((cond === ">=" && preco >= p) || (cond === "<=" && preco <= p))) { dlg.querySelector("#av-status").textContent = "O preço já está nesse nível agora."; return; }
      novoAviso({ t, classe, sym, cond, p, nota: dlg.querySelector("#av-nota").value });
      janelaAviso({ t, classe, sym, preco, teto, formatar });
      dlg.querySelector("#av-status").textContent = "Aviso criado!";
    };
    if (!dlg.open) dlg.showModal();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montarMenu); else montarMenu();
  document.addEventListener("DOMContentLoaded", () => { if (!document.getElementById("jump")?.dataset.ligado) ligarBusca([]); });

  // ---------------------------------------------------------------- cotações ao vivo para listas e tabelas
  // Busca no servidor do site (que consulta o Yahoo e guarda por 1 minuto) e repete a cada minuto com a aba visível.
  const URL_COTACOES = "https://radar-assistente.gefersonmarques.workers.dev/cotacoes";
  function simbolo(classe, a) {
    if (["acoes", "fiis", "etfs", "bdrs"].includes(classe)) return a.t + ".SA";
    if (classe === "stocks") return a.t;
    if (a.y) return a.y;
    // moedas sem par direto com o real: cruza pelo dólar (R$ por US$ ÷ moeda por US$) × unidades
    if (classe === "moedas" && /^[A-Z]{3}$/.test(a.t || "") && a.t !== "USD") return `USDBRL=X/${a.t}=X*${a.mult || 1}`;
    return null;
  }
  // "A/B*m" = cotação cruzada; demais são símbolos simples
  const partes = s => { const m = /^([^/]+)\/([^*]+)\*(\d+)$/.exec(s); return m ? { a: m[1], b: m[2], m: +m[3] } : null; };
  async function cotacoesAgora(simbolos) {
    const pedidos = [...new Set(simbolos.filter(Boolean))];
    const lista = [...new Set(pedidos.flatMap(s => { const x = partes(s); return x ? [x.a, x.b] : [s]; }))];
    const out = {};
    for (let i = 0; i < lista.length; i += 200) {
      try {
        const r = await fetch(`${URL_COTACOES}?s=${encodeURIComponent(lista.slice(i, i + 200).join(","))}`, { referrerPolicy: "no-referrer" });
        if (r.ok) Object.assign(out, await r.json());
      } catch (e) { /* sem cotação ao vivo: a página segue com o último fechamento */ }
    }
    for (const s of pedidos) {
      const x = partes(s); if (!x) continue;
      const A = out[x.a], B = out[x.b];
      if (A?.p > 0 && B?.p > 0) out[s] = { p: A.p / B.p * x.m, pc: A.pc > 0 && B.pc > 0 ? A.pc / B.pc * x.m : null, tm: Math.min(A.tm || 0, B.tm || 0) || null };
    }
    return out;
  }
  // Atualiza preço, variação do dia e indicadores que dependem do preço; devolve quantos itens mudaram.
  function aplicarCotacao(a, q) {
    if (!q || !(q.p > 0) || !(a.preco > 0)) return false;
    const f = q.p / a.preco;
    if (a._fech == null) a._fech = a.preco;          // fechamento da coleta, para referência
    a.preco = q.p;
    if (q.pc > 0) a.var = q.p / q.pc - 1;
    if (Math.abs(f - 1) > 1e-9) {
      for (const k of ["pl", "pvp", "mc"]) if (a[k] != null) a[k] *= f;
      if (a.dy != null) a.dy /= f;
    }
    a._vivo = true;
    return true;
  }
  // Liga a atualização periódica: itens = [[objeto, símbolo]], aoMudar() redesenha a página.
  function aoVivo(itens, aoMudar, intervalo = 60e3) {
    const pares = itens.filter(([, s]) => s);
    if (!pares.length) return;
    const passo = async () => {
      if (document.hidden) return;
      const q = await cotacoesAgora(pares.map(([, s]) => s));
      let n = 0;
      for (const [a, s] of pares) if (aplicarCotacao(a, q[s])) n++;
      if (n) aoMudar(new Date(), n);
    };
    passo();
    setInterval(passo, intervalo);
  }
  const rotuloVivo = (quando) => `<span class="vivo">ao vivo</span><span title="Cotações da B3 com até 15 minutos de atraso nas fontes gratuitas">cotações de ${quando.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>`;

  // ---------------------------------------------------------------- método Barsi: DY desejado e preço-teto
  // DY desejado fica salvo neste navegador e vale para todas as páginas.
  const dyAlvo = () => { try { const v = parseFloat(localStorage.getItem("radar-dy-alvo")); return v >= 1 && v <= 30 ? v / 100 : 0.06; } catch (e) { return 0.06; } };
  const definirDyAlvo = v => { try { localStorage.setItem("radar-dy-alvo", String(v * 100)); } catch (e) {} document.dispatchEvent(new Event("radar:dy-alvo")); };
  // teto = média dos proventos dos últimos 5 anos ÷ DY desejado; desconto > 0 quando a cotação está abaixo do teto
  // concessões reguladas (energia e saneamento) têm receita previsível e operam com mais dívida
  const limiteDivida = o => o.setor === "Energia Elétrica" || o.setor === "Saneamento" ? 4.5 : 3;
  function barsi(o, alvo = dyAlvo()) {
    const teto = o.pm5 > 0 ? o.pm5 / alvo : null;
    const desconto = teto && o.preco ? 1 - o.preco / teto : null;
    const crit = {
      best: !!o.best,
      reg: o.regb >= 5 ? o.reg >= o.regb - 1 : null,
      teto: desconto == null ? null : desconto >= 0,
      lucro: o.lucro_n ? o.lucro_pos === o.lucro_n : o.pl != null ? o.pl > 0 : null,
      divida: o.fin ? true : o.dle == null ? null : o.dle <= limiteDivida(o),
      payout: o.payout == null ? null : o.payout <= 1,
    };
    // setor, regularidade e teto precisam ser confirmados; lucro, dívida e payout só excluem quando o dado existe e reprova
    const ok = crit.best && crit.reg === true && crit.teto === true && crit.lucro !== false && crit.divida !== false && crit.payout !== false;
    return { teto, desconto, dy5: o.pm5 && o.preco ? o.pm5 / o.preco : null, crit, ok, limiteDiv: limiteDivida(o) };
  }

  window.R = { placar, avisosLista, novoAviso, removerAviso, sincronizarAvisos, janelaAviso, canalNtfy, conferirAvisos, sugerir, procurar, sem, buscaDados, simbolo, cotacoesAgora, aplicarCotacao, aoVivo, rotuloVivo, dyAlvo, definirDyAlvo, barsi, nf, f0, f1, f2, esc, pct, sinal, brl, big, numero, logo, spark, ligarBusca, tickerOk, idOk, icone, CATS, linkAtivo, carregar, fonteBalanco, desenharDonos };
})();
