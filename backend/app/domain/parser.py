"""Bounded, free Indonesian rule parser. Missing information is not invented."""

import re
from datetime import date, timedelta
from app.domain.nlu import extract_nlu_slots, merge_nlu_into_draft


_MONTHS_ID = {
    "januari": 1,
    "jan": 1,
    "februari": 2,
    "feb": 2,
    "maret": 3,
    "mar": 3,
    "april": 4,
    "apr": 4,
    "mei": 5,
    "juni": 6,
    "jun": 6,
    "juli": 7,
    "jul": 7,
    "agustus": 8,
    "agu": 8,
    "ags": 8,
    "september": 9,
    "sep": 9,
    "sept": 9,
    "oktober": 10,
    "okt": 10,
    "oct": 10,
    "november": 11,
    "nov": 11,
    "desember": 12,
    "des": 12,
    "dec": 12,
}


def _parse_dates(q: str):
    """Extract ISO or Indonesian date / date range if present."""
    # Check explicit ISO date range: YYYY-MM-DD (sampai/sd/hingga/-) YYYY-MM-DD
    iso_matches = re.findall(r"\b(\d{4}-\d{2}-\d{2})\b", q)
    if iso_matches:
        try:
            start_d = date.fromisoformat(iso_matches[0])
            end_d = (
                date.fromisoformat(iso_matches[1]) if len(iso_matches) >= 2 else None
            )
            if end_d and end_d >= start_d:
                return start_d, end_d, None
            return start_d, None, None
        except ValueError:
            return None, None, "Tanggal tidak valid; isi tanggal kalender pada form."

    # Check Indonesian range in same month: e.g. "12-16 desember 2026" or "12 sampai 16 jan"
    month_pat = "|".join(_MONTHS_ID.keys())
    range_same_month = re.search(
        rf"\b(\d{{1,2}})\s*(?:-|sampai|s\.?d\.?|hingga|to)\s*(\d{{1,2}})\s+({month_pat})(?:\s+(\d{{4}}))?\b",
        q,
    )
    if range_same_month:
        d1, d2 = int(range_same_month[1]), int(range_same_month[2])
        m = _MONTHS_ID[range_same_month[3]]
        y = int(range_same_month[4]) if range_same_month[4] else date.today().year
        try:
            start_d = date(y, m, d1)
            end_d = date(y, m, d2)
            if end_d < start_d and not range_same_month[4]:
                start_d = date(y + 1, m, d1)
                end_d = date(y + 1, m, d2)
            if end_d >= start_d:
                return start_d, end_d, None
        except ValueError:
            return None, None, "Tanggal tidak valid; periksa kalender pada form."

    # Check Indonesian single date: e.g. "12 desember 2026" or "tanggal 12 jan"
    single_id = re.search(rf"\b(\d{{1,2}})\s+({month_pat})(?:\s+(\d{{4}}))?\b", q)
    if single_id:
        d1 = int(single_id[1])
        m = _MONTHS_ID[single_id[2]]
        y = int(single_id[3]) if single_id[3] else date.today().year
        try:
            start_d = date(y, m, d1)
            return start_d, None, None
        except ValueError:
            return None, None, "Tanggal tidak valid; periksa kalender pada form."

    return None, None, None


def parse_brief(
    text: str,
    *,
    groq_api_key: str = "",
    gemini_api_key: str = "",
    http_post=None,
):
    q = text.casefold()
    fields = {}
    ambiguities = []
    stop_tokens = (
        r"selama|untuk|bersama|dengan|bareng|sama|budget|anggaran|biaya|uang|modal|dana|"
        r"budget[\s-]*friendly|time[\s-]*efficient|explore[\s-]*more|"
        r"kulineran|kuliner|wisata|alam|budaya|staycation|healing|relaksasi|"
        r"pantai|museum|kerajinan|petualangan|sendiri|solo|berdua|bertiga|berempat|"
        r"berlima|berenam|bernam|buat|"
        r"keluarga|pasangan|teman|rombongan|terdekat|hemat|seimbang|"
        r"tanggal|tgl|mulai|\d{4}-\d{2}-\d{2}|\d+\s*(?:hari|orang|org|wisatawan|dewasa|juta|jt|ribu|rb)|"
        r"sehari|(?:satu|dua|tiga|empat|lima|enam|tujuh)\s+hari(?:an)?"
    )
    destination = re.search(
        rf"\b(?:ke|di|menuju)(?:\s+(?:daerah|wilayah|area))?\s+([a-zà-ÿ][a-zà-ÿ\s-]{{1,60}}?)(?=\s+(?:{stop_tokens})|[,.;]|$)",
        q,
    )
    destination_span = None
    if destination:
        fields["destinationName"] = destination[1].strip().title()
        destination_span = destination.span(1)
    else:
        known = re.search(
            r"\b(yogyakarta|jogja|yogya|banyuwangi|bali|bandung|jakarta|"
            r"surabaya|semarang|medan|denpasar|padang|makassar|jayapura|"
            r"banjarmasin|labuan bajo|lombok|raja ampat|malang|solo|surakarta|"
            r"bogor|palembang|manado|balikpapan|samarinda|batam|bintan|"
            r"bukittinggi|banda aceh|bengkulu|jambi|kupang|mataram|ambon|"
            r"purwokerto|purwakarta|banten|lampung)\b",
            q,
        )
        if known:
            fields["destinationName"] = known[1].title()
            destination_span = known.span(1)
    interest_text = (
        q[: destination_span[0]] + " " + q[destination_span[1] :]
        if destination_span
        else q
    )
    if fields.get("destinationName", "").casefold() in {"yogyakarta", "jogja", "yogya"}:
        fields["destinationId"] = "yogyakarta"
        fields["destinationName"] = "Yogyakarta"
    fields["unsupportedDestination"] = "destinationName" not in fields
    if fields["unsupportedDestination"]:
        ambiguities.append("Tujuan belum dikenali; isi kota atau daerah di Indonesia.")

    start_d, end_d, date_err = _parse_dates(q)
    if date_err:
        ambiguities.append(date_err)
    elif start_d:
        fields["startDate"] = start_d.isoformat()
        if end_d:
            fields["endDate"] = end_d.isoformat()
            span_days = (end_d - start_d).days + 1
            if 1 <= span_days <= 14:
                fields["days"] = span_days

    d = re.search(r"(?<![\w-])(-?\d+)\s*hari\b", q)
    if d:
        val = int(d[1])
        if 1 <= val <= 14:
            fields["days"] = val
        else:
            ambiguities.append("Durasi yang didukung 1–14 hari; pilih ulang pada form.")
    else:
        word_days = {
            "sehari": 1,
            "satu hari": 1,
            "dua hari": 2,
            "tiga hari": 3,
            "empat hari": 4,
            "lima hari": 5,
            "enam hari": 6,
            "tujuh hari": 7,
        }
        for w_pat, w_num in word_days.items():
            if re.search(r"\b" + w_pat + r"\b", q):
                fields["days"] = w_num
                break

    if "startDate" in fields and "days" in fields and "endDate" not in fields:
        s_date = date.fromisoformat(fields["startDate"])
        fields["endDate"] = (s_date + timedelta(days=fields["days"] - 1)).isoformat()

    people = re.search(r"(?<![\w-])(-?\d+)\s*(?:orang|org|wisatawan|dewasa|pax)\b", q)
    if people:
        val = int(people[1])
        if 1 <= val <= 20:
            fields["adults"] = val
        else:
            ambiguities.append(
                "Jumlah wisatawan yang didukung 1–20 orang; koreksi pada form."
            )
    for pattern, companion, default_count in [
        (r"\b(?:sendiri|sendirian|solo)\b", "solo", 1),
        (r"\b(?:pasangan|pacar|istri|suami|berdua)\b", "couple", 2),
        (r"\bbertiga\b", "friends", 3),
        (r"\b(?:keluarga|anak-anak|berempat)\b", "family", 4),
        (r"\bberlima\b", "friends", 5),
        (r"\b(?:berenam|bernam)\b", "group", 6),
        (r"\b(?:teman|sahabat|bestie|bareng teman)\b", "friends", 4),
        (r"\b(?:rombongan|grup|group)\b", "group", 6),
    ]:
        if re.search(pattern, q):
            fields["companionId"] = companion
            fields.setdefault("adults", default_count)
            break

    if "per orang" in q or "per-orang" in q or "/orang" in q:
        fields["budgetBasis"] = "person"
    elif re.search(r"\b(?:total|rombongan|grup|group|semua)\b", q):
        fields["budgetBasis"] = "group"

    money = re.search(
        r"(?:rp\.?\s*|budget\s*(?:rp\.?\s*)?|anggaran\s*(?:rp\.?\s*)?|biaya\s*(?:rp\.?\s*)?|dana\s*(?:rp\.?\s*)?|habis\s*(?:rp\.?\s*)?)([\d.,]{1,18})(?![\d.,])\s*(ribu|rb|k|juta|jt)?\b",
        q,
    )
    if not money:
        money = re.search(
            r"(?<![\d.,])([\d.,]{1,12})\s*(ribu|rb|juta|jt)\b",
            q,
        )
    if money:
        raw = money[1]
        unit = money[2]
        try:
            # Treat dot/comma as decimal only when a unit exists and there are NOT 3 trailing digits
            value = (
                float(raw.replace(",", "."))
                if unit and not re.search(r"[.,]\d{3}(?:[.,]|$)", raw)
                else float(raw.replace(".", "").replace(",", ""))
            )
            amount = round(
                value
                * (
                    {
                        "ribu": 1000,
                        "rb": 1000,
                        "k": 1000,
                        "juta": 1000000,
                        "jt": 1000000,
                    }.get(unit, 1)
                )
            )
            if amount > 0:
                fields["budgetAmountIdr"] = amount
            else:
                ambiguities.append(
                    "Budget harus lebih dari nol; isi ulang angka IDR pada form."
                )
        except ValueError:
            ambiguities.append("Format budget tidak dikenali; isi angka IDR pada form.")
    elif "Budget harus" not in " ".join(ambiguities):
        word_money = re.search(
            r"\b(satu|se|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\s*"
            r"(?:setengah\s+)?(juta|jutaan|ratus\s+ribu)\b",
            q,
        )
        if word_money:
            base = {
                "se": 1,
                "satu": 1,
                "dua": 2,
                "tiga": 3,
                "empat": 4,
                "lima": 5,
                "enam": 6,
                "tujuh": 7,
                "delapan": 8,
                "sembilan": 9,
                "sepuluh": 10,
            }[word_money[1]]
            mult = 100_000 if "ratus" in word_money[2] else 1_000_000
            half = mult // 2 if "setengah" in word_money[0] else 0
            fields["budgetAmountIdr"] = base * mult + half

    if "mobil" in q:
        fields["transportMode"] = "driving"

    fields["interests"] = list(
        dict.fromkeys(
            cat
            for word, cat in [
                ("kulineran", "food"),
                ("kuliner", "food"),
                ("makan", "food"),
                ("makanan", "food"),
                ("jajanan", "food"),
                ("cafe", "food"),
                ("kafe", "food"),
                ("ngopi", "food"),
                ("kopi", "food"),
                ("nongkrong", "food"),
                ("resto", "food"),
                ("restoran", "food"),
                ("budaya", "culture"),
                ("museum", "culture"),
                ("sejarah", "culture"),
                ("candi", "culture"),
                ("keraton", "culture"),
                ("benteng", "culture"),
                ("monumen", "culture"),
                ("alam", "nature"),
                ("gunung", "nature"),
                ("air terjun", "nature"),
                ("danau", "nature"),
                ("bukit", "nature"),
                ("hutan", "nature"),
                ("taman", "nature"),
                ("staycation", "staycation"),
                ("healing", "staycation"),
                ("relaksasi", "staycation"),
                ("villa", "staycation"),
                ("resort", "staycation"),
                ("kerajinan", "craft"),
                ("oleh-oleh", "craft"),
                ("belanja", "craft"),
                ("pasar", "craft"),
                ("batik", "craft"),
                ("pantai", "beach"),
                ("pulau", "beach"),
                ("petualangan", "attraction"),
                ("rekreasi", "attraction"),
                ("wahana", "attraction"),
                ("city light", "attraction"),
            ]
            if re.search(r"\b" + re.escape(word) + r"\b", interest_text)
        )
    )

    for pattern, objective in [
        (
            r"\b(?:budget[\s-]*friendly|hemat|murah|ekonomis|terjangkau|affordable|irit)\b",
            "budget",
        ),
        (
            r"\b(?:time[\s-]*efficient|terdekat|dekat|efisien|singkat|cepat)\b",
            "travel_time",
        ),
        (
            r"\b(?:explore[\s-]*more|explore|eksplorasi|keliling|lengkap|banyak\s+tempat)\b",
            "explore",
        ),
        (r"\b(?:seimbang|balance|balanced)\b", "balanced"),
    ]:
        if re.search(pattern, interest_text):
            fields["objective"] = objective
            break

    fields["periodPreferences"] = []
    for token, period in [
        ("pagi", "morning"),
        ("siang", "afternoon"),
        ("sore", "evening"),
    ]:
        m = re.search(token + r"(.*?)(?=pagi|siang|sore|malam|[,.;]|$)", interest_text)
        if m:
            cats = [
                cat
                for word, cat in [
                    ("kuliner", "food"),
                    ("budaya", "culture"),
                    ("wisata", "attraction"),
                    ("santai", "nature"),
                ]
                if word in m[1]
            ]
            if cats:
                fields["periodPreferences"].append(
                    {"period": period, "categories": cats}
                )

    def _missing_keys():
        return [
            k
            for k in [
                "destinationName",
                "days",
                "startDate",
                "interests",
                "adults",
                "companionId",
                "budgetAmountIdr",
                "objective",
            ]
            if k not in fields or (k == "interests" and not fields["interests"])
        ]

    missing = _missing_keys()
    parser_source = "deterministic-id-v3"
    if missing and (groq_api_key or gemini_api_key):
        nlu_data = extract_nlu_slots(
            text,
            groq_api_key=groq_api_key,
            gemini_api_key=gemini_api_key,
            http_post=http_post,
        )
        if merge_nlu_into_draft(fields, ambiguities, nlu_data):
            missing = _missing_keys()
            parser_source = "deterministic-id-v3+nlu"
    return {
        "draft": fields,
        "missingFields": missing,
        "ambiguities": ambiguities,
        "parserSource": parser_source,
    }
