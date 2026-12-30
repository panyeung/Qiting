"""Exercise patrol stage validation without contacting GitHub."""
import json
import os
from pathlib import Path
import re
import runpy
import unittest
from unittest.mock import patch

OPS = Path(__file__).resolve().parent


class PatrolTriageTest(unittest.TestCase):
    def triage(self, rows):
        env = {
            "GITHUB_REPOSITORY": "example/qiting",
            "GITHUB_RUN_ID": "123",
            "PATROL_RESULTS": json.dumps(rows),
        }
        with patch.dict(os.environ, env):
            runpy.run_path(str(OPS / "triage.py"))

    @patch("subprocess.check_output", return_value="[]")
    def test_full_patrol_reaches_online_result(self, gh):
        script = (OPS / "qa.sh").read_text()
        stages = re.findall(r"(?:^|; then)\s*run\s+([\w-]+)\s", script, re.MULTILINE)
        self.assertIn("build", stages)
        self.assertIn("display", stages)
        rows = [{"stage": stage, "status": "pass"} for stage in stages]
        rows.append({"stage": "online", "status": "blocked"})
        self.triage(rows)
        self.assertEqual(gh.call_count, 2)
        search, create = [call.args[0] for call in gh.call_args_list]
        self.assertEqual(search[:3], ["gh", "issue", "list"])
        self.assertEqual(create[:3], ["gh", "issue", "create"])
        self.assertIn("[QA incident] online: blocked", create)
        self.assertIn("qa:triage", create)

    @patch("subprocess.check_output")
    def test_existing_incident_is_reused(self, gh):
        gh.return_value = json.dumps(
            [{"number": 42, "title": "[QA incident] display: fail"}]
        )
        self.triage([{"stage": "display", "status": "fail"}])
        self.assertEqual(gh.call_count, 2)
        self.assertEqual(gh.call_args.args[0][:4], ["gh", "issue", "comment", "42"])

    @patch("subprocess.check_output", return_value="[]")
    def test_invalid_results_never_reach_github(self, gh):
        for stage, status in [("unknown", "fail"), ("camera", "unknown")]:
            with self.subTest(stage=stage, status=status):
                with self.assertRaises(ValueError):
                    self.triage(
                        [
                            {"stage": "setup", "status": "blocked"},
                            {"stage": stage, "status": status},
                        ]
                    )
                gh.assert_not_called()


if __name__ == "__main__":
    unittest.main()
