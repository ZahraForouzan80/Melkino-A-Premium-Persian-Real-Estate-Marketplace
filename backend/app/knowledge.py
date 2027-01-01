"""Knowledge base loading + a tiny retrieval layer.

``knowledge/melkino_knowledge.md`` is plain Markdown with ``## `` sections. The
file is parsed once at start-up and split into sections; each request retrieves
the sections that best match the conversation so the system prompt stays small
and the facts always come from the file (never from the model's memory).
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

from .text import normalize_key

STOPWORDS = {
    "و", "در", "به", "از", "که", "را", "با", "این", "آن", "برای", "تا", "یا", "در", "می", "شود", "شما", "من",
    "تو", "او", "ما", "ها", "های", "است", "هست", "بود", "چه", "چطور", "چگونه", "چرا", "کجا", "کی", "چند",
    "یه", "یک", "رو", "بر", "هم", "دیگه", "کن", "کنم", "کنید", "بشه", "میشه", "نمیشه", "tr", "the", "a",
    "of", "and", "to", "in", "is", "for", "on", "with", "how", "what", "where", "do", "i", "my", "me",
}


@dataclass(frozen=True)
class Section:
    title: str
    body: str

    def as_prompt(self) -> str:
        return f"### {self.title}\n{self.body.strip()}"


class KnowledgeBase:
    def __init__(self, sections: list[Section], source: str) -> None:
        self.sections = sections
        self.source = source

    @classmethod
    def from_file(cls, path: Path | str) -> "KnowledgeBase":
        path = Path(path)
        if not path.exists():
            raise FileNotFoundError(f"knowledge base not found: {path}")
        text = path.read_text(encoding="utf-8")
        sections: list[Section] = []
        current_title = "معرفی"
        buffer: list[str] = []
        for line in text.splitlines():
            if line.startswith("## "):
                body = "\n".join(buffer).strip()
                if body:
                    sections.append(Section(current_title, body))
                current_title = line[3:].strip()
                buffer = []
            elif line.strip() == "---":
                continue
            else:
                buffer.append(line)
        body = "\n".join(buffer).strip()
        if body:
            sections.append(Section(current_title, body))
        if not sections:
            raise ValueError(f"knowledge base has no sections: {path}")
        return cls(sections, str(path))

    def _tokens(self, text: str) -> list[str]:
        normalized = normalize_key(text)
        tokens = []
        for token in re.split(r"\s+", normalized):
            token = token.strip()
            if len(token) < 2 or token in STOPWORDS:
                continue
            tokens.append(token)
        return tokens

    def retrieve(self, query: str, *, k: int = 3) -> list[Section]:
        query_tokens = self._tokens(query)
        if not query_tokens:
            return self.sections[:1]
        scored: list[tuple[float, int, Section]] = []
        for index, section in enumerate(self.sections):
            title_tokens = set(self._tokens(section.title))
            body_tokens = set(self._tokens(section.body))
            score = 0.0
            for token in query_tokens:
                if token in title_tokens:
                    score += 3.0
                elif token in body_tokens:
                    score += 1.0
            scored.append((score, index, section))
        scored.sort(key=lambda item: (-item[0], item[1]))
        best = scored[0][0]
        if best <= 0:
            return self.sections[:1]
        picked = [section for score, _index, section in scored[:k] if score >= max(1.0, best * 0.25)]
        return picked or [scored[0][2]]

    def context(self, query: str, *, k: int = 3) -> str:
        sections = self.retrieve(query, k=k)
        return "\n\n".join(section.as_prompt() for section in sections)