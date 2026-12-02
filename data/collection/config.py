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

API_START_DATE = "2022-10-31"
API_END_DATE = "2026-11-01"

TARGET_START_LOCAL = "2022-11-01 00:00:00"
TARGET_END_LOCAL = "2026-10-31 21:00:00"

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