import urllib.request, json, base64
def nota(s): print("::notice::" + str(s)[:1900])
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0", "Accept": "application/json"}
def get(u):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=60) as x: return x.status, x.read().decode("utf-8", "replace")
    except Exception as e: return "ERR", str(e)
B = "https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/"
for nome, p in [("GetListedCashDividends PETROBRAS", {"language": "pt-br", "pageNumber": 1, "pageSize": 8, "tradingName": "PETROBRAS"}),
                ("GetListedCashDividends ITAUSA", {"language": "pt-br", "pageNumber": 1, "pageSize": 6, "tradingName": "ITAUSA"}),
                ("GetListedSupplementCompany PETR", {"issuingCompany": "PETR", "language": "pt-br"})]:
    metodo = nome.split()[0]
    st, b = get(B + metodo + "/" + base64.b64encode(json.dumps(p, separators=(",", ":")).encode()).decode())
    if metodo == "GetListedSupplementCompany":
        try:
            d = json.loads(b); d = json.loads(d) if isinstance(d, str) else d; d = d[0] if isinstance(d, list) else d
            cd = d.get("cashDividends") or []; nota(f"{nome} n={len(cd)} primeiros={json.dumps(cd[:3], ensure_ascii=False)[:1500]}")
        except Exception as e: nota(f"{nome} {st} {e} {b[:300]}")
    else: nota(f"{nome} {st} {b[:1800]}")
