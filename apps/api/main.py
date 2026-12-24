import os
from uuid import UUID

import httpx
from fastapi import FastAPI, HTTPException, Request
from access import dashboard, enrollment

app = FastAPI(title="Vakil Setu", docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def private_response(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/health")
async def health():
    return {"status": "ok"}


async def remote(client, method, path, **kwargs):
    try:
        response = await client.request(method, path, **kwargs)
        if response.status_code in (401, 403):
            raise HTTPException(401, "Please sign in again.")
        if response.status_code == 409:
            raise HTTPException(409, "Profile already exists. Reload your workspace.")
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(502, "Account service unavailable.") from exc


@app.api_route("/api/me", methods=["GET", "POST"])
async def me(request: Request):
    token = request.headers.get("authorization", "")
    if not token.startswith("Bearer ") or len(token.split()) != 2:
        raise HTTPException(401, "Sign in required.")
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
    if not url.startswith("https://") or not key.startswith("sb_publishable_"):
        raise HTTPException(503, "Configure Supabase on the API server.")
    async with httpx.AsyncClient(base_url=url, headers={"apikey": key, "Authorization": token},
                                 timeout=10, follow_redirects=False) as client:
        identity = await remote(client, "GET", "/auth/v1/user")
        try:
            uid = str(UUID(identity["id"]))
        except (TypeError, ValueError, KeyError) as exc:
            raise HTTPException(401, "Invalid identity.") from exc
        path = "/rest/v1/v1_profiles"
        if request.method == "POST":
            try:
                payload = enrollment(await request.json(), uid)
            except (ValueError, TypeError) as exc:
                raise HTTPException(422, "Check your name and account type.") from exc
            await remote(client, "POST", path, json=payload, headers={"Prefer": "return=representation"})
        rows = await remote(client, "GET", path, params={
            "user_id": "eq." + uid, "select": "display_name,kind,status"
        })
        profile = rows[0] if rows else None
        return {"profile": profile, "dashboard": dashboard(profile)}
