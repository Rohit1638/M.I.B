import json
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
import main


REPORT = dict(business_type_display="Salon", location="Chennai", total_competitors=0,
              pricing_analysis=dict(median_price=500),
              business_viability=dict(label="Good", viability_score=78))


@patch.dict(main._report_cache, {"test": REPORT}, clear=True)
@patch.dict(os.environ, dict(SMTP_USER="test@example.com", SMTP_PASS="dummy",
                             TWILIO_SID="ACtest", TWILIO_TOKEN="dummy",
                             TWILIO_WHATSAPP_FROM="whatsapp:+14155238886"), clear=True)
class SharingTests(unittest.TestCase):
    client = TestClient(main.app)

    def email(self, address="user@example.com"):
        return self.client.post("/api/send-email", json=dict(report_id="test", recipient_email=address))

    def whatsapp(self, phone="98765 43210"):
        return self.client.post("/api/send-whatsapp", json=dict(report_id="test", phone_number=phone))

    @patch("sharing.smtplib.SMTP_SSL")
    def test_email(self, smtp):
        self.assertEqual(self.email().status_code, 200)
        send = smtp.return_value.__enter__.return_value.send_message
        message = send.call_args.args[0]
        self.assertEqual(message["To"], "user@example.com")
        self.assertEqual(json.loads(next(message.iter_attachments()).get_content()), REPORT)
        send.side_effect = OSError("private provider error")
        self.assertEqual(self.email().status_code, 502)

    @patch("sharing.httpx.post")
    def test_whatsapp(self, post):
        post.return_value.json.return_value = {"status": "queued"}
        self.assertEqual(self.whatsapp().status_code, 200)
        data = post.call_args.kwargs["data"]
        self.assertEqual(data["To"], "whatsapp:+919876543210")
        self.assertIn("Chennai", data["Body"])
        post.return_value.json.return_value = {"status": "failed"}
        self.assertEqual(self.whatsapp().status_code, 502)

    def test_validation(self):
        self.assertEqual(self.email("bad").status_code, 422)
        self.assertEqual(self.whatsapp("bad").status_code, 422)
        os.environ.clear()
        self.assertEqual(self.email().status_code, 503)
        self.assertEqual(self.whatsapp().status_code, 503)
        main._report_cache.clear()
        self.assertEqual(self.email().status_code, 404)
