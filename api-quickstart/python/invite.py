"""Invite a candidate to a published testee interview and print their invitation link.

    python invite.py jane@example.com "Jane Doe"

Needs Python 3.9+ and `requests`, and an API key with interviews:read, candidates:write and
invitations:write (invitations:read too, to resend an open invitation).
"""
import os
import sys
import uuid
from urllib.parse import urlencode

import requests

API_URL = os.environ.get("TESTEE_API_URL") or "https://api.testee.ai/v1"
API_KEY = os.environ.get("TESTEE_API_KEY")


class ApiError(Exception):
    def __init__(self, res):
        self.status = res.status_code
        try:
            self.body = res.json()
        except ValueError:
            self.body = {}
        self.code = self.body.get("code")
        message = self.body.get("message", res.reason)
        super().__init__(f"{self.status} {message} (X-Request-Id: {res.headers.get('x-request-id')})")


def api(method, path, body=None):
    """One API request. Raises ApiError with the HTTP status and the API's error `code` when it fails."""
    headers = {"Authorization": f"Bearer {API_KEY}"}

    if body is not None:
        # Makes a retry of this POST safe: the API returns the first answer instead of creating twice.
        headers["Idempotency-Key"] = str(uuid.uuid4())
    res = requests.request(method, f"{API_URL}{path}", headers=headers, json=body, timeout=30)

    if not res.ok:
        raise ApiError(res)

    return res.json()


def find_interview():
    """The interview to invite to: TESTEE_INTERVIEW_ID, or the newest published one."""
    interviews = api("GET", "/interviews?limit=100")["data"]

    if not interviews:
        raise SystemExit("No published interviews yet: publish one in the dashboard first.")
    wanted = os.environ.get("TESTEE_INTERVIEW_ID")
    match = [i for i in interviews if i["id"] == wanted] if wanted else interviews[:1]

    if not match:
        raise SystemExit(f"Interview {wanted} isn't among your published interviews.")

    return match[0]


def find_or_create_candidate(email, name):
    """Creates the candidate, or reuses the one your company already has with this email."""
    try:
        candidate = api("POST", "/candidates", {"email": email, "name": name})
        print(f"Created candidate {candidate['id']}")

        return candidate["id"]
    except ApiError as err:
        if err.code != "candidate_exists":
            raise
        print(f"Candidate already exists: {err.body['candidateId']}")

        return err.body["candidateId"]


def invite(candidate_id, interview_id, skip_sign_in):
    """Invites the candidate; when they already have an open invitation to this interview, resends it for a new link.

    skip_sign_in: your own site has already signed the candidate in (the Embed SDK case), so the link alone opens the
    interview, with no code emailed to them.
    """
    body = {"candidateId": candidate_id, "interviewId": interview_id}

    if skip_sign_in:
        body["skipSignIn"] = True
    try:
        return api("POST", "/invitations", body)
    except ApiError as err:
        if err.code != "invitation_active":
            raise
        query = urlencode({"candidateId": candidate_id, "interviewId": interview_id, "limit": 1})
        open_id = api("GET", f"/invitations?{query}")["data"][0]["id"]
        print(f"An invitation is already open ({open_id}): resending it, which replaces the old link.")

        return api("POST", f"/invitations/{open_id}/resend", {})


def main():
    if not API_KEY:
        raise SystemExit("Set TESTEE_API_KEY (see ../.env.example).")

    skip_sign_in = "--skip-sign-in" in sys.argv[1:]
    args = [a for a in sys.argv[1:] if not a.startswith("--")]

    if not args:
        raise SystemExit('Usage: python invite.py <email> ["Full Name"] [--skip-sign-in]')
    email = args[0]
    name = args[1] if len(args) > 1 else email.split("@")[0]

    interview = find_interview()
    print(f"Interview: {interview['title']} ({interview['id']}), {interview['durationMin']} min")
    candidate_id = find_or_create_candidate(email, name)
    created = invite(candidate_id, interview["id"], skip_sign_in)
    invitation = created["invitation"]

    print(f"\nInvitation {invitation['id']} ({invitation['status']}), expires {invitation['expiresAt']}")
    print("The link alone signs the candidate in (no code). It is shown only this once:" if skip_sign_in else "We've emailed the candidate. The link is shown only this once:")
    print(created["link"])


if __name__ == "__main__":
    try:
        main()
    except ApiError as err:
        sys.exit(f"Error: {err}")
