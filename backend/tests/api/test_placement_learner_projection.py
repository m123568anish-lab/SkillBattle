from types import SimpleNamespace

from app.modules.placement.question_catalog_service import (
    PlacementQuestionCatalogService,
)


def _question():
    return SimpleNamespace(
        id=7,
        title="Cache miss ratio",
        description="A service has an eight percent cache miss rate.",
        difficulty="medium",
        question_type="mcq",
        question_kind="mcq",
        company="General",
        role="Software Engineer",
        topic="System Design",
        subtopic="Caching",
        assessment_round="Foundation",
        skill_category="System Design",
        topic_tags=["cache"],
        company_tags=[],
        constraints="",
        examples=[],
        estimated_time_minutes=5,
        options=[{"key": "A", "text": "160"}],
        correct_option="A",
        explanation="2000 * 0.08 = 160",
        hidden_test_cases=[{"input": "secret"}],
        buggy_code="print('bug')",
        fixed_code_reference="private-solution",
        source_url="https://example.invalid/private",
        canonical_hash="secret-hash",
        failure_reasons=["internal"],
        is_validated=True,
        is_active=True,
    )


def test_learner_projection_excludes_answer_and_moderation_fields():
    payload = PlacementQuestionCatalogService.serialize_learner_question(_question())

    assert payload["title"] == "Cache miss ratio"
    assert payload["constraints"] == ""
    for forbidden in (
        "options", "correct_option", "explanation", "hidden_test_cases",
        "buggy_code", "fixed_code_reference", "source_url", "canonical_hash",
        "failure_reasons", "is_validated", "is_active",
    ):
        assert forbidden not in payload

