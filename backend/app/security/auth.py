import hashlib
import hmac
import secrets
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

import httpx
from fastapi import HTTPException, status
from jose import JWTError, jwt
from passlib.context import CryptContext

from app.config import get_settings

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")

CRITICAL_WAIVER_ROLES = {"OWNER", "ADMIN", "REVIEWER"}
WRITE_ROLES = {"OWNER", "ADMIN", "FINANCE_OPERATOR", "REVIEWER"}
ADMIN_ROLES = {"OWNER", "ADMIN"}


@dataclass
class AuthContext:
    workspace_id: uuid.UUID
    user_id: uuid.UUID | None
    role: str
    email: str | None = None
    actor_label: str = "User"
    auth_method: str = "jwt"  # "supabase" | "local_jwt" | "mcp_key"
    scopes: set[str] = field(default_factory=lambda: {"read", "write"})

    def require_scope(self, scope: str) -> None:
        if scope not in self.scopes:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing required scope: {scope}",
            )

    def require_write_role(self) -> None:
        if self.role not in WRITE_ROLES:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your workspace role does not permit write operations.",
            )

    def require_admin_role(self) -> None:
        if self.role not in ADMIN_ROLES:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin or Owner role is required for this action.",
            )

    def require_critical_waiver_role(self) -> None:
        if self.role not in CRITICAL_WAIVER_ROLES:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only OWNER, ADMIN, or REVIEWER roles can waive blocking findings.",
            )


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    return pwd_context.verify(plain_password, password_hash)


def create_local_access_token(
    user_id: uuid.UUID,
    email: str,
    workspace_id: uuid.UUID,
    role: str,
    expires_hours: int = 24,
) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "email": email,
        "workspace_id": str(workspace_id),
        "role": role,
        "iss": "firstpass-local",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=expires_hours)).timestamp()),
    }
    return jwt.encode(payload, settings.LOCAL_JWT_SECRET, algorithm="HS256")


def decode_local_access_token(token: str) -> dict:
    settings = get_settings()
    try:
        return jwt.decode(
            token,
            settings.LOCAL_JWT_SECRET,
            algorithms=["HS256"],
            issuer="firstpass-local",
        )
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc


async def verify_supabase_token(token: str) -> dict:
    settings = get_settings()
    if settings.SUPABASE_JWT_SECRET:
        try:
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
            return {"id": payload.get("sub"), "email": payload.get("email")}
        except JWTError:
            pass

    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Supabase authentication is not configured.",
        )

    url = f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/user"
    headers = {
        "apikey": settings.SUPABASE_ANON_KEY,
        "Authorization": f"Bearer {token}",
    }
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(url, headers=headers)
    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Supabase session.",
        )
    return resp.json()


def generate_mcp_api_key() -> tuple[str, str, str]:
    """Return (raw_key, key_prefix, key_hash)."""
    raw_token = secrets.token_urlsafe(32)
    raw_key = f"fp_live_{raw_token}"
    key_prefix = raw_key[:16]
    key_hash = hash_mcp_api_key(raw_key)
    return raw_key, key_prefix, key_hash


def hash_mcp_api_key(raw_key: str) -> str:
    settings = get_settings()
    return hmac.new(
        settings.MCP_API_KEY_PEPPER.encode("utf-8"),
        raw_key.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
