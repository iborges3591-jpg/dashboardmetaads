"""Confere se o dashboard está mesmo atualizado. Redispara se preciso e falha se não resolver."""
import json, os, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

TOKEN = os.environ.get("META_ACCESS_TOKEN", "")
CONTA = "1600485061005605"
REPO = os.environ["GITHUB_REPOSITORY"]
API = "https://graph.facebook.com/v20.0"


def meta(caminho, **params):
    """Chama a Meta sem nunca imprimir a URL (ela contém o token)."""
    url = f"{API}/{caminho}?{urllib.parse.urlencode({**params, 'access_token': TOKEN})}"
    try:
        with urllib.request.urlopen(url, timeout=60) as r:
            return json.load(r), None
    except urllib.error.HTTPError as e:
        try:
            err = json.load(e).get("error", {})
        except Exception:
            err = {}
        return None, f"HTTP {e.code}, código {err.get('code')}: {err.get('message')}"
    except Exception as e:
        return None, type(e).__name__


def validade_token():
    corpo, _ = meta("debug_token", input_token=TOKEN)
    dados = (corpo or {}).get("data", {})
    for campo, nome in (("expires_at", "Token expira"), ("data_access_expires_at", "Acesso aos dados expira")):
        if campo not in dados:
            print(f"{nome}: não informado")
        elif dados[campo] == 0:
            print(f"{nome}: nunca")
        else:
            data = datetime.fromtimestamp(dados[campo], timezone.utc)
            print(f"{nome}: {data:%d/%m/%Y}")
            if (data - datetime.now(timezone.utc)).days < 30:
                print(f"::warning::{nome} em {data:%d/%m/%Y}. Renove o META_ACCESS_TOKEN.")


def ler(arquivo):
    saida = subprocess.run(
        ["gh", "api", f"repos/{REPO}/contents/{arquivo}?ref=main", "-H", "Accept: application/vnd.github.raw"],
        check=True, capture_output=True, text=True).stdout
    return json.loads(saida)


def problemas():
    # O update_dashboard.py roda no GitHub em UTC, então a comparação também é em UTC.
    hoje = datetime.now(timezone.utc).strftime("%d/%m/%Y")
    achados = []
    if ler("data.json").get("ultima_atualizacao") != hoje:
        achados.append("data.json não é de hoje")
    hist = ler("historico.json")
    if not str(hist.get("gerado_em", "")).startswith(hoje):
        achados.append("historico.json não é de hoje")
    if not any(a.get("daily") for a in hist.get("anuncios", [])):
        achados.append("historico.json está sem dados")
    return achados


def execucoes():
    saida = subprocess.run(
        ["gh", "run", "list", "--workflow", "update.yml", "--event", "workflow_dispatch",
         "--limit", "5", "--json", "databaseId"], check=True, capture_output=True, text=True).stdout
    return {r["databaseId"] for r in json.loads(saida)}


def atualizar():
    antes = execucoes()
    subprocess.run(["gh", "workflow", "run", "update.yml", "--ref", "main"], check=True)
    for _ in range(30):
        time.sleep(10)
        novas = execucoes() - antes
        if novas:
            subprocess.run(["gh", "run", "watch", str(max(novas)), "--exit-status"],
                           check=True, stdout=subprocess.DEVNULL, timeout=900)
            return
    sys.exit("::error::A atualização foi disparada mas não começou.")


def main():
    _, erro = meta(f"act_{CONTA}/ads", limit=1)
    if erro:
        sys.exit(f"::error::A Meta recusou o acesso ({erro}). O painel pode mostrar dados antigos. "
                 "Gere um novo token e troque o segredo META_ACCESS_TOKEN.")
    print("Acesso à Meta: ok")
    validade_token()

    achados = problemas()
    if achados or os.environ.get("FORCAR") == "true":
        print("Atualizando:", "; ".join(achados) or "teste forçado")
        atualizar()
        achados = problemas()
    if achados:
        sys.exit("::error::Painel continua desatualizado: " + "; ".join(achados))
    print("Painel atualizado.")


if __name__ == "__main__":
    main()
