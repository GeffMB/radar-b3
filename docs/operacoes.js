"use strict";
/* Histórico de compras e vendas + Imposto de Renda estimado (renda variável, pessoa física).
   Tudo fica só neste navegador (localStorage "radar-operacoes"), junto com a carteira.
   Usa ATIVOS, POS, gravar(), desenhar(), num(), dataBR() e aviso() do carteira.js. */
const Operacoes = (() => {
  const CHAVE_OP = "radar-operacoes", CHAVE_CFG = "radar-ir-cfg";
  const nomeMes = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  let OPS = [], CFG = { unitsIsentas: false }, ANO = new Date().getFullYear(), resolver = null;

  const lerOps = () => { try { const v = JSON.parse(localStorage.getItem(CHAVE_OP) || "[]"); return Array.isArray(v) ? v.filter(valida) : []; } catch (e) { return []; } };
  const valida = o => o && R.idOk(o.t) && /^\d{4}-\d{2}-\d{2}$/.test(o.d) && ["I", "C", "V"].includes(o.tipo) && o.q > 0 && o.q < 1e9 && o.p >= 0 && o.p < 1e7 && !(o.tx < 0);
  const gravarOps = () => { try { localStorage.setItem(CHAVE_OP, JSON.stringify(OPS)); localStorage.setItem(CHAVE_CFG, JSON.stringify(CFG)); window.dispatchEvent(new Event("radar-carteira-mudou")); } catch (e) { aviso("Não foi possível salvar as operações neste navegador. Use Exportar."); } };
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const hojeISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const R$ = v => brl(v);

  // categoria para o IR: "acao" (ações e units), "fii", "outro" (ETF e BDR: 15%, sem isenção)
  function categoria(t) {
    const c = ATIVOS[t]?.c || (/11$/.test(t) ? "fiis" : "acoes");
    if (c === "fiis") return "fii";
    if (c === "etfs" || c === "bdrs") return "outro";
    return "acao";
  }
  const ehUnit = t => /11$/.test(t) && categoria(t) === "acao";

  // ------------------------------------------------------------ cálculo
  // refaz o histórico de cada ativo em ordem: preço médio, lucro de cada venda (comum e day trade)
  const apurar = (ops = OPS) => IRCalc.apurar(ops, categoria);
  const impostoMensal = res => IRCalc.impostoMensal(res, CFG, ehUnit);
  const ultimoDiaUtil = IRCalc.ultimoDiaUtil;

  // posição em 31/12 (custo de aquisição) para a ficha Bens e Direitos
  const posicaoEm = data => apurar(OPS.filter(o => o.d <= data)).pos;

  // ------------------------------------------------------------ carteira
  // depois de registrar/apagar: quantidade e preço médio da carteira passam a vir das operações
  function sincronizar(ts) {
    const { pos } = apurar();
    for (const t of ts) {
      const p = pos[t], i = POS.findIndex(x => x.t === t);
      if (!p || p.q <= 0) { if (i >= 0) POS.splice(i, 1); continue; }
      if (i >= 0) POS[i] = { ...POS[i], q: p.q, pm: p.pm }; else POS.push({ t, q: p.q, pm: p.pm });
    }
    gravar(); desenhar();
  }

  function registrar(e) {
    e.preventDefault();
    let t = $("o-t").value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!ATIVOS[t] && resolver) { const it = resolver(); if (it) { t = it[0]; $("o-t").value = t; } }
    const d = $("o-d").value, tipo = $("o-tipo").value, q = num($("o-q").value), p = num($("o-p").value), tx = num($("o-tx").value || "0");
    const st = m => { $("o-msg").textContent = m; $("o-msg").hidden = !m; };
    if (!ATIVOS[t]) return st(`${t || "Ticker"} não está no site. Use ações, FIIs, ETFs ou BDRs.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > hojeISO()) return st("Informe a data da operação (não pode ser no futuro).");
    if (!(q > 0)) return st("Informe a quantidade.");
    if (!(p > 0)) return st("Informe o preço de cada ação ou cota.");
    if (!(tx >= 0)) return st("Taxas inválidas (deixe em branco se não souber).");
    // primeira operação de um ativo que já estava na carteira: guarda a posição atual como saldo inicial
    if (!OPS.some(o => o.t === t)) {
      const atual = POS.find(x => x.t === t);
      if (atual) OPS.push({ id: novoId(), d: d, t, tipo: "I", q: atual.q, p: atual.pm, tx: 0, ini: true });
    }
    OPS.push({ id: novoId(), d, t, tipo, q, p, tx });
    OPS.sort((a, b) => a.d.localeCompare(b.d));
    const r = apurar().res.find(x => x.t === t && x.d === d && x.falta > 0);
    gravarOps(); sincronizar([t]);
    st(r ? `Atenção: a venda é maior que a posição registrada de ${t}. Registre as compras antigas (ou o saldo inicial) para o cálculo ficar certo.` : `${tipo === "V" ? "Venda" : "Compra"} de ${R.nf(0).format(q)} ${t} registrada.`);
    ANO = +d.slice(0, 4);
    $("o-q").value = $("o-p").value = $("o-tx").value = ""; $("o-t").focus();
    desenharIR();
  }

  let desfazerOp = null;
  function apagar(id) {
    const i = OPS.findIndex(o => o.id === id); if (i < 0) return;
    const [o] = OPS.splice(i, 1);
    gravarOps(); sincronizar([o.t]); desenharIR();
    const msg = $("o-msg"); msg.hidden = false;
    msg.innerHTML = `Operação de ${esc(o.t)} apagada. <button type="button" class="sec" id="o-desf">Desfazer</button>`;
    $("o-desf").onclick = () => { OPS.splice(i, 0, o); gravarOps(); sincronizar([o.t]); desenharIR(); msg.hidden = true; };
    clearTimeout(desfazerOp); desfazerOp = setTimeout(() => { if ($("o-desf")) msg.hidden = true; }, 9000);
  }

  // ------------------------------------------------------------ tela
  function desenharIR() {
    const el = $("ir-corpo"); if (!el) return;
    const { res } = apurar(), meses = impostoMensal(res);
    const anos = [...new Set([...OPS.map(o => +o.d.slice(0, 4)), new Date().getFullYear()])].sort((a, b) => b - a);
    if (!anos.includes(ANO)) ANO = anos[0];
    $("ir-ano").innerHTML = anos.map(a => `<option value="${a}"${a === ANO ? " selected" : ""}>${a}</option>`).join("");
    if (!OPS.length) {
      el.innerHTML = `<p class="vz">Nenhuma operação registrada ainda. Registre compras e vendas acima: o site atualiza a quantidade e o preço médio da carteira, calcula o lucro de cada venda e estima o imposto do mês.</p>`;
      return;
    }
    const doAno = meses.filter(m => m.mes.startsWith(ANO + "-"));
    const lucroAno = doAno.reduce((s, m) => s + m.total, 0), irAno = doAno.reduce((s, m) => s + m.darf, 0), isentoAno = doAno.reduce((s, m) => s + m.isentoValor, 0);
    const cls = v => v > 0.005 ? "pos" : v < -0.005 ? "neg" : "";
    const prox = meses.find(m => m.darf > 0 && m.vence >= hojeISO());
    const ultimo = meses[meses.length - 1];
    const prejuizos = ultimo ? [["operações comuns", ultimo.prejComum], ["day trade", ultimo.prejDT], ["FIIs", ultimo.prejFII]].filter(([, v]) => v < -0.005) : [];
    let html = `<div class="ir-tiles">
      <div class="tile"><span class="label">Lucro realizado em ${ANO}</span><span class="big ${cls(lucroAno)}">${R$(lucroAno)}</span><span class="note">soma das vendas, já descontado o preço médio e as taxas</span></div>
      <div class="tile"><span class="label">Lucro isento em ${ANO}</span><span class="big">${R$(isentoAno)}</span><span class="note">ações em meses com vendas até R$ 20 mil</span></div>
      <div class="tile${prox ? " destaque" : ""}"><span class="label">Imposto estimado em ${ANO}</span><span class="big">${R$(irAno)}</span><span class="note">${prox ? `próximo DARF: ${R$(prox.darf)} até ${dataBR(prox.vence)}` : "nenhum DARF pendente"}</span></div>
      <div class="tile"><span class="label">Prejuízo a compensar</span><span class="big ${prejuizos.length ? "neg" : ""}">${R$(prejuizos.reduce((s, [, v]) => s + v, 0))}</span><span class="note">${prejuizos.length ? prejuizos.map(([n, v]) => `${n}: ${R$(-v)}`).join(" · ") : "nenhum"}</span></div>
    </div>`;
    html += doAno.length ? `<div class="tablebox"><table class="ctab irtab"><thead><tr><th>Mês</th><th>Vendas de ações</th><th>Lucro comum</th><th>Day trade</th><th>FIIs</th><th>Imposto</th><th>Retido (dedo-duro)</th><th>DARF 6015</th></tr></thead><tbody>
      ${doAno.map(m => `<tr><td>${nomeMes[+m.mes.slice(5) - 1]}${m.falta ? ' <span class="tag bad" title="Há venda maior que a posição registrada">conferir</span>' : ""}</td>
        <td>${R$(m.vendasAcoes)}<span class="sub ${m.isento ? "pos" : ""}">${m.vendasAcoes ? (m.isento ? "até R$ 20 mil: lucro isento" : "acima de R$ 20 mil") : ""}</span></td>
        <td class="${cls(m.comum + m.isentoValor)}">${R$(m.comum + m.isentoValor)}${m.isentoValor ? `<span class="sub">${R$(m.isentoValor)} isento</span>` : ""}</td>
        <td class="${cls(m.lucroDT)}">${R$(m.lucroDT)}</td>
        <td class="${cls(m.lucroFII)}">${R$(m.lucroFII)}</td>
        <td>${R$(m.ir)}</td><td>${R$(m.irrf)}</td>
        <td><b>${m.darf ? R$(m.darf) : "–"}</b><span class="sub">${m.darf ? "pagar até " + dataBR(m.vence) : m.acumulado ? `${R$(m.acumulado)} fica para o mês seguinte (DARF mínimo R$ 10)` : ""}</span></td></tr>`).join("")}
      </tbody></table></div>` : `<p class="vz">Nenhuma venda em ${ANO}.</p>`;
    // posição em 31/12 para a declaração
    const fim = `${ANO}-12-31`, p31 = Object.entries(posicaoEm(fim)).filter(([, p]) => p.q > 0).sort((a, b) => a[0].localeCompare(b[0]));
    if (p31.length && ANO < new Date().getFullYear() + 1)
      html += `<details class="ir-bens"><summary>Posição em 31/12/${ANO} para a ficha Bens e Direitos (custo de compra)</summary>
        <table class="ctab"><thead><tr><th>Ativo</th><th>Quantidade</th><th>Preço médio</th><th>Custo total</th></tr></thead><tbody>
        ${p31.map(([t, p]) => `<tr><td>${esc(t)}</td><td>${R.nf(0).format(p.q)}</td><td>${R$(p.pm)}</td><td><b>${R$(p.q * p.pm)}</b></td></tr>`).join("")}</tbody></table>
        <p class="note">Na declaração vale o custo de compra (quantidade × preço médio), não o valor de mercado. Só entra o que foi registrado aqui.</p></details>`;
    // lista de operações do ano
    const doAnoOps = OPS.filter(o => o.d.startsWith(ANO + "-")).slice().reverse();
    const lucroDe = {}; for (const r of res) if (r.d.startsWith(ANO + "-")) lucroDe[r.t + r.d] = (lucroDe[r.t + r.d] || 0) + r.lucro;
    html += `<h3 class="ir-h">Operações de ${ANO}</h3>` + (doAnoOps.length ? `<ul class="ops">${doAnoOps.map(o => {
      const lu = o.tipo === "V" ? lucroDe[o.t + o.d] : null;
      return `<li><span class="dt">${dataBR(o.d)}</span><span class="tp ${o.tipo}">${o.tipo === "C" ? "Compra" : o.tipo === "V" ? "Venda" : "Saldo inicial"}</span>
        <span><b>${esc(o.t)}</b> ${R.nf(0).format(o.q)} × ${R$(o.p)}${o.tx ? ` <small>+ ${R$(o.tx)} de taxas</small>` : ""}${lu != null ? ` <small class="${cls(lu)}">lucro do dia ${R$(lu)}</small>` : ""}${o.ini ? " <small>(posição que já estava na carteira)</small>" : ""}</span>
        <button type="button" class="rm" data-op="${esc(o.id)}" aria-label="Apagar operação">×</button></li>`; }).join("")}</ul>` : `<p class="vz">Nenhuma operação em ${ANO}.</p>`);
    el.innerHTML = html;
  }

  function iniciar() {
    OPS = lerOps();
    try { Object.assign(CFG, JSON.parse(localStorage.getItem(CHAVE_CFG) || "{}")); } catch (e) {}
    if (!$("ops")) return;
    $("o-d").value = hojeISO(); $("o-d").max = hojeISO();
    resolver = R.sugerir($("o-t"), { indice: () => Object.values(ATIVOS).map(a => [a.t, a.n, a.c]), escolher: it => { $("o-t").value = it[0]; $("o-q").focus(); } });
    $("o-form").addEventListener("submit", registrar);
    $("ir-ano").addEventListener("change", e => { ANO = +e.target.value; desenharIR(); });
    $("ir-units").checked = !!CFG.unitsIsentas;
    $("ir-units").addEventListener("change", e => { CFG.unitsIsentas = e.target.checked; gravarOps(); desenharIR(); });
    $("ir-corpo").addEventListener("click", e => { const b = e.target.closest("button[data-op]"); if (b) apagar(b.dataset.op); });
    // o preço da venda/compra começa na cotação do dia
    $("o-t").addEventListener("change", () => { const a = ATIVOS[$("o-t").value.trim().toUpperCase()]; if (a && !$("o-p").value) $("o-p").placeholder = R.nf(2).format(a.preco); });
    desenharIR();
  }

  // exportar/importar junto com a carteira
  const exportar = () => OPS;
  function importar(lista) {
    if (!Array.isArray(lista)) return 0;
    const ok = lista.map(o => ({ id: String(o.id || novoId()).slice(0, 20), d: String(o.d || ""), t: String(o.t || "").toUpperCase().replace(/[^A-Z0-9]/g, ""), tipo: o.tipo, q: +o.q, p: +o.p, tx: +o.tx || 0, ...(o.ini ? { ini: true } : {}) })).filter(valida);
    OPS = ok.sort((a, b) => a.d.localeCompare(b.d)); gravarOps(); desenharIR();
    return ok.length;
  }
  function recarregar() {
    OPS = lerOps();
    try { Object.assign(CFG, JSON.parse(localStorage.getItem(CHAVE_CFG) || "{}")); } catch (e) {}
    if ($("ir-units")) $("ir-units").checked = !!CFG.unitsIsentas;
    desenharIR();
  }
  return { iniciar, recarregar, exportar, importar, apurar, impostoMensal, _definir: (ops, cfg) => { OPS = ops; if (cfg) Object.assign(CFG, cfg); } };
})();
