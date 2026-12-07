from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    secret_key: str = "development-only-change-me"
    database_url: str = "sqlite:///./kalleshwara.db"
    frontend_origin: str = "http://localhost:5173"
    cookie_secure: bool = False
    session_ttl_hours: int = 12
    upload_dir: str = str(Path(__file__).resolve().parents[2] / "private_uploads")
    min_shelf_life_days: int = 30
    model_config = SettingsConfigDict(env_file=Path(__file__).resolve().parents[3] / ".env", extra="ignore")


settings = Settings()
