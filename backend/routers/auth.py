"""
routers/auth.py
===============
JWT Authentication (Phase 11).

Endpoints
---------
POST /auth/login    — username + password → access token
POST /auth/refresh  — refresh token → new access token
GET  /auth/me       — return current user info

Demo users (for development):
  analyst / analyst123   (role: analyst)
  admin   / admin123     (role: admin)
"""
from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel

try:
    from jose import JWTError, jwt
    from passlib.context import CryptContext
    _AUTH_AVAILABLE = True
except ImportError:
    _AUTH_AVAILABLE = False
    print("[Auth] python-jose or passlib not installed. Auth endpoints will return 503.")

router = APIRouter(prefix="/auth", tags=["Auth"])

# ── Config ────────────────────────────────────────────────────────────────────

SECRET_KEY = os.getenv("JWT_SECRET", "fraudshield-dev-secret-change-in-production")
ALGORITHM  = os.getenv("JWT_ALGORITHM", "HS256")
EXPIRE_H   = int(os.getenv("JWT_EXPIRE_HOURS", "24"))

if _AUTH_AVAILABLE:
    _pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ── Demo user store ───────────────────────────────────────────────────────────
# In production, replace with database lookup

_USERS = {
    "analyst": {
        "username": "analyst",
        "full_name": "Jane Analyst",
        "email": "analyst@fraudshield.ai",
        "role": "analyst",
        "hashed_password": None,  # Set on startup
        "plain_password": "analyst123",
    },
    "admin": {
        "username": "admin",
        "full_name": "Admin User",
        "email": "admin@fraudshield.ai",
        "role": "admin",
        "hashed_password": None,
        "plain_password": "admin123",
    },
}


def _init_users():
    """Hash passwords on first use."""
    if not _AUTH_AVAILABLE:
        return
    for user in _USERS.values():
        if user["hashed_password"] is None:
            user["hashed_password"] = _pwd_context.hash(user["plain_password"])


# ── Helpers ───────────────────────────────────────────────────────────────────

def _verify_password(plain: str, hashed: str) -> bool:
    if not _AUTH_AVAILABLE:
        return False
    return _pwd_context.verify(plain, hashed)


def _create_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(hours=EXPIRE_H))
    to_encode["exp"] = expire
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def _authenticate_user(username: str, password: str) -> Optional[dict]:
    _init_users()
    user = _USERS.get(username)
    if not user:
        return None
    if not _verify_password(password, user["hashed_password"] or ""):
        return None
    return user


# ── OAuth2 dependency (for protected routes) ──────────────────────────────────

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)


async def get_current_user(token: Optional[str] = Depends(oauth2_scheme)) -> Optional[dict]:
    """Dependency: decode JWT and return user dict, or None if no valid token."""
    if not token or not _AUTH_AVAILABLE:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub", "")
        return _USERS.get(username)
    except JWTError:
        return None


# ── Pydantic models ───────────────────────────────────────────────────────────

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: dict


class UserInfo(BaseModel):
    username: str
    full_name: str
    email: str
    role: str


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/login", response_model=TokenResponse)
async def login(form: OAuth2PasswordRequestForm = Depends()):
    """Authenticate with username + password and receive a JWT access token."""
    if not _AUTH_AVAILABLE:
        raise HTTPException(
            status_code=503,
            detail="Auth dependencies not installed. Run: pip install python-jose[cryptography] passlib[bcrypt]",
        )
    user = _authenticate_user(form.username, form.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = _create_token({"sub": user["username"], "role": user["role"]})
    return TokenResponse(
        access_token=token,
        expires_in=EXPIRE_H * 3600,
        user={"username": user["username"], "full_name": user["full_name"], "role": user["role"]},
    )


@router.get("/me")
async def get_me(current_user: Optional[dict] = Depends(get_current_user)):
    """Return current authenticated user info."""
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return {
        "username": current_user["username"],
        "full_name": current_user["full_name"],
        "email": current_user["email"],
        "role": current_user["role"],
    }


@router.get("/demo-credentials")
async def demo_credentials():
    """Return demo credentials for development use."""
    return {
        "users": [
            {"username": "analyst", "password": "analyst123", "role": "analyst"},
            {"username": "admin", "password": "admin123", "role": "admin"},
        ],
        "note": "Demo credentials only. Change in production.",
    }
