import unittest
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


class ApiTest(unittest.TestCase):
    def test_anonymous(self):
        self.assertEqual(client.get("/api/health").json()["status"], "ok")
        self.assertEqual(client.get("/api/me").status_code, 401)

    @patch.dict("os.environ", SUPABASE_URL="https://example.invalid", SUPABASE_PUBLISHABLE_KEY="sb_publishable_test")
    @patch("main.remote", new_callable=AsyncMock)
    def test_profile(self, remote):
        uid = "00000000-0000-4000-8000-000000000001"
        remote.side_effect = [{"id":uid}, [], [{"display_name":"Me", "kind":"firm", "status":"pending"}]]
        response = client.post("/api/me", headers={"Authorization":"Bearer test"},
                               json={"display_name":"Me","kind":"firm"})
        self.assertEqual(response.json()["dashboard"], "pending")
        self.assertEqual(remote.await_args_list[1].kwargs["json"]["user_id"], uid)
        self.assertEqual(response.headers["cache-control"], "no-store")

    @patch.dict("os.environ", SUPABASE_URL="https://example.invalid", SUPABASE_PUBLISHABLE_KEY="sb_publishable_test")
    @patch("main.remote", new_callable=AsyncMock)
    def test_invalid_identity_stops_before_database(self, remote):
        remote.return_value = {"id": "invalid"}
        result = client.get("/api/me", headers={"Authorization": "Bearer test"})
        self.assertEqual(result.status_code, 401)
        remote.assert_awaited_once()

    @patch.dict("os.environ", SUPABASE_URL="https://example.invalid", SUPABASE_PUBLISHABLE_KEY="sb_publishable_test")
    @patch("main.remote", new_callable=AsyncMock)
    def test_admin_request_stops_before_insert(self, remote):
        remote.return_value = {"id": "00000000-0000-4000-8000-000000000001"}
        result = client.post("/api/me", headers={"Authorization": "Bearer test"},
                             json={"display_name": "Me", "kind": "admin"})
        self.assertEqual(result.status_code, 422)
        remote.assert_awaited_once()
