from app.modules.placement.question_catalog_service import PlacementQuestionCatalogService


def test_learner_serializer_excludes_answer_key_and_editorial():
    class Q:
        id=1; title="Two sum"; description="Find a pair"; difficulty="easy"
        question_type="mcq"; question_kind="mcq"; company="General"; role="SDE"
        topic="DSA"; subtopic="arrays"; assessment_round="screen"; options=[{"key":"A","text":"1"}]
        skill_category="Problem Solving"; topic_tags=["arrays"]; is_active=True
        correct_option="A"; explanation="secret"; hidden_test_cases=[{"input":"x"}]
    payload=PlacementQuestionCatalogService.serialize_learner_question(Q())
    assert "correct_option" not in payload
    assert "explanation" not in payload
    assert "hidden_test_cases" not in payload


def test_full_serializer_remains_available_for_admin():
    class Q:
        id=1; title="Two sum"; description="Find a pair"; difficulty="easy"
        question_type="mcq"; question_kind="mcq"; company="General"; role="SDE"
        topic="DSA"; subtopic="arrays"; assessment_round="screen"; options=[]
        source_url=""; source_classification="ai-generated"; license=""; verification_status="approved"
        approval_status="approved"; lifecycle_state="PUBLISHED"; correct_option="A"; buggy_code=""
        fixed_code_reference=""; explanation="secret"; skill_category=""; topic_tags=[]
        is_ai_generated=False; is_validated=True; is_active=True; duplicate_of_id=None
        failure_reasons=[]; canonical_hash="hash"; original_publish_date=None
    payload=PlacementQuestionCatalogService.serialize_question(Q())
    assert payload["correct_option"] == "A"
    assert payload["explanation"] == "secret"
