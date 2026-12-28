from datetime import datetime, timedelta, timezone
from types import SimpleNamespace as Row
from unittest import TestCase
from unittest.mock import Mock

from app.placement_rules import (
    can_enroll, valid_cohort, coding_marks, valid_cases,
    has_contact_consent, interview_started,
)


class PlacementRules(TestCase):
    student = Row(role="student", account_type="STUDENT", is_superuser=False)
    question = Row(marks=10, test_cases_json=[
        {"input": "2", "output": "4"}, {"input": "5", "output": "10"},
    ])

    def test_enrollment(self):
        self.assertTrue(can_enroll(self.student, 2, None))
        self.assertTrue(can_enroll(self.student, 2, Row(college_id=2)))
        self.assertFalse(can_enroll(self.student, 2, Row(college_id=1)))
        self.assertFalse(can_enroll(Row(account_type="COMPANY"), 2, None))

    def test_department_and_batch(self):
        department = Row(college_id=1)
        batch = Row(college_id=1, department_id=3)
        self.assertTrue(valid_cohort(1, 3, 4, department, batch))
        self.assertFalse(valid_cohort(2, 3, 4, department, batch))
        self.assertFalse(valid_cohort(1, 2, 4, department, batch))
        self.assertFalse(valid_cohort(1, 3, 4, department, None))
        self.assertFalse(valid_cohort(1, 3, None, None, None))

    def test_long_answer_does_not_earn_marks(self):
        judge = Mock(return_value=Row(verdict="Wrong Answer"))
        self.assertEqual(coding_marks(self.question, "# padding" * 100, judge), 0)

    def test_all_checks_required(self):
        judge = Mock(return_value=Row(verdict="Accepted", passed_tests=1, total_tests=1))
        self.assertEqual(coding_marks(self.question, "pass", judge), 0)
        judge.return_value = Row(verdict="Accepted", passed_tests=2, total_tests=2)
        self.assertEqual(coding_marks(self.question, "print(2*int(input()))", judge), 10)
        self.assertEqual(judge.call_args.kwargs["testcases"], self.question.test_cases_json)

    def test_no_grade_for_missing_cases_or_outage(self):
        for cases in [[], [{}], [{"input":"", "output":""}], None]:
            self.assertFalse(valid_cases(cases))
        with self.assertRaises(ValueError):
            coding_marks(Row(test_cases_json=[]), "print(1)", Mock())
        with self.assertRaises(RuntimeError):
            coding_marks(self.question, "pass", Mock(side_effect=RuntimeError("offline")))

    def test_timezone(self):
        now = datetime.now(timezone.utc)
        self.assertTrue(interview_started(now.replace(tzinfo=None), now))
        self.assertFalse(interview_started(now + timedelta(seconds=5), now))

    def test_consent(self):
        application = Row(consent_to_recruiters=True)
        self.assertFalse(has_contact_consent(application, None))
        self.assertFalse(has_contact_consent(application, Row(share_contact_info=False)))
        self.assertTrue(has_contact_consent(application, Row(share_contact_info=True)))
        application.consent_to_recruiters = False
        self.assertFalse(has_contact_consent(application, Row(share_contact_info=True)))

    def test_real_judge_compares_all_hidden_outputs(self):
        from unittest.mock import patch
        from app.modules.compiler.executor.result import ExecutionResult
        from app.modules.compiler.judge import execution_manager, judge_engine

        with patch.object(execution_manager, "execute") as run:
            run.side_effect = [ExecutionResult(True, "4\n"), ExecutionResult(True, "10\n")]
            self.assertEqual(coding_marks(self.question, "print(2*int(input()))", judge_engine.judge), 10)
            self.assertEqual([call.kwargs["stdin"] for call in run.call_args_list], ["2", "5"])
            run.side_effect = [ExecutionResult(True, "4"), ExecutionResult(True, "4")]
            self.assertEqual(coding_marks(self.question, "print(4)", judge_engine.judge), 0)
            run.side_effect = [ExecutionResult(False, timed_out=True)]
            self.assertEqual(coding_marks(self.question, "pass", judge_engine.judge), 0)
