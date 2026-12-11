import unittest
from unittest.mock import Mock, patch

import api_client


class ApiClientReportTests(unittest.TestCase):
    def setUp(self):
        self.response = Mock()
        self.response.json.return_value = {"ok": True}

    @patch("api_client.requests.get")
    def test_dashboard_summary_uses_backend_report_route(self, get):
        get.return_value = self.response

        result = api_client.get_dashboard_summary("test-token")

        self.assertEqual(result, {"ok": True})
        get.assert_called_once_with(
            f"{api_client.API_BASE_URL}/reports/summary",
            headers={"Authorization": "Bearer test-token"},
            timeout=15,
        )
        self.response.raise_for_status.assert_called_once()

    @patch("api_client.requests.get")
    def test_ai_insights_uses_backend_report_route(self, get):
        get.return_value = self.response

        result = api_client.get_ai_insights("test-token")

        self.assertEqual(result, {"ok": True})
        get.assert_called_once_with(
            f"{api_client.API_BASE_URL}/reports/ai/insights",
            headers={"Authorization": "Bearer test-token"},
            timeout=15,
        )
        self.response.raise_for_status.assert_called_once()


if __name__ == "__main__":
    unittest.main()
