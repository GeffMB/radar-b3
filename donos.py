"""Quem é dono de cada ação: grandes acionistas e perfil (CVM, Formulário de Referência)
e posições dos fundos brasileiros (CVM, composição da carteira dos fundos, mensal).

Gera docs/mercado/donos/<RAIZ>.json (um por empresa, carregado só quando a página pede)
e docs/mercado/donos/_resumo.json (o que os fundos mais compraram e venderam no mês)."""
from __future__ import annotations

import csv
import io
import json
import re
import zipfile
from collections import defaultdict
from datetime import date, datetime, timedelta

from mercado import PASTA_MERCADO, baixar, empresas_b3, log, salvar_json

PASTA = PASTA_MERCADO / "donos"
URL_FRE = "https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/FRE/DADOS/fre_cia_aberta_{ano}.zip"
URL_CDA_DIR = "https://dados.cvm.gov.br/dados/FI/DOC/CDA/DADOS/"
so_dig = lambda x: re.sub(r"\D", "", x or "")


def num(x):
    try:
        return float(x) if x not in (None, "") else None
    except ValueError:
        return None


def curto(nome: str) -> str:
    """Encurta o nome do fundo, que costuma ser enorme."""
    n = re.sub(r"\s+", " ", nome or "").strip()
    for a, b in [(r"FUNDO DE INVESTIMENTO FINANCEIRO", "FIF"), (r"FUNDO DE INVESTIMENTO", "FI"), (r"FUNDOS? DE INVESTIMENTO", "FI"),
                 (r"CLASSE DE INVESTIMENTO", ""), (r"CLASSE DE COTAS", ""), (r"CLASSE", ""), (r"DE A[CÇ][OÕ]ES", "AÇÕES"), (r"EM A[CÇ][OÕ]ES", "AÇÕES"),
                 (r"[-–]?\s*RESPONSABILIDADE LIMITADA", ""), (r"[-–]?\s*RESP\.? LIMITADA", ""), (r"\bRESP LTDA\b", ""), (r"\s+-\s*$", "")]:
        n = re.sub(a, b, n, flags=re.I)
    n = re.sub(r"\s{2,}", " ", n).strip(" -–")
    return n[:70]


# ---------------------------------------------------------------- Formulário de Referência
def ler_fre(ano: int, cnpj_raiz: dict) -> tuple[dict, dict]:
    """(acionistas por raiz, distribuição do capital por raiz), só a versão mais nova de cada empresa."""
    try:
        z = zipfile.ZipFile(io.BytesIO(baixar(URL_FRE.format(ano=ano), timeout=180, limite=200_000_000)))
    except Exception as e:
        log.info("   FRE %s: %s", ano, e)
        return {}, {}

    def linhas(nome):
        if nome not in z.namelist():
            return []
        rows = list(csv.DictReader(io.TextIOWrapper(z.open(nome), encoding="latin-1"), delimiter=";"))
        ultima = {}
        for r in rows:          # versão mais nova por empresa
            c = so_dig(r.get("CNPJ_Companhia")).zfill(14)
            v = (int(r.get("Versao") or 0), r.get("ID_Documento") or "")
            if c in cnpj_raiz and v > ultima.get(c, (-1, "")):
                ultima[c] = v
        return [r for r in rows if (c := so_dig(r.get("CNPJ_Companhia")).zfill(14)) in ultima
                and (int(r.get("Versao") or 0), r.get("ID_Documento") or "") == ultima[c]]

    acion = defaultdict(list)
    for r in linhas(f"fre_cia_aberta_posicao_acionaria_{ano}.csv"):
        if (r.get("ID_Acionista_Relacionado") or "").strip():
            continue                                         # só o 1º nível (não os sócios dos sócios)
        nome = re.sub(r"\s+", " ", r.get("Acionista") or "").strip()
        tot = num(r.get("Percentual_Total_Acoes_Circulacao"))
        if not nome or tot is None:
            continue
        acion[cnpj_raiz[so_dig(r["CNPJ_Companhia"]).zfill(14)]].append({
            "n": nome[:90], "on": num(r.get("Percentual_Acao_Ordinaria_Circulacao")), "pn": num(r.get("Percentual_Acao_Preferencial_Circulacao")),
            "tot": tot, "q": num(r.get("Quantidade_Total_Acoes_Circulacao")),
            "ctrl": (r.get("Acionista_Controlador") or "") == "S", "ext": (r.get("Residente_Exterior") or "") == "S",
            "pj": (r.get("Tipo_Pessoa_Acionista") or "") == "PJ", "alt": (r.get("Data_Ultima_Alteracao") or "")[:10] or None,
            "ref": (r.get("Data_Referencia") or "")[:10]})
    dist = {}
    for r in linhas(f"fre_cia_aberta_distribuicao_capital_{ano}.csv"):
        dist[cnpj_raiz[so_dig(r["CNPJ_Companhia"]).zfill(14)]] = {
            "pf": num(r.get("Quantidade_Acionistas_PF")), "pj": num(r.get("Quantidade_Acionistas_PJ")),
            "inst": num(r.get("Quantidade_Acionistas_Investidores_Institucionais")),
            "free": num(r.get("Percentual_Total_Acoes_Circulacao")), "ag": (r.get("Data_Ultima_Assembleia") or "")[:10] or None,
            "ref": (r.get("Data_Referencia") or "")[:10]}
    return acion, dist


# ---------------------------------------------------------------- carteira dos fundos
def meses_cda() -> list[str]:
    idx = baixar(URL_CDA_DIR, timeout=60).decode("latin-1")
    return sorted(set(re.findall(r'href="cda_fi_(\d{6})\.zip"', idx)))


def ler_cda(mes: str, tickers: set) -> tuple[list, dict]:
    """Linhas de ações (BLC_4) dos tickers do site e o patrimônio de cada fundo."""
    z = zipfile.ZipFile(io.BytesIO(baixar(f"{URL_CDA_DIR}cda_fi_{mes}.zip", timeout=600, limite=500_000_000)))
    nomes = z.namelist()
    pl = {}
    for nm in [n for n in nomes if "_PL_" in n]:
        for r in csv.DictReader(io.TextIOWrapper(z.open(nm), encoding="latin-1"), delimiter=";"):
            pl[r.get("CNPJ_FUNDO_CLASSE") or r.get("CNPJ_FUNDO")] = num(r.get("VL_PATRIM_LIQ"))
    out = []
    # BLC_4 = ações dos fundos comuns; cda_fie = fundos de índice (ETFs) e outros, com o patrimônio na própria linha
    for nm in [n for n in nomes if "BLC_4" in n or re.match(r"cda_fie_\d{6}\.csv$", n)]:
        for r in csv.DictReader(io.TextIOWrapper(z.open(nm), encoding="latin-1"), delimiter=";"):
            if r.get("VL_PATRIM_LIQ"):
                pl.setdefault(r.get("CNPJ_FUNDO_CLASSE") or r.get("CNPJ_FUNDO"), num(r.get("VL_PATRIM_LIQ")))
            t = (r.get("CD_ATIVO") or "").strip().upper()
            if t not in tickers or re.search(r"deb[eê]nt", (r.get("TP_APLIC") or "") + (r.get("TP_ATIVO") or ""), re.I):
                continue
            out.append({"t": t, "f": r.get("CNPJ_FUNDO_CLASSE") or r.get("CNPJ_FUNDO"), "nome": r.get("DENOM_SOCIAL") or "",
                        "q": num(r.get("QT_POS_FINAL")) or 0, "vl": num(r.get("VL_MERC_POS_FINAL")) or 0,
                        "qc": num(r.get("QT_AQUIS_NEGOC")) or 0, "vc": num(r.get("VL_AQUIS_NEGOC")) or 0,
                        "qv": num(r.get("QT_VENDA_NEGOC")) or 0, "vv": num(r.get("VL_VENDA_NEGOC")) or 0})
    return out, pl


def coletar_donos(acoes: list[dict], hoje: date, agora, forcar=False) -> None:
    PASTA.mkdir(parents=True, exist_ok=True)
    arq_res = PASTA / "_resumo.json"
    antigo = json.loads(arq_res.read_text(encoding="utf-8")) if arq_res.exists() else {}
    meses = meses_cda()[-7:]
    recente = antigo.get("gerado") and (hoje - date.fromisoformat(antigo["gerado"][:10])).days < 7
    if not forcar and recente:
        log.info("Donos: atualizado há menos de 7 dias.")
        return
    raizes = {a["t"][:4] for a in acoes}
    tickers = {a["t"] for a in acoes}
    preco = {a["t"]: a.get("preco") for a in acoes}
    cnpj_raiz = {}
    for e in empresas_b3():
        r = (e.get("issuingCompany") or "").strip().upper()
        if r in raizes and so_dig(e.get("cnpj")):
            cnpj_raiz[so_dig(e.get("cnpj")).zfill(14)] = r
    # Formulário de Referência: ano atual e anterior (para ver se o número de pessoas físicas subiu)
    acion, dist = ler_fre(hoje.year, cnpj_raiz)
    acion0, dist0 = ler_fre(hoje.year - 1, cnpj_raiz)
    for r, v in acion0.items():
        acion.setdefault(r, v)
    # fundos: a CVM vai completando os meses recentes aos poucos (fundos entregam atrasado ou escondem até 90 dias);
    # por isso usa o mês mais recente que já está "cheio" (≥ 90% dos fundos do mês mais completo)
    lidos = {}
    for m in meses:
        try:
            lidos[m] = ler_cda(m, tickers)
        except Exception as e:
            log.warning("   CDA %s: %s", m, e)
    nf = {m: len(v[1]) for m, v in lidos.items()}
    npos = {m: len(v[0]) for m, v in lidos.items()}
    log.info("   CDA fundos por mês: %s · posições: %s", nf, npos)
    # meses recentes têm boa parte das carteiras escondida (confidencial por até alguns meses)
    cheios = [m for m in sorted(lidos) if npos[m] >= 0.7 * max(npos.values())]
    if not cheios:
        raise RuntimeError("carteira dos fundos indisponível")
    ult = cheios[-1]
    ultimos = cheios[-3:]
    tendencia = defaultdict(dict)       # ticker -> {mes: (qtd, n fundos)}
    for m in ultimos:
        soma = defaultdict(lambda: [0.0, 0])
        for l in lidos[m][0]:
            if l["q"] > 0:
                soma[l["t"]][0] += l["q"]; soma[l["t"]][1] += 1
        for t, (q, n) in soma.items():
            tendencia[t][m] = [round(q), n]
    detalhe, pl = lidos[ult]
    parciais = [m for m in sorted(lidos) if m > ult]
    recentes = defaultdict(list)        # ticker -> [[mes, fundos que mostraram, saldo R$, compraram, venderam]]
    for m in parciais:
        agg = defaultdict(lambda: [0, 0.0, 0, 0])
        for l in lidos[m][0]:
            a = agg[l["t"]]
            a[0] += 1 if l["q"] > 0 else 0
            a[1] += (l["vc"] or 0) - (l["vv"] or 0)
            a[2] += 1 if l["qc"] > l["qv"] else 0
            a[3] += 1 if l["qv"] > l["qc"] else 0
        for t, a in agg.items():
            recentes[t].append([m, a[0], round(a[1]), a[2], a[3]])
    if not detalhe:
        raise RuntimeError("carteira dos fundos indisponível")
    por_t = defaultdict(list)
    for l in detalhe:
        por_t[l["t"]].append(l)
    resumo = []
    escritos = 0
    por_raiz = defaultdict(dict)
    for t, L in por_t.items():
        p = preco.get(t) or 0
        def item(l):
            return {"n": curto(l["nome"]), "cnpj": l["f"], "q": round(l["q"]), "vl": round(l["vl"]),
                    "liq": round(l["qc"] - l["qv"]), "vliq": round((l["vc"] or l["qc"] * p) - (l["vv"] or l["qv"] * p)),
                    "pl": round(l["vl"] / pl[l["f"]] * 100, 2) if pl.get(l["f"]) else None}
        comp = sorted((l for l in L if l["qc"] > l["qv"]), key=lambda l: -((l["vc"] or l["qc"] * p) - (l["vv"] or l["qv"] * p)))
        vend = sorted((l for l in L if l["qv"] > l["qc"]), key=lambda l: ((l["vc"] or l["qc"] * p) - (l["vv"] or l["qv"] * p)))
        maiores = sorted((l for l in L if l["q"] > 0), key=lambda l: -l["vl"])
        vliq = sum((l["vc"] or l["qc"] * p) - (l["vv"] or l["qv"] * p) for l in L)
        info = {"mes": ult, "n": sum(1 for l in L if l["q"] > 0), "q": round(sum(l["q"] for l in L)), "vl": round(sum(l["vl"] for l in L)),
                "aumentaram": len(comp), "reduziram": len(vend), "vliq": round(vliq),
                "maiores": [item(l) for l in maiores[:12]], "compraram": [item(l) for l in comp[:8]], "venderam": [item(l) for l in vend[:8]],
                "tendencia": [[m, *tendencia[t][m]] for m in sorted(tendencia[t])], "recentes": recentes.get(t, [])}
        por_raiz[t[:4]][t] = info
        resumo.append({"t": t, "vliq": round(vliq), "n": info["n"], "aumentaram": len(comp), "reduziram": len(vend), "vl": info["vl"]})
    for r in raizes:
        if not (acion.get(r) or dist.get(r) or por_raiz.get(r)):
            continue
        d = {"atualizado_em": agora.isoformat(timespec="minutes"), "acionistas": sorted(acion.get(r, []), key=lambda x: -(x["tot"] or 0)),
             "capital": dist.get(r) or dist0.get(r), "capital_ant": dist0.get(r) if dist.get(r) else None, "fundos": por_raiz.get(r, {})}
        salvar_json(PASTA / f"{r}.json", d)
        escritos += 1
    resumo.sort(key=lambda x: -x["vliq"])
    salvar_json(arq_res, {"gerado": agora.isoformat(timespec="minutes"), "mes": ult, "meses": ultimos, "parciais": parciais,
                          "fonte": "CVM – Formulário de Referência e composição da carteira dos fundos", "itens": resumo})
    log.info("Donos: %d empresas, fundos de %s (%d ações com fundos).", escritos, ult, len(resumo))
