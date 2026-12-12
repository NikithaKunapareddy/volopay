from functools import lru_cache
from pathlib import Path
from urllib.parse import urlparse
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "FirstPass"
    APP_ENV: str = "local"
    LOCAL_DEV_MODE: bool = True
    LOCAL_JWT_SECRET: str = "firstpass-local-dev-secret-change-in-production"

    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./firstpass_local.db"

    # Supabase
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""
    STORAGE_BUCKET: str = "firstpass-documents"
    LOCAL_STORAGE_DIR: str = "./local_storage"

    # URLs & Security
    FRONTEND_URL: str = "http://localhost:3000"
    BACKEND_URL: str = "http://localhost:8000"
    CORS_ORIGINS: str = ""
    MCP_ALLOWED_HOSTS: str = "localhost,127.0.0.1"

    # MCP API Key hashing
    MCP_API_KEY_PEPPER: str = "firstpass-dev-pepper-change-in-production"
    MCP_DEFAULT_SCOPES: str = "read,write"

    # Demo user seeding
    DEMO_USER_EMAIL: str = "demo@northstarcomponents.in"
    DEMO_USER_PASSWORD: str = "ChangeMe-Demo-2026!"
    DEMO_WORKSPACE_NAME: str = "Northstar Components"

    # Upload limits (10 MB)
    MAX_UPLOAD_BYTES: int = 10 * 1024 * 1024

    @property
    def async_database_url(self) -> str:
        url = self.DATABASE_URL.strip()
        if url.startswith("postgres://"):
            return "postgresql+asyncpg://" + url[len("postgres://") :]
        if url.startswith("postgresql://"):
            return "postgresql+asyncpg://" + url[len("postgresql://") :]
        if url.startswith("sqlite") and "///./" in url:
            rel_part = url.split("///./", 1)[1]
            abs_db = (BACKEND_DIR / rel_part).as_posix()
            return f"sqlite+aiosqlite:///{abs_db}"
        if url.startswith("sqlite:///") and "+aiosqlite" not in url:
            return url.replace("sqlite:///", "sqlite+aiosqlite:///", 1)
        return url

    @property
    def sync_database_url(self) -> str:
        url = self.DATABASE_URL.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg2://" + url[len("postgres://") :]
        if url.startswith("postgresql+asyncpg://"):
            return "postgresql+psycopg2://" + url[len("postgresql+asyncpg://") :]
        if url.startswith("sqlite") and "///./" in url:
            rel_part = url.split("///./", 1)[1]
            abs_db = (BACKEND_DIR / rel_part).as_posix()
            return f"sqlite:///{abs_db}"
        if url.startswith("sqlite+aiosqlite:///"):
            return url.replace("sqlite+aiosqlite:///", "sqlite:///", 1)
        return url

    @property
    def is_sqlite(self) -> bool:
        return self.async_database_url.startswith("sqlite")

    @property
    def is_supabase_configured(self) -> bool:
        return bool(self.SUPABASE_URL.strip() and self.SUPABASE_SERVICE_ROLE_KEY.strip())

    @property
    def allowed_cors_origins(self) -> list[str]:
        origins = {
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:3001",
            "http://127.0.0.1:3001",
        }
        if self.FRONTEND_URL:
            origins.add(self.FRONTEND_URL.rstrip("/"))
        if self.CORS_ORIGINS:
            for item in self.CORS_ORIGINS.split(","):
                cleaned = item.strip().rstrip("/")
                if cleaned:
                    origins.add(cleaned)
        return sorted(origins)

    @property
    def mcp_allowed_host_list(self) -> list[str]:
        hosts = {"localhost", "localhost:*", "127.0.0.1", "127.0.0.1:*"}
        if self.BACKEND_URL:
            parsed = urlparse(self.BACKEND_URL)
            if parsed.netloc:
                hosts.add(parsed.netloc)
            if parsed.hostname:
                hosts.add(parsed.hostname)
                hosts.add(f"{parsed.hostname}:*")
        if self.MCP_ALLOWED_HOSTS:
            for item in self.MCP_ALLOWED_HOSTS.split(","):
                h = item.strip()
                if h:
                    hosts.add(h)
        return sorted(hosts)


@lru_cache
def get_settings() -> Settings:
    return Settings()
