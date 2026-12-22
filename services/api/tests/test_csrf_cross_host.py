"""CSRF must work when the website and the API are on different hosts.

On Vercel/Netlify the browser cannot read the API's `spilton_csrf` cookie, so the
client stores the token returned by the sign-in response and sends that instead.
"""

import pytest

pytestmark = pytest.mark.anyio

PASSWORD = "crosshost123"


async def _signed_in(client):
    created = await client.post(
        "/api/v1/auth/register",
        json={
            "name": "Cross Host",
            "email": "crosshost@example.com",
            "phone": "9800077700",
            "password": PASSWORD,
        },
    )
    assert created.status_code in (200, 201)
    return created.json()["csrf_token"]


async def test_derived_csrf_token_works_without_the_cookie(client):
    token = await _signed_in(client)

    # Same host: the browser reads the cookie and echoes it in the header.
    assert (await client.get("/api/v1/auth/me")).status_code == 200

    # Different host: drop the cookie, keep only the token from the JSON body.
    client.cookies.delete("spilton_csrf")
    accepted = await client.patch(
        "/api/v1/auth/me",
        headers={"X-CSRF-Token": token},
        json={
            "name": "Cross Host Two",
            "email": "crosshost@example.com",
            "phone": "9800077700",
            "current_password": PASSWORD,
        },
    )
    assert accepted.status_code == 200
    assert accepted.json()["name"] == "Cross Host Two"


async def test_unsafe_requests_still_need_a_valid_token(client):
    await _signed_in(client)
    client.cookies.delete("spilton_csrf")

    missing = await client.patch("/api/v1/auth/me", json={"name": "No Token"})
    assert missing.status_code == 403
    assert missing.json()["error"]["code"] == "CSRF_VALIDATION_FAILED"

    wrong = await client.patch(
        "/api/v1/auth/me", headers={"X-CSRF-Token": "not-a-real-token"}, json={"name": "Nope"}
    )
    assert wrong.status_code == 403
