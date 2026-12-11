from api_client import (
    login_admin,
    get_admin_profile,
    get_dashboard_summary,
    get_ai_insights,
    get_menus,
    get_orders,
)
import requests

from pathlib import Path
import pandas as pd
import streamlit as st
import plotly.express as px
import plotly.graph_objects as go


# =========================================================
# 1. PAGE CONFIGURATION
# =========================================================

st.set_page_config(
    page_title="PesanKu | Data Analytics",
    page_icon="🍗",
    layout="wide",
    initial_sidebar_state="expanded",
)


# =========================================================
# 2. PESANKU DESIGN SYSTEM
# =========================================================

COLORS = {
    "paper": "#FAF7F2",
    "white": "#FFFFFF",
    "ink": "#1F1915",
    "muted": "#6B5E54",
    "line": "#E7DFD3",
    "sambal": "#C84B24",
    "sambal_dark": "#A93B19",
    "leaf": "#2D6A4F",
    "soft_red": "#F8EEE8",
    "soft_green": "#EAF2ED",
    "soft_brown": "#F3EEE8",
}

CHART_COLORS = [
    COLORS["sambal"],
    COLORS["leaf"],
    "#D99A45",
    COLORS["muted"],
    COLORS["sambal_dark"],
]


# =========================================================
# 3. PATH CONFIGURATION
# =========================================================

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_DIR = BASE_DIR.parent / "outputs"


# =========================================================
# 4. HELPER FUNCTIONS
# =========================================================

def format_rupiah(value):
    """Format angka menjadi Rupiah."""
    return "Rp" + f"{value:,.0f}".replace(",", ".")


def format_number(value):
    """Format angka dengan pemisah ribuan."""
    return f"{value:,.0f}".replace(",", ".")


def get_kpi(kpi_df, name):
    """Ambil nilai KPI berdasarkan nama."""
    result = kpi_df.loc[kpi_df["KPI"] == name, "Nilai"]
    if result.empty:
        return 0.0
    return float(result.iloc[0])


def display_pesanku_table(df):
    """Menampilkan tabel HTML dengan tema visual PesanKu."""
    styled = (
        df.style
        .set_table_styles([
            {
                "selector": "table",
                "props": [
                    ("width", "100%"),
                    ("border-collapse", "collapse"),
                    ("border-radius", "10px"),
                    ("overflow", "hidden"),
                    ("background-color", "#FFFFFF"),
                    ("border", "1px solid #E7DFD3"),
                ],
            },
            {
                "selector": "th",
                "props": [
                    ("background-color", "#C84B24"),
                    ("color", "#FFFFFF"),
                    ("font-weight", "700"),
                    ("text-align", "left"),
                    ("padding", "12px"),
                    ("border", "1px solid #E7DFD3"),
                ],
            },
            {
                "selector": "td",
                "props": [
                    ("background-color", "#FFFFFF"),
                    ("color", "#1F1915"),
                    ("padding", "11px"),
                    ("border", "1px solid #E7DFD3"),
                ],
            },
            {
                "selector": "tbody tr:nth-child(even) td",
                "props": [
                    ("background-color", "#FAF7F2"),
                ],
            },
        ])
        .set_properties(**{
            "font-family": "Plus Jakarta Sans, sans-serif",
            "font-size": "13px",
        })
        .hide(axis="index")
    )

    st.markdown(
        styled.to_html(),
        unsafe_allow_html=True,
    )


def style_chart(fig, height=350):
    """Terapkan styling grafik sesuai identitas visual PesanKu."""
    fig.update_layout(
        height=height,
        paper_bgcolor=COLORS["white"],
        plot_bgcolor=COLORS["white"],
        font={
            "family": "Plus Jakarta Sans, sans-serif",
            "color": COLORS["ink"],
            "size": 12,
        },
        margin={"l": 20, "r": 24, "t": 28, "b": 24},
        hoverlabel={
            "bgcolor": COLORS["ink"],
            "font": {"color": COLORS["white"]},
        },
        legend={
            "font": {"color": COLORS["ink"], "size": 11},
            "bgcolor": COLORS["white"],
            "borderwidth": 0,
        },
    )

    fig.update_xaxes(
        showgrid=False,
        linecolor=COLORS["line"],
        tickfont={"color": COLORS["muted"]},
        title_font={"color": COLORS["muted"]},
    )

    fig.update_yaxes(
        gridcolor=COLORS["line"],
        zeroline=False,
        tickfont={"color": COLORS["muted"]},
        title_font={"color": COLORS["muted"]},
    )

    return fig


# =========================================================
# API AUTHENTICATION
# =========================================================

st.markdown("## 🍗 PesanKu Data Analytics")

if "api_token" not in st.session_state:
    st.session_state.api_token = None

if "api_user" not in st.session_state:
    st.session_state.api_user = None

if not st.session_state.api_token:
    st.subheader("Login Admin")

    with st.form("admin_login"):
        email = st.text_input("Email Admin")
        password = st.text_input("Password", type="password")
        submitted = st.form_submit_button(
            "Login",
            use_container_width=True
        )

    if submitted:
        try:
            result = login_admin(email, password)

            st.session_state.api_token = result["token"]
            st.session_state.api_user = result["user"]

            st.success("Login berhasil!")
            st.rerun()

        except requests.RequestException:
            st.error("Login gagal. Periksa email, password, dan koneksi backend.")

    st.stop()

# Validasi token
try:
    profile = get_admin_profile(st.session_state.api_token)
    st.session_state.api_user = profile

except requests.RequestException:
    st.session_state.api_token = None
    st.session_state.api_user = None
    st.warning("Sesi login berakhir. Silakan login kembali.")
    st.rerun()


# =========================================================
# 5. LOAD CSV DATA
# =========================================================

@st.cache_data
def load_data():
    files = {
        "kpi": "dashboard_kpi.csv",
        "status": "dashboard_status.csv",
        "menu": "dashboard_performa_menu.csv",
        "daily": "dashboard_tren_harian.csv",
        "hourly": "dashboard_tren_jam.csv",
        "chicken": "dashboard_preferensi_ayam.csv",
        "rice": "dashboard_preferensi_nasi.csv",
        "sambal": "dashboard_preferensi_sambal.csv",
    }

    loaded = {}

    for key, filename in files.items():
        file_path = OUTPUT_DIR / filename

        if not file_path.exists():
            raise FileNotFoundError(f"File tidak ditemukan: {file_path}")

        loaded[key] = pd.read_csv(file_path)

    required_columns = {
        "kpi": {"KPI", "Nilai"},
        "status": {"Status Pesanan", "Jumlah Pesanan"},
        "menu": {
            "menu_name", "kategori", "total_terjual",
            "total_penjualan", "jumlah_pesanan",
        },
        "daily": {
            "tanggal_wib", "total_penjualan",
            "total_pesanan", "total_item",
        },
        "hourly": {"jam_wib", "total_pesanan", "total_penjualan"},
        "chicken": {"bagian_ayam", "total_terjual"},
        "rice": {"jenis_nasi", "total_terjual"},
        "sambal": {"sambal", "total_terjual"},
    }

    for table, columns in required_columns.items():
        missing = columns - set(loaded[table].columns)
        if missing:
            raise ValueError(
                f"Kolom {sorted(missing)} tidak ditemukan pada data {table}."
            )

    loaded["daily"]["tanggal_wib"] = pd.to_datetime(
        loaded["daily"]["tanggal_wib"],
        errors="coerce",
    )

    numeric_columns = {
        "kpi": ["Nilai"],
        "status": ["Jumlah Pesanan"],
        "menu": ["total_terjual", "total_penjualan", "jumlah_pesanan"],
        "daily": ["total_penjualan", "total_pesanan", "total_item"],
        "hourly": ["total_pesanan", "total_penjualan"],
        "chicken": ["total_terjual"],
        "rice": ["total_terjual"],
        "sambal": ["total_terjual"],
    }

    for table, columns in numeric_columns.items():
        for column in columns:
            loaded[table][column] = pd.to_numeric(
                loaded[table][column],
                errors="coerce",
            ).fillna(0)

    loaded["daily"] = loaded["daily"].dropna(
        subset=["tanggal_wib"]
    ).copy()

    return loaded


try:
    data = load_data()
except Exception as error:
    st.error("Dashboard gagal memuat data CSV.")
    st.exception(error)
    st.stop()


# =========================================================
# 6. CUSTOM CSS - PESANKU DESIGN SYSTEM
# =========================================================

st.markdown(
    """
    <style>
    @import url(
      'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap'
    );

    :root {
        --paper: #FAF7F2;
        --white: #FFFFFF;
        --ink: #1F1915;
        --muted: #6B5E54;
        --line: #E7DFD3;
        --sambal: #C84B24;
        --sambal-dark: #A93B19;
        --leaf: #2D6A4F;
    }

    html, body, [class*="css"] {
        font-family: 'Plus Jakarta Sans', sans-serif;
    }

    .stApp {
        background: var(--paper);
        color: var(--ink);
    }

    /* Streamlit top header and toolbar */
    header[data-testid="stHeader"] {
        background: var(--paper) !important;
    }

    [data-testid="stToolbar"] {
        background: transparent !important;
    }

    [data-testid="stDecoration"] {
        background: var(--sambal) !important;
    }

    .block-container {
        max-width: 1500px;
        padding-top: 2rem;
        padding-bottom: 2rem;
    }

    /* Sidebar */
    [data-testid="stSidebar"] {
        background: var(--white);
        border-right: 1px solid var(--line);
    }

    [data-testid="stSidebar"] > div:first-child {
        padding-top: 1.5rem;
    }

    [data-testid="stSidebar"] h2 {
        color: var(--sambal) !important;
        font-weight: 800;
    }

    [data-testid="stSidebar"] p,
    [data-testid="stSidebar"] label {
        color: var(--muted);
    }

    [data-testid="stSidebar"] [role="radiogroup"] {
        gap: 7px;
    }

    [data-testid="stSidebar"] [role="radio"] {
        padding: 9px 12px;
        border-radius: 9px;
        transition: background 0.2s ease;
    }

    [data-testid="stSidebar"] [role="radio"]:hover {
        background: #F8EEE8;
    }

    /* Page headings */
    .main-title {
        color: var(--ink);
        font-size: 30px;
        font-weight: 800;
        letter-spacing: -1px;
        margin-bottom: 4px;
    }

    .subtitle {
        color: var(--muted);
        font-size: 13px;
        margin-bottom: 25px;
    }

    .section-title {
        color: var(--ink);
        font-size: 19px;
        font-weight: 700;
        margin-top: 12px;
        margin-bottom: 14px;
    }

    /* KPI cards */
    .kpi-card {
        background: var(--white);
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 20px;
        min-height: 135px;
        box-shadow: 0 2px 8px rgba(31, 25, 21, 0.035);
        transition: all 0.2s ease;
    }

    .kpi-card:hover {
        transform: translateY(-3px);
        border-color: #D9B6A5;
        box-shadow: 0 7px 18px rgba(31, 25, 21, 0.08);
    }

    .kpi-icon {
        font-size: 21px;
        margin-bottom: 12px;
    }

    .kpi-label {
        color: var(--muted);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.5px;
        margin-bottom: 8px;
    }

    .kpi-value {
        color: var(--ink);
        font-size: 23px;
        font-weight: 800;
        letter-spacing: -0.7px;
    }

    /* Business insight cards */
    .insight-card {
        background: var(--white);
        border: 1px solid var(--line);
        border-left: 4px solid var(--sambal);
        border-radius: 11px;
        padding: 16px 18px;
        margin-bottom: 12px;
        color: var(--ink);
        line-height: 1.7;
        box-shadow: 0 2px 7px rgba(31, 25, 21, 0.03);
    }

    /* Streamlit metric widgets */
    [data-testid="stMetric"] {
        background: var(--white);
        border: 1px solid var(--line);
        border-radius: 12px;
        padding: 16px;
    }

    [data-testid="stMetricLabel"] {
        color: var(--muted);
    }

    [data-testid="stMetricValue"] {
        color: var(--ink);
        font-weight: 800;
    }

    /* Date input */
    [data-testid="stDateInput"] input {
        background: var(--white) !important;
        color: var(--ink) !important;
        border: 1px solid var(--line) !important;
        border-radius: 9px !important;
    }

    [data-testid="stDateInput"] label {
        color: var(--muted) !important;
    }

    /* Selectbox */
    [data-baseweb="select"] > div {
        background: var(--white) !important;
        color: var(--ink) !important;
        border-color: var(--line) !important;
        border-radius: 9px !important;
    }

    /* Buttons */
    .stButton > button,
    .stDownloadButton > button {
        background: var(--sambal);
        color: var(--white);
        border: 1px solid var(--sambal);
        border-radius: 9px;
        font-weight: 600;
        transition: all 0.2s ease;
    }

    .stButton > button:hover,
    .stDownloadButton > button:hover {
        background: var(--sambal-dark);
        border-color: var(--sambal-dark);
        color: var(--white);
    }

    /* Charts and tables */
    [data-testid="stPlotlyChart"] {
        background: var(--white);
        border: 1px solid var(--line);
        border-radius: 13px;
        padding: 8px;
        box-shadow: 0 2px 8px rgba(31, 25, 21, 0.035);
    }

    [data-testid="stDataFrame"] {
        border: 1px solid var(--line);
        border-radius: 10px;
        overflow: hidden;
        background: var(--white);
    }

    [data-testid="stDataFrame"] iframe {
        background: var(--white);
    }

    hr {
        border-color: var(--line);
    }

    .footer {
        text-align: center;
        color: var(--muted);
        font-size: 12px;
        padding: 25px 0;
    }
    </style>
    """,
    unsafe_allow_html=True,
)


# =========================================================
# 7. SIDEBAR NAVIGATION
# =========================================================

with st.sidebar:
    st.markdown(
        "<h2>🍗 PesanKu</h2>",
        unsafe_allow_html=True,
    )
    st.caption("DATA ANALYTICS PLATFORM")
    st.divider()

    page = st.radio(
        "MAIN MENU",
        [
            "Overview",
            "Sales Analysis",
            "Menu Performance",
            "Customer Preferences",
            "Live API Data",
        ],
        label_visibility="visible",
    )

    st.divider()
    st.markdown("**DATA INFORMATION**")
    st.caption("Source: PesanKu Transaction Data")
    st.caption("Analysis: Data Science Team")
    st.caption("Version: 1.0.0")


# =========================================================
# 8. GLOBAL DATA & KPI
# =========================================================

kpi = data["kpi"]
status = data["status"].copy()
menu = data["menu"].copy()
daily = data["daily"].copy()
hourly = data["hourly"].copy()

total_sales = get_kpi(kpi, "Total Penjualan Dibayar")
total_orders = get_kpi(kpi, "Total Pesanan")
total_items = get_kpi(kpi, "Total Item Terjual")
aov = get_kpi(kpi, "Average Order Value")
canceled_orders = get_kpi(kpi, "Pesanan Dibatalkan")

# Berdasarkan definisi KPI pada dataset: total pesanan masuk dikurangi
# jumlah pesanan dibatalkan = transaksi yang dihitung sebagai penjualan.
counted_transactions = total_orders - canceled_orders


# =========================================================
# 9. GLOBAL PAGE HEADER
# =========================================================

st.markdown(
    '<div class="main-title">PesanKu Data Analytics</div>',
    unsafe_allow_html=True,
)

st.markdown(
    '<div class="subtitle">'
    'Business Intelligence Dashboard | Warung Nasi Ayam Mak Nyus'
    '</div>',
    unsafe_allow_html=True,
)


# =========================================================
# 10. OVERVIEW PAGE
# =========================================================

if page == "Overview":

    st.markdown(
        '<div class="section-title">Sales Overview</div>',
        unsafe_allow_html=True,
    )

    # Live KPI dari backend PesanKu.
    # Grafik historis di bawah tetap menggunakan CSV hasil EDA.
    st.markdown(
        '<div class="section-title">🔄 Live Business Metrics</div>',
        unsafe_allow_html=True,
    )

    try:
        live_summary = get_dashboard_summary(st.session_state.api_token)

        live_col1, live_col2, live_col3 = st.columns(3)
        live_col1.metric(
            "Total Penjualan (Live)",
            format_rupiah(live_summary.get("totalRevenue", 0) or 0),
        )
        live_col2.metric(
            "Total Transaksi (Live)",
            format_number(live_summary.get("totalTransactions", 0) or 0),
        )
        live_col3.metric(
            "Pesanan Aktif (Live)",
            format_number(live_summary.get("activeOrders", 0) or 0),
        )
        st.caption(
            "Data diambil langsung dari backend PesanKu. "
            "Refresh halaman untuk mengambil nilai terbaru."
        )
    except requests.RequestException as error:
        st.warning("Live KPI tidak dapat dimuat. Periksa koneksi backend.")
        st.caption(str(error))

    st.divider()

    # Date filter untuk analisis historis berbasis CSV.
    min_date = daily["tanggal_wib"].min().date()
    max_date = daily["tanggal_wib"].max().date()

    selected_dates = st.date_input(
        "Pilih Periode Analisis",
        value=(min_date, max_date),
        min_value=min_date,
        max_value=max_date,
    )

    if isinstance(selected_dates, tuple) and len(selected_dates) == 2:
        start_date, end_date = selected_dates
    else:
        start_date, end_date = min_date, max_date

    filtered_daily = daily[
        (daily["tanggal_wib"].dt.date >= start_date)
        & (daily["tanggal_wib"].dt.date <= end_date)
    ].copy()

    # Period KPI from daily aggregate
    period_sales = filtered_daily["total_penjualan"].sum()
    period_orders = filtered_daily["total_pesanan"].sum()
    period_items = filtered_daily["total_item"].sum()

    period_aov = (
        period_sales / period_orders
        if period_orders > 0
        else 0
    )

    # KPI cards
    col1, col2, col3, col4 = st.columns(4)

    cards = [
        (col1, "💰", "TOTAL PENJUALAN", format_rupiah(period_sales)),
        (col2, "🧾", "TOTAL TRANSAKSI", format_number(period_orders)),
        (col3, "🍗", "ITEM TERJUAL", format_number(period_items)),
        (col4, "📈", "AVERAGE ORDER VALUE", format_rupiah(period_aov)),
    ]

    for column, icon, label, value in cards:
        with column:
            st.markdown(
                f"""
                <div class="kpi-card">
                    <div class="kpi-icon">{icon}</div>
                    <div class="kpi-label">{label}</div>
                    <div class="kpi-value">{value}</div>
                </div>
                """,
                unsafe_allow_html=True,
            )

    st.write("")
    st.caption(
        f"Periode analisis: {start_date.strftime('%d %b %Y')} - "
        f"{end_date.strftime('%d %b %Y')}"
    )

    st.divider()

    # Sales trend
    st.markdown(
        '<div class="section-title">📊 Sales Trend</div>',
        unsafe_allow_html=True,
    )

    if not filtered_daily.empty:
        filtered_daily = filtered_daily.sort_values("tanggal_wib")

        fig_sales = px.area(
            filtered_daily,
            x="tanggal_wib",
            y="total_penjualan",
            markers=True,
            labels={
                "tanggal_wib": "Tanggal",
                "total_penjualan": "Total Penjualan",
            },
        )

        fig_sales.update_traces(
            line={"color": COLORS["sambal"], "width": 3},
            fillcolor="rgba(200, 75, 36, 0.12)",
            hovertemplate=(
                "Tanggal: %{x|%d %b %Y}<br>"
                "Penjualan: Rp%{y:,.0f}<extra></extra>"
            ),
        )

        fig_sales = style_chart(fig_sales, height=370)
        fig_sales.update_layout(hovermode="x unified")

        st.plotly_chart(fig_sales, use_container_width=True)
    else:
        st.info("Tidak terdapat data penjualan pada periode ini.")

    # Order status and best-selling menu
    left, right = st.columns(2)

    with left:
        st.markdown(
            '<div class="section-title">Order Status Distribution</div>',
            unsafe_allow_html=True,
        )

        fig_status = px.pie(
            status,
            names="Status Pesanan",
            values="Jumlah Pesanan",
            hole=0.58,
            color_discrete_sequence=CHART_COLORS,
        )

        fig_status.update_traces(
            textposition="inside",
            textinfo="percent+label",
            hovertemplate=(
                "%{label}<br>"
                "Jumlah: %{value:,.0f}<br>"
                "Persentase: %{percent}<extra></extra>"
            ),
        )

        fig_status = style_chart(fig_status, height=340)
        st.plotly_chart(fig_status, use_container_width=True)

    with right:
        st.markdown(
            '<div class="section-title">🏆 Top 5 Best Selling Menus</div>',
            unsafe_allow_html=True,
        )

        top_menu = menu.sort_values(
            "total_terjual",
            ascending=True,
        )

        fig_menu = px.bar(
            top_menu,
            x="total_terjual",
            y="menu_name",
            orientation="h",
            text="total_terjual",
            labels={
                "total_terjual": "Jumlah Terjual",
                "menu_name": "Nama Menu",
            },
        )

        fig_menu.update_traces(
            marker_color=COLORS["sambal"],
            textposition="outside",
            hovertemplate=(
                "%{y}<br>Terjual: %{x:,.0f} item<extra></extra>"
            ),
        )

        fig_menu = style_chart(fig_menu, height=340)
        st.plotly_chart(fig_menu, use_container_width=True)

    st.divider()

    # Hourly trend
    st.markdown(
        '<div class="section-title">⏰ Business Operating Hours</div>',
        unsafe_allow_html=True,
    )

    fig_hour = px.bar(
        hourly,
        x="jam_wib",
        y="total_pesanan",
        text="total_pesanan",
        labels={
            "jam_wib": "Jam Operasional",
            "total_pesanan": "Jumlah Transaksi",
        },
    )

    fig_hour.update_traces(
        marker_color=COLORS["leaf"],
        textposition="outside",
        hovertemplate=(
            "Jam: %{x}<br>Transaksi: %{y:,.0f}<extra></extra>"
        ),
    )

    fig_hour = style_chart(fig_hour, height=340)
    st.plotly_chart(fig_hour, use_container_width=True)

    st.divider()

    # Business insights
    st.markdown(
        '<div class="section-title">💡 Business Insights</div>',
        unsafe_allow_html=True,
    )

    best_menu = menu.sort_values(
        ["total_terjual", "total_penjualan"],
        ascending=False,
    ).iloc[0]

    busiest_hour = hourly.sort_values(
        "total_pesanan",
        ascending=False,
    ).iloc[0]

    best_day_data = (
        daily.groupby(daily["tanggal_wib"].dt.day_name())["total_penjualan"]
        .sum()
        .sort_values(ascending=False)
    )

    best_day = best_day_data.index[0] if not best_day_data.empty else "-"

    st.markdown(
        f"""
        <div class="insight-card">
            <b>🏆 Best Selling Menu</b><br>
            {best_menu['menu_name']} menjadi menu dengan jumlah penjualan
            tertinggi, yaitu <b>{best_menu['total_terjual']:.0f} item</b>.
        </div>

        <div class="insight-card">
            <b>⏰ Peak Transaction Hour</b><br>
            Jam <b>{busiest_hour['jam_wib']}</b> merupakan periode dengan
            jumlah transaksi tertinggi, sebanyak
            <b>{busiest_hour['total_pesanan']:.0f} transaksi</b>.
        </div>

        <div class="insight-card">
            <b>📅 Best Sales Day</b><br>
            <b>{best_day}</b> merupakan hari dengan total penjualan
            tertinggi berdasarkan keseluruhan data harian.
        </div>

        <div class="insight-card">
            <b>📦 Order Cancellation</b><br>
            Terdapat <b>{canceled_orders:.0f} pesanan dibatalkan</b>
            dari total <b>{total_orders:.0f} pesanan masuk</b>.
            Transaksi yang dihitung sebagai penjualan:
            <b>{counted_transactions:.0f}</b>.
        </div>
        """,
        unsafe_allow_html=True,
    )


# =========================================================
# 11. SALES ANALYSIS PAGE
# =========================================================

elif page == "Sales Analysis":

    st.markdown(
        '<div class="section-title">📈 Sales Analysis</div>',
        unsafe_allow_html=True,
    )

    st.caption("Analisis perkembangan penjualan berdasarkan waktu.")

    daily_sorted = daily.sort_values("tanggal_wib").copy()

    daily_sorted["moving_average"] = (
        daily_sorted["total_penjualan"]
        .rolling(window=7, min_periods=1)
        .mean()
    )

    fig = go.Figure()

    fig.add_trace(
        go.Scatter(
            x=daily_sorted["tanggal_wib"],
            y=daily_sorted["total_penjualan"],
            mode="lines+markers",
            name="Penjualan Harian",
            line={"color": COLORS["sambal"], "width": 3},
            hovertemplate=(
                "Tanggal: %{x|%d %b %Y}<br>"
                "Penjualan: Rp%{y:,.0f}<extra></extra>"
            ),
        )
    )

    fig.add_trace(
        go.Scatter(
            x=daily_sorted["tanggal_wib"],
            y=daily_sorted["moving_average"],
            mode="lines",
            name="Moving Average 7 Hari",
            line={
                "color": COLORS["muted"],
                "width": 2,
                "dash": "dash",
            },
            hovertemplate=(
                "Rata-rata 7 hari: Rp%{y:,.0f}<extra></extra>"
            ),
        )
    )

    fig = style_chart(fig, height=430)
    fig.update_layout(hovermode="x unified")

    st.plotly_chart(fig, use_container_width=True)

    col1, col2, col3 = st.columns(3)

    col1.metric(
        "Total Penjualan",
        format_rupiah(daily["total_penjualan"].sum()),
    )

    col2.metric(
        "Rata-rata Penjualan Harian",
        format_rupiah(daily["total_penjualan"].mean()),
    )

    col3.metric(
        "Total Transaksi",
        format_number(daily["total_pesanan"].sum()),
    )

    st.divider()
    st.subheader("Daily Sales Data")

    display_daily = daily_sorted.copy()
    display_daily["tanggal_wib"] = (
        display_daily["tanggal_wib"].dt.strftime("%d-%m-%Y")
    )

    display_pesanku_table(display_daily)

    csv_data = display_daily.to_csv(index=False).encode("utf-8")

    st.download_button(
        label="Download Sales Data CSV",
        data=csv_data,
        file_name="pesanku_sales_analysis.csv",
        mime="text/csv",
    )


# =========================================================
# 12. MENU PERFORMANCE PAGE
# =========================================================

elif page == "Menu Performance":

    st.markdown(
        '<div class="section-title">🍗 Menu Performance Analysis</div>',
        unsafe_allow_html=True,
    )

    st.caption(
        "Analisis menu berdasarkan jumlah item terjual dan total penjualan."
    )

    sort_option = st.selectbox(
        "Urutkan menu berdasarkan",
        ["Jumlah Terjual", "Total Penjualan", "Jumlah Pesanan"],
    )

    sort_columns = {
        "Jumlah Terjual": "total_terjual",
        "Total Penjualan": "total_penjualan",
        "Jumlah Pesanan": "jumlah_pesanan",
    }

    menu_sorted = menu.sort_values(
        sort_columns[sort_option],
        ascending=False,
    ).copy()

    best_menu = menu_sorted.iloc[0]

    col1, col2, col3 = st.columns(3)

    col1.metric("Menu Terlaris", best_menu["menu_name"])
    col2.metric(
        "Jumlah Terjual",
        f"{format_number(best_menu['total_terjual'])} item",
    )
    col3.metric(
        "Total Penjualan Menu",
        format_rupiah(best_menu["total_penjualan"]),
    )

    st.divider()

    chart_data = menu_sorted.sort_values(
        "total_terjual",
        ascending=True,
    )

    fig = px.bar(
        chart_data,
        x="total_terjual",
        y="menu_name",
        orientation="h",
        color="total_terjual",
        color_continuous_scale=[
            "#F3D8CA",
            COLORS["sambal"],
            COLORS["sambal_dark"],
        ],
        text="total_terjual",
        labels={
            "menu_name": "Nama Menu",
            "total_terjual": "Jumlah Terjual",
        },
    )

    fig.update_traces(
        textposition="outside",
        hovertemplate=(
            "%{y}<br>Jumlah terjual: %{x:,.0f} item<extra></extra>"
        ),
    )

    fig = style_chart(fig, height=420)
    fig.update_layout(coloraxis_showscale=False)

    st.plotly_chart(fig, use_container_width=True)

    st.divider()
    st.subheader("Menu Performance Table")

    display_menu = menu_sorted.copy()
    display_menu["total_penjualan"] = (
        display_menu["total_penjualan"].apply(format_rupiah)
    )

    display_pesanku_table(display_menu)


# =========================================================
# 13. CUSTOMER PREFERENCES PAGE
# =========================================================

elif page == "Customer Preferences":

    st.markdown(
        '<div class="section-title">👥 Customer Preferences</div>',
        unsafe_allow_html=True,
    )

    st.caption(
        "Analisis pilihan pelanggan terhadap bagian ayam, jenis nasi, "
        "dan sambal berdasarkan item yang terjual."
    )

    preference_configs = [
        {
            "key": "chicken",
            "title": "🍗 Bagian Ayam",
            "column": "bagian_ayam",
            "description": "Preferensi dada atau paha.",
            "accent": COLORS["sambal"],
        },
        {
            "key": "rice",
            "title": "🍚 Jenis Nasi",
            "column": "jenis_nasi",
            "description": "Preferensi nasi putih atau daun jeruk.",
            "accent": COLORS["leaf"],
        },
        {
            "key": "sambal",
            "title": "🌶️ Pilihan Sambal",
            "column": "sambal",
            "description": "Preferensi sambal bawang atau ijo.",
            "accent": "#D99A45",
        },
    ]

    preference_totals = {}

    # Three interactive preference charts
    chart_columns = st.columns(3)

    for chart_column, config in zip(chart_columns, preference_configs):
        pref_df = data[config["key"]].copy()
        pref_df = pref_df.sort_values("total_terjual", ascending=False)

        total_choice = pref_df["total_terjual"].sum()
        preference_totals[config["key"]] = total_choice

        favorite = pref_df.iloc[0]
        favorite_name = str(favorite[config["column"]])
        favorite_count = int(favorite["total_terjual"])
        favorite_pct = (
            favorite_count / total_choice * 100
            if total_choice > 0 else 0
        )

        with chart_column:
            st.markdown(
                f'<div class="section-title">{config["title"]}</div>',
                unsafe_allow_html=True,
            )
            st.caption(config["description"])

            st.metric(
                "Pilihan Terbanyak",
                favorite_name.replace("-", " ").title(),
                f"{favorite_pct:.1f}% dari pilihan",
            )

            fig_pref = px.pie(
                pref_df,
                names=config["column"],
                values="total_terjual",
                hole=0.58,
                color_discrete_sequence=[
                    config["accent"],
                    COLORS["line"],
                ],
            )

            fig_pref.update_traces(
                textposition="inside",
                textinfo="percent+label",
                hovertemplate=(
                    "%{label}<br>"
                    "Jumlah item: %{value:,.0f}<br>"
                    "Persentase: %{percent}"
                    "<extra></extra>"
                ),
            )

            fig_pref = style_chart(fig_pref, height=300)
            fig_pref.update_layout(
                showlegend=False,
                margin={"l": 8, "r": 8, "t": 15, "b": 15},
            )

            st.plotly_chart(
                fig_pref,
                use_container_width=True,
                key=f"preference_{config['key']}",
            )

            display_pref = pref_df.rename(
                columns={
                    config["column"]: "Pilihan",
                    "total_terjual": "Jumlah Item",
                }
            )

            display_pesanku_table(
                display_pref[["Pilihan", "Jumlah Item"]]
            )

    st.divider()

    # Summary insights
    st.markdown(
        '<div class="section-title">💡 Customer Preference Insights</div>',
        unsafe_allow_html=True,
    )

    insight_messages = []

    for config in preference_configs:
        pref_df = data[config["key"]].copy()
        pref_df = pref_df.sort_values("total_terjual", ascending=False)

        favorite = pref_df.iloc[0]
        total_choice = pref_df["total_terjual"].sum()
        percentage = (
            favorite["total_terjual"] / total_choice * 100
            if total_choice > 0 else 0
        )

        label = str(favorite[config["column"]]).replace("-", " ").title()
        count = int(favorite["total_terjual"])

        insight_messages.append(
            f"""
            <div class="insight-card">
                <b>{config["title"]}</b><br>
                Pilihan terbanyak adalah <b>{label}</b>,
                sebanyak <b>{count:,} item</b>
                ({percentage:.1f}% dari seluruh pilihan pada kategori ini).
            </div>
            """
        )

    st.markdown(
        "\\n".join(insight_messages),
        unsafe_allow_html=True,
    )

    st.caption(
        "Catatan: jumlah pilihan dihitung pada level item terjual. "
        "Satu transaksi dapat menyumbang lebih dari satu item."
    )


# =========================================================
# 14. LIVE API DATA PAGE
# =========================================================

elif page == "Live API Data":

    st.markdown(
        '<div class="section-title">🔄 Live PesanKu API Data</div>',
        unsafe_allow_html=True,
    )
    st.caption(
        "Data menu, pesanan, ringkasan penjualan, dan insight "
        "yang diambil langsung dari backend PesanKu."
    )

    token = st.session_state.get("api_token")

    if not token:
        st.warning("Sesi login tidak ditemukan. Silakan login kembali.")
        st.stop()

    # Klik tombol ini untuk mengambil ulang data dari backend.
    if st.button("↻ Refresh Data API"):
        st.rerun()

    try:
        with st.spinner("Mengambil data terbaru dari backend..."):
            summary = get_dashboard_summary(token)
            insights = get_ai_insights(token)
            menus = get_menus()
            orders = get_orders(token)

        st.success("Terhubung dengan PesanKu API.")

        # Dashboard summary
        st.markdown(
            '<div class="section-title">📊 Dashboard Summary</div>',
            unsafe_allow_html=True,
        )

        summary_col1, summary_col2, summary_col3 = st.columns(3)

        summary_col1.metric(
            "Total Penjualan",
            format_rupiah(summary.get("totalRevenue", 0) or 0),
        )
        summary_col2.metric(
            "Total Transaksi",
            format_number(summary.get("totalTransactions", 0) or 0),
        )
        summary_col3.metric(
            "Pesanan Aktif",
            format_number(summary.get("activeOrders", 0) or 0),
        )

        # Menu list
        st.divider()
        st.markdown(
            '<div class="section-title">🍽️ Menu Data</div>',
            unsafe_allow_html=True,
        )

        menu_df = pd.DataFrame(menus if isinstance(menus, list) else [])
        st.metric("Total Menu", len(menu_df))

        if not menu_df.empty:
            display_menu_df = menu_df.copy()
            if "price" in display_menu_df.columns:
                display_menu_df["price"] = display_menu_df["price"].apply(
                    lambda value: format_rupiah(value or 0)
                )
            display_pesanku_table(display_menu_df)
        else:
            st.info("Belum ada data menu dari API.")

        # Orders list
        st.divider()
        st.markdown(
            '<div class="section-title">🧾 Order Data</div>',
            unsafe_allow_html=True,
        )

        order_df = pd.DataFrame(orders if isinstance(orders, list) else [])
        st.metric("Total Pesanan", len(order_df))

        if not order_df.empty:
            preferred_columns = [
                "code",
                "customerName",
                "status",
                "createdAt",
                "totalItems",
                "totalAmount",
            ]
            visible_columns = [
                column for column in preferred_columns
                if column in order_df.columns
            ]
            if visible_columns:
                display_order_df = order_df[visible_columns].copy()
                if "totalAmount" in display_order_df.columns:
                    display_order_df["totalAmount"] = (
                        display_order_df["totalAmount"].apply(
                            lambda value: format_rupiah(value or 0)
                        )
                    )
                display_pesanku_table(display_order_df)
            else:
                display_pesanku_table(order_df)
        else:
            st.info("Belum ada transaksi pada database lokal.")

        # =====================================================
        # LIVE DATA ANALYSIS DENGAN PANDAS
        # =====================================================

        st.divider()
        st.markdown(
            '<div class="section-title">📈 Live Transaction Analysis (Pandas)</div>',
            unsafe_allow_html=True,
        )

        if not order_df.empty:
            # Status yang dihitung sebagai penjualan mengikuti business rules.
            sales_statuses = {"Selesai", "Diproses", "Menunggu"}
            live_sales_df = order_df[
                order_df["status"].astype(str).isin(sales_statuses)
            ].copy()

            if "totalAmount" in live_sales_df.columns:
                live_sales_df["totalAmount"] = pd.to_numeric(
                    live_sales_df["totalAmount"], errors="coerce"
                ).fillna(0)

            if "totalItems" in live_sales_df.columns:
                live_sales_df["totalItems"] = pd.to_numeric(
                    live_sales_df["totalItems"], errors="coerce"
                ).fillna(0)

            live_revenue = (
                live_sales_df["totalAmount"].sum()
                if "totalAmount" in live_sales_df.columns else 0
            )
            live_transactions = len(live_sales_df)
            live_units = (
                live_sales_df["totalItems"].sum()
                if "totalItems" in live_sales_df.columns else 0
            )
            live_aov = (
                live_revenue / live_transactions
                if live_transactions else 0
            )

            st.caption(
                "Perhitungan dilakukan dari data pesanan API menggunakan Pandas. "
                "Pesanan Dibatalkan tidak dihitung sebagai penjualan."
            )

            analysis_col1, analysis_col2, analysis_col3, analysis_col4 = st.columns(4)
            analysis_col1.metric("Penjualan Dihitung", format_rupiah(live_revenue))
            analysis_col2.metric("Transaksi Valid", format_number(live_transactions))
            analysis_col3.metric("Item Terjual", format_number(live_units))
            analysis_col4.metric("Average Order Value", format_rupiah(live_aov))

            # Ringkasan status pesanan dari seluruh transaksi.
            if "status" in order_df.columns:
                st.markdown("**Distribusi Status Pesanan**")
                status_df = (
                    order_df["status"].fillna("Tidak diketahui")
                    .value_counts()
                    .rename_axis("Status")
                    .reset_index(name="Jumlah Pesanan")
                )
                status_col, trend_col = st.columns(2)
                with status_col:
                    status_fig = px.pie(
                        status_df,
                        names="Status",
                        values="Jumlah Pesanan",
                        hole=0.55,
                        title="Pesanan berdasarkan Status",
                        color_discrete_sequence=CHART_COLORS,
                    )
                    status_fig.update_layout(
                        paper_bgcolor="rgba(0,0,0,0)",
                        plot_bgcolor="rgba(0,0,0,0)",
                        font_color=COLORS["ink"],
                        margin=dict(t=55, b=10, l=10, r=10),
                    )
                    st.plotly_chart(status_fig, use_container_width=True)

                # Tren harian berdasarkan waktu pembuatan order.
                with trend_col:
                    if "createdAt" in live_sales_df.columns:
                        trend_data = live_sales_df.copy()
                        trend_data["tanggal"] = pd.to_datetime(
                            trend_data["createdAt"], errors="coerce"
                        ).dt.date
                        trend_data = trend_data.dropna(subset=["tanggal"])
                        if not trend_data.empty:
                            daily_df = (
                                trend_data.groupby("tanggal", as_index=False)
                                .agg(
                                    penjualan=("totalAmount", "sum"),
                                    transaksi=("code", "count"),
                                )
                                if "code" in trend_data.columns
                                else trend_data.groupby("tanggal", as_index=False)
                                .agg(penjualan=("totalAmount", "sum"))
                            )
                            daily_fig = px.line(
                                daily_df,
                                x="tanggal",
                                y="penjualan",
                                markers=True,
                                title="Tren Penjualan Harian (Live)",
                            )
                            daily_fig.update_traces(
                                line=dict(color=COLORS["sambal"], width=3)
                            )
                            daily_fig.update_layout(
                                paper_bgcolor="rgba(0,0,0,0)",
                                plot_bgcolor="rgba(0,0,0,0)",
                                font_color=COLORS["ink"],
                                margin=dict(t=55, b=10, l=10, r=10),
                                yaxis_title="Penjualan (Rp)",
                                xaxis_title="Tanggal",
                            )
                            st.plotly_chart(daily_fig, use_container_width=True)
                        else:
                            st.info("Belum ada tanggal transaksi valid untuk tren harian.")

            # Pecah array items dari setiap order untuk analisis performa menu.
            flattened_items = []
            for order in (orders if isinstance(orders, list) else []):
                if not isinstance(order, dict):
                    continue
                if str(order.get("status", "")) not in sales_statuses:
                    continue
                for item in order.get("items", []) or []:
                    if not isinstance(item, dict):
                        continue
                    flattened_items.append({
                        "menu": item.get("name", "Menu tidak diketahui"),
                        "qty": item.get("qty", 0),
                        "subtotal": item.get("subtotal", 0),
                    })

            live_items_df = pd.DataFrame(flattened_items)
            if not live_items_df.empty:
                live_items_df["qty"] = pd.to_numeric(
                    live_items_df["qty"], errors="coerce"
                ).fillna(0)
                live_items_df["subtotal"] = pd.to_numeric(
                    live_items_df["subtotal"], errors="coerce"
                ).fillna(0)

                menu_performance = (
                    live_items_df.groupby("menu", as_index=False)
                    .agg(
                        total_terjual=("qty", "sum"),
                        total_penjualan=("subtotal", "sum"),
                    )
                    .sort_values(
                        ["total_terjual", "total_penjualan"],
                        ascending=False,
                    )
                )

                st.markdown("**Performa Menu dari Transaksi Live**")
                menu_fig = px.bar(
                    menu_performance,
                    x="total_terjual",
                    y="menu",
                    orientation="h",
                    text="total_terjual",
                    title="Menu Terlaris (Live)",
                    color_discrete_sequence=[COLORS["sambal"]],
                )
                menu_fig.update_layout(
                    paper_bgcolor="rgba(0,0,0,0)",
                    plot_bgcolor="rgba(0,0,0,0)",
                    font_color=COLORS["ink"],
                    yaxis={"categoryorder": "total ascending"},
                    margin=dict(t=55, b=10, l=10, r=10),
                )
                st.plotly_chart(menu_fig, use_container_width=True)

                menu_display = menu_performance.copy()
                menu_display["total_penjualan"] = menu_display[
                    "total_penjualan"
                ].apply(format_rupiah)
                display_pesanku_table(menu_display)
            else:
                st.info(
                    "Detail item pesanan belum tersedia. "
                    "Analisis performa menu akan muncul setelah ada transaksi."
                )
        else:
            st.info("Belum ada data transaksi untuk dianalisis.")

        # AI insights
        st.divider()
        st.markdown(
            '<div class="section-title">💡 AI Business Insights</div>',
            unsafe_allow_html=True,
        )

        if isinstance(insights, dict):
            insight_summary = insights.get("summary")
            recommendations = insights.get("recommendations", [])

            if insight_summary:
                st.markdown(
                    f'<div class="insight-card">{insight_summary}</div>',
                    unsafe_allow_html=True,
                )

            if recommendations:
                for recommendation in recommendations:
                    st.markdown(
                        f'<div class="insight-card">💡 {recommendation}</div>',
                        unsafe_allow_html=True,
                    )
            elif not insight_summary:
                st.info("Belum ada insight yang dapat ditampilkan.")
        else:
            st.info("Format respons AI Insights belum dikenali.")

    except requests.RequestException as error:
        st.error("Gagal mengambil data dari PesanKu API.")
        st.code(str(error))
    except (KeyError, TypeError, ValueError) as error:
        st.error("Format data dari backend belum sesuai dengan yang diharapkan.")
        st.code(str(error))


# =========================================================
# 15. FOOTER
# =========================================================

st.divider()

st.markdown(
    """
    <div class="footer">
        <b>PesanKu Data Analytics</b><br>
        Business Intelligence Dashboard · Data Science Team
    </div>
    """,
    unsafe_allow_html=True,
)
