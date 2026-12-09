# notepad

비밀번호로 잠긴 나만의 메모장 (최대 10000자). Cloudflare Worker + KV.

사이트: https://notepad.htjworld.workers.dev

## 배포
main에 push하면 GitHub Actions가 배포. 필요한 Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `NOTE_PASSWORD`.
