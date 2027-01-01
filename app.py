"""Lab 1: compare server validation with client-side latency hiding."""

import re
import time

from flask import Flask, jsonify, render_template, request

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024


def validate_registration(data):
    """Use the same deliberately simple rules as static/app.js."""
    errors = {}
    email = data.get("email", "")
    password = data.get("password", "")
    confirm = data.get("confirm", "")
    if not all(isinstance(value, str) for value in (email, password, confirm)):
        return {"form": "Các trường đăng ký phải là chuỗi ký tự."}
    email = email.strip()
    if not email:
        errors["email"] = "Vui lòng nhập email."
    elif not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        errors["email"] = "Email chưa đúng định dạng, ví dụ: an@example.com."
    if len(password) < 8:
        errors["password"] = "Mật khẩu cần ít nhất 8 ký tự."
    if not confirm:
        errors["confirm"] = "Vui lòng xác nhận mật khẩu."
    elif confirm != password:
        errors["confirm"] = "Mật khẩu xác nhận chưa khớp."
    return errors


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/register")
def register():
    started = time.perf_counter()
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(message="Yêu cầu phải là một JSON object."), 400
    delay_ms = data.get("delay_ms", 1000)
    if type(delay_ms) is not int or not 0 <= delay_ms <= 3000:
        return jsonify(message="Độ trễ phải là số nguyên từ 0 đến 3000 ms."), 400
    # Educational stand-in for a slow round trip, NOT a real WAN measurement.
    time.sleep(delay_ms / 1000)
    errors = validate_registration(data)
    return jsonify(
        ok=not errors,
        errors=errors,
        message="Dữ liệu đăng ký hợp lệ. Không tạo hoặc lưu tài khoản."
        if not errors else "Server đã kiểm tra: vui lòng sửa các trường bên dưới.",
        simulated_delay_ms=delay_ms,
        server_elapsed_ms=round((time.perf_counter() - started) * 1000, 2),
    ), 422 if errors else 200


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, threaded=True)
