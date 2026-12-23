// The published site replays recorded responses and needs no API.
// Live mode is for local development only: serve this folder on 127.0.0.1 or
// localhost, start the private demo API, and open the page with ?live=1.
// app.js refuses any address that is not on this computer.
window.DEMO_API_BASE_URL = "http://127.0.0.1:8001";
