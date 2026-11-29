"use strict";
/* Movimentos grandes: compras e vendas de controladores/diretores (CVM), participações relevantes (B3) e volume fora do normal. */
const $ = id => document.getElementById(id);
const { esc, f0, f1, f2 } = R;
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const mesTxt = ym => `${MESES[+ym.slice(5, 7) - 1]}/${ym.slice(2, 4)}`;
const dataBR = s => s ? s.slice(0, 10).split("-").reverse().join("/") : "–";
const dinheiro = v => { const a = Math.abs(v), s = v < 0 ? "−" : ""; return a >= 1e9 ? `${s}R$ ${f1.format(a / 1e9)} bi` : a >= 999.5e3 ? `${s}R$ ${f1.format(a / 1e6)} mi` : a >= 1e3 ? `${s}R$ ${f0.format(a / 1e3)} mil` : `${s}R$ ${f0.format(a)}`; };
const GRUPO = g => g.startsWith("Controlador") ? "Controlador" : g.startsWith("Diretor") ? "Diretoria" : g.startsWith("Conselho de Adm") ? "Conselho de Administração" : g.startsWith("Conselho Fiscal") ? "Conselho Fiscal" : g === "Própria empresa" ? "Própria empresa (recompra)" : "Outros administradores";
const estado = { grupo: "todos", op: "todos", t: "" };
let LIMITE = 60;
let MOV = [], TK = {}, NOME = {}, NOMET = {};

async function main() {
  const [dados, mv, com] = await Promise.all([R.carregar("dados.json"), R.carregar("mercado/movimentos.json"), R.carregar("mercado/comunicados.json")]);
  const acoes = dados?.acoes || [];
  R.ligarBusca(acoes);
  // raiz (PETR) -> ticker mais negociado (PETR4)
  for (const a of acoes) {
    const r = a.t.slice(0, 4), liq = (a.vol10 || a.volm || 0) * (a.preco || 0);
    if (!TK[r] || liq > TK[r].liq) TK[r] = { t: a.t, liq };
    NOME[r] = NOME[r] || a.n; NOMET[a.t] = a.n;
  }
  MOV = mv?.itens || [];
  desenharFoco(com, acoes);
  desenharFundos(await R.carregar("mercado/donos/_resumo.json"));
  desenharSaldo();
  desenharParticipacoes(com);
  desenharVolume(acoes, dados);
  controles(); desenharTabela();
  $("rodape").textContent = mv?.atualizado_em ? `Compras e vendas da CVM atualizadas em ${new Date(mv.atualizado_em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}.` : "";
  configurarAssistente();
}

const tk = r => TK[r]?.t || r;

// aberto com ?t=PETR: primeiro o resumo só dessa empresa
function desenharFoco(com, acoes) {
  const q = (new URLSearchParams(location.search).get("t") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  const el = $("foco"); if (!q || !NOME[q]) return;
  const L = MOV.filter(m => m.raiz === q), por = {};
  for (const m of L) { const g = (por[m.ref] ||= {})[GRUPO(m.grupo)] ||= { c: 0, v: 0 }; g[m.op === "C" ? "c" : "v"] += m.vol; }
  const meses = Object.keys(por).sort().reverse().slice(0, 6);
  const part = (com?.itens?.[q] || []).filter(x => /participacao acionaria/i.test(x.t));
  const a = acoes.find(x => x.t === tk(q)), r = a?.vol > 0 && a?.volm > 0 ? a.vol / a.volm : null;
  const link = x => (com.link || "").replace("{id}", encodeURIComponent(x.id)).replace("{data}", encodeURIComponent(x.d.slice(0, 10)));
  el.hidden = false;
  R.desenharDonos($("foco-donos"), tk(q));
  el.innerHTML = `<div class="ph"><div><h2 id="t-foco">🐋 ${esc(tk(q))} — ${esc(NOME[q])}</h2><p class="note">Só desta empresa. Mais abaixo estão as listas do mercado todo.</p></div><a class="btn" href="acao.html?t=${encodeURIComponent(tk(q))}">Abrir ${esc(tk(q))}</a></div>
    ${r != null ? `<p style="margin:0">Volume no último pregão: <b>${f1.format(r)}×</b> a média de 3 meses${r >= 2 ? " (fora do normal)" : ""}</p>` : ""}
    ${meses.length ? `<div class="tablebox"><table class="ctab mvtab"><thead><tr><th>Mês</th><th>Quem</th><th>Comprou</th><th>Vendeu</th><th>Saldo</th></tr></thead><tbody>
      ${meses.flatMap(k => Object.entries(por[k]).map(([g, x], i) => `<tr><td>${i ? "" : mesTxt(k)}</td><td style="text-align:left">${esc(g)}</td><td>${x.c ? dinheiro(x.c) : "–"}</td><td>${x.v ? dinheiro(x.v) : "–"}</td><td class="${x.c - x.v >= 0 ? "pos" : "neg"}"><b>${x.c - x.v > 0 ? "+" : ""}${dinheiro(x.c - x.v)}</b></td></tr>`)).join("")}
      </tbody></table></div>` : '<p class="vazio">Nenhuma compra ou venda do controlador ou de diretores informada nos últimos meses.</p>'}
    ${part.length ? `<p class="note"><b>Investidores que passaram de 5% (45 dias):</b> ${part.slice(0, 6).map(x => `<a href="${link(x)}" target="_blank" rel="noopener noreferrer">${/aquisi/i.test(x.t) ? "aumento" : "redução"} em ${dataBR(x.d)}</a>`).join(" · ")}</p>` : ""}
    <p class="note">"Controlador" é o dono principal (na Petrobras, por exemplo, o governo e empresas ligadas a ele); "diretores e conselhos" são os executivos. Eles compram e vendem com o próprio dinheiro. Isso não é recompra da empresa.</p>`;
}
const linkT = r => `<a class="tk" href="acao.html?t=${encodeURIComponent(tk(r))}">${esc(tk(r))}</a>`;

// saldo (compras − vendas em R$) por empresa nos 3 últimos meses informados
function desenharSaldo() {
  const meses = [...new Set(MOV.map(m => m.ref))].sort().slice(-3);
  if (!meses.length) { $("compram").innerHTML = $("vendem").innerHTML = '<li class="vazio">Sem dados ainda.</li>'; return; }
  $("n-liq").textContent = `Todas as empresas: saldo de compras menos vendas feitas pelo controlador, diretores e conselheiros com o próprio dinheiro, de ${mesTxt(meses[0])} a ${mesTxt(meses[meses.length - 1])}. Não é recompra.`;
  const por = {};
  for (const m of MOV.filter(m => meses.includes(m.ref))) {
    const x = por[m.raiz] ||= { r: m.raiz, saldo: 0, g: {} };
    const v = (m.op === "C" ? 1 : -1) * m.vol;
    x.saldo += v; x.g[GRUPO(m.grupo)] = (x.g[GRUPO(m.grupo)] || 0) + v;
  }
  const L = Object.values(por).filter(x => Math.abs(x.saldo) >= 1e5);
  const item = x => `<li><span>${linkT(x.r)} <small>${esc(NOME[x.r] || "")} · ${Object.entries(x.g).filter(([, v]) => Math.abs(v) >= 1e4).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([g, v]) => `${g} ${v > 0 ? "+" : ""}${dinheiro(v)}`).join(" · ")}</small></span><span class="v ${x.saldo > 0 ? "pos" : "neg"}">${x.saldo > 0 ? "+" : ""}${dinheiro(x.saldo)}</span></li>`;
  const comp = L.filter(x => x.saldo > 0).sort((a, b) => b.saldo - a.saldo).slice(0, 10), vend = L.filter(x => x.saldo < 0).sort((a, b) => a.saldo - b.saldo).slice(0, 10);
  $("compram").innerHTML = comp.length ? comp.map(item).join("") : '<li class="vazio">Ninguém comprou de forma relevante.</li>';
  $("vendem").innerHTML = vend.length ? vend.map(item).join("") : '<li class="vazio">Ninguém vendeu de forma relevante.</li>';
}

function desenharFundos(res) {
  if (!res?.itens?.length) { $("fcomp").innerHTML = $("fvend").innerHTML = '<li class="vazio">Sem dados ainda.</li>'; return; }
  const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  $("n-fc").textContent = `Carteira de ${MES[+res.mes.slice(4) - 1]} de ${res.mes.slice(0, 4)}: o mês mais recente em que a maioria dos fundos já mostrou a carteira (eles podem escondê-la por alguns meses). Saldo de compras menos vendas dos fundos brasileiros, incluindo ETFs.`;
  const item = x => `<li><span><a class="tk" href="acao.html?t=${encodeURIComponent(x.t)}">${esc(x.t)}</a> <small>${esc(NOMET[x.t] || NOME[x.t.slice(0, 4)] || "")} · ${f0.format(x.aumentaram)} fundos compraram, ${f0.format(x.reduziram)} venderam</small></span><span class="v ${x.vliq >= 0 ? "pos" : "neg"}">${x.vliq > 0 ? "+" : ""}${dinheiro(x.vliq)}</span></li>`;
  $("fcomp").innerHTML = res.itens.filter(x => x.vliq > 0).slice(0, 10).map(item).join("") || '<li class="vazio">Nenhuma.</li>';
  $("fvend").innerHTML = res.itens.filter(x => x.vliq < 0).sort((a, b) => a.vliq - b.vliq).slice(0, 10).map(item).join("") || '<li class="vazio">Nenhuma.</li>';
}

function desenharParticipacoes(com) {
  const L = [];
  for (const [r, lista] of Object.entries(com?.itens || {})) for (const x of lista) if (/participacao acionaria/i.test(x.t)) L.push({ r, ...x });
  L.sort((a, b) => b.d.localeCompare(a.d));
  const link = x => (com.link || "").replace("{id}", encodeURIComponent(x.id)).replace("{data}", encodeURIComponent(x.d.slice(0, 10)));
  const b = $("b-part"); b.hidden = L.length <= 12; b.onclick = () => { document.querySelectorAll("#part li[hidden]").forEach(li => li.hidden = false); b.hidden = true; };
  $("part").innerHTML = L.length ? L.map((x, i) => {
    const compra = /aquisi/i.test(x.t);
    return `<li${i >= 12 ? " hidden" : ""}><span><span class="chip ${compra ? "C" : "V"}">${compra ? "Aumentou" : "Reduziu"}</span>${TK[x.r] ? linkT(x.r) : `<b>${esc(x.r)}</b>`} <small>${esc(NOME[x.r] || "")} · ${dataBR(x.d)} · <a href="${link(x)}" target="_blank" rel="noopener noreferrer">ver quem e quanto</a></small></span></li>`;
  }).join("") : '<li class="vazio">Nenhum aviso nos últimos 45 dias.</li>';
}

function desenharVolume(acoes, dados) {
  const L = acoes.filter(a => a.vol > 0 && a.volm > 0 && a.vol * a.preco >= 1e6).map(a => ({ a, r: a.vol / a.volm })).filter(x => x.r >= 2).sort((x, y) => y.r - x.r);
  if (!acoes.some(a => a.volm)) { $("vol").innerHTML = '<li class="vazio">Aparece depois da coleta desta noite (dias úteis, por volta das 19h).</li>'; return; }
  const dia = dados?.atualizado_em ? new Date(dados.atualizado_em).toLocaleDateString("pt-BR") : "";
  $("n-vol").textContent = `Ações que negociaram pelo menos 2 vezes a média de 3 meses${dia ? ` no pregão de ${dia}` : ""}.`;
  $("vol").innerHTML = L.length ? L.slice(0, 15).map(({ a, r }) => `<li><span>${`<a class="tk" href="acao.html?t=${encodeURIComponent(a.t)}">${esc(a.t)}</a>`} <small>${esc(a.n)} · ${dinheiro(a.vol * a.preco)} negociados · ${a.var == null ? "" : (a.var >= 0 ? "subiu " : "caiu ") + f1.format(Math.abs(a.var * 100)) + "% no dia"}</small></span><span class="v"><span class="ratio">${f1.format(r)}×</span><small> a média</small></span></li>`).join("")
    : '<li class="vazio">Nenhuma ação com volume fora do normal no último pregão.</li>';
}

function controles() {
  const grupos = [["f-grupo", "grupo"], ["f-op", "op"]];
  const marcar = () => grupos.forEach(([id, k]) => document.querySelectorAll(`#${id} button`).forEach(b => b.setAttribute("aria-pressed", String(estado[k] === b.dataset.v))));
  grupos.forEach(([id, k]) => $(id).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; estado[k] = b.dataset.v; marcar(); LIMITE = 60; desenharTabela(); }));
  $("f-t").addEventListener("input", e => { estado.t = e.target.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4); desenharTabela(); });
  const q = new URLSearchParams(location.search).get("t");
  if (q) { $("f-t").value = q; estado.t = q.toUpperCase().slice(0, 4); }
  marcar();
}

function desenharTabela() {
  const L = MOV.filter(m => (estado.grupo === "todos" || (estado.grupo === "ctrl") === m.grupo.startsWith("Controlador"))
    && (estado.op === "todos" || m.op === estado.op) && (!estado.t || m.raiz.startsWith(estado.t) || tk(m.raiz).startsWith(estado.t)));
  $("tab").innerHTML = L.length ? L.slice(0, LIMITE).map(m => `<tr><td>${mesTxt(m.ref)}${m.d ? `<span class="sub">até ${dataBR(m.d).slice(0, 5)}</span>` : ""}</td>
    <td style="text-align:left">${linkT(m.raiz)}<span class="sub">${esc(NOME[m.raiz] || "")}</span></td><td style="text-align:left">${esc(GRUPO(m.grupo))}</td>
    <td><span class="chip ${m.op}">${m.op === "C" ? "Compra" : "Venda"}</span><span class="sub">${esc(m.ativo === "Units" ? "units" : m.classe)}${/termo/.test(m.mov) ? " · a termo" : ""}</span></td>
    <td>${f0.format(m.q)}</td><td>${m.p ? "R$ " + f2.format(m.p) : "–"}</td><td><b>${dinheiro(m.vol)}</b></td></tr>`).join("")
    : '<tr><td colspan="7" class="vazio">Nada com esses filtros.</td></tr>';
  $("mais").textContent = L.length > LIMITE ? `Mostrando ${LIMITE} de ${L.length}. Use os filtros para achar uma empresa.` : `${L.length} registros.`;
  $("b-mais").hidden = L.length <= LIMITE;
  $("b-mais").onclick = () => { LIMITE = 1e9; desenharTabela(); };
}

function configurarAssistente() {
  if (!window.Assistente) return;
  Assistente.configurar({
    contexto: () => {
      const meses = [...new Set(MOV.map(m => m.ref))].sort().slice(-2);
      const top = MOV.filter(m => meses.includes(m.ref)).sort((a, b) => b.vol - a.vol).slice(0, 25).map(m => `${tk(m.raiz)} ${GRUPO(m.grupo)} ${m.op === "C" ? "comprou" : "vendeu"} ${dinheiro(m.vol)} em ${mesTxt(m.ref)}`).join("; ");
      return `Página de movimentos grandes (insiders, CVM). Maiores movimentos recentes: ${top}.`;
    },
    sugestoes: () => ["Compra de controlador é sinal de alta?", "Por que um diretor venderia ações da própria empresa?", "O que significa um fundo passar de 5% de uma empresa?"],
  });
}

main();
