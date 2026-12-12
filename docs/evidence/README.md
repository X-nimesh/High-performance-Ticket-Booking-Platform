# Frontend Verification Evidence

These images were captured on 2026-12-11 from the rebuilt Compose frontend at
`http://localhost:8080`, using a headless Brave/Chromium session. The form was filled and
submitted against the running API through nginx.

They are local UI evidence only. They are **not** production traffic, a benchmark, proof
of booking correctness, or proof of zero double bookings. The `501` is the expected
response while the booking transaction remains human-owned.

## Initial state

![Booking console initial state](frontend-initial.jpg)

## Real 501 response after form submission

![Booking console showing the real 501 response](frontend-501.jpg)

The result panel shows the actual status, latency, request ID, response body, and session
history. The UI does not convert the `501` into a simulated success.
