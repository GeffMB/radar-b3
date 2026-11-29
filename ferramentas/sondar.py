import json
def nota(s): print("::notice::" + str(s)[:1800])
import yfinance as yf
for t in ["PETR4.SA","ITUB4.SA","BBAS3.SA","TAEE11.SA","WEGE3.SA","VALE3.SA","MGLU3.SA","ITSA4.SA"]:
    try:
        tk = yf.Ticker(t); c = tk.calendar
        try: e = tk.get_earnings_dates(limit=6); e = e.to_string()[:500] if e is not None else None
        except Exception as x: e = f"ERR {x}"
        nota(f"{t} cal={c} | ed={e}")
    except Exception as x: nota(f"{t} ERR {x}")
