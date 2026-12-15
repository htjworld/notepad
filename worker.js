const MAX = 10000; // 글자수 (사진·영상 제외)
const FILE = 25 * 1024 * 1024; // KV 값 하나 최대
const STORE = 950 * 1024 * 1024; // KV 무료 1GB, 메모용 여유분 남김
const VID_SEC = 60;
const TOKEN = /\[\[(img|vid):(\w{12})\]\]/g; // 메모 본문 속 첨부 표시

// String.raw: 아래 클라이언트 코드의 \n, 정규식 \ 이 그대로 나가도록
const HTML = String.raw`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Notepad</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='%23555' d='M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z'/></svg>">
<style>
:root{--bg:#fafafa;--fg:#111;--mute:#888;--line:#ddd;--over:#d33}
@media (prefers-color-scheme:dark){:root{--bg:#111;--fg:#eee;--mute:#777;--line:#333;--over:#f66}}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--fg);font:18px/1.8 system-ui,sans-serif;height:100vh;display:flex}
input,button{font:inherit;color:inherit;background:none;border:0;outline:0}
#lock,#app{margin:auto;display:flex;flex-direction:column;align-items:center;gap:16px}
#row{position:relative}
#row .btn{position:absolute;left:calc(100% + 16px);top:50%;transform:translateY(-50%);white-space:nowrap}
#pw{width:200px;font-size:32px;text-align:center;letter-spacing:.3em;border-bottom:2px solid var(--line)}
@media (max-width:420px){#pw{width:140px}#row .btn{padding:8px 20px}#foot{gap:8px}#msg,#n{font-size:13px}}
#pw:focus{border-color:var(--fg)}
#pw::placeholder{font-size:18px;letter-spacing:0;color:var(--mute)}
#err,#msg{font-size:15px;color:var(--mute);min-height:1.8em}
#msg.bad{color:var(--over)}
#app{display:none;width:100%;max-width:720px;height:100%;padding:24px 16px 16px}
@media (max-width:820px){#app{padding-top:64px}}
#t{flex:1;width:100%;overflow:auto;padding:20px;border:1px solid var(--line);border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere;outline:0}
#t:focus{border-color:var(--mute)}
#app.view #t{border-color:transparent}
#t img,#t video{display:block;max-width:100%;max-height:70vh;margin:8px 0;border-radius:8px}
.up{display:inline-block;padding:0 10px;border:1px dashed var(--line);border-radius:6px;color:var(--mute);font-size:14px}
.up::after{content:attr(data-p)}
#foot{display:grid;grid-template-columns:1fr auto 1fr;align-items:start;gap:16px;width:100%}
#n{justify-self:end;font-size:14px;color:var(--mute);white-space:nowrap}
#n.over{color:var(--over)}
.btn{font-size:16px;padding:8px 32px;border:1px solid var(--fg);border-radius:999px;cursor:pointer}
.btn:hover{background:var(--fg);color:var(--bg)}
#tl{position:fixed;top:16px;left:16px;display:flex;gap:4px}
#tl button{display:flex;padding:6px;color:var(--mute);cursor:pointer}
#tl button:hover{color:var(--fg)}
#app.view #add,#app.view #save,#app:not(.view) #edit{display:none}
</style>
<form id="lock"><span id="row"><input id="pw" type="password" inputmode="numeric" placeholder="비밀번호" aria-label="비밀번호" autofocus><button class="btn">열기</button></span><span id="err"></span></form>
<div id="app"><span id="tl"><button id="back" aria-label="뒤로" title="뒤로"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg></button><button id="edit" aria-label="편집" title="편집"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg></button><button id="add" aria-label="사진·동영상 첨부" title="사진·동영상 첨부"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 6v11.5a4 4 0 0 1-8 0V5a2.5 2.5 0 0 1 5 0v10.5a1 1 0 0 1-2 0V6H10v9.5a2.5 2.5 0 0 0 5 0V5a4 4 0 0 0-8 0v12.5a5.5 5.5 0 0 0 11 0V6h-1.5z"/></svg></button></span><input id="pick" type="file" accept="image/*,video/*" multiple hidden><div id="t" aria-label="메모" spellcheck="false"></div><div id="foot"><span id="msg"></span><button id="save" class="btn">저장</button><span id="n"></span></div></div>
<script>
let pw, dirty = false, busy = 0;
const MAX = ${MAX}, FILE = ${FILE}, VID_SEC = ${VID_SEC}, TOKEN = /${TOKEN.source}/g;
const api = async (url, method, body) => {
  try { return await fetch(url, { method, body, headers: { "x-pw": pw } }); } // Blob이면 content-type 자동
  catch { return new Response("네트워크 오류: 연결을 확인해 주세요", { status: 599 }); }
};
const say = (s, bad) => { msg.textContent = s; msg.classList.toggle("bad", !!bad); };
const mode = edit => { app.classList.toggle("view", !edit); t.contentEditable = edit; if (edit) t.focus(); };
// <img src>는 브라우저가 직접 받아서 비밀번호 헤더를 못 붙임 → 직접 받아 blob URL로 꽂음 (화면에 보일 때만)
const lazy = new IntersectionObserver(es => es.forEach(async x => {
  if (!x.isIntersecting) return;
  lazy.unobserve(x.target);
  const r = await api("/f/" + x.target.dataset.id);
  if (r.ok) x.target.src = URL.createObjectURL(await r.blob());
}));
const media = (k, id, src) => {
  const e = document.createElement(k === "img" ? "img" : "video");
  e.dataset.k = k; e.dataset.id = id; e.contentEditable = false;
  if (k === "vid") e.controls = true;
  if (src) e.src = src; else lazy.observe(e);
  return e;
};
const render = s => {
  t.querySelectorAll("[src^=blob]").forEach(e => URL.revokeObjectURL(e.src));
  t.replaceChildren(); let i = 0;
  for (const m of s.matchAll(TOKEN)) { t.append(s.slice(i, m.index), media(m[1], m[2])); i = m.index + m[0].length; }
  t.append(s.slice(i)); tail();
};
// 끝이 줄바꿈이나 첨부면 마지막 줄이 안 보여 커서를 못 놓음 → 자리표시 <br> (저장 땐 무시됨)
const tail = () => { const l = t.lastChild; if (l?.dataset?.id || l?.data?.endsWith("\n")) t.append(document.createElement("br")); };
// 편집창 → 글자. 브라우저가 Enter마다 만드는 <div>를 줄 하나로, 빈 줄의 <br>(자리표시)은 무시
// (innerText는 빈 줄을 두 줄로 세서 저장할 때마다 빈 줄이 늘어남)
const ser = () => {
  let s = "";
  const block = n => /^(DIV|P)$/.test(n.nodeName);
  const walk = el => {
    for (const c of el.childNodes) {
      if (c.nodeType === 3) s += c.data;
      else if (c.dataset?.id) s += "[[" + c.dataset.k + ":" + c.dataset.id + "]]";
      else if (c.nodeName === "BR") { if (c.nextSibling) s += "\n"; }
      else if (block(c)) {
        if (s && !s.endsWith("\n")) s += "\n";
        const at = s.length; walk(c);
        if (s.length === at || !s.endsWith("\n")) s += "\n";
      } else walk(c);
    }
  };
  walk(t);
  return t.lastChild && block(t.lastChild) ? s.slice(0, -1) : s;
};
const count = () => {
  const l = ser().replace(TOKEN, "").length;
  n.textContent = l.toLocaleString() + " / " + MAX.toLocaleString();
  n.classList.toggle("over", l > MAX);
};
// 커서 위치에 "업로드 중" 자리표시 넣기 (커서가 메모 밖이면 맨 끝)
const ph = () => {
  const s = getSelection();
  if (!s.rangeCount || !t.contains(s.anchorNode)) { t.focus(); s.selectAllChildren(t); s.collapseToEnd(); }
  const r = s.getRangeAt(0), p = document.createElement("span");
  p.className = "up"; p.contentEditable = false; p.dataset.p = "대기 중…";
  r.deleteContents(); r.insertNode(p); r.setStartAfter(p); r.collapse(true); s.removeAllRanges(); s.addRange(r);
  return p;
};
const shrinkImg = async (f, p) => {
  let bm;
  try { bm = await createImageBitmap(f); } catch { throw Error("이 브라우저에서 열 수 없는 이미지예요: " + f.name); }
  if (f.size <= FILE) return f;
  p.dataset.p = "이미지 압축 중…";
  const c = document.createElement("canvas"), type = c.toDataURL("image/webp").startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
  for (let s = 1; s > 0.1; s *= 0.8) { // 원본 크기부터, 안 되면 20%씩 축소
    c.width = bm.width * s; c.height = bm.height * s;
    c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, type, 0.9));
    if (b && b.size <= FILE) return b;
  }
  throw Error("이미지를 25MB 이하로 줄이지 못했어요: " + f.name);
};
// 영상은 전부 Mediabunny로 읽음: <video>는 백그라운드 탭에서 로딩이 미뤄져 멈추고,
// WebCodecs 변환은 영상 길이보다 빠르고 다른 탭에 가 있어도 계속 돎
const shrinkVid = async (f, p) => {
  p.dataset.p = "동영상 확인 중…";
  let mb;
  try { mb = await import("https://cdn.jsdelivr.net/npm/mediabunny@1.66.7/+esm"); } catch { throw Error("영상 도구를 불러오지 못했어요. 연결을 확인해 주세요"); }
  const open = () => new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(f) });
  let vt, d;
  try { const i = open(); vt = await i.getPrimaryVideoTrack(); d = await i.computeDuration(); } catch {}
  if (!vt || !await vt.canDecode()) throw Error("이 브라우저에서 열 수 없는 영상이에요: " + f.name);
  if (!isFinite(d) || !d) throw Error("영상 길이를 알 수 없어요: " + f.name);
  if (d > VID_SEC) throw Error("동영상은 " + VID_SEC + "초까지만 올릴 수 있어요 (" + Math.ceil(d) + "초): " + f.name);
  if (f.size <= FILE) return f;
  const w = vt.displayWidth, h = vt.displayHeight;
  for (const [short, q] of [[720, 0.9], [480, 0.6]]) { // 1차 720p, 넘치면 2차 480p 화질 낮춰서
    const s = Math.min(1, short / Math.min(w, h)), output = new mb.Output({ format: new mb.Mp4OutputFormat(), target: new mb.BufferTarget() });
    const c = await mb.Conversion.init({ input: open(), output, showWarnings: false, video: { // 소리는 그대로 복사 (~256kbps 몫 빼둠)
      width: Math.round(w * s / 2) * 2, height: Math.round(h * s / 2) * 2, fit: "fill", bitrate: Math.min(FILE * 8 * q / d - 320e3, 5e6) } });
    if (!c.isValid) throw Error("이 영상은 압축할 수 없는 형식이에요: " + f.name);
    c.onProgress = x => p.dataset.p = "동영상 압축 중 " + Math.floor(x * 100) + "%";
    await c.execute();
    const b = new Blob([output.target.buffer], { type: "video/mp4" });
    if (b.size <= FILE) return b;
  }
  throw Error("압축해도 25MB를 넘어요: " + f.name);
};
const upload = async files => {
  const jobs = [];
  for (const f of files) {
    const k = /^image\//.test(f.type) ? "img" : /^video\//.test(f.type) ? "vid" : "";
    if (k) jobs.push([f, k, ph()]); else say("이미지나 동영상만 올릴 수 있어요: " + f.name, 1);
  }
  busy += jobs.length;
  for (const [f, k, p] of jobs) { // 하나씩 차례로
    try {
      if (!p.isConnected) continue; // 기다리는 동안 지운 경우
      const b = k === "img" ? await shrinkImg(f, p) : await shrinkVid(f, p);
      p.dataset.p = "업로드 중…";
      const r = await api("/f", "POST", b);
      if (!r.ok) throw Error(await r.text());
      const id = await r.text();
      if (p.isConnected) { p.replaceWith(media(k, id, URL.createObjectURL(b))); tail(); dirty = true; }
    } catch (e) { p.remove(); say(e.message, 1); }
    finally { busy--; }
  }
  count();
};
lock.onsubmit = async e => {
  e.preventDefault();
  pw = document.getElementById("pw").value;
  const r = await api("/note");
  if (!r.ok) return err.textContent = await r.text();
  const s = await r.text();
  err.textContent = ""; dirty = false; render(s); say("");
  lock.style.display = "none"; app.style.display = "flex"; count(); mode(!s);
};
t.oninput = () => { count(); say(""); dirty = true; };
t.onpaste = e => {
  e.preventDefault(); // 서식 붙여넣기 막고 글자·파일만
  const f = [...e.clipboardData.files];
  if (f.length) upload(f); else document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
};
t.ondrop = e => {
  if (!e.dataTransfer.files.length) return; // 글자 드래그는 기본 동작
  e.preventDefault();
  if (t.contentEditable !== "true") return say("편집을 누른 뒤에 놓아주세요", 1);
  const c = document.caretPositionFromPoint?.(e.clientX, e.clientY) || document.caretRangeFromPoint?.(e.clientX, e.clientY);
  if (c) getSelection().collapse(c.offsetNode || c.startContainer, c.offset ?? c.startOffset);
  upload([...e.dataTransfer.files]);
};
// 메모 밖에 파일을 떨어뜨려도 브라우저가 그 파일로 이동하지 않게
addEventListener("dragover", e => e.dataTransfer.types.includes("Files") && e.preventDefault());
addEventListener("drop", e => e.dataTransfer.files.length && e.preventDefault());
add.onclick = () => pick.click();
pick.onchange = () => { upload([...pick.files]); pick.value = ""; };
edit.onclick = () => { mode(true); say(""); };
const persist = async () => {
  if (busy) return say("업로드가 끝나면 저장해 주세요", 1);
  const r = await api("/note", "PUT", ser());
  if (!r.ok) return say(await r.text(), 1);
  dirty = false;
  say("저장됨 " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }));
  return true;
};
save.onclick = async () => { if (await persist()) mode(false); };
back.onclick = async () => {
  if ((dirty || busy) && !confirm("저장 안 한 내용이 있어요. 나갈까요?")) return;
  pw = ""; render(""); document.getElementById("pw").value = ""; say(""); dirty = false;
  app.style.display = "none"; lock.style.display = "flex"; document.getElementById("pw").focus();
};
// 업로드·압축 중이거나 저장 안 했으면 탭 닫기 전에 확인창
onbeforeunload = e => { if (dirty || busy) e.preventDefault(); };
// Ctrl+S: 저장만 하고 계속 편집 / Esc: 바뀐 게 있으면 저장하고 보기 모드
// e.code: 한글 입력 상태(ㄴ)여도 S 키로 인식
onkeydown = e => {
  if (app.style.display !== "flex" || app.classList.contains("view")) return;
  if ((e.ctrlKey || e.metaKey) && e.code === "KeyS") { e.preventDefault(); persist(); }
  else if (e.key === "Escape" && !e.isComposing) { e.preventDefault(); dirty ? save.click() : mode(false); }
};
</script>`;

const txt = (status, s) => new Response(s, { status });
const mb = n => Math.round(n / 1048576) + "MB";

function ok(pw, secret) {
  const a = new TextEncoder().encode(pw || ""), b = new TextEncoder().encode(secret);
  return a.length === b.length && crypto.subtle.timingSafeEqual(a, b);
}

async function files(env) {
  const out = []; let cursor;
  do {
    const r = await env.NOTES.list({ prefix: "f:", cursor });
    out.push(...r.keys); cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return out;
}

async function serve(env, id) {
  const { value, metadata } = await env.NOTES.getWithMetadata("f:" + id, "arrayBuffer");
  if (!value) return txt(404, "파일이 없어요");
  // no-store: 캐시에 남으면 비밀번호 없이 다시 열릴 수 있음
  return new Response(value, { headers: { "content-type": metadata.type, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

async function upload(req, env) {
  const type = req.headers.get("content-type") || "";
  if (!/^(image|video)\//.test(type)) return txt(415, "이미지나 동영상만 올릴 수 있어요");
  if (+req.headers.get("content-length") > FILE) return txt(413, "파일이 25MB를 넘어요");
  const body = await req.arrayBuffer(), size = body.byteLength;
  if (size > FILE) return txt(413, "파일이 25MB를 넘어요");
  const used = (await files(env)).reduce((s, k) => s + (k.metadata?.size || 0), 0);
  if (used + size > STORE) return txt(507, `저장 공간이 다 찼어요 (${mb(used)} / ${mb(STORE)}). 안 쓰는 사진·동영상을 지우고 저장하면 비워져요`);
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  await env.NOTES.put("f:" + id, body, { metadata: { type, size } });
  return new Response(id);
}

async function saveNote(req, env) {
  const text = await req.text(), len = text.replace(TOKEN, "").length;
  if (len > MAX) return txt(413, `${MAX.toLocaleString()}자를 넘어요 (${len.toLocaleString()}자)`);
  await env.NOTES.put("note", text);
  // 본문에서 빠진 첨부는 여기서 삭제 (붙여넣고 저장 안 한 것도 포함)
  const keep = new Set([...text.matchAll(TOKEN)].map(m => "f:" + m[2]));
  await Promise.all((await files(env)).filter(k => !keep.has(k.name)).map(k => env.NOTES.delete(k.name)));
  return new Response("ok");
}

async function route(req, env) {
  const p = new URL(req.url).pathname, m = req.method, f = p.match(/^\/f\/(\w{12})$/);
  if (p !== "/note" && p !== "/f" && !f) return new Response(HTML, { headers: { "content-type": "text/html; charset=utf-8" } });
  if (!ok(req.headers.get("x-pw"), env.NOTE_PASSWORD)) return txt(401, "비밀번호가 틀렸어요");
  if (f && m === "GET") return serve(env, f[1]);
  if (p === "/note" && m === "GET") return new Response((await env.NOTES.get("note")) || "");
  if (p === "/f" && m === "POST") return upload(req, env);
  if (p === "/note" && m === "PUT") return saveNote(req, env);
  return txt(405, "method not allowed");
}

export default {
  async fetch(req, env) {
    try {
      return await route(req, env);
    } catch (e) {
      // KV 무료 한도: 쓰기·삭제·목록 각각 하루 1,000회, 00:00 UTC(오전 9시) 초기화
      if (/for the day/i.test(e.message)) return txt(429, "오늘 저장 한도(하루 1,000회)를 다 썼어요. 오전 9시에 풀려요");
      return txt(500, "서버 오류: " + e.message);
    }
  },
};
