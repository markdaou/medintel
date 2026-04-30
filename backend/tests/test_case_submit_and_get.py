import pytest

pytestmark = pytest.mark.usefixtures("_truncate_tables", "_force_lightweight_ai")


async def _register_and_login_patient(client, email: str):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "role": "patient",
            "full_name": "Test Patient",
            "email": email,
            "password": "Demo123!",
        },
    )
    assert reg.status_code == 201, reg.text

    login = await client.post(
        "/api/v1/auth/login",
        json={"role": "patient", "email": email, "password": "Demo123!"},
    )
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]
    return token


@pytest.mark.asyncio
async def test_submit_case_list_and_detail(client):
    token = await _register_and_login_patient(client, "patient2@test.local")
    headers = {"Authorization": f"Bearer {token}"}

    submit = await client.post(
        "/api/v1/cases/submit",
        headers=headers,
        json={
            "chief_complaint": "Sore throat and mild fever",
            "symptom_keywords": ["Sore throat", "Fever"],
            "symptom_free_text": "Started yesterday; no breathing difficulty.",
            "severity": 4,
            "duration_days": 1,
            "progression": "stable",
            "lifestyle_factors": ["None"],
            "existing_conditions_mentioned": [],
            "timeline_events": [],
            "has_attachments": False,
            "age_range": "18-29",
            "sex": "other",
        },
    )
    assert submit.status_code == 201, submit.text
    case_id = submit.json()["id"]

    lst = await client.get("/api/v1/cases/patient", headers=headers)
    assert lst.status_code == 200, lst.text
    ids = [c["id"] for c in lst.json()]
    assert case_id in ids

    detail = await client.get(f"/api/v1/cases/{case_id}", headers=headers)
    assert detail.status_code == 200, detail.text
    body = detail.json()
    assert body["id"] == case_id
    assert "similar_cases" in body
    assert body.get("urgency") in ("LOW", "MEDIUM", "HIGH", "EMERGENCY")
    hy = body.get("hypotheses") or []
    assert len(hy) >= 1
    assert "name" in hy[0]
    for sc in body.get("similar_cases") or []:
        assert "summary_line" in sc
        assert "similarity_note" in sc

