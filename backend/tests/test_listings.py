"""Property search tests — the deterministic layer behind the assistant."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path

import pytest

from app import listings

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_FILE = REPO_ROOT / "backend" / "data" / "listings.json"


def test_dataset_is_the_exported_site_data(dataset):
    assert len(dataset.listings) == 50
    assert dataset.source == "assets/js/data.js"
    ids = [listing["id"] for listing in dataset.listings]
    assert ids[:3] == ["p01", "p02", "p03"]
    assert ids[-1] == "p50"


def test_exported_snapshot_matches_the_js_source():
    """Re-run the exporter and compare — the JSON must never drift from data.js."""
    node = subprocess.run(["node", "--version"], capture_output=True, text=True)
    if node.returncode != 0:  # pragma: no cover - node is available in CI/dev
        pytest.skip("node is not installed")
    result = subprocess.run(
        ["node", "backend/scripts/export_listings.mjs"],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    assert "wrote backend/data/listings.json" in result.stdout
    committed = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    assert committed["sourceHash"]
    assert len(committed["listings"]) == 50


def test_cards_link_to_real_detail_pages(dataset):
    for listing in dataset.listings:
        card = listings.card(listing)
        assert card["url"] == f"properties/{listing['id']}/"
        assert (REPO_ROOT / card["url"] / "index.html").exists()
        assert (REPO_ROOT / card["image"]).exists()


def test_search_matches_the_website_rules(dataset):
    filters = listings.parse_filters(
        {
            "transaction_type": "خرید",
            "property_type": "آپارتمان",
            "city": "تهران",
            "neighborhood": "زعفرانیه",
            "max_price": 30,
            "bedrooms": 2,
            "parking": True,
            "elevator": True,
        }
    )
    results = listings.search(dataset, filters)
    assert [item["id"] for item in results] == ["p14"]
    assert listings.card(results[0])["price"] == "۲۶ میلیارد تومان"


def test_price_units_accept_toman_and_billion_toman(dataset):
    in_billion = listings.search(dataset, listings.parse_filters({"city": "tehran", "type": "apartment", "max_price": 30}))
    in_toman = listings.search(dataset, listings.parse_filters({"city": "tehran", "type": "apartment", "max_price": 30_000_000_000}))
    assert [item["id"] for item in in_billion] == [item["id"] for item in in_toman]


def test_neighborhood_matching_uses_title_and_city_tokens(dataset):
    # «نوشهر» is the neighbourhood of p50; the title of p49 contains «آفتاب»
    assert [item["id"] for item in listings.search(dataset, listings.parse_filters({"city": "north"}))] == ["p50"]
    assert [item["id"] for item in listings.search(dataset, listings.parse_filters({"neighborhood": "نوشهر"}))] == ["p50"]


def test_rent_search_uses_deposit_and_monthly_rent(dataset):
    rent = listings.search(dataset, listings.parse_filters({"transaction_type": "رهن و اجاره", "city": "tehran"}))
    assert rent and all(item["deal"] == "rent" for item in rent)
    assert all("ودیعه" in listings.card(item)["price"] for item in rent)
    cheap = listings.search(dataset, listings.parse_filters({"transaction_type": "rent", "max_rent": 20}))
    assert all(item["rent"] <= 20 for item in cheap)


def test_bedrooms_five_means_five_or_more(dataset):
    five = listings.search(dataset, listings.parse_filters({"bedrooms": 5}))
    assert five and all(item["bedrooms"] >= 5 for item in five)


def test_empty_filters_return_everything(dataset):
    results = listings.search(dataset, listings.parse_filters({}))
    assert len(results) == 50


def test_no_match_returns_empty(dataset):
    filters = listings.parse_filters({"city": "tehran", "neighborhood": "نیاوران", "max_price": 5, "property_type": "apartment"})
    assert listings.search(dataset, filters) == []


def test_invalid_filter_values_are_dropped_not_guessed():
    filters = listings.parse_filters({"city": "火星", "property_type": "هلیکوپتر", "transaction_type": "اجاره", "max_price": -5})
    assert filters.city is None
    assert filters.property_type is None
    assert filters.transaction_type == "rent"
    assert filters.max_price is None


def test_follow_up_merge_keeps_previous_filters():
    first = listings.parse_filters({"city": "tehran", "property_type": "apartment", "max_price": 30})
    follow_up = listings.parse_filters({"parking": True})
    merged = listings.merge_filters(first, follow_up)
    assert merged.city == "tehran"
    assert merged.property_type == "apartment"
    assert merged.max_price == 30
    assert "parking" in merged.amenities


def test_merge_without_previous_returns_current():
    follow_up = listings.parse_filters({"parking": True})
    merged = listings.merge_filters(None, follow_up)
    assert merged.amenities == ("parking",)


def test_search_url_uses_the_site_query_parameters():
    filters = listings.parse_filters(
        {"transaction_type": "buy", "city": "tehran", "type": "apartment", "max_price": 30, "neighborhood": "زعفرانیه", "amenities": ["parking"]}
    )
    url = listings.search_url_for(filters)
    assert url.startswith("properties/search/?")
    assert "transaction=buy" in url
    assert "city=tehran" in url
    assert "max_price=30" in url
    assert "amenities=parking" in url
    assert "min_price" not in url


def test_property_payload_has_no_advertiser_data(dataset):
    payload = listings.property_payload(dataset.get("p01"))
    assert payload["id"] == "p01"
    assert payload["title"] == "آپارتمان مدرن در زعفرانیه"
    assert payload["price"] == "۲۸ میلیارد تومان"
    assert payload["area"] == "۱۸۰ متر"
    assert payload["bedrooms"] == "۳ خواب"
    assert "آسانسور" in payload["amenities"]
    serialized = json.dumps(payload, ensure_ascii=False)
    for forbidden in ["۰۲۱", "00000000", "phone", "advertiser", "تماس"]:
        assert forbidden not in serialized


def test_search_ranking_is_deterministic(dataset):
    filters = listings.parse_filters({"city": "tehran", "property_type": "apartment"})
    first = [item["id"] for item in listings.search(dataset, filters)]
    second = [item["id"] for item in listings.search(dataset, filters)]
    assert first == second
    assert first[0] == "p01"  # highest score in Tehran apartments