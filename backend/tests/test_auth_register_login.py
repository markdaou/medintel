import pytest

pytestmark = pytest.mark.usefixtures("_truncate_tables", "_force_lightweight_ai")


@pytest.mark.asyncio
async def test_register_then_login(client):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "role": "patient",
            "full_name": "Test Patient",
            "email": "patient1@test.local",
            "password": "Demo123!",
        },
    )
    assert reg.status_code == 201, reg.text

    login = await client.post(
        "/api/v1/auth/login",
        json={"role": "patient", "email": "patient1@test.local", "password": "Demo123!"},
    )
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]

    me = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200, me.text
    assert me.json()["email"] == "patient1@test.local"

