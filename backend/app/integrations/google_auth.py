"""Google OAuth ID token verification using Google's public JWKS."""
import os
import jwt
from jwt import PyJWKClient

GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_ISSUERS = ("https://accounts.google.com", "accounts.google.com")
_jwk_client = PyJWKClient(GOOGLE_JWKS_URL, cache_keys=True)


class GoogleAuthNotConfigured(RuntimeError):
    """Raised when no Google OAuth client ID is configured."""


class InvalidGoogleToken(ValueError):
    """Raised when a Google ID token fails signature or claim validation."""


def configured_google_client_ids() -> list[str]:
    """Return configured Google OAuth client IDs accepted as token audiences."""
    raw_values = [
        os.getenv("GOOGLE_CLIENT_ID", ""),
        os.getenv("GOOGLE_WEB_CLIENT_ID", ""),
        os.getenv("GOOGLE_ANDROID_CLIENT_ID", ""),
        os.getenv("GOOGLE_IOS_CLIENT_ID", ""),
    ]
    client_ids: list[str] = []
    for raw in raw_values:
        for part in raw.split(","):
            cleaned = part.strip()
            if cleaned and cleaned not in client_ids:
                client_ids.append(cleaned)
    return client_ids


def verify_google_id_token(id_token: str) -> dict[str, str]:
    """Verify a Google ID token and return normalized identity claims."""
    audiences = configured_google_client_ids()
    if not audiences:
        raise GoogleAuthNotConfigured("Google sign-in is not configured on the server")
    try:
        signing_key = _jwk_client.get_signing_key_from_jwt(id_token)
        claims = jwt.decode(
            id_token,
            signing_key.key,
            algorithms=["RS256"],
            audience=audiences,
            options={"require": ["sub", "email", "exp", "iss"]},
        )
    except jwt.InvalidTokenError as exc:
        raise InvalidGoogleToken("Invalid or expired Google sign-in token") from exc
    except Exception as exc:
        raise InvalidGoogleToken("Could not verify Google sign-in token") from exc

    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise InvalidGoogleToken("Invalid Google token issuer")
    if claims.get("email_verified") is not True:
        raise InvalidGoogleToken("Google account email is not verified")

    sub = str(claims.get("sub") or "").strip()
    email = str(claims.get("email") or "").strip().lower()
    if not sub or not email:
        raise InvalidGoogleToken("Google account details are incomplete")

    name = str(claims.get("name") or email.split("@", 1)[0]).strip()
    return {"sub": sub, "email": email, "name": name[:100]}
