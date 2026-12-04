"""Exercise the local presentation APIs in a temporary SQLite database."""
import os
import secrets
from tempfile import TemporaryDirectory
from pathlib import Path


def run_demo():
    from fastapi.testclient import TestClient

    with TemporaryDirectory() as folder:
        os.environ.update(DATABASE_URL=f"sqlite+aiosqlite:///{Path(folder) / 'demo.db'}",
                          UPLOAD_DIR=folder, ENVIRONMENT="test")
        from app.main import app
        with TestClient(app) as client:
            client.get("/api/ready").raise_for_status()
            print("Database ready")
            credentials = {"email": "demo@example.org", "password": secrets.token_urlsafe(32)}
            client.post("/api/auth/register", json={**credentials, "full_name": "Demo Farmer"}).raise_for_status()
            login = client.post("/api/auth/login", json=credentials)
            login.raise_for_status()
            client.headers.update(Authorization="Bearer " + login.json()["access_token"])
            for question in ["Which airtight bags can I use to store grain after harvest?",
                             "My dragon fruit flowers open at night. How can I hand-pollinate them?"]:
                reply = client.post("/api/assistant/query", json={"question": question})
                reply.raise_for_status()
                print(question, reply.json()["answer"], reply.json()["sources"], sep="\n")
            case = client.post("/api/farmer/expert-requests", json={
                "crop_name": "Dragon fruit", "category": "Pollination",
                "question": "How can I record flower opening times for a specialist?"})
            case.raise_for_status()
            print("Consultation saved:", case.json()["id"], case.json()["status"])
            result = client.post("/api/farm/pest-control", json={"crop": "rice", "symptoms": "Healthy leaves, no damage"})
            result.raise_for_status()
            print("Healthy plant:", result.json()["status"])


if __name__ == "__main__":
    run_demo()
