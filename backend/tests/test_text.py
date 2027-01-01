"""Unit tests for the Persian text helpers."""

from __future__ import annotations

from app.text import (
    format_number,
    normalize_key,
    normalize_text,
    parse_number,
    scrub_personal_data,
    to_latin_digits,
    to_persian_digits,
)


def test_digit_conversion_round_trip():
    assert to_latin_digits("۱۲۳") == "123"
    assert to_latin_digits("١٢٣") == "123"
    assert to_persian_digits("123") == "۱۲۳"
    assert to_persian_digits("hello 12") == "hello ۱۲"


def test_parse_number_handles_persian_formats():
    assert parse_number("۳۰") == 30
    assert parse_number("۳۰٬۰۰۰٬۰۰۰٬۰۰۰") == 30_000_000_000
    assert parse_number("۲٫۵") == 2.5
    assert parse_number("30 میلیارد") == 30
    assert parse_number("abc") is None
    assert parse_number(None) is None
    assert parse_number("") is None


def test_format_number_persian():
    assert format_number(28) == "۲۸"
    assert format_number(2.5) == "۲٫۵"
    assert format_number(30.0) == "۳۰"


def test_normalize_text_matches_search_js():
    assert normalize_text("سعادت\u200cآباد") == "سعادت آباد"
    assert normalize_text("كاشاني  يافت") == "کاشانی یافت"
    assert normalize_key("تهران، زعفرانیه") == "تهران زعفرانیه"


def test_scrub_personal_data_removes_phone_like_values():
    assert scrub_personal_data("شمارم ۰۹۱۲۳۴۵۶۷۸۹ است") == "شمارم [شماره حذف شد] است"
    assert scrub_personal_data("09123456789") == "[شماره حذف شد]"
    assert scrub_personal_data("ایمیل من a@b.com است") == "ایمیل من [ایمیل حذف شد] است"
    assert scrub_personal_data("کد تأیید ۴۸۲۹۱۰") == "کد تأیید [عدد حذف شد]"
    assert scrub_personal_data("آپارتمان ۲ خوابه در تهران") == "آپارتمان ۲ خوابه در تهران"