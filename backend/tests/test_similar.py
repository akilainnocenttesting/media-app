"""A headline that nearly repeats a story of the last 30 days is shown to the editor (final step, admin SEO)."""

from datetime import timedelta

import pytest
from django.utils import timezone

from newsplatform.content import tasks
from newsplatform.content.models import Publication
from newsplatform.content.similar import similar
from tests import factories as f

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _quiet(monkeypatch):
    monkeypatch.setattr(tasks.announce, "delay", lambda tags, pages: None)


@pytest.fixture
def cat(db):
    return f.category("habari")


@pytest.fixture
def desk(admin_api):
    return admin_api("editor_in_chief")


def _published(actor, cat, headline):
    return f.go(actor, f.post(actor, cat, headline=headline), "publish")


@pytest.mark.parametrize(
    ("written", "found"),
    [
        ("Rais azindua mradi wa maji Dodoma", True),  # the same
        ("Rais azindua mradi mpya wa maji Dodoma", True),  # one word added
        ("Rais azindua mradi wa maji mjini Dodoma", True),
        ("rais azindua mradi wa maji dodoma!", True),  # case and punctuation
        ("Mvua kubwa yasababisha mafuriko Dar es Salaam", False),  # another story
        ("Waziri wa maji atembelea Dodoma", False),  # one subject, another headline
    ],
)
def test_a_near_twin_is_found_and_another_story_is_not(desk, cat, written, found):
    actor, _ = desk
    _published(actor, cat, "Rais azindua mradi wa maji Dodoma")
    draft = f.post(actor, cat, headline=written)
    assert bool(similar(draft, "sw", written)) is found


def test_only_the_last_30_days_this_language_and_never_itself(desk, cat):
    actor, _ = desk
    old = _published(actor, cat, "Rais azindua mradi wa maji Dodoma")
    Publication.objects.filter(post=old).update(published_at=timezone.now() - timedelta(days=31))
    recent = _published(actor, cat, "Rais azindua mradi wa maji Dodoma leo")
    draft = f.post(actor, cat, headline="Rais azindua mradi wa maji Dodoma")
    assert [r["post_id"] for r in similar(draft, "sw", "Rais azindua mradi wa maji Dodoma")] == [recent.pk]
    assert similar(draft, "en", "Rais azindua mradi wa maji Dodoma") == []
    assert similar(recent, "sw", "Rais azindua mradi wa maji Dodoma leo") == []


def test_an_address_alone_is_compared(desk, cat):
    actor, _ = desk
    _published(actor, cat, "Rais azindua mradi wa maji Dodoma")
    draft = f.post(actor, cat, headline="Kichwa kingine kabisa cha habari")
    found = similar(draft, "sw", "Kichwa kingine kabisa cha habari", "rais-azindua-mradi-wa-maji-dodoma")
    assert [r["slug"] for r in found] == ["rais-azindua-mradi-wa-maji-dodoma"]


def test_the_editor_asks_through_the_api(desk, cat):
    actor, api = desk
    twin = _published(actor, cat, "Rais azindua mradi wa maji Dodoma")
    draft = f.post(actor, cat, headline="Rais azindua mradi mpya wa maji Dodoma")
    res = api.get(f"posts/{draft.pk}/similar?locale=sw&headline=Rais+azindua+mradi+mpya+wa+maji+Dodoma")
    assert res.status_code == 200, res.content
    [row] = res.json()["results"]
    assert (row["post_id"], row["path"]) == (str(twin.pk), "/habari/rais-azindua-mradi-wa-maji-dodoma")
    assert 0.55 <= row["score"] <= 1
    assert api.get(f"posts/{draft.pk}/similar?locale=xx&headline=abc").status_code == 400
