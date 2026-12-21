"""Render the curated checkpoint directory offline. Never embed live wait times."""
from html import escape
import json
import re


def render_directory(page, config):
    airports = config["airports"]
    codes = set()
    links = []
    for a in airports:
        code = a["code"]
        if (code in codes or not re.fullmatch("[A-Z]{3}", code)
                or not re.fullmatch("[a-z0-9-]+", a["board"])
                or not re.fullmatch(r"America/[A-Za-z_]+", a["zone"])
                or (a["icao"] is not None and not re.fullmatch("[A-Z]{4}", a["icao"]))
                or not a["checkpoints"] or not all(a["checkpoints"])
                or len(set(a["checkpoints"])) != len(a["checkpoints"])):
            raise ValueError("Check the directory entry for " + code)
        codes.add(code)
        url = 'https://www.catsa-acsta.gc.ca/en/airport/' + a["board"]
        links.append(f'<li><a href="{url}" target="_blank" rel="noreferrer">{code} · {escape(a["city"])}</a></li>')
    if not airports or not config['examples']:
        raise ValueError("The directory and example list must each include an airport")
    for ex in config["examples"]:
        if not any(a["code"] == ex["code"] and ex["checkpoint"] in a["checkpoints"] for a in airports):
            raise ValueError("Check the example airport and checkpoint")
    payload = json.dumps(config, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    return (page.replace('<!-- airport-config -->', payload)
            .replace('<!-- official-links -->', '\n'.join(links))
            .replace('<!-- checked -->', escape(config['dateChecked']))
            .replace('<!-- airports -->', str(len(airports)))
            .replace('<!-- checkpoints -->', str(sum(len(a['checkpoints']) for a in airports))))
