<div align="center">

# notepad

비밀번호 하나로 여는 나만의 메모장

[notepad.htjworld.workers.dev](https://notepad.htjworld.workers.dev)

</div>

<p align="center">
  <img src="docs/lock.png" width="49%" alt="잠금 화면">
  <img src="docs/note.png" width="49%" alt="저장된 메모 화면">
</p>

> 개인 용도로 쓰는 메모장입니다.

여러 컴퓨터를 오가며 사양 같은 걸 적어둘 곳이 필요해서 만들었습니다.
로그인 설치 없이, 주소만 열면 작동합니다.

## 사용법

1. 비밀번호 입력 → **열기**
2. 메모 작성 → **저장** 또는 `Ctrl + S` / `⌘ + S`
3. 다른 컴퓨터에서 같은 주소로 열기

최대 10,000자 · 라이트/다크 모드 자동

## 구조

Cloudflare Workers + KV, 파일 하나(`worker.js`)로 동작합니다.

## 배포

`main`에 push하면 GitHub Actions가 배포합니다.

| Secret | |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Workers 편집 권한 토큰 |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare 계정 ID |
| `NOTE_PASSWORD` | 메모장 비밀번호 |
