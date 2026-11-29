import urllib.request, io, zipfile, collections
def nota(s): print("::notice::" + str(s)[:1900])
H = {"User-Agent": "Mozilla/5.0"}
for mes in ["202610", "202606"]:
    zb = urllib.request.urlopen(urllib.request.Request(f"https://dados.cvm.gov.br/dados/FI/DOC/CDA/DADOS/cda_fi_{mes}.zip", headers=H), timeout=600).read()
    z = zipfile.ZipFile(io.BytesIO(zb))
    for nm in z.namelist():
        with z.open(nm) as f:
            t = io.TextIOWrapper(f, encoding="latin-1"); cab = t.readline().strip()
            cols = cab.split(";"); n = 0; petr = 0; tp = collections.Counter()
            ia = cols.index("CD_ATIVO") if "CD_ATIVO" in cols else None
            ip = cols.index("TP_APLIC") if "TP_APLIC" in cols else None
            ex = None
            for l in t:
                n += 1; p = l.split(";")
                if ip is not None and len(p) > ip: tp[p[ip]] += 1
                if ia is not None and len(p) > ia and p[ia] == "PETR4":
                    petr += 1; ex = ex or l.strip()[:300]
        nota(f"{mes} {nm}: linhas={n} petr4={petr} tp={tp.most_common(6)} cab={cab[:300]} ex={ex}")
