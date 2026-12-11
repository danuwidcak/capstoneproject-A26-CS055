
import os

import requests

API_BASE_URL = os.getenv(
    "PESANKU_API_BASE_URL",
    "http://localhost:3000/api",
).rstrip("/")


def login_admin(email, password):
    """Login admin dan mengambil JWT token."""
    response = requests.post(
        f"{API_BASE_URL}/auth/login",
        json={
            "email": email,
            "password": password
        },
        timeout=10
    )
    response.raise_for_status()
    return response.json()


def api_get(endpoint, token):
    """Mengakses endpoint API yang membutuhkan autentikasi."""
    headers = {
        "Authorization": f"Bearer {token}"
    }

    response = requests.get(
        f"{API_BASE_URL}{endpoint}",
        headers=headers,
        timeout=15
    )
    response.raise_for_status()
    return response.json()


def get_admin_profile(token):
    return api_get("/auth/me", token)


def get_menus():
    response = requests.get(
        f"{API_BASE_URL}/menus",
        timeout=10
    )
    response.raise_for_status()
    return response.json()


def get_orders(token):
    return api_get("/orders", token)



def get_dashboard_summary(token):
    return api_get("/reports/summary", token)


def get_ai_insights(token):
    return api_get("/reports/ai/insights", token)
