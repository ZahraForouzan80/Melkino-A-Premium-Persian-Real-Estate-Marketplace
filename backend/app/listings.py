"""Property data access and search for the AI service.

The dataset is the JSON snapshot written by ``backend/scripts/export_listings.mjs``
from the site's own ``assets/js/data.js`` (same listings, same derived fields).
Search rules mirror ``matchesListing()`` in ``assets/js/search.js`` so the
assistant never claims a property matches unless the real data says so.

Nothing in this module talks to the network or to an AI provider — it is the
deterministic layer the model is allowed to call.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterable
from urllib.parse import urlencode

from .text import format_number, normalize_key, normalize_text, parse_number, to_persian_digits

# ---------------------------------------------------------------------------
# Vocabulary (ids mirror assets/js/data.js)
# ---------------------------------------------------------------------------

DEAL_ALIASES = {
    "buy": ["buy", "sale", "خرید", "فروش", "فروش ملک", "خرید ملک"],
    "rent": ["rent", "رهن و اجاره", "رهن و اجاره ملک", "اجاره", "رهن", "اجاره ای", "اجاره‌ای"],
    "presale": ["presale", "پیش فروش", "پیش‌فروش", "پیش فروش ملک"],
    "partnership": ["partnership", "مشارکت در ساخت", "مشارکت", "مشارکت درساخت"],
    "commercial": ["commercial", "تجاری", "اداری", "املاک تجاری و اداری", "تجاری و اداری"],
}

TYPE_ALIASES = {
    "apartment": ["apartment", "ap", "آپارتمان", "اپارتمان", "واحد مسکونی", "منزل مسکونی", "خونه", "خانه"],
    "villa": ["villa", "ویلا", "ویلا", "خانه و ویلا", "خانه ویلایی"],
    "land": ["land", "زمین", "زمین و کلنگی", "کلنگی", "زمین کلنگی"],
    "office": ["office", "دفتر کار", "دفترکار", "اداری", "دفتر"],
    "shop": ["shop", "مغازه", "مغازه و فروشگاه", "فروشگاه"],
    "commercial": ["commercial", "واحد تجاری", "تجاری", "ملک تجاری"],
    "warehouse": ["warehouse", "انبار", "سوله", "سوله و انبار"],
    "other": ["other", "سایر", "سایر موارد"],
}

CITY_ALIASES = {
    "tehran": ["tehran", "تهران"],
    "karaj": ["karaj", "کرج", "البرز"],
    "mashhad": ["mashhad", "مشهد"],
    "isfahan": ["isfahan", "اصفهان", "اسفهان"],
    "shiraz": ["shiraz", "شیراز"],
    "north": ["north", "شمال", "شمال کشور", "شمال ایران", "استان مازندران", "مازندران", "گیلان", "نوشهر", "چالوس", "رامسر", "نمک ابرود"],
}

AMENITY_ALIASES = {
    "elevator": ["elevator", "lift", "آسانسور", "اسانسور", "بالابر"],
    "parking": ["parking", "پارکینگ", "پارکینگ"],
    "storage": ["storage", "انباری", "انباري"],
    "balcony": ["balcony", "بالکن", "بالكن", "تراس"],
    "pool": ["pool", "استخر", "شنا"],
    "sauna": ["sauna", "سونا", "سونای خشک"],
    "jacuzzi": ["jacuzzi", "جکوزی", "جكوزي"],
    "security": ["security", "نگهبانی", "نگهبان", "حراست", "دوربین"],
    "lobby": ["lobby", "لابی", "لابیا"],
    "smart": ["smart", "هوشمندسازی", "هوشمند", "هوشمندسازی ساختمان"],
}

STATUS_ALIASES = {
    "ready": ["ready", "آماده تحویل", "اماده تحویل"],
    "building": ["building", "در حال ساخت", "درحال ساخت", "پروژه"],
    "unfinished": ["unfinished", "کلیدنخورده", "کلید نخورده", "نیمه کاره"],
    "renovated": ["renovated", "بازسازی شده", "بازسازیشده", "بازسازی"],
}

FEATURE_ALIASES = {
    "with_photos": ["with_photos", "عکس دار", "دارای عکس", "تصویر"],
    "with_video": ["with_video", "ویدیو", "فیلم", "ویدئو"],
    "complete": ["complete", "آگهی کامل", "کامل"],
}

def search_url(filters: "Filters") -> str:
    """Build a ``properties/search/?…`` URL using the site's own query parameters."""
    params: dict[str, str] = {}
    data = filters.to_dict()
    if data["transaction_type"]:
        params["transaction"] = data["transaction_type"]
    if data["city"]:
        params["city"] = data["city"]
    if data["neighborhood"]:
        params["neighborhood"] = data["neighborhood"]
    if data["property_type"]:
        params["type"] = data["property_type"]
    if data["min_price"] is not None:
        params["min_price"] = f"{data['min_price']:g}"
    if data["max_price"] is not None:
        params["max_price"] = f"{data['max_price']:g}"
    if data["min_rent"] is not None:
        params["min_rent"] = f"{data['min_rent']:g}"
    if data["max_rent"] is not None:
        params["max_rent"] = f"{data['max_rent']:g}"
    if data["min_area"] is not None:
        params["min_area"] = f"{data['min_area']:g}"
    if data["max_area"] is not None:
        params["max_area"] = f"{data['max_area']:g}"
    if data["bedrooms"]:
        params["bedrooms"] = str(data["bedrooms"])
    if data["amenities"]:
        params["amenities"] = ",".join(data["amenities"])
    if data["status"]:
        params["status"] = data["status"]
    if data["features"]:
        params["feature"] = ",".join(data["features"])
    query = urlencode(params, safe=",")
    return "properties/search/" + (("?" + query) if query else "")


def search_url_for(filters: "Filters") -> str:  # alias used by the tests
    return search_url(filters)


CANONICAL_AMENITIES = list(AMENITY_ALIASES)
CANONICAL_DEALS = ["buy", "rent", "presale", "partnership"]
CANONICAL_TYPES = list(TYPE_ALIASES)
CANONICAL_CITIES = list(CITY_ALIASES)


def _alias_lookup(table: dict[str, list[str]]) -> dict[str, str]:
    lookup: dict[str, str] = {}
    for canonical, aliases in table.items():
        for alias in aliases:
            lookup[normalize_key(alias)] = canonical
            lookup[normalize_key(to_persian_digits(alias))] = canonical
    return lookup


_DEAL_LOOKUP = _alias_lookup(DEAL_ALIASES)
_TYPE_LOOKUP = _alias_lookup(TYPE_ALIASES)
_CITY_LOOKUP = _alias_lookup(CITY_ALIASES)
_AMENITY_LOOKUP = _alias_lookup(AMENITY_ALIASES)
_STATUS_LOOKUP = _alias_lookup(STATUS_ALIASES)
_FEATURE_LOOKUP = _alias_lookup(FEATURE_ALIASES)


def _match_alias(value, lookup: dict[str, str]) -> str | None:
    if value is None:
        return None
    key = normalize_key(value)
    if not key:
        return None
    if key in lookup:
        return lookup[key]
    compact = key.replace(" ", "")
    for alias, canonical in lookup.items():
        if compact and (compact == alias.replace(" ", "") or compact in alias.replace(" ", "")):
            return canonical
    return None


# ---------------------------------------------------------------------------
# Filter model
# ---------------------------------------------------------------------------

FILTER_FIELDS = (
    "transaction_type",
    "property_type",
    "city",
    "neighborhood",
    "min_price",
    "max_price",
    "min_rent",
    "max_rent",
    "min_area",
    "max_area",
    "bedrooms",
    "amenities",
    "status",
    "features",
)


@dataclass(frozen=True)
class Filters:
    """Validated search filters.

    Prices are in the same units as the site's dataset: ``price`` (and the
    deposit for rent listings) in میلیارد تومان, monthly rent in میلیون تومان,
    area in m². The AI is asked for those units; a value that is obviously in
    Toman (≥ 1,000,000) is converted, so «۳۰ میلیارد» and «30000000000» mean the
    same thing.
    """

    transaction_type: str | None = None
    property_type: str | None = None
    city: str | None = None
    neighborhood: str | None = None
    min_price: float | None = None
    max_price: float | None = None
    min_rent: float | None = None
    max_rent: float | None = None
    min_area: float | None = None
    max_area: float | None = None
    bedrooms: int | None = None
    amenities: tuple[str, ...] = ()
    status: str | None = None
    features: tuple[str, ...] = ()

    def is_empty(self) -> bool:
        return all(getattr(self, name) in (None, (), 0) for name in FILTER_FIELDS)

    def to_dict(self) -> dict:
        return {
            "transaction_type": self.transaction_type,
            "property_type": self.property_type,
            "city": self.city,
            "neighborhood": self.neighborhood,
            "min_price": self.min_price,
            "max_price": self.max_price,
            "min_rent": self.min_rent,
            "max_rent": self.max_rent,
            "min_area": self.min_area,
            "max_area": self.max_area,
            "bedrooms": self.bedrooms,
            "amenities": list(self.amenities),
            "status": self.status,
            "features": list(self.features),
        }

    def describe_fa(self) -> list[str]:
        """Short Persian labels for the active filters (used in replies/tests)."""
        out: list[str] = []
        if self.transaction_type:
            out.append({v: k for k, v in _DEAL_LABELS.items()}.get(self.transaction_type, self.transaction_type))
        if self.property_type:
            out.append(_TYPE_LABELS.get(self.property_type, self.property_type))
        if self.city:
            out.append(_CITY_LABELS.get(self.city, self.city))
        if self.neighborhood:
            out.append(self.neighborhood)
        if self.min_price is not None:
            out.append(f"از {format_number(self.min_price)} میلیارد")
        if self.max_price is not None:
            out.append(f"تا {format_number(self.max_price)} میلیارد")
        if self.min_rent is not None:
            out.append(f"اجاره از {format_number(self.min_rent)} میلیون")
        if self.max_rent is not None:
            out.append(f"اجاره تا {format_number(self.max_rent)} میلیون")
        if self.min_area is not None:
            out.append(f"از {format_number(self.min_area)} متر")
        if self.max_area is not None:
            out.append(f"تا {format_number(self.max_area)} متر")
        if self.bedrooms is not None:
            out.append("۵ خواب و بیشتر" if self.bedrooms >= 5 else f"{to_persian_digits(self.bedrooms)} خواب")
        for amenity in self.amenities:
            out.append(_AMENITY_LABELS.get(amenity, amenity))
        return out


# labels come from the dataset; these fallbacks keep ``describe_fa`` usable
# before the dataset is loaded.
_DEAL_LABELS = {"buy": "خرید", "rent": "رهن و اجاره", "presale": "پیش‌فروش", "partnership": "مشارکت در ساخت"}
_TYPE_LABELS = {
    "apartment": "آپارتمان",
    "villa": "خانه و ویلا",
    "land": "زمین و کلنگی",
    "office": "دفتر کار",
    "shop": "مغازه",
    "commercial": "واحد تجاری",
    "warehouse": "انبار",
    "other": "سایر",
}
_CITY_LABELS = {"tehran": "تهران", "karaj": "کرج", "mashhad": "مشهد", "isfahan": "اصفهان", "shiraz": "شیراز", "north": "شمال کشور"}
_AMENITY_LABELS = {
    "elevator": "آسانسور",
    "parking": "پارکینگ",
    "storage": "انباری",
    "balcony": "بالکن",
    "pool": "استخر",
    "sauna": "سونا",
    "jacuzzi": "جکوزی",
    "security": "نگهبانی",
    "lobby": "لابی",
    "smart": "هوشمندسازی",
}
_STATUS_LABELS = {"ready": "آماده تحویل", "building": "در حال ساخت", "unfinished": "کلیدنخورده", "renovated": "بازسازی‌شده"}


def _price(value) -> float | None:
    number = parse_number(value)
    if number is None or number <= 0:
        return None  # 0 / negative means «not specified» for the assistant
    if number >= 1_000_000:  # given in Toman → میلیارد تومان
        number = number / 1_000_000_000
    return round(number, 3)


def _rent(value) -> float | None:
    number = parse_number(value)
    if number is None or number <= 0:
        return None
    if number >= 1_000_000:  # given in Toman → میلیون تومان
        number = number / 1_000_000
    return round(number, 3)


def _area(value) -> float | None:
    number = parse_number(value)
    if number is None or number <= 0:
        return None
    return round(number, 2)


def _bedrooms(value) -> int | None:
    number = parse_number(value)
    if number is None or number <= 0:
        return None  # 0 means «not specified» in the assistant's filter schema
    number = int(number)
    return 5 if number > 5 else number


def parse_filters(raw: dict | None) -> Filters:
    """Validate and normalise raw filters coming from the model or the HTTP API.

    Unknown values are dropped (never guessed): an invalid city/type/deal is
    simply not applied, and the caller can see the result through
    :meth:`Filters.to_dict`.
    """
    raw = raw or {}
    if not isinstance(raw, dict):
        return Filters()

    deal_raw = raw.get("transaction_type") or raw.get("deal") or raw.get("transaction")
    deal = _match_alias(deal_raw, _DEAL_LOOKUP)
    types: list[str] = []
    type_raw = raw.get("property_type") or raw.get("type")
    type_value = _match_alias(type_raw, _TYPE_LOOKUP)
    if deal == "commercial":
        # The submission page uses «املاک تجاری و اداری» as a transaction type;
        # in search it is a property-type group.
        deal = None
        types = ["office", "shop", "commercial"]
    if type_value:
        types.append(type_value)
    for extra in raw.get("property_types") or []:
        extra_value = _match_alias(extra, _TYPE_LOOKUP)
        if extra_value and extra_value not in types:
            types.append(extra_value)

    city = _match_alias(raw.get("city"), _CITY_LOOKUP)
    neighborhood = normalize_text(raw.get("neighborhood") or raw.get("neighbourhood") or "")
    neighborhood = " ".join(neighborhood.split()) if neighborhood else None

    amenities: list[str] = []
    for key, canonical in (("parking", "parking"), ("elevator", "elevator"), ("storage", "storage")):
        if raw.get(key) is True:
            amenities.append(canonical)
    for key, canonical in (("balcony", "balcony"), ("pool", "pool"), ("sauna", "sauna"), ("jacuzzi", "jacuzzi"), ("security", "security")):
        if raw.get(key) is True:
            amenities.append(canonical)
    for item in raw.get("amenities") or []:
        value = _match_alias(item, _AMENITY_LOOKUP)
        if value and value not in amenities:
            amenities.append(value)
    # de-duplicate while keeping order
    amenities = list(dict.fromkeys(amenities))

    features: list[str] = []
    for item in raw.get("features") or []:
        value = _match_alias(item, _FEATURE_LOOKUP)
        if value and value not in features:
            features.append(value)

    status = _match_alias(raw.get("status"), _STATUS_LOOKUP)

    return Filters(
        transaction_type=deal,
        property_type=types[0] if len(types) == 1 else None,
        city=city,
        neighborhood=neighborhood,
        min_price=_price(raw.get("min_price")),
        max_price=_price(raw.get("max_price")),
        min_rent=_rent(raw.get("min_rent")),
        max_rent=_rent(raw.get("max_rent")),
        min_area=_area(raw.get("min_area")),
        max_area=_area(raw.get("max_area")),
        bedrooms=_bedrooms(raw.get("bedrooms")),
        amenities=tuple(amenities),
        status=status,
        features=tuple(features),
    )


def merge_filters(previous: Filters | None, current: Filters) -> Filters:
    """Merge a follow-up filter set into the previous one.

    Non-empty values of ``current`` win; empty values keep the previous value,
    so «فقط پارکینگدارها رو نشون بده» adds ``parking`` to the earlier search.
    """
    if previous is None:
        return current
    merged = previous.to_dict()
    for name, value in current.to_dict().items():
        if value in (None, "", [], ()):
            continue
        if isinstance(value, list) and name in {"amenities", "features"}:
            merged[name] = list(dict.fromkeys(list(merged.get(name) or []) + value))
        else:
            merged[name] = value
    return parse_filters(merged)


# ---------------------------------------------------------------------------
# Dataset
# ---------------------------------------------------------------------------

class DatasetError(RuntimeError):
    pass


@dataclass
class Dataset:
    listings: list[dict]
    cities: list[dict] = field(default_factory=list)
    types: list[dict] = field(default_factory=list)
    deals: list[dict] = field(default_factory=list)
    amenities: list[dict] = field(default_factory=list)
    source: str = ""
    source_hash: str = ""

    def __post_init__(self) -> None:
        self._by_id = {listing["id"]: listing for listing in self.listings}

    @classmethod
    def load(cls, path: Path | str) -> "Dataset":
        path = Path(path)
        if not path.exists():
            raise DatasetError(f"listing snapshot not found: {path} (run: node backend/scripts/export_listings.mjs)")
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as error:  # pragma: no cover - corrupt file
            raise DatasetError(f"listing snapshot is not valid JSON: {error}") from error
        listings = payload.get("listings")
        if not isinstance(listings, list) or not listings:
            raise DatasetError("listing snapshot has no listings")
        return cls(
            listings=listings,
            cities=payload.get("cities", []),
            types=payload.get("types", []),
            deals=payload.get("deals", []),
            amenities=payload.get("amenities", []),
            source=payload.get("generatedFrom", ""),
            source_hash=payload.get("sourceHash", ""),
        )

    def get(self, listing_id: str) -> dict | None:
        if not listing_id:
            return None
        return self._by_id.get(normalize_key(listing_id)) or self._by_id.get(listing_id)

    def labels(self) -> dict[str, dict[str, str]]:
        def to_map(items: Iterable[dict]) -> dict[str, str]:
            return {item["id"]: item["label"] for item in items}

        return {
            "cities": to_map(self.cities),
            "types": to_map(self.types),
            "deals": to_map(self.deals),
            "amenities": to_map(self.amenities),
        }


# ---------------------------------------------------------------------------
# Search
# ---------------------------------------------------------------------------

def _neighborhood_tokens(value: str) -> list[str]:
    text = normalize_text(value)
    return [token.strip() for token in text.replace("|", ",").replace("،", ",").split(",") if token.strip()]


def matches(listing: dict, filters: Filters) -> bool:
    """Mirror of ``matchesListing()`` in assets/js/search.js."""
    if filters.transaction_type and listing.get("deal") != filters.transaction_type:
        return False
    if filters.city and listing.get("city") != filters.city:
        return False
    if filters.property_type and listing.get("type") != filters.property_type:
        return False

    tokens = _neighborhood_tokens(filters.neighborhood or "")
    if tokens:
        haystack = normalize_key(" ".join([listing.get("neighborhood", ""), listing.get("title", ""), listing.get("cityLabel", "")]))
        if not any(normalize_key(token) in haystack for token in tokens):
            return False

    price = listing.get("price")
    if filters.min_price is not None and (price is None or price < filters.min_price):
        return False
    if filters.max_price is not None and (price is None or price > filters.max_price):
        return False
    rent = listing.get("rent")
    if filters.min_rent is not None and (rent is None or rent < filters.min_rent):
        return False
    if filters.max_rent is not None and (rent is None or rent > filters.max_rent):
        return False

    area = listing.get("area")
    if filters.min_area is not None and (area is None or area < filters.min_area):
        return False
    if filters.max_area is not None and (area is None or area > filters.max_area):
        return False

    if filters.bedrooms is not None:
        bedrooms = listing.get("bedrooms") or 0
        if filters.bedrooms >= 5:
            if bedrooms < 5:
                return False
        elif bedrooms != filters.bedrooms:
            return False

    if filters.amenities:
        available = set(listing.get("amenities") or [])
        if not set(filters.amenities).issubset(available):
            return False

    if filters.status and listing.get("status") != filters.status:
        return False

    if "with_photos" in filters.features and not listing.get("photos"):
        return False
    if "with_video" in filters.features and not listing.get("video"):
        return False
    if "complete" in filters.features and not listing.get("complete", True):
        return False
    return True


SORT_KEYS = {
    "relevant": lambda item: (-float(item.get("score") or 0), int(item.get("days") or 0)),
    "newest": lambda item: (int(item.get("days") or 0), -float(item.get("score") or 0)),
    "cheapest": lambda item: (float(item.get("price") or 0), int(item.get("days") or 0)),
    "expensive": lambda item: (-float(item.get("price") or 0), int(item.get("days") or 0)),
    "largest": lambda item: (-float(item.get("area") or 0), int(item.get("days") or 0)),
    "smallest": lambda item: (float(item.get("area") or 0), int(item.get("days") or 0)),
}


def search(dataset: Dataset, filters: Filters, *, sort: str = "relevant", limit: int | None = None) -> list[dict]:
    results = [listing for listing in dataset.listings if matches(listing, filters)]
    key = SORT_KEYS.get(sort, SORT_KEYS["relevant"])
    results.sort(key=key)
    if limit is not None and limit >= 0:
        results = results[:limit]
    return results


# ---------------------------------------------------------------------------
# Presentation
# ---------------------------------------------------------------------------

def price_text(listing: dict) -> str:
    deal = listing.get("deal")
    if deal == "rent":
        deposit = format_number(listing.get("price") or 0)
        rent = listing.get("rent")
        if rent:
            return f"ودیعه {deposit} میلیارد • اجاره {format_number(rent)} میلیون"
        return f"رهن کامل {deposit} میلیارد"
    return f"{format_number(listing.get('price') or 0)} میلیارد تومان"


def area_text(listing: dict) -> str:
    return f"{format_number(listing.get('area') or 0)} متر"


def bedrooms_text(listing: dict) -> str:
    bedrooms = int(listing.get("bedrooms") or 0)
    if bedrooms <= 0:
        return "بدون اتاق"
    return f"{to_persian_digits(bedrooms)} خواب"


def card(listing: dict) -> dict:
    """Card payload used by the chat UI (all fields come from the dataset)."""
    return {
        "id": listing["id"],
        "title": listing.get("title", ""),
        "image": listing.get("image", ""),
        "url": listing.get("url", f"properties/{listing['id']}/"),
        "location": f"{listing.get('cityLabel', '')}، {listing.get('neighborhood', '')}".strip("، "),
        "transaction": listing.get("dealLabel") or _DEAL_LABELS.get(listing.get("deal"), ""),
        "price": price_text(listing),
        "area": area_text(listing),
        "rooms": bedrooms_text(listing),
        "listing_code": listing.get("listingCode", ""),
        "property_type": listing.get("typeLabel", ""),
        "year": to_persian_digits(listing.get("year") or 0),
    }


def prompt_line(listing: dict) -> str:
    """One compact, factual line about a listing for the model context."""
    amenities = "، ".join(listing.get("amenityLabels") or [])
    return (
        f"- id={listing['id']} | {listing.get('title')} | {listing.get('cityLabel')}، {listing.get('neighborhood')} | "
        f"{listing.get('typeLabel')} | {listing.get('dealLabel')} | قیمت: {price_text(listing)} | "
        f"متراژ: {area_text(listing)} | {bedrooms_text(listing)} | سال ساخت: {to_persian_digits(listing.get('year') or 0)} | "
        f"امکانات: {amenities or '—'} | کد آگهی: {listing.get('listingCode')} | صفحه: {listing.get('url')}"
    )


def property_payload(listing: dict) -> dict:
    """Details for a «property» question — no advertiser data, no phone number."""
    return {
        "id": listing["id"],
        "title": listing.get("title", ""),
        "url": listing.get("url", f"properties/{listing['id']}/"),
        "image": listing.get("image", ""),
        "location": f"{listing.get('cityLabel', '')}، {listing.get('neighborhood', '')}".strip("، "),
        "transaction": listing.get("dealLabel", ""),
        "property_type": listing.get("typeLabel", ""),
        "price": price_text(listing),
        "area": area_text(listing),
        "bedrooms": bedrooms_text(listing),
        "year": to_persian_digits(listing.get("year") or 0),
        "status": _STATUS_LABELS.get(listing.get("status"), listing.get("status", "")),
        "amenities": listing.get("amenityLabels") or [],
        "description": listing.get("description", ""),
        "building": listing.get("building") or [],
        "listing_code": listing.get("listingCode", ""),
        "date": listing.get("dateLabel", ""),
    }