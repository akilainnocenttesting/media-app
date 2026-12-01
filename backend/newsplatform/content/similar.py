"""Stories a new headline nearly repeats: the editor is warned before two near-twins sit side by side."""

from datetime import timedelta
from typing import Any

from django.contrib.postgres.search import TrigramSimilarity
from django.db.models import F, Q
from django.db.models.fields.json import KeyTextTransform
from django.db.models.functions import Greatest
from django.utils import timezone

from newsplatform.content.models import Post, Publication
from newsplatform.seo import paths

DAYS = 30
# pg_trgm similarity of the whole strings. A headline with one word added or changed scores 0.6 to 0.8; two
# stories on one subject with different headlines score under 0.4 (tests/test_similar.py holds the examples).
HEADLINE = 0.55
SLUG = 0.6
MOST = 5


def similar(post: Post, locale: str, headline: str, slug: str = "") -> list[dict[str, Any]]:
    """Published stories of the last DAYS whose headline or address nearly matches, closest first."""
    headline = headline.strip()[:300]
    address = paths.slugify(slug or headline, 100)
    if len(headline) < 8 and len(address) < 8:
        return []
    rows = (
        Publication.objects.filter(locale=locale, published_at__gte=timezone.now() - timedelta(days=DAYS))
        .exclude(post=post)
        .annotate(headline=KeyTextTransform("headline", "card"))
        .annotate(
            by_headline=TrigramSimilarity(F("headline"), headline),
            by_slug=TrigramSimilarity(F("slug"), address),
        )
        .annotate(score=Greatest("by_headline", "by_slug"))
        .filter(Q(by_headline__gte=HEADLINE) | Q(by_slug__gte=SLUG))
        .order_by("-score", "-published_at")
        .values("post_id", "headline", "path", "slug", "published_at", "score")[:MOST]
    )
    return [{**r, "score": round(float(r["score"]), 2)} for r in rows]
