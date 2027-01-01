"""Persian text helpers shared by the search layer, the prompts and the API.

The website normalises Persian text in ``assets/js/search.js`` (``normalizeText``):
Arabic ي/ك become Persian ی/ک, zero-width and control characters become spaces and
runs of whitespace collapse. The same rules are applied here so that a
neighbourhood written with Arabic letters or ZWNJ still matches.
"""

from __future__ import annotations

import re
import unicodedata

PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹"
_LATIN_TO_PERSIAN = {ord("0") + index: PERSIAN_DIGITS[index] for index in range(10)}
_ARABIC_TO_PERSIAN = {0x0660 + index: PERSIAN_DIGITS[index] for index in range(10)}
_TO_LATIN = {PERSIAN_DIGITS[index]: str(index) for index in range(10)}
_TO_LATIN.update({chr(0x0660 + index): str(index) for index in range(10)})

INVISIBLE_CHARS = dict.fromkeys(
    [0x200C, 0x200D, 0x200E, 0x200F, 0x202A, 0x202B, 0x202C, 0x202D, 0x202E, 0x2066, 0x2067, 0x2068, 0x2069, 0x00A0],
    " ",
)

# Iranian mobile numbers, phone numbers with an area code, and long digit runs
# (card numbers, OTPs, tokens) — used to scrub personal data before it is sent
# to the AI provider. Latin, Persian and Arabic-Indic digits are all matched.
_DIGITS = "0-9\u06f0-\u06f9\u0660-\u0669"
_ZEROS = "0\u06f0\u0660"
_NINES = "9\u06f9\u0669"
_PHONE_RE = re.compile(rf"(?<![{_DIGITS}])(?:\+98|0098|98|[{_ZEROS}])?[{_NINES}][{_DIGITS}]{{9}}(?![{_DIGITS}])")
_DIGIT_RUN_RE = re.compile(rf"[{_DIGITS}]{{6,}}")
_EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")


def to_latin_digits(value) -> str:
    if value is None:
        return ""
    return "".join(_TO_LATIN.get(char, char) for char in str(value))


def to_persian_digits(value) -> str:
    return "".join(_LATIN_TO_PERSIAN.get(ord(char), _ARABIC_TO_PERSIAN.get(ord(char), char)) for char in str(value))


def normalize_text(value) -> str:
    """Same rules as ``normalizeText()`` in assets/js/search.js."""
    if value is None:
        return ""
    text = str(value).translate(INVISIBLE_CHARS)
    text = text.replace("ي", "ی").replace("ك", "ک").replace("ة", "ه").replace("ؤ", "و").replace("إ", "ا").replace("أ", "ا")
    text = unicodedata.normalize("NFKC", text)
    return re.sub(r"\s+", " ", text).strip()


def normalize_key(value) -> str:
    """Aggressive normalisation for comparing ids/labels (Persian + English)."""
    text = normalize_text(value).lower()
    text = text.replace("،", " ").replace(",", " ").replace(";", " ").replace(":", " ")
    text = re.sub(r"[^\w\s\u0600-\u06FF]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def parse_number(value) -> float | None:
    """Parse a Persian/Latin number that may contain separators, decimals or units.

    «۳۰» → 30, «۳۰,۰۰۰,۰۰۰,۰۰۰» → 30000000000, «۲٫۵» → 2.5, «30 میلیارد» → 30.
    """
    if value is None:
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    text = to_latin_digits(str(value))
    text = text.replace("٬", "").replace("،", "").replace(" ", "").replace("\u00a0", "")
    text = text.replace("٫", ".").replace("،", ".")
    match = re.search(r"-?\d+(?:\.\d+)?", text)
    if not match:
        return None
    try:
        return float(match.group(0))
    except ValueError:
        return None


def format_number(value, *, maximum_fraction_digits: int = 1) -> str:
    """Format a number with Persian digits and a Persian decimal separator."""
    number = float(value)
    if abs(number - round(number)) < 1e-9:
        return to_persian_digits(str(int(round(number))))
    text = f"{number:.{maximum_fraction_digits}f}".rstrip("0").rstrip(".")
    return to_persian_digits(text).replace(".", "٫")


def scrub_personal_data(text: str) -> str:
    """Replace phone numbers, e-mails and long digit runs before sending text to the AI.

    The assistant never needs a phone number, an OTP or a card number to answer
    a question about MELKINO, so anything that looks like one is removed on the
    server as well as in the browser.
    """
    if not text:
        return ""
    cleaned = _EMAIL_RE.sub("[ایمیل حذف شد]", text)
    cleaned = _PHONE_RE.sub("[شماره حذف شد]", cleaned)
    cleaned = _DIGIT_RUN_RE.sub("[عدد حذف شد]", cleaned)
    return cleaned


def looks_like_persian(text: str) -> bool:
    return bool(re.search(r"[\u0600-\u06FF]", text or ""))