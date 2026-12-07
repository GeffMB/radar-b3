"use strict";
/* Cálculo de preço médio, lucro das vendas e Imposto de Renda estimado (renda variável, pessoa física).
   Usado pelo site (carteira) e pelo bot do Telegram, para os dois darem sempre o mesmo resultado. */
(function (g) {
  function apurar(ops, categoria) {
    const porT = {};
    for (const o of ops) (porT[o.t] ||= []).push(o);
    const pos = {}, res = [];          // res: {mes, d, t, cat, modo:"comum"|"dt", lucro, vendas}
    for (const [t, lista] of Object.entries(porT)) {
      let q = 0, pm = 0;
      const dias = {};
      for (const o of lista) (dias[o.d] ||= []).push(o);
      for (const d of Object.keys(dias).sort()) {
        const L = dias[d];
        for (const o of L.filter(o => o.tipo === "I")) { pm = q + o.q ? (q * pm + o.q * o.p) / (q + o.q) : 0; q += o.q; }
        const C = L.filter(o => o.tipo === "C"), V = L.filter(o => o.tipo === "V");
        const qc = C.reduce((s, o) => s + o.q, 0), custoC = C.reduce((s, o) => s + o.q * o.p + (o.tx || 0), 0);
        const qv = V.reduce((s, o) => s + o.q, 0), brutoV = V.reduce((s, o) => s + o.q * o.p, 0), liqV = brutoV - V.reduce((s, o) => s + (o.tx || 0), 0);
        const pc = qc ? custoC / qc : 0, pv = qv ? liqV / qv : 0, pvb = qv ? brutoV / qv : 0;
        const dt = Math.min(qc, qv);              // comprou e vendeu a mesma quantidade no mesmo dia = day trade
        const cat = categoria(t), mes = d.slice(0, 7);
        if (dt > 0) res.push({ mes, d, t, cat, modo: "dt", lucro: dt * (pv - pc), vendas: dt * pvb });
        const rc = qc - dt, rv = qv - dt;
        if (rc > 0) { pm = (q * pm + rc * pc) / (q + rc); q += rc; }
        if (rv > 0) {
          const vendida = Math.min(rv, q);         // venda maior que a posição: considera só o que havia
          res.push({ mes, d, t, cat, modo: "comum", lucro: vendida * (pv - pm) + (rv - vendida) * 0, vendas: rv * pvb, falta: rv - vendida });
          q -= vendida;
          if (q <= 1e-9) { q = 0; pm = 0; }
        }
      }
      pos[t] = { q, pm };
    }
    return { pos, res };
  }

  const ultimoDiaUtil = (ano, mes) => {     // mes 1-12; não considera feriados
    const d = new Date(Date.UTC(ano, mes, 0));
    while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  };

  // imposto mês a mês (estimativa): regras da Receita para pessoa física em 2026
  function impostoMensal(res, CFG, ehUnit) {
    const meses = [...new Set(res.map(r => r.mes))].sort();
    if (!meses.length) return [];
    const out = [];
    let prejComum = 0, prejDT = 0, prejFII = 0, irrfSobra = 0, acumulado = 0;   // prejuízos guardados são negativos
    const [a0, m0] = meses[0].split("-").map(Number), [a1, m1] = meses[meses.length - 1].split("-").map(Number);
    for (let a = a0, m = m0; a < a1 || (a === a1 && m <= m1); m === 12 ? (a++, m = 1) : m++) {
      const mes = `${a}-${String(m).padStart(2, "0")}`, R0 = res.filter(r => r.mes === mes);
      const soma = f => R0.filter(f).reduce((s, r) => s + r.lucro, 0);
      const vendasAcoes = R0.filter(r => r.cat === "acao" && r.modo === "comum" && (CFG.unitsIsentas || !ehUnit(r.t))).reduce((s, r) => s + r.vendas, 0);
      const isento = vendasAcoes <= 20000;
      const lucroAcoesIsentaveis = soma(r => r.cat === "acao" && r.modo === "comum" && (CFG.unitsIsentas || !ehUnit(r.t)));
      const lucroUnits = soma(r => r.cat === "acao" && r.modo === "comum" && !CFG.unitsIsentas && ehUnit(r.t));
      const lucroOutros = soma(r => r.cat === "outro" && r.modo === "comum");
      const lucroDT = soma(r => r.cat !== "fii" && r.modo === "dt");
      const lucroFII = soma(r => r.cat === "fii");
      // ações com vendas até R$ 20 mil: lucro isento; prejuízo continua podendo ser compensado
      const isentoValor = isento && lucroAcoesIsentaveis > 0 ? lucroAcoesIsentaveis : 0;
      const comum = (isento && lucroAcoesIsentaveis > 0 ? 0 : lucroAcoesIsentaveis) + lucroUnits + lucroOutros;
      const base = (v, prej) => v + prej;
      const bC = base(comum, prejComum), bD = base(lucroDT, prejDT), bF = base(lucroFII, prejFII);
      const ir = Math.max(0, bC) * 0.15 + Math.max(0, bD) * 0.20 + Math.max(0, bF) * 0.20;
      prejComum = Math.min(0, bC); prejDT = Math.min(0, bD); prejFII = Math.min(0, bF);
      // imposto "dedo-duro" retido pela corretora: 0,005% das vendas comuns e 1% do lucro de day trade
      const vendasComuns = R0.filter(r => r.modo === "comum").reduce((s, r) => s + r.vendas, 0);
      const irrf = vendasComuns * 0.00005 + Math.max(0, R0.filter(r => r.modo === "dt").reduce((s, r) => s + r.lucro, 0)) * 0.01;
      let devido = ir - irrf - irrfSobra;
      irrfSobra = devido < 0 ? -devido : 0; devido = Math.max(0, devido);
      let darf = devido + acumulado;
      if (darf > 0 && darf < 10) { acumulado = darf; darf = 0; } else acumulado = 0;      // DARF abaixo de R$ 10 soma no mês seguinte
      out.push({ mes, vendasAcoes, isento, isentoValor, comum, lucroDT, lucroFII, ir, irrf, darf, acumulado, prejComum, prejDT, prejFII,
        vence: darf > 0 ? ultimoDiaUtil(m === 12 ? a + 1 : a, m === 12 ? 1 : m + 1) : null, total: R0.reduce((s, r) => s + r.lucro, 0), n: R0.length,
        falta: R0.some(r => r.falta > 0) });
    }
    return out;
  }

  g.IRCalc = { apurar, impostoMensal, ultimoDiaUtil };
})(typeof globalThis !== "undefined" ? globalThis : window);
