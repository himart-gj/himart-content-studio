# 롯데하이마트 경기광주점 — Gemini × Muse 콘텐츠 협업 검수 스튜디오 V6.1

구글 스프레드시트 통합 대장(`1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ`) 및 Google Apps Script V6.1 미디어·원고 스트리밍 API와 실시간 직결되는 순수 프론트엔드 협업 검수 웹앱입니다. (정적 이미지·영상·스냅샷 파일을 GitHub 저장소에 일절 업로드하지 않습니다.)

- **라이브 웹앱**: https://himart-gj.github.io/himart-content-studio/
- **교차검수 통합 대장**: https://docs.google.com/spreadsheets/d/1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ/edit
- **뮤즈검수 Apps Script**: https://script.google.com/d/1zyim4taJv0yt5LxAY0RolsQy_hvLs2AvXgFBSbyDE6XlhH3CUdTIcFBc/edit
- **05_Muse_교차검수센터 (Drive)**: https://drive.google.com/drive/folders/1iY7IVd9IwLnelBZyU8GQ8w39TDqQxbEx

## Apps Script V6.1 연동 및 드라이브 권한 승인 (최초 1회)
1. 웹앱 우측 상단 **[API 설정] → [Apps Script V6.1 코드 복사]**를 클릭합니다.
2. **뮤즈검수 Apps Script 편집기**에 기존 코드를 지우고 붙여넣은 뒤 저장(`Ctrl+S`)합니다.
3. 편집기 상단 실행 버튼 **`[▷ 실행]`**(`authorizeDriveAndMail` 기본 선택됨)을 **딱 1번 클릭**해 구글 드라이브 읽기 권한 팝업에서 **[허용]**을 누릅니다.
4. **배포 > 배포 관리 > 수정(연필 아이콘) > 버전: 새 버전 > 배포**를 누르면(기존 `/exec` 주소 그대로 유지됨) 릴스 최초본·최종본 동시 영상 재생, 커버 원본 팝업, 실제 네이버 블로그 미리보기, 직전 신호 메일 재발송이 모두 실시간 작동합니다.
