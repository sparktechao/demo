#!/usr/bin/env python3
"""Calcula métricas de engajamento do Instagram a partir de CSV ou JSON.

Entrada: arquivo com uma linha/objeto por post e as colunas/chaves:
    type     - foto | carrossel | reel | (livre)
    date     - YYYY-MM-DD (ou YYYY-MM-DD HH:MM)  [opcional]
    likes    - inteiro
    comments - inteiro
    saves    - inteiro   [opcional]
    reach    - inteiro   [opcional]

Uso:
    python3 engagement.py posts.csv --followers 12000
    python3 engagement.py posts.json --followers 12000
    cat posts.csv | python3 engagement.py - --followers 12000
"""
import argparse
import csv
import io
import json
import sys
from collections import Counter, defaultdict
from datetime import datetime


def _to_int(v):
    if v is None or v == "":
        return 0
    try:
        return int(float(str(v).replace(",", "").strip()))
    except ValueError:
        return 0


def load_rows(path):
    raw = sys.stdin.read() if path == "-" else open(path, encoding="utf-8").read()
    raw = raw.strip()
    if not raw:
        return []
    if raw[0] in "[{":  # JSON
        data = json.loads(raw)
        return data if isinstance(data, list) else data.get("posts", [data])
    reader = csv.DictReader(io.StringIO(raw))
    return list(reader)


def parse_date(v):
    if not v:
        return None
    for fmt in ("%Y-%m-%d %H:%M", "%Y-%m-%d", "%d/%m/%Y", "%Y-%m-%dT%H:%M:%S"):
        try:
            return datetime.strptime(str(v).strip()[: len(fmt) + 2], fmt)
        except ValueError:
            continue
    return None


def pct(num, den):
    return round(100 * num / den, 2) if den else None


def main():
    ap = argparse.ArgumentParser(description="Métricas de engajamento do Instagram")
    ap.add_argument("file", help="CSV ou JSON com os posts ('-' para stdin)")
    ap.add_argument("--followers", type=int, default=0, help="nº de seguidores")
    args = ap.parse_args()

    rows = load_rows(args.file)
    if not rows:
        print("Nenhum post encontrado no arquivo.", file=sys.stderr)
        sys.exit(1)

    posts = []
    for r in rows:
        r = {str(k).strip().lower(): v for k, v in r.items()}
        posts.append(
            {
                "type": (str(r.get("type", "")).strip().lower() or "desconhecido"),
                "date": parse_date(r.get("date")),
                "likes": _to_int(r.get("likes")),
                "comments": _to_int(r.get("comments")),
                "saves": _to_int(r.get("saves")),
                "reach": _to_int(r.get("reach")),
            }
        )

    n = len(posts)
    likes = sum(p["likes"] for p in posts)
    comments = sum(p["comments"] for p in posts)
    saves = sum(p["saves"] for p in posts)
    reach = sum(p["reach"] for p in posts)
    eng = likes + comments + saves

    print(f"== Análise de {n} posts ==\n")
    print(f"Curtidas (média):   {likes / n:,.0f}")
    print(f"Comentários (média): {comments / n:,.0f}")
    if saves:
        print(f"Salvamentos (média): {saves / n:,.0f}")

    if args.followers:
        er = pct((likes + comments) / n, args.followers)
        print(f"\nTaxa de engajamento por seguidor: {er}%  (base: {args.followers:,} seguidores)")
    if reach:
        err = pct(eng, reach)
        print(f"Taxa de engajamento por alcance:  {err}%  (alcance total: {reach:,})")

    # Mix de formatos
    print("\n-- Mix de formatos --")
    types = Counter(p["type"] for p in posts)
    for t, c in types.most_common():
        print(f"  {t:12} {c:3}  ({pct(c, n)}%)")

    # Engajamento por formato
    by_type = defaultdict(lambda: [0, 0])  # eng, count
    for p in posts:
        by_type[p["type"]][0] += p["likes"] + p["comments"]
        by_type[p["type"]][1] += 1
    print("\n-- Engajamento médio por formato (curtidas+comentários) --")
    for t, (e, c) in sorted(by_type.items(), key=lambda kv: -kv[1][0] / kv[1][1]):
        print(f"  {t:12} {e / c:,.0f}/post")

    # Cadência
    dated = sorted([p["date"] for p in posts if p["date"]])
    if len(dated) >= 2:
        span_days = max((dated[-1] - dated[0]).days, 1)
        per_week = round(n / (span_days / 7), 1)
        print(f"\n-- Cadência --")
        print(f"  Período: {dated[0].date()} a {dated[-1].date()} ({span_days} dias)")
        print(f"  ~{per_week} posts/semana")

    # Top / bottom
    ranked = sorted(posts, key=lambda p: p["likes"] + p["comments"], reverse=True)
    print("\n-- Top 3 posts (curtidas+comentários) --")
    for p in ranked[:3]:
        d = p["date"].date() if p["date"] else "s/data"
        print(f"  {d}  {p['type']:10}  {p['likes'] + p['comments']:,}")
    print("-- Bottom 3 posts --")
    for p in ranked[-3:]:
        d = p["date"].date() if p["date"] else "s/data"
        print(f"  {d}  {p['type']:10}  {p['likes'] + p['comments']:,}")


if __name__ == "__main__":
    main()
