"""Fetch real, license-free Wikimedia Commons & Wikipedia photos for Local Discovery.

Builds backend/app/data/discovery-images.json without altering canonical Place contracts:
1. Exact Wikidata P18 images for wd-Q* places (filtered to real photos).
2. Wikipedia (id + en) geosearch + pageimages matched by place name & distance.
3. Curated Indonesian Wikipedia photo pools per category (batched, guaranteed real photos).
4. City & city-category photo pools from Indonesian Wikipedia with strict title-keyword checks.
5. Wikipedia place-name search for notable attractions/landmarks.
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
from difflib import SequenceMatcher
import json
from math import atan2, cos, radians, sin, sqrt
from pathlib import Path
import re
import time
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

from app.repositories.national_places import USER_AGENT, NationalPlaceRepository
from app.repositories.places import LocalPlaceRepository

ROOT = Path(__file__).resolve().parents[2]
OUT_PATH = ROOT / "backend/app/data/discovery-images.json"

BAD_KEYWORDS = (
    "logo",
    "flag",
    "bendera",
    "map",
    "peta",
    "locator",
    "location",
    "topography",
    "coat of arms",
    "coat_of_arms",
    "lambang",
    "emblem",
    "seal",
    "icon",
    "diagram",
    "chart",
    "blank",
    "outline",
    "stamp",
    "coin",
    "poster",
    "flyer",
    "banner",
    "bisonte",
    "agency",
    "kunjungan",
    "signature",
    "tanda tangan",
    "qrcode",
    "screenshot",
    "wiki",
    "wikimedia",
    "stub",
    "batik air",
    "boeing",
    "airbus",
)

STOPWORDS = {
    "hotel",
    "restoran",
    "restaurant",
    "warung",
    "rumah",
    "makan",
    "cafe",
    "kafe",
    "kedai",
    "toko",
    "pasar",
    "taman",
    "pantai",
    "museum",
    "candi",
    "masjid",
    "gereja",
    "pura",
    "wisata",
    "obyek",
    "objek",
    "desa",
    "kampung",
    "bukit",
    "gunung",
    "air",
    "terjun",
    "pulau",
    "kota",
    "kabupaten",
    "dan",
    "di",
    "ke",
    "the",
    "and",
    "of",
    "in",
    "resort",
    "villa",
    "homestay",
    "penginapan",
    "galeri",
    "gallery",
    "sentra",
    "pusat",
    "indonesia",
}

CATEGORY_WIKI_TITLES = {
    "food": [
        "Rendang",
        "Gudeg",
        "Sate",
        "Nasi goreng",
        "Soto (makanan)",
        "Gado-gado",
        "Pempek",
        "Bakpia",
    ],
    "beach": [
        "Pantai Kuta",
        "Pantai Parangtritis",
        "Pantai Senggigi",
        "Pantai Losari",
        "Pantai Tanjung Tinggi",
        "Pantai Sanur",
        "Pantai Pandawa",
        "Pantai Pangandaran",
    ],
    "nature": [
        "Gunung Bromo",
        "Danau Toba",
        "Kawah Ijen",
        "Kawah Putih",
        "Kepulauan Raja Ampat",
        "Gunung Rinjani",
        "Taman Nasional Komodo",
        "Air Terjun Tumpak Sewu",
    ],
    "culture": [
        "Candi Prambanan",
        "Borobudur",
        "Keraton Ngayogyakarta Hadiningrat",
        "Lawang Sewu",
        "Benteng Rotterdam",
        "Istana Maimun",
        "Rumah Gadang",
        "Museum Sejarah Jakarta",
    ],
    "craft": [
        "Batik",
        "Songket",
        "Tenun ikat",
        "Wayang kulit",
        "Angklung",
        "Gerabah",
        "Keris",
        "Ulos",
    ],
    "staycation": [
        "Ubud, Gianyar",
        "Seminyak, Kuta, Badung",
        "Nusa Dua",
        "Lembang, Bandung Barat",
        "Kota Batu",
        "Senggigi, Batu Layar, Lombok Barat",
    ],
    "lodging": [
        "Hotel Indonesia",
        "Hotel Majapahit",
        "Hotel Savoy Homann",
        "Grand Inna Malioboro",
        "Hotel Borobudur Jakarta",
    ],
    "attraction": [
        "Monumen Nasional",
        "Tugu Yogyakarta",
        "Jam Gadang",
        "Jembatan Ampera",
        "Taman Sari Yogyakarta",
        "Taman Budaya Garuda Wisnu Kencana",
    ],
}

TOPIC_WIKI_TITLES = {
    "coffee": ["Kopi tubruk", "Kopi luwak", "Es kopi susu", "Kopi Gayo"],
    "noodles": ["Bakmi Jawa", "Mie ayam", "Mie Aceh", "Bakso"],
    "seafood": ["Ikan bakar", "Pempek", "Kepiting saus Padang"],
    "mosque": [
        "Masjid Istiqlal",
        "Masjid Agung Demak",
        "Masjid Raya Baiturrahman",
        "Masjid Agung Jawa Tengah",
    ],
    "church": ["Gereja Katedral Jakarta", "Gereja Blenduk", "Gereja Immanuel Jakarta"],
    "pura": [
        "Pura Besakih",
        "Pura Ulun Danu Bratan",
        "Tanah Lot",
        "Pura Tirta Empul",
    ],
    "candi": ["Candi Prambanan", "Borobudur", "Candi Mendut", "Candi Sewu"],
    "museum": [
        "Museum Nasional Indonesia",
        "Museum Sejarah Jakarta",
        "Museum Sonobudoyo",
        "Museum Geologi Bandung",
        "Museum Tsunami Aceh",
    ],
    "waterfall": [
        "Air Terjun Tumpak Sewu",
        "Air Terjun Sipiso-piso",
        "Air Terjun Madakaripura",
        "Air Terjun Sendang Gile",
    ],
    "mountain": [
        "Gunung Bromo",
        "Gunung Rinjani",
        "Gunung Merapi",
        "Kawah Ijen",
        "Gunung Tangkuban Perahu",
    ],
    "lake": [
        "Danau Toba",
        "Danau Maninjau",
        "Kawah Putih",
        "Danau Kelimutu",
        "Danau Sentani",
    ],
    "park": [
        "Kebun Raya Bogor",
        "Taman Mini Indonesia Indah",
        "Taman Sari Yogyakarta",
        "Taman Budaya Garuda Wisnu Kencana",
    ],
    "market": [
        "Pasar Beringharjo",
        "Pasar Klewer",
        "Pasar Baru Bandung",
        "Pasar Terapung Lok Baintan",
    ],
    "mall": [
        "Grand Indonesia",
        "Plaza Indonesia",
        "Tunjungan Plaza",
        "Paris Van Java Mall",
    ],
    "palace": [
        "Keraton Ngayogyakarta Hadiningrat",
        "Istana Maimun",
        "Istana Basa Pagaruyung",
        "Keraton Surakarta Hadiningrat",
    ],
}

CITY_CAT_PREFIXES = {
    "food": (
        "kuliner",
        "soto",
        "sate",
        "gudeg",
        "rendang",
        "pempek",
        "bakso",
        "nasi",
        "mie",
        "bakpia",
        "gado",
    ),
    "beach": ("pantai ",),
    "culture": (
        "museum ",
        "candi ",
        "keraton ",
        "istana ",
        "benteng ",
        "masjid ",
        "monumen ",
        "tugu ",
        "klenteng ",
    ),
    "nature": (
        "gunung ",
        "danau ",
        "air terjun ",
        "kawah ",
        "taman nasional ",
        "telaga ",
        "goa ",
        "gua ",
    ),
    "craft": ("batik", "tenun", "songket", "pasar "),
    "lodging": ("hotel ", "grand ", "resor ", "villa "),
    "staycation": ("hotel ", "resor ", "villa "),
}


def _get_json(url, timeout=15):
    req = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read(3_000_000))


def _commons_thumb(filename, width=640):
    clean = filename.removeprefix("File:").strip().replace(" ", "_")
    return f"https://commons.wikimedia.org/wiki/Special:FilePath/{quote(clean)}?width={width}"


def _norm(text):
    clean = re.sub(r"\s*\([^)]*\)", "", text or "")
    return re.sub(r"[^a-z0-9]+", " ", clean.casefold()).strip()


def _tokens(text):
    return [t for t in _norm(text).split() if len(t) >= 2]


def _distinctive_tokens(place_name, city_name=""):
    city_toks = set(_tokens(city_name))
    toks = [t for t in _tokens(place_name) if t not in STOPWORDS and t not in city_toks]
    if not toks:
        toks = [t for t in _tokens(place_name) if t not in city_toks]
    return toks


def _is_clean_title(title):
    low = (title or "").casefold().replace("_", " ")
    return not any(bad in low for bad in BAD_KEYWORDS)


def _is_valid_photo_url(url):
    if not url or not url.startswith("https://"):
        return False
    base = url.split("?", 1)[0].casefold()
    if not (base.endswith(".jpg") or base.endswith(".jpeg") or base.endswith(".webp")):
        return False
    return _is_clean_title(base.rsplit("/", 1)[-1])


def _haversine_m(lat1, lng1, lat2, lng2):
    dl = radians(lat2 - lat1)
    dn = radians(lng2 - lng1)
    h = sin(dl / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dn / 2) ** 2
    return 6371000 * 2 * atan2(sqrt(h), sqrt(max(0, 1 - h)))


def _fetch_wiki_titles_images(titles, lang="id"):
    """Batch-fetch Wikipedia pageimages for up to 50 titles per request."""
    thumbs = []
    for i in range(0, len(titles), 40):
        batch = titles[i : i + 40]
        url = f"https://{lang}.wikipedia.org/w/api.php?" + urlencode(
            {
                "action": "query",
                "titles": "|".join(batch),
                "redirects": 1,
                "prop": "pageimages",
                "piprop": "thumbnail",
                "pithumbsize": 640,
                "format": "json",
            }
        )
        try:
            data = _get_json(url, timeout=15)
        except Exception:
            continue
        for page in data.get("query", {}).get("pages", {}).values():
            thumb = (page.get("thumbnail") or {}).get("source")
            if _is_valid_photo_url(thumb) and thumb not in thumbs:
                thumbs.append(thumb)
    return thumbs


def _fetch_wikidata_p18(qids):
    images = {}
    q_list = list(dict.fromkeys(qids))
    for i in range(0, len(q_list), 80):
        chunk = " ".join(f"wd:{q}" for q in q_list[i : i + 80])
        sparql = f"""
SELECT ?item ?img WHERE {{
  VALUES ?item {{ {chunk} }}
  ?item wdt:P18 ?img .
}}
"""
        url = "https://query.wikidata.org/sparql?" + urlencode(
            {"query": sparql, "format": "json"}
        )
        try:
            data = _get_json(url, timeout=20)
        except Exception:
            continue
        for row in data.get("results", {}).get("bindings", []):
            qid = row.get("item", {}).get("value", "").rsplit("/", 1)[-1]
            img_url = row.get("img", {}).get("value", "")
            if qid and img_url:
                fname = img_url.rsplit("/", 1)[-1]
                thumb = _commons_thumb(fname)
                if _is_valid_photo_url(thumb):
                    images[f"wd-{qid}"] = thumb
    return images


def _fetch_wiki_geo_candidates(lat, lng):
    candidates = []
    for lang in ("id", "en"):
        url = f"https://{lang}.wikipedia.org/w/api.php?" + urlencode(
            {
                "action": "query",
                "generator": "geosearch",
                "ggscoord": f"{lat:.5f}|{lng:.5f}",
                "ggsradius": 10000,
                "ggslimit": 50,
                "prop": "pageimages|coordinates",
                "piprop": "thumbnail",
                "pithumbsize": 640,
                "format": "json",
            }
        )
        try:
            data = _get_json(url, timeout=15)
        except Exception:
            continue
        pages = data.get("query", {}).get("pages", {})
        for page in pages.values():
            thumb = (page.get("thumbnail") or {}).get("source")
            coords = (page.get("coordinates") or [{}])[0]
            if not thumb or "lat" not in coords or "lon" not in coords:
                continue
            title = page.get("title", "")
            if not _is_clean_title(title) or not _is_valid_photo_url(thumb):
                continue
            candidates.append(
                {
                    "title": title,
                    "norm": _norm(title),
                    "tokens": set(_tokens(title)),
                    "lat": float(coords["lat"]),
                    "lng": float(coords["lon"]),
                    "thumb": thumb,
                }
            )
    return candidates


def _fetch_wiki_category_city_photos(city_name, cat, limit=4):
    prefixes = CITY_CAT_PREFIXES.get(cat, ())
    if not prefixes:
        return []
    q_kw = " OR ".join(p.strip() for p in prefixes[:3])
    url = "https://id.wikipedia.org/w/api.php?" + urlencode(
        {
            "action": "query",
            "generator": "search",
            "gsrsearch": f'"{city_name}" ({q_kw})',
            "gsrlimit": 12,
            "prop": "pageimages|extracts",
            "exintro": 1,
            "exsentences": 2,
            "explaintext": 1,
            "piprop": "thumbnail",
            "pithumbsize": 640,
            "format": "json",
        }
    )
    try:
        data = _get_json(url, timeout=12)
    except Exception:
        return []
    pages = sorted(
        data.get("query", {}).get("pages", {}).values(),
        key=lambda p: p.get("index", 99),
    )
    cn = city_name.casefold()
    thumbs = []
    for page in pages:
        title = page.get("title", "")
        title_low = title.casefold()
        if not any(title_low.startswith(p) for p in prefixes):
            continue
        extract = (page.get("extract") or "").casefold()
        if cn not in title_low and cn not in extract:
            continue
        if any(
            bad in extract
            for bad in (
                "bupati",
                "polres",
                "pertempuran",
                "pemain sepak bola",
                "malaysia",
                "argentina",
            )
        ):
            continue
        thumb = (page.get("thumbnail") or {}).get("source")
        if (
            _is_valid_photo_url(thumb)
            and _is_clean_title(title)
            and thumb not in thumbs
        ):
            thumbs.append(thumb)
            if len(thumbs) >= limit:
                break
    return thumbs


def _search_place_wiki_photo(place, city_name):
    """Find an exact place-specific photo from Wikipedia id/en search."""
    pn = _norm(place.name)
    cn = _norm(city_name)
    if not pn or pn == cn:
        return None
    dist_toks = _distinctive_tokens(place.name, city_name)
    if not dist_toks:
        return None
    is_lodging = place.kind == "lodging"

    for lang in ("id", "en"):
        url = f"https://{lang}.wikipedia.org/w/api.php?" + urlencode(
            {
                "action": "query",
                "generator": "search",
                "gsrsearch": f"{place.name} {city_name}",
                "gsrlimit": 5,
                "prop": "pageimages|extracts",
                "exintro": 1,
                "exsentences": 2,
                "explaintext": 1,
                "piprop": "thumbnail",
                "pithumbsize": 640,
                "format": "json",
            }
        )
        try:
            data = _get_json(url, timeout=10)
        except Exception:
            continue
        pages = sorted(
            data.get("query", {}).get("pages", {}).values(),
            key=lambda p: p.get("index", 99),
        )
        for page in pages:
            title = page.get("title", "")
            tn = _norm(title)
            if not tn or tn == cn or tn == "indonesia":
                continue
            if is_lodging and not any(
                w in tn
                for w in ("hotel", "resort", "resor", "villa", "inn", "suites", "wisma")
            ):
                continue
            extract = (page.get("extract") or "").casefold()
            if any(
                bad in extract
                for bad in (
                    "pemain sepak bola",
                    "footballer",
                    "politikus",
                    "actor",
                    "penyanyi",
                )
            ):
                continue
            thumb = (page.get("thumbnail") or {}).get("source")
            if not _is_valid_photo_url(thumb) or not _is_clean_title(title):
                continue
            t_toks = set(_tokens(title))
            if (
                all(t in t_toks for t in dist_toks)
                or SequenceMatcher(None, pn, tn).ratio() >= 0.78
            ):
                return thumb
    return None


def main():
    repo = NationalPlaceRepository(LocalPlaceRepository())
    places, city_names = repo.list_discovery_catalog(per_city=500)

    # 1. Curated category & sub-topic photo pools (batched Wikipedia lookups)
    by_category = {}
    for cat, titles in CATEGORY_WIKI_TITLES.items():
        thumbs = _fetch_wiki_titles_images(titles, lang="id")
        if len(thumbs) < 4:
            thumbs.extend(
                t
                for t in _fetch_wiki_titles_images(titles, lang="en")
                if t not in thumbs
            )
        if thumbs:
            by_category[cat] = thumbs[:8]
    print(
        f"Category photo pools: { {k: len(v) for k, v in by_category.items()} }",
        flush=True,
    )

    by_topic = {}
    for topic, titles in TOPIC_WIKI_TITLES.items():
        thumbs = _fetch_wiki_titles_images(titles, lang="id")
        if len(thumbs) < 2:
            thumbs.extend(
                t
                for t in _fetch_wiki_titles_images(titles, lang="en")
                if t not in thumbs
            )
        if thumbs:
            by_topic[topic] = thumbs[:6]
    print(f"Topic photo pools: {len(by_topic)}", flush=True)

    # 2. City & city-category pools from Indonesian Wikipedia with strict title-keyword checks
    by_city = {}
    for did, cname in city_names.items():
        thumbs = _fetch_wiki_titles_images([cname], lang="id")
        if thumbs:
            by_city[did] = thumbs

    by_city_category = {}
    for did, cname in city_names.items():
        for cat in CITY_CAT_PREFIXES:
            thumbs = _fetch_wiki_category_city_photos(cname, cat, limit=4)
            if thumbs:
                by_city_category[f"{did}:{cat}"] = thumbs
        time.sleep(0.05)
    print(
        f"City-category pools: {len(by_city_category)}, city pools: {len(by_city)}",
        flush=True,
    )

    # 3. Wikidata P18 exact matches (preserving existing verified place matches)
    existing_by_place = {}
    if OUT_PATH.exists():
        try:
            existing_by_place = json.loads(OUT_PATH.read_text(encoding="utf-8")).get(
                "byPlaceId", {}
            )
        except Exception:
            existing_by_place = {}
    wd_qids = [p.id[3:] for p in places if p.id.startswith("wd-Q")]
    by_place = {**existing_by_place, **_fetch_wikidata_p18(wd_qids)}
    print(f"Wikidata P18 exact matches: {len(by_place)}", flush=True)

    # 4. Wikipedia geosearch exact matches (center + 4 offsets per city)
    by_dest = {}
    for p in places:
        by_dest.setdefault(p.destinationId, []).append(p)

    geo_matches = 0
    for did, dest_places in by_dest.items():
        if not dest_places or not dest_places[0].coordinates:
            continue
        cname_norm = _norm(city_names.get(did, ""))
        c_lat = sum(p.coordinates.lat for p in dest_places if p.coordinates) / len(
            dest_places
        )
        c_lng = sum(p.coordinates.lng for p in dest_places if p.coordinates) / len(
            dest_places
        )
        wiki_cands = []
        seen_titles = set()
        for d_lat, d_lng in (
            (0.0, 0.0),
            (0.08, 0.0),
            (-0.08, 0.0),
            (0.0, 0.08),
            (0.0, -0.08),
        ):
            for cand in _fetch_wiki_geo_candidates(c_lat + d_lat, c_lng + d_lng):
                if cand["title"] not in seen_titles:
                    seen_titles.add(cand["title"])
                    wiki_cands.append(cand)
        for p in dest_places:
            if p.id in by_place or not p.coordinates:
                continue
            pn = _norm(p.name)
            if not pn or pn == cname_norm:
                continue
            p_toks = set(_distinctive_tokens(p.name, city_names.get(did, "")))
            best_score = 0.0
            best_thumb = None
            for cand in wiki_cands:
                if cand["norm"] == cname_norm or len(cand["tokens"]) == 0:
                    continue
                dist = _haversine_m(
                    p.coordinates.lat, p.coordinates.lng, cand["lat"], cand["lng"]
                )
                if dist > 1500:
                    continue
                sim = SequenceMatcher(None, pn, cand["norm"]).ratio()
                if p_toks and p_toks <= cand["tokens"]:
                    sim = max(sim, 0.85)
                if sim >= 0.72 and sim > best_score:
                    best_score = sim
                    best_thumb = cand["thumb"]
            if best_thumb:
                by_place[p.id] = best_thumb
                geo_matches += 1
    print(f"Wikipedia geosearch exact matches: {geo_matches}", flush=True)

    # 5. Concurrent Wikipedia place-name search for top notable places per city
    notable = []
    for dest_places in by_dest.values():
        notable.extend(
            p
            for p in dest_places[:25]
            if p.id not in by_place and p.kind == "attraction"
        )
    remaining = notable[:260]
    search_matches = 0
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = {
            pool.submit(
                _search_place_wiki_photo, p, city_names.get(p.destinationId, "")
            ): p.id
            for p in remaining
        }
        for fut in as_completed(futures):
            pid = futures[fut]
            try:
                thumb = fut.result()
            except Exception:
                thumb = None
            if thumb:
                by_place[pid] = thumb
                search_matches += 1
    print(f"Wikipedia place-name search matches: {search_matches}", flush=True)

    payload = {
        "source": "Wikimedia Commons & Wikipedia (CC BY-SA / Public Domain)",
        "byPlaceId": by_place,
        "byTopic": by_topic,
        "byCityCategory": by_city_category,
        "byCity": by_city,
        "byCategory": by_category,
    }
    OUT_PATH.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(
        f"Saved discovery images: place={len(by_place)}, cityCat={len(by_city_category)}, "
        f"city={len(by_city)}, category={len(by_category)}",
        flush=True,
    )


if __name__ == "__main__":
    main()
