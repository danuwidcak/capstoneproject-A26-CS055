
from api_client import (
    login_admin,
    get_admin_profile,
    get_menus,
    get_orders,
    get_dashboard_summary,
    get_ai_insights
)

EMAIL = "pemilik@maknyus.id"

# Masukkan password admin sesuai SEED_OWNER_PASSWORD
PASSWORD = input("Password admin: ")

try:
    print("\n=== LOGIN ADMIN ===")
    login_data = login_admin(EMAIL, PASSWORD)

    token = login_data["token"]
    print("Login berhasil!")

    print("\n=== ADMIN PROFILE ===")
    print(get_admin_profile(token))

    print("\n=== MENU DATA ===")
    menus = get_menus()
    print("Total menu:", len(menus))

    print("\n=== ORDER DATA ===")
    orders = get_orders(token)
    print("Total pesanan:", len(orders))

    print("\n=== DASHBOARD SUMMARY ===")
    print(get_dashboard_summary(token))

    print("\n=== AI INSIGHTS ===")
    print(get_ai_insights(token))

    print("\nSemua endpoint berhasil diuji!")

except Exception as error:
    print("\nAPI ERROR:", error)
