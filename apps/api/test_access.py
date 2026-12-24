import unittest
from access import dashboard, enrollment

UID = "00000000-0000-4000-8000-000000000001"


class AccessTest(unittest.TestCase):
    def test_identity(self):
        data = enrollment({"kind": "client", "display_name": "  Ravi  "}, UID)
        self.assertEqual(data, {"kind": "client", "display_name": "Ravi", "user_id": UID})

    def test_escalation(self):
        for extra in [{"kind": "admin"}, {"kind": []}, {"user_id": UID}, {"status": "active"},
                      {"display_name": " "}, {"display_name": "a\nb"}]:
            with self.assertRaises(ValueError):
                enrollment({"kind": "firm", "display_name": "Firm", **extra}, UID)

    def test_routes(self):
        self.assertEqual(dashboard(None), "onboarding")
        for status in ["pending", "suspended"]:
            self.assertEqual(dashboard({"kind":"admin", "status":status}), status)
        for role in ["admin", "advocate", "firm", "client"]:
            self.assertEqual(dashboard({"kind":role, "status":"active"}), role)
