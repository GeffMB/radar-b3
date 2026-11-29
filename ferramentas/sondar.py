import urllib.request, json
def nota(s): print("::notice::" + str(s)[:1800])
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0", "Accept": "application/json, text/plain, */*"}
def get(u, corpo=None, h=H):
    r = urllib.request.Request(u, data=json.dumps(corpo).encode() if corpo else None, headers={**h, **({"Content-Type": "application/json; charset=utf-8"} if corpo else {})}, method="POST" if corpo else "GET")
    try:
        with urllib.request.urlopen(r, timeout=60) as x: return x.status, x.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e: return e.code, e.read().decode("utf-8", "replace")
    except Exception as e: return "ERR", str(e)
for u in ["https://sistemasweb.b3.com.br/PlantaoNoticias/Noticias/ListarTitulosNoticias?agencia=18&palavra=&dataInicial=2026-11-26&dataFinal=2026-11-28",
          "https://sistemasweb.b3.com.br/PlantaoNoticias/Noticias/ListarTitulosNoticias?agencia=18&palavra=BBAS&dataInicial=2026-11-01&dataFinal=2026-11-28"]:
    st, b = get(u); nota(f"plantao {st} {len(b)} {b[:1200]}")
corpo = {"dataDe": "26/11/2026", "dataAte": "28/11/2026", "empresa": "", "setorAtividade": "-1", "categoriaEmissor": "-1", "situacaoEmissor": "-1",
         "tipoEmpresa": "0", "dataReferencia": "", "categoria": "IPE_4_-1_-1", "periodo": "2", "horaIni": "", "horaFim": "", "palavraChave": "", "ultimaDtRef": "false", "token": "", "versaoCaptcha": ""}
st, b = get("https://www.rad.cvm.gov.br/ENET/frmConsultaExternaCVM.aspx/ListarDocumentos", corpo)
nota(f"rad {st} {len(b)} {b[:1500]}")
