import base64
import binascii
import hashlib
import hmac
import os
import time

from fastapi import Header, HTTPException, status

ADMIN_API_KEY = os.getenv("ADMIN_API_KEY", "")
ADMIN_OTP_SECRET = os.getenv("ADMIN_OTP_SECRET", "")


def generate_otp(secret: str, epoch_seconds: int | None = None) -> str:
    timestamp = epoch_seconds if epoch_seconds is not None else int(time.time())
    counter = timestamp // 30
    encoded_secret = secret.strip().upper()
    padded_secret = encoded_secret + "=" * ((8 - len(encoded_secret) % 8) % 8)
    key = base64.b32decode(padded_secret, casefold=True)
    counter_bytes = counter.to_bytes(8, byteorder="big", signed=False)
    digest = hmac.new(key, counter_bytes, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    binary = int.from_bytes(digest[offset : offset + 4], byteorder="big") & 0x7FFFFFFF
    return f"{binary % 1_000_000:06d}"


def verify_otp(secret: str, candidate: str | None) -> bool:
    if not secret or not candidate or len(candidate) != 6 or not candidate.isdigit():
        return False

    now = int(time.time())
    for delta in (-30, 0, 30):
        try:
            expected = generate_otp(secret, now + delta)
        except (binascii.Error, ValueError):
            return False
        if hmac.compare_digest(expected, candidate):
            return True
    return False


def require_admin(x_admin_key: str | None = Header(default=None, alias="x-admin-key")) -> None:
    if not ADMIN_API_KEY or not x_admin_key or not hmac.compare_digest(x_admin_key, ADMIN_API_KEY):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing admin key",
        )
