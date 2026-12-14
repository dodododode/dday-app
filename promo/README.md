# together.dday 인스타 자동 업로드

- `schedule.json`: 예약표 (번호, 올릴 시각 KST, 종류 image/reel, 파일, 글). 여기 한 줄 넣으면 예약 끝.
- `media/`: 게시물 JPG(1080×1350), 릴스 MP4(1080×1920). GitHub Pages 주소로 인스타에 전달돼요.
- `.github/workflows/promo.yml`: 매일 20:05 KST(실패 시 20:35)에 시간이 된 항목을 인스타 공식 API로 올려요. 수동 실행도 가능.
- `state.json`: 올라간 항목 기록 (중복 방지).
- 필요한 GitHub Secrets: `IG_ACCESS_TOKEN`, `IG_USER_ID` (together.dday 계정).
