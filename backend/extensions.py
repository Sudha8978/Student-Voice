from flask import request
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address


limiter = Limiter(key_func=get_remote_address)


def auth_rate_limit_key():
    data = request.get_json(silent=True) or {}
    username = data.get("username", "")
    if not isinstance(username, str):
        username = ""

    return f"{get_remote_address()}:{username.strip().casefold()[:100]}"
