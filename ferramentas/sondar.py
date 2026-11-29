import urllib.request, io, zipfile, csv, json, base64
def nota(s): print("::notice::" + str(s)[:1500])
def get(u, t=120): return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=t).read()
b = get("https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/IPE/DADOS/ipe_cia_aberta_2026.zip")
z = zipfile.ZipFile(io.BytesIO(b)); nota([(i.filename, i.file_size) for i in z.infolist()])
t = z.read(z.namelist()[0]).decode("latin-1"); L = t.splitlines(); nota(L[0]); nota(" || ".join(L[-3:]))
R = list(csv.DictReader(io.StringIO(t), delimiter=";"))
import collections
nota(collections.Counter(r["Categoria"] for r in R).most_common(25))
nota(max(r["Data_Entrega"] for r in R))
nota([ (r["Data_Entrega"], r["Nome_Companhia"], r["Categoria"], r["Tipo"], r["Assunto"][:80]) for r in R if r["Categoria"]=="Fato Relevante"][-5:])
p = base64.b64encode(json.dumps({"language": "pt-br", "pageNumber": 1, "pageSize": 20}).encode()).decode()
try:
    d = json.loads(get("https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/GetInitialCompanies/" + p, 60))
    nota(("b3", d.get("page"), d["results"][:2]))
except Exception as e: nota(f"b3 falhou {e}")
