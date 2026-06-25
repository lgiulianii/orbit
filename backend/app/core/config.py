from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = Field(default="Orbit API", alias="APP_NAME")
    app_env: str = Field(default="dev", alias="APP_ENV")
    app_host: str = Field(default="0.0.0.0", alias="APP_HOST")
    app_port: int = Field(default=8000, alias="APP_PORT")

    database_url: str = Field(alias="DATABASE_URL")
    database_url_sync: str = Field(alias="DATABASE_URL_SYNC")

    cors_origins: str = Field(default="*", alias="CORS_ORIGINS")

    cluster_min_devices: int = Field(default=10, alias="CLUSTER_MIN_DEVICES")
    cluster_time_window_minutes: int = Field(default=60, alias="CLUSTER_TIME_WINDOW_MINUTES")
    raw_geo_retention_hours: int = Field(default=6, alias="RAW_GEO_RETENTION_HOURS")
    consent_version: str = Field(default="placeholder-v1", alias="CONSENT_VERSION")


settings = Settings()
