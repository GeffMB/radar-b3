import urllib.request, json, re, collections
def nota(s): print("::notice::" + str(s)[:1800])
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0", "Accept": "application/json, text/plain, */*"}
def get(u):
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=90) as x: return x.status, x.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e: return e.code, e.read().decode("utf-8", "replace")
    except Exception as e: return "ERR", str(e)
st, b = get("https://sistemasweb.b3.com.br/PlantaoNoticias/Noticias/ListarTitulosNoticias?agencia=18&palavra=PETR&dataInicial=2026-10-01&dataFinal=2026-11-28")
j = json.loads(b); nota(f"PETR n={len(j)} " + " | ".join(x["NwsMsg"]["headline"] for x in j[:25]))
i = j[0]["NwsMsg"]
for u in [f"https://sistemasweb.b3.com.br/PlantaoNoticias/Noticias/ListarNoticia?idNoticia={i['id']}&agencia=18&dataNoticia={i['dateTime'].replace(' ','%20')}",
          f"https://sistemasweb.b3.com.br/PlantaoNoticias/Noticias/Detail?idNoticia={i['id']}&agencia=18&dataNoticia={i['dateTime'].replace(' ','%20')}"]:
    st, b = get(u); nota(f"{u[50:90]} {st} {len(b)} {re.sub(r'\s+',' ',b)[:900]}")
st, b = get("https://sistemasweb.b3.com.br/PlantaoNoticias/Noticias/ListarTitulosNoticias?agencia=18&palavra=&dataInicial=2026-11-20&dataFinal=2026-11-27")
j = json.loads(b); c = collections.Counter(re.sub(r"\s+-\s+\d\d/\d\d/\d\d.*$", "", x["NwsMsg"]["headline"]).split(" - ", 1)[-1].strip() for x in j)
nota(f"semana n={len(j)} bytes={len(b)} " + " | ".join(f"{k}:{v}" for k, v in c.most_common(45)))
