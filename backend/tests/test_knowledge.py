"""Knowledge base tests — the assistant may only state facts from this file."""

from __future__ import annotations

from app.knowledge import KnowledgeBase


def test_all_required_topics_have_a_section(knowledge):
    titles = " | ".join(section.title for section in knowledge.sections)
    for needle in [
        "What MELKINO is",
        "Website pages and navigation",
        "Property categories and transaction types",
        "How to search for properties",
        "How to view a property and contact the advertiser",
        "How to submit a listing",
        "How to register, log in and reset a password",
        "Favourites, sharing and reporting",
        "AI assistant",
        "Current limitations",
        "Cities, price units and common Persian terms",
    ]:
        assert needle in titles, needle


def test_knowledge_states_the_demo_limits(knowledge):
    body = "\n".join(section.body for section in knowledge.sections)
    assert "no server" in body.lower() or "No backend" in body
    assert "۰۲۱-۰۰۰۰۰۰۰۰" in body  # sample phone number, labelled as sample
    assert "آزمایشی" in body  # demo submission copy


def test_retrieval_finds_the_listing_guide(knowledge):
    sections = knowledge.retrieve("چطور آگهی ثبت کنم؟", k=3)
    titles = [section.title for section in sections]
    assert any("submit a listing" in title for title in titles), titles


def test_retrieval_finds_the_search_guide(knowledge):
    sections = knowledge.retrieve("چطور ملک بگردم و فیلتر بذارم؟", k=3)
    titles = [section.title for section in sections]
    assert any("search for properties" in title for title in titles), titles


def test_retrieval_returns_context_text(knowledge):
    context = knowledge.context("ملکینو چیه؟", k=2)
    assert "MELKINO" in context or "ملکینو" in context
    assert "###" in context


def test_knowledge_file_is_loaded_from_disk(knowledge):
    assert knowledge.source.endswith("knowledge/melkino_knowledge.md")
    assert len(knowledge.sections) >= 10
