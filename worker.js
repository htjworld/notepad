const MAX = 10000;

const HTML = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Notepad</title>
<style>body{font:16px system-ui;margin:16px;max-width:900px}textarea{width:100%;height:70vh;font:14px monospace;box-sizing:border-box}#app{display:none}</style>
<form id="lock"><input id="pw" type="password" placeholder="비밀번호" autofocus> <button>열기</button> <span id="err"></span></form>
<div id="app"><textarea id="t" maxlength="${MAX}"></textarea><br><button id="save">저장</button> <span id="msg"></span></div>
<script>
let pw;
const api = (method, body) => fetch("/note", { method, body, headers: { "x-pw": pw } });
lock.onsubmit = async e => {
  e.preventDefault(); pw = document.getElementById("pw").value;
  const r = await api("GET");
  if (!r.ok) return err.textContent = "틀림";
  t.value = await r.text(); lock.style.display = "none"; app.style.display = "block";
};
save.onclick = async () => { const r = await api("PUT", t.value); msg.textContent = r.ok ? "저장됨 " + new Date().toLocaleTimeString() : await r.text(); };
</script>`;

function ok(pw, secret) {
  const a = new TextEncoder().encode(pw || ""), b = new TextEncoder().encode(secret);
  return a.length === b.length && crypto.subtle.timingSafeEqual(a, b);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname !== "/note") return new Response(HTML, { headers: { "content-type": "text/html; charset=utf-8" } });
    if (!ok(req.headers.get("x-pw"), env.NOTE_PASSWORD)) return new Response("unauthorized", { status: 401 });

    if (req.method === "GET") return new Response((await env.NOTES.get("note")) || "");
    if (req.method !== "PUT") return new Response("method not allowed", { status: 405 });

    const text = await req.text();
    if (text.length > MAX) return new Response(`${MAX}자 초과 (${text.length})`, { status: 413 });
    await env.NOTES.put("note", text);
    return new Response("ok");
  },
};
