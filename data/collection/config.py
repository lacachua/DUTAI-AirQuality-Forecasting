LOCATIONS = {
    "L01": {
        "name": "Hanoi",
        "latitude": 21.0285,
        "longitude": 105.8542,
        "timezone": "Asia/Ho_Chi_Minh",
    },
    "L02": {
        "name": "DaNang",
        "latitude": 16.0544,
        "longitude": 108.2022,
        "timezone": "Asia/Ho_Chi_Minh",
    },
    "L03": {
        "name": "London",
        "latitude": 51.5074,
        "longitude": -0.1278,
        "timezone": "Europe/London",
    },
    "L04": {
        "name": "Cairo",
        "latitude": 30.0444,
        "longitude": 31.2357,
        "timezone": "Africa/Cairo",
    },
    "L05": {
        "name": "Sydney",
        "latitude": -33.8688,
        "longitude": 151.2093,
        "timezone": "Australia/Sydney",
    },
}

# Tải từ 30/10/2022 UTC để đủ 22h, 23h tính tổng lượng mưa 3h cho mốc 31/10 00:00 UTC
API_START_DATE = "2022-10-30"
API_END_DATE = "2026-10-31"

# Khung dữ liệu giữ lại ngày 31/10/2022 UTC làm buffer tạo lag/rolling (1.462 ngày * 8 = 11.696 dòng/TP)
TARGET_START_LOCAL = "2022-10-31 00:00:00+00:00"
TARGET_END_LOCAL = "2026-10-31 21:00:00+00:00"

AQ_API_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
WEATHER_API_URL = "https://archive-api.open-meteo.com/v1/archive"

AQ_VARIABLES = [
    "pm2_5",
    "pm10",
    "carbon_monoxide",
    "nitrogen_dioxide",
    "sulphur_dioxide",
    "ozone",
]

WEATHER_VARIABLES = [
    "temperature_2m",
    "relative_humidity_2m",
    "wind_speed_10m",
    "wind_direction_10m",
    "precipitation",
]