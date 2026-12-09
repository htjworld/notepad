const MAX = 10000;

const HTML = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Notepad</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='%23555' d='M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z'/></svg>">
<style>
:root{--bg:#fafafa;--fg:#111;--mute:#888;--line:#ddd;--over:#d33}
@media (prefers-color-scheme:dark){:root{--bg:#111;--fg:#eee;--mute:#777;--line:#333;--over:#f66}}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--fg);font:18px/1.8 system-ui,sans-serif;height:100vh;display:flex}
input,textarea,button{font:inherit;color:inherit;background:none;border:0;outline:0}
#lock,#app{margin:auto;display:flex;flex-direction:column;align-items:center;gap:16px}
#row{position:relative}
#row .btn{position:absolute;left:calc(100% + 16px);top:50%;transform:translateY(-50%);white-space:nowrap}
#pw{width:200px;font-size:32px;text-align:center;letter-spacing:.3em;border-bottom:2px solid var(--line)}
@media (max-width:420px){#pw{width:140px}#row .btn{padding:8px 20px}#foot{gap:8px}#msg,#n{font-size:13px}}
#pw:focus{border-color:var(--fg)}
#pw::placeholder{font-size:18px;letter-spacing:0;color:var(--mute)}
#err,#msg{font-size:15px;color:var(--mute);min-height:1.8em}
#app{display:none;width:100%;max-width:720px;height:100%;padding:24px 16px 16px}
@media (max-width:820px){#app{padding-top:64px}}
textarea{flex:1;width:100%;resize:none;padding:20px;border:1px solid var(--line);border-radius:12px}
textarea:focus{border-color:var(--mute)}
#foot{display:grid;grid-template-columns:1fr auto 1fr;align-items:start;gap:16px;width:100%}
#n{justify-self:end;font-size:14px;color:var(--mute)}
#msg,#n{white-space:nowrap}
#n.over{color:var(--over)}
.btn{font-size:16px;padding:8px 32px;border:1px solid var(--fg);border-radius:999px;cursor:pointer}
.btn:hover{background:var(--fg);color:var(--bg)}
#back{position:fixed;top:16px;left:16px;display:flex;padding:6px;color:var(--mute);cursor:pointer}
#back:hover{color:var(--fg)}
</style>
<form id="lock"><span id="row"><input id="pw" type="password" inputmode="numeric" placeholder="비밀번호" aria-label="비밀번호" autofocus><button class="btn">열기</button></span><span id="err"></span></form>
<div id="app"><button id="back" aria-label="뒤로"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg></button><textarea id="t" aria-label="메모" spellcheck="false"></textarea><div id="foot"><span id="msg"></span><button id="save" class="btn">저장</button><span id="n"></span></div></div>
<script>
let pw, dirty = false;
const MAX = ${MAX};
const count = () => {
  const over = t.value.length > MAX;
  if (over) t.value = t.value.slice(0, MAX); // 넘친 부분은 잘라서 서버엔 MAX자까지만 감
  n.textContent = t.value.length.toLocaleString() + " / " + MAX.toLocaleString();
  n.classList.toggle("over", over);
};
const api = (method, body) => fetch("/note", { method, body, headers: { "x-pw": pw } });
lock.onsubmit = async e => {
  e.preventDefault(); pw = document.getElementById("pw").value;
  const r = await api("GET");
  if (!r.ok) return err.textContent = "틀렸어요";
  err.textContent = ""; dirty = false;
  t.value = await r.text(); count(); lock.style.display = "none"; app.style.display = "flex"; t.focus();
};
t.oninput = () => { count(); msg.textContent = ""; dirty = true; };
save.onclick = async () => {
  const r = await api("PUT", t.value);
  if (r.ok) dirty = false;
  msg.textContent = r.ok ? "저장됨 " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }) : await r.text();
};
back.onclick = () => {
  if (dirty && !confirm("저장 안 한 내용이 있어요. 나갈까요?")) return;
  pw = t.value = document.getElementById("pw").value = msg.textContent = "";
  app.style.display = "none"; lock.style.display = "flex"; document.getElementById("pw").focus();
};
// e.code: 한글 입력 상태(ㄴ)여도 S 키로 인식
onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.code === "KeyS" && app.style.display === "flex") { e.preventDefault(); save.click(); } };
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
