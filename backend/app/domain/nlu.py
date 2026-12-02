"""Optional bounded LLM NLU fallback for complex Indonesian trip briefs.

Uses Groq or Gemini free APIs strictly to extract constraints present in the
user's text when deterministic regex parsing leaves fields missing. Missing data
must remain missing; place facts and unmentioned constraints are never invented.
"""

from datetime import date, timedelta
import json
import os
import re
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_GENERATE_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    "gemini-flash-latest:generateContent"
)

ALLOWED_COMPANIONS = {"solo", "couple", "family", "friends", "group"}
ALLOWED_BUDGET_BASIS = {"person", "group"}
ALLOWED_INTERESTS = {
    "food",
    "culture",
    "nature",
    "staycation",
    "craft",
    "beach",
    "attraction",
}
ALLOWED_OBJECTIVES = {"balanced", "budget", "travel_time", "explore"}
ALLOWED_PERIODS = {"morning", "afternoon", "evening"}

_SYSTEM_PROMPT = (
    "Anda parser ekstraksi constraint perjalanan Bahasa Indonesia yang sangat ketat. "
    "Balas HANYA JSON valid tanpa markdown. Jangan pernah mengarang kota, tanggal, "
    "atau budget jika tidak disebutkan oleh pengguna. Untuk kata tempat proper noun "
    "(misalnya 'Alam Sutera' atau 'Pantai Indah Kapuk'), JANGAN mengubah kata di nama "
    "daerah menjadi minat/interests. Jika sebuah field tidak disebut atau tidak jelas, "
    "isi null.\n"
    "Skema JSON:\n"
    "{\n"
    '  "destinationName": string | null,\n'
    '  "days": integer (1..14) | null,\n'
    '  "startDate": "YYYY-MM-DD" | null,\n'
    '  "adults": integer (1..20) | null,\n'
    '  "companionId": "solo"|"couple"|"family"|"friends"|"group" | null,\n'
    '  "budgetAmountIdr": integer > 0 | null,\n'
    '  "budgetBasis": "person"|"group" | null,\n'
    '  "transportMode": "driving" | null,\n'
    '  "interests": array of ("food"|"culture"|"nature"|"staycation"|"craft"|"beach"|"attraction"),\n'
    '  "objective": "balanced"|"budget"|"travel_time"|"explore" | null,\n'
    '  "periodPreferences": array of {"period":"morning"|"afternoon"|"evening","categories":[...]}\n'
    "}"
)


def _post_json(url, headers, payload, timeout=6):
    req = Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    with urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read(250_000).decode("utf-8"))


def _extract_json_object(raw_text):
    if not isinstance(raw_text, str):
        return None
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.S)
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start < 0 or end <= start:
        return None
    try:
        parsed = json.loads(cleaned[start : end + 1])
        return parsed if isinstance(parsed, dict) else None
    except ValueError:
        return None


def _call_groq(text, api_key, *, http_post=None, timeout=6):
    sender = http_post or _post_json
    body = sender(
        GROQ_CHAT_URL,
        {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "TRIPIN-Parser/0.2",
        },
        {
            "model": "openai/gpt-oss-20b",
            "temperature": 0,
            "max_tokens": 900,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": text},
            ],
        },
        timeout=timeout,
    )
    content = (
        body.get("choices", [{}])[0].get("message", {}).get("content", "")
        if isinstance(body, dict)
        else ""
    )
    return _extract_json_object(content)


def _call_gemini(text, api_key, *, http_post=None, timeout=6):
    sender = http_post or _post_json
    body = sender(
        GEMINI_GENERATE_URL,
        {
            "X-goog-api-key": api_key,
            "Content-Type": "application/json",
            "User-Agent": "TRIPIN-Parser/0.2",
        },
        {
            "contents": [
                {"parts": [{"text": f"{_SYSTEM_PROMPT}\n\nKalimat pengguna:\n{text}"}]}
            ],
            "generationConfig": {
                "temperature": 0,
                "maxOutputTokens": 900,
                "responseMimeType": "application/json",
            },
        },
        timeout=timeout,
    )
    parts = (
        body.get("candidates", [{}])[0].get("content", {}).get("parts", [])
        if isinstance(body, dict)
        else []
    )
    text_out = parts[0].get("text", "") if parts and isinstance(parts[0], dict) else ""
    return _extract_json_object(text_out)


def extract_nlu_slots(
    text, *, groq_api_key="", gemini_api_key="", http_post=None, timeout=6
):
    """Query free Groq/Gemini NLU endpoint when keys are configured; fail open."""
    if not text or not (groq_api_key or gemini_api_key):
        return None
    if http_post is None and os.getenv("PYTEST_CURRENT_TEST"):
        return None

    for fn, key in [(_call_groq, groq_api_key), (_call_gemini, gemini_api_key)]:
        if not key:
            continue
        try:
            data = fn(text, key, http_post=http_post, timeout=timeout)
            if isinstance(data, dict):
                return data
        except (HTTPError, URLError, TimeoutError, ValueError, TypeError, OSError):
            continue
    return None


def merge_nlu_into_draft(fields, ambiguities, nlu_data):
    """Merge validated NLU slots into deterministic draft without overwriting rules."""
    if not isinstance(nlu_data, dict):
        return False
    changed = False
    ambig_text = " ".join(ambiguities).casefold()

    if fields.get("unsupportedDestination") and isinstance(
        nlu_data.get("destinationName"), str
    ):
        dest = " ".join(nlu_data["destinationName"].strip().split())
        if 2 <= len(dest) <= 80 and not any(ch.isdigit() for ch in dest):
            fields["destinationName"] = dest.title()
            if dest.casefold() in {"yogyakarta", "jogja", "yogya"}:
                fields["destinationId"] = "yogyakarta"
                fields["destinationName"] = "Yogyakarta"
            fields["unsupportedDestination"] = False
            ambiguities[:] = [
                a for a in ambiguities if "Tujuan belum dikenali" not in a
            ]
            changed = True

    if (
        "days" not in fields
        and "durasi" not in ambig_text
        and type(nlu_data.get("days")) is int
        and 1 <= nlu_data["days"] <= 14
    ):
        fields["days"] = nlu_data["days"]
        changed = True

    if (
        "startDate" not in fields
        and "tanggal" not in ambig_text
        and isinstance(nlu_data.get("startDate"), str)
    ):
        raw_date = nlu_data["startDate"].strip()
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw_date):
            try:
                parsed_d = date.fromisoformat(raw_date)
                fields["startDate"] = parsed_d.isoformat()
                changed = True
            except ValueError:
                pass

    if "startDate" in fields and "days" in fields and "endDate" not in fields:
        s_date = date.fromisoformat(fields["startDate"])
        fields["endDate"] = (s_date + timedelta(days=fields["days"] - 1)).isoformat()

    if (
        "adults" not in fields
        and "wisatawan" not in ambig_text
        and type(nlu_data.get("adults")) is int
        and 1 <= nlu_data["adults"] <= 20
    ):
        fields["adults"] = nlu_data["adults"]
        changed = True

    if (
        "companionId" not in fields
        and nlu_data.get("companionId") in ALLOWED_COMPANIONS
    ):
        fields["companionId"] = nlu_data["companionId"]
        changed = True

    if (
        "budgetAmountIdr" not in fields
        and "budget" not in ambig_text
        and type(nlu_data.get("budgetAmountIdr")) is int
        and 1 <= nlu_data["budgetAmountIdr"] <= 1_000_000_000
    ):
        fields["budgetAmountIdr"] = nlu_data["budgetAmountIdr"]
        changed = True

    if (
        "budgetBasis" not in fields
        and nlu_data.get("budgetBasis") in ALLOWED_BUDGET_BASIS
    ):
        fields["budgetBasis"] = nlu_data["budgetBasis"]
        changed = True

    if "transportMode" not in fields and nlu_data.get("transportMode") == "driving":
        fields["transportMode"] = "driving"
        changed = True

    if not fields.get("interests") and isinstance(nlu_data.get("interests"), list):
        dest_low = (fields.get("destinationName") or "").casefold()
        cleaned_interests = [
            cat
            for cat in dict.fromkeys(nlu_data["interests"])
            if cat in ALLOWED_INTERESTS
            and not (cat == "nature" and "alam" in dest_low)
            and not (cat == "beach" and "pantai" in dest_low)
        ]
        if cleaned_interests:
            fields["interests"] = cleaned_interests
            changed = True

    if "objective" not in fields and nlu_data.get("objective") in ALLOWED_OBJECTIVES:
        fields["objective"] = nlu_data["objective"]
        changed = True

    if not fields.get("periodPreferences") and isinstance(
        nlu_data.get("periodPreferences"), list
    ):
        prefs = []
        for pref in nlu_data["periodPreferences"]:
            if not isinstance(pref, dict):
                continue
            period = pref.get("period")
            cats = [
                c
                for c in dict.fromkeys(pref.get("categories") or [])
                if c in ALLOWED_INTERESTS
            ]
            if period in ALLOWED_PERIODS and cats:
                prefs.append({"period": period, "categories": cats})
        if prefs:
            fields["periodPreferences"] = prefs
            changed = True

    return changed
