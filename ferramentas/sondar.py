import urllib.request, io, zipfile, re
def nota(s): print("::notice::" + str(s)[:1900])
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0"}
def get(u, t=300):
    with urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=t) as x: return x.read()
def cabecalhos(zb, filtro, n=2):
    z = zipfile.ZipFile(io.BytesIO(zb))
    nota(f"arquivos ({len(zb)//1024} KB): " + " ".join(f"{i.filename}:{i.file_size//1024}K" for i in z.infolist())[:1800])
    for nm in z.namelist():
        if re.search(filtro, nm):
            with z.open(nm) as f:
                t = io.TextIOWrapper(f, encoding="latin-1"); linhas = [t.readline().strip() for _ in range(n + 1)]
            nota(f"{nm}: " + " || ".join(linhas))
try:
    cabecalhos(get("https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/FRE/DADOS/fre_cia_aberta_2026.zip"), r"posicao_acionaria|distribuicao_capital|capital_social_titulo|acoes_tesouraria", 2)
except Exception as e: nota(f"FRE ERR {e}")
try:
    idx = get("https://dados.cvm.gov.br/dados/FI/DOC/CDA/DADOS/").decode("latin-1")
    arqs = re.findall(r'href="(cda_fi[^"]+)"', idx); nota("CDA ultimos: " + " ".join(arqs[-8:]))
    nota("CDA tamanhos: " + " ".join(re.findall(r'(cda_fi_2026\d\d\.zip)</a>\s+(\S+ \S+)\s+(\S+)', idx).__str__()[-600:]))
    alvo = [a for a in arqs if re.match(r"cda_fi_\d{6}\.zip", a)][-1]
    zb = get("https://dados.cvm.gov.br/dados/FI/DOC/CDA/DADOS/" + alvo, 600)
    nota(f"baixado {alvo} {len(zb)//1048576} MB")
    cabecalhos(zb, r"BLC_4|PL", 2)
    z = zipfile.ZipFile(io.BytesIO(zb))
    nm = [x for x in z.namelist() if "BLC_4" in x][0]
    with z.open(nm) as f:
        t = io.TextIOWrapper(f, encoding="latin-1"); cab = t.readline().strip().split(";")
        n = 0; ex = []
        for l in t:
            if ";PETR4;" in l and len(ex) < 4: ex.append(l.strip())
            n += 1
    nota(f"BLC_4 linhas={n} exemplos PETR4: " + " || ".join(ex))
except Exception as e: nota(f"CDA ERR {e}")
