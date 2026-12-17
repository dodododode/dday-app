
## 통계 기록
매 실행마다 `stats.mjs`가 팔로워 수, 오늘 프로필 방문·링크 누름, 게시물별 조회·도달·좋아요·댓글·저장·공유를 `insights.json`에 저장합니다. 권한이 없는 항목은 `errors`에 이유가 남습니다.

## 배경음악
`music/make_music.py`가 릴스 배경음악을 직접 만들어요(샘플 없이 코드로 합성, 저작권 걱정 없음). 스타일: sweet·xmas·lofi·bright.
`python3 promo/music/make_music.py sweet 16 out.wav 7` → ffmpeg로 영상에 합치기.
