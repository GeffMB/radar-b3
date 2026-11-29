import urllib.request, json, re, io, zipfile, csv, collections
def nota(s): print("::notice::" + str(s)[:1900])
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0"}
def get(u, t=120):
    with urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=t) as x: return x.read()
# 1) detalhe de um aviso de participação
j = json.loads(get("https://sistemasweb.b3.com.br/PlantaoNoticias/Noticias/ListarTitulosNoticias?agencia=18&palavra=Participacao&dataInicial=2026-11-17&dataFinal=2026-11-28"))
nota("part n=%d %s" % (len(j), " | ".join(x["NwsMsg"]["headline"] for x in j[:8])))
i = j[0]["NwsMsg"]
from urllib.parse import quote
for suf in ["", "&dataNoticia=" + quote(i["dateTime"]), "&dataNoticia=" + quote(i["dateTime"][:16]), "&dataNoticia=" + i["dateTime"][:10]]:
    try: h = get(f"https://sistemasweb.b3.com.br/PlantaoNoticias/Noticias/Detail?idNoticia={i['id']}&agencia=18" + suf).decode("utf-8", "replace"); nota(f"detail OK com [{suf}] {len(h)}")
    except Exception as e: nota(f"detail [{suf}] {e}")
corpo = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
nota("detail " + re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", corpo))[:1500])
nota("links " + " ".join(re.findall(r'href="([^"]+)"', corpo))[:1200])
# 2) IPE: assunto das participações e recompras
z = zipfile.ZipFile(io.BytesIO(get("https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/IPE/DADOS/ipe_cia_aberta_2026.zip")))
n = [x for x in z.namelist() if x.endswith(".csv")][0]
rows = list(csv.DictReader(io.TextIOWrapper(z.open(n), encoding="latin-1"), delimiter=";"))
c = collections.Counter((r["Categoria"], r["Tipo"], r["Especie"]) for r in rows if re.search(r"articipa|ecompra|egocia", r["Categoria"] + r["Tipo"] + r["Especie"] + r["Assunto"]))
nota("ipe cats " + " | ".join(f"{k}:{v}" for k, v in c.most_common(15)))
ex = [r for r in rows if re.search(r"articipa", r["Tipo"] + r["Especie"])][-6:]
nota("ipe ex " + " || ".join(f'{r["Nome_Companhia"]}|{r["Tipo"]}|{r["Especie"]}|{r["Assunto"]}|{r["Data_Entrega"]}' for r in ex))
# 3) VLMO
try:
    zb = get("https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/VLMO/DADOS/vlmo_cia_aberta_2026.zip", 180)
    z = zipfile.ZipFile(io.BytesIO(zb)); nota(f"vlmo {len(zb)} " + " ".join(z.namelist()))
    for nm in z.namelist():
        with z.open(nm) as f:
            t = io.TextIOWrapper(f, encoding="latin-1"); cab = t.readline().strip(); l1 = t.readline().strip(); l2 = t.readline().strip()
        nota(f"{nm}: {cab} || {l1} || {l2}")
except Exception as e: nota(f"vlmo ERR {e}")
