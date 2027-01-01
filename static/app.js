"use strict";

const fields = ["email", "password", "confirm"];
const trials = [];
let active = 0;
const ms = value => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

document.querySelectorAll(".mobile-nav button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelector(".workspace").dataset.view = button.dataset.view;
    document.querySelectorAll(".mobile-nav button").forEach(item => {
      const selected = item === button;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
  });
});

function validate(data) {
  const errors = {};
  if (!data.email.trim()) errors.email = "Vui lòng nhập email.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) errors.email = "Email chưa đúng định dạng, ví dụ: an@example.com.";
  if (Array.from(data.password).length < 8) errors.password = "Mật khẩu cần ít nhất 8 ký tự.";
  if (!data.confirm) errors.confirm = "Vui lòng xác nhận mật khẩu.";
  else if (data.confirm !== data.password) errors.confirm = "Mật khẩu xác nhận chưa khớp.";
  return errors;
}

function showErrors(form, errors) {
  for (const name of fields) {
    const error = errors[name] || "";
    document.getElementById(`${form.dataset.mode}-${name}-error`).textContent = error;
    form.elements[name].setAttribute("aria-invalid", String(Boolean(error)));
  }
}

function renderHistory() {
  const body = document.getElementById("history-body");
  body.replaceChildren();
  if (!trials.length) {
    const row = body.insertRow();
    const cell = row.insertCell();
    cell.colSpan = 7;
    cell.textContent = "Chưa có kết quả. Thử cùng một dữ liệu trên cả hai form.";
  }
  for (const [i, t] of [...trials.entries()].reverse()) {
    const row = body.insertRow();
    const values = [i + 1, t.mode === "server" ? "A · Server" : "B · Client", `${ms(t.delay)} ms`, t.checkedAt, t.http ? "Có" : "Không", t.outcome, `${ms(t.elapsed)} ms`];
    values.forEach(value => { row.insertCell().textContent = value; });
  }
  const summary = document.getElementById("summary");
  summary.replaceChildren();
  for (const mode of ["server", "client"]) {
    // Compare the same category and delay; successful requests and transport
    // failures must not be mixed into invalid-input response averages.
    const delay = Number(document.getElementById("delay").value);
    const group = trials.filter(t => t.mode === mode && t.invalid && t.delay === delay && !t.failed);
    const item = document.createElement("p");
    item.textContent = `${mode === "server" ? "A" : "B"} · Dữ liệu sai · trễ ${ms(delay)} ms: ${group.length ? ms(group.reduce((sum, t) => sum + t.elapsed, 0) / group.length) + " ms trung bình" : "chưa có mẫu"} (${group.length} mẫu)`;
    summary.append(item);
  }
}

for (const form of document.querySelectorAll("form[data-mode]")) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (form.dataset.busy === "true") return;
    const started = performance.now();
    const mode = form.dataset.mode;
    const data = Object.fromEntries(new FormData(form));
    const delay = Number(document.getElementById("delay").value);
    const invalid = Object.keys(validate(data)).length > 0;
    const result = document.getElementById(`${mode}-result`);
    const button = form.querySelector("button[type=submit]");
    let http = false, failed = false, checkedAt = "Client", outcome = "Dữ liệu sai";
    showErrors(form, {});
    result.className = "result waiting";
    result.querySelector(".elapsed").textContent = "…";
    result.querySelector(".message").textContent = "Đang kiểm tra dữ liệu…";
    result.querySelector(".route").textContent = "";
    form.dataset.busy = "true";
    form.querySelectorAll("input").forEach(input => { input.disabled = true; });
    button.disabled = true;
    active += 1;
    document.querySelectorAll(".controls button, .controls select, #clear").forEach(el => { el.disabled = true; });
    try {
      const localErrors = mode === "client" ? validate(data) : {};
      if (Object.keys(localErrors).length) {
        showErrors(form, localErrors);
        result.querySelector(".message").textContent = "Client phát hiện dữ liệu sai. Không gửi yêu cầu đến server.";
        result.className = "result invalid";
      } else {
        http = true;
        checkedAt = "Server";
        result.querySelector(".message").textContent = `Đang chờ server · độ trễ mô phỏng ${ms(delay)} ms…`;
        const response = await fetch("/api/register", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...data, delay_ms: delay }), signal: AbortSignal.timeout(10000),
        });
        const payload = await response.json();
        if (response.status !== 200 && response.status !== 422) throw new Error(payload.message || "Server trả lỗi.");
        showErrors(form, payload.errors || {});
        outcome = payload.ok ? "Hợp lệ" : "Dữ liệu sai";
        result.className = `result ${payload.ok ? "success" : "invalid"}`;
        result.querySelector(".message").textContent = payload.message;
      }
    } catch (error) {
      failed = true;
      outcome = "Lỗi kết nối/server";
      result.className = "result invalid";
      result.querySelector(".message").textContent = "Không nhận được kết quả. Kiểm tra Flask đang chạy và thử lại.";
    } finally {
      const elapsed = performance.now() - started;
      result.querySelector(".elapsed").textContent = `${ms(elapsed)} ms`;
      result.querySelector(".route").textContent = http ? "Đã gửi 1 yêu cầu HTTP đến server." : "Xử lý tại trình duyệt · 0 yêu cầu HTTP.";
      trials.push({ mode, delay, checkedAt, http, outcome, elapsed, invalid, failed });
      form.dataset.busy = "false";
      form.querySelectorAll("input").forEach(input => { input.disabled = false; });
      button.disabled = false;
      active -= 1;
      if (!active) document.querySelectorAll(".controls button, .controls select, #clear").forEach(el => { el.disabled = false; });
      renderHistory();
    }
  });
}

function fillPreset(valid) {
  for (const form of document.querySelectorAll("form[data-mode]")) {
    form.elements.email.value = valid ? "an@example.com" : "abc";
    form.elements.password.value = valid ? "Lab1demo123" : "123";
    form.elements.confirm.value = valid ? "Lab1demo123" : "456";
    showErrors(form, {});
  }
}
document.getElementById("invalid").addEventListener("click", () => fillPreset(false));
document.getElementById("valid").addEventListener("click", () => fillPreset(true));
document.getElementById("delay").addEventListener("change", renderHistory);
document.getElementById("clear").addEventListener("click", () => { trials.length = 0; renderHistory(); });
document.getElementById("export").addEventListener("click", () => {
  const rows = [["trial", "form", "simulated_delay_ms", "checked_at", "http_sent", "outcome", "response_ms", "failed"]];
  trials.forEach((t, i) => rows.push([i + 1, t.mode, t.delay, t.checkedAt, t.http, t.outcome, t.elapsed.toFixed(2), t.failed]));
  const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = "lab1-results.csv"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
renderHistory();
