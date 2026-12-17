"""
auto_ads.py
Descobre automaticamente os anúncios da conta e guarda, para cada um:
nome da campanha, data de criação, status, título, frase de captura (#NN ...)
e a imagem da capa (salva em fotos/auto/<id_do_anuncio>.jpg).
Resultado: ads_auto.json, que o painel (fix.js) usa para criar os cards
de campanhas novas sem ninguém precisar editar o código.
"""
import os, re, json, requests

TOKEN = os.environ["META_ACCESS_TOKEN"]
ACCOUNT_ID = os.environ.get("META_ACCOUNT_ID", "1600485061005605")
G = "https://graph.facebook.com/v21.0"
OUT = "ads_auto.json"
IMG_DIR = os.path.join("fotos", "auto")
STATUSES = ["ACTIVE", "PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED", "ARCHIVED",
            "DISAPPROVED", "PENDING_REVIEW", "WITH_ISSUES", "IN_PROCESS"]

FRASE = re.compile(r"#\d+(?:\.\d+)?\s+[^\n]{3,160}")


def get(url, params):
    params = dict(params, access_token=TOKEN)
    r = requests.get(url, params=params, timeout=60)
    return r.json()


def paged(url, params):
    out, p = [], dict(params, access_token=TOKEN)
    while url:
        b = requests.get(url, params=p, timeout=60).json()
        if "error" in b:
            print("  erro:", b["error"].get("message", "")[:200])
            break
        out.extend(b.get("data", []))
        url = (b.get("paging") or {}).get("next")
        p = {}
    return out


def walk(o, acc):
    """Junta todos os textos do criativo, abrindo JSON que vem dentro de texto
    (a mensagem de boas-vindas do WhatsApp vem assim, com acentos escapados)."""
    if isinstance(o, dict):
        for v in o.values():
            walk(v, acc)
    elif isinstance(o, list):
        for v in o:
            walk(v, acc)
    elif isinstance(o, str):
        t = o.strip()
        if t[:1] in "{[":
            try:
                walk(json.loads(t), acc)
                return
            except Exception:
                pass
        acc.append(o)


def first_line(s):
    for ln in (s or "").splitlines():
        ln = ln.strip()
        if ln:
            return ln
    return ""


def main():
    try:
        prev = json.load(open(OUT, encoding="utf-8"))
    except Exception:
        prev = {}
    os.makedirs(IMG_DIR, exist_ok=True)

    ads = paged(f"{G}/act_{ACCOUNT_ID}/ads", {
        "fields": "id,name,effective_status,created_time,campaign{name},"
                  "creative{id,title,body,image_url,thumbnail_url,video_id,"
                  "instagram_permalink_url,object_story_spec,asset_feed_spec}",
        "effective_status": json.dumps(STATUSES),
        "limit": 100,
    })
    print(len(ads), "anuncios na conta")

    out = {}
    novos = 0
    for ad in ads:
        aid = ad["id"]
        cr = ad.get("creative") or {}
        old = prev.get(aid, {})
        item = {
            "campanha": (ad.get("campaign") or {}).get("name", ""),
            "nome": ad.get("name", ""),
            "status": ad.get("effective_status", ""),
            "criado": (ad.get("created_time") or "")[:10],
            "ig": cr.get("instagram_permalink_url", ""),
        }
        textos = []
        walk([cr.get(k) for k in ("object_story_spec", "asset_feed_spec", "body", "title")], textos)
        achadas = [m.group(0).strip() for t in textos for m in FRASE.finditer(t)]
        item["frase"] = achadas[0] if achadas else old.get("frase", "")
        oss = cr.get("object_story_spec") or {}
        ld = oss.get("link_data") or {}
        vd = oss.get("video_data") or {}
        item["titulo"] = (cr.get("title") or ld.get("name") or vd.get("title")
                          or first_line(cr.get("body") or ld.get("message") or vd.get("message"))
                          or old.get("titulo", ""))

        # Capa: baixa uma vez e guarda no repositório (os links da Meta expiram)
        img_path = os.path.join(IMG_DIR, f"{aid}.jpg")
        if not os.path.exists(img_path):
            url = cr.get("image_url") or ld.get("picture") or vd.get("image_url")
            if not url and cr.get("video_id"):
                v = get(f"{G}/{cr['video_id']}", {"fields": "picture,thumbnails{uri,is_preferred,width}"})
                th = ((v.get("thumbnails") or {}).get("data") or [])
                th.sort(key=lambda t: (not t.get("is_preferred"), -(t.get("width") or 0)))
                url = (th[0].get("uri") if th else None) or v.get("picture")
            if not url and cr.get("id"):
                c2 = get(f"{G}/{cr['id']}", {"fields": "thumbnail_url",
                                             "thumbnail_width": 720, "thumbnail_height": 720})
                url = c2.get("thumbnail_url")
            if not url:
                url = cr.get("thumbnail_url")
            if url:
                try:
                    r = requests.get(url, timeout=60)
                    if r.ok and r.content[:3] in (b"\xff\xd8\xff", b"\x89PN", b"RIF", b"GIF"):
                        open(img_path, "wb").write(r.content)
                        novos += 1
                except Exception as e:
                    print("  sem imagem para", aid, e)
        item["img"] = img_path.replace(os.sep, "/") if os.path.exists(img_path) else ""
        out[aid] = item

    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("ok:", len(out), "anuncios,", sum(1 for x in out.values() if x["frase"]), "com frase #,",
          novos, "capas novas baixadas")


if __name__ == "__main__":
    main()
