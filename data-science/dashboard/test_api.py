
import requests
import getpass
import json

# ==========================================
# PESANKU API CONFIGURATION
# ==========================================

API_BASE_URL = "http://localhost:3000/api"
TIMEOUT = 10


# ==========================================
# HELPER FUNCTION
# ==========================================

def print_section(title):
    print("\n" + "=" * 50)
    print(title)
    print("=" * 50)


def print_json(data):
    print(json.dumps(data, indent=4, ensure_ascii=False))


# ==========================================
# MAIN API TEST
# ==========================================

def main():

    print_section("PESANKU API CONNECTION TEST")

    try:
        # ----------------------------------
        # 1. TEST BACKEND HEALTH
        # ----------------------------------

        print("\n[1] Testing backend connection...")

        health_response = requests.get(
            f"{API_BASE_URL}/health",
            timeout=TIMEOUT
        )

        health_response.raise_for_status()
        health_data = health_response.json()

        print("Backend connection: SUCCESS")
        print("Response:", health_data)

        # ----------------------------------
        # 2. ADMIN LOGIN
        # ----------------------------------

        print_section("ADMIN LOGIN")

        email = input("Email admin: ")
        password = getpass.getpass("Password admin: ")

        login_response = requests.post(
            f"{API_BASE_URL}/auth/login",
            json={
                "email": email,
                "password": password
            },
            timeout=TIMEOUT
        )

        login_response.raise_for_status()
        login_data = login_response.json()

        token = login_data["token"]

        print("\nLogin: SUCCESS")
        print("Admin information:")
        print_json(login_data.get("user", {}))

        # ----------------------------------
        # AUTHORIZATION HEADER
        # ----------------------------------

        headers = {
            "Authorization": f"Bearer {token}"
        }

        # ----------------------------------
        # 3. TEST ADMIN SESSION
        # ----------------------------------

        print_section("ADMIN SESSION TEST")

        me_response = requests.get(
            f"{API_BASE_URL}/auth/me",
            headers=headers,
            timeout=TIMEOUT
        )

        me_response.raise_for_status()

        print("Admin session: SUCCESS")
        print_json(me_response.json())

        # ----------------------------------
        # 4. GET MENU DATA
        # ----------------------------------

        print_section("MENU DATA TEST")

        menu_response = requests.get(
            f"{API_BASE_URL}/menus",
            timeout=TIMEOUT
        )

        menu_response.raise_for_status()
        menu_data = menu_response.json()

        print("Menu API: SUCCESS")
        print("Total menus:", len(menu_data))

        if menu_data:
            print("\nMenu list:")

            for index, menu in enumerate(menu_data, start=1):
                print(f"\nMenu {index}:")
                print_json(menu)
        else:
            print("Belum ada data menu.")

        # ----------------------------------
        # 5. GET ORDER DATA
        # ----------------------------------

        print_section("ORDER DATA TEST")

        order_response = requests.get(
            f"{API_BASE_URL}/orders",
            headers=headers,
            timeout=TIMEOUT
        )

        order_response.raise_for_status()
        order_data = order_response.json()

        print("Order API: SUCCESS")
        print("Total orders:", len(order_data))

        if order_data:
            print("\nContoh struktur pesanan:")
            print_json(order_data[0])
        else:
            print("Belum ada transaksi pada database lokal.")

        # ----------------------------------
        # 6. TEST SUMMARY
        # ----------------------------------

        print_section("TEST SUMMARY")

        print("Backend connection : SUCCESS")
        print("Admin login        : SUCCESS")
        print("Admin session      : SUCCESS")
        print("Menu API           : SUCCESS")
        print("Order API          : SUCCESS")

        print("\nSemua pengujian API berhasil!")

    except requests.exceptions.HTTPError as error:

        print("\nHTTP ERROR:", error)

        if error.response is not None:
            print("Response:", error.response.text)

    except requests.exceptions.ConnectionError as error:

        print("\nCONNECTION ERROR:", error)
        print("Pastikan backend PesanKu sedang berjalan.")

    except requests.exceptions.Timeout:

        print("\nTIMEOUT ERROR: API tidak merespons.")

    except (KeyError, ValueError) as error:

        print("\nDATA ERROR:", error)
        print("Periksa struktur response dari backend.")

    except requests.exceptions.RequestException as error:

        print("\nAPI ERROR:", error)


# ==========================================
# RUN PROGRAM
# ==========================================

if __name__ == "__main__":
    main()
