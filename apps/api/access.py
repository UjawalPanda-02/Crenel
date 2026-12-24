"""No trusted role or account ID is accepted from the browser."""
from uuid import UUID

KINDS = {"client", "advocate", "firm"}


def enrollment(body, user_id):
    if not isinstance(body, dict) or set(body) != {"display_name", "kind"}:
        raise ValueError("Unexpected fields")
    name = body["display_name"]
    kind = body["kind"]
    if not isinstance(name, str) or not 2 <= len(name.strip()) <= 100 or not name.isprintable():
        raise ValueError("Invalid display name")
    if not isinstance(kind, str) or kind not in KINDS:
        raise ValueError("Unknown account type")
    return {"user_id": str(UUID(user_id)), "display_name": name.strip(), "kind": kind}


def dashboard(profile):
    if not profile:
        return "onboarding"
    if profile["status"] == "suspended":
        return "suspended"
    if profile["status"] != "active":
        return "pending"
    return profile["kind"] if profile["kind"] in KINDS | {"admin"} else "suspended"
