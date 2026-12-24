# 롯데하이마트 경기광주점 — Gemini × Muse 콘텐츠 협업 검수 스튜디오 V5.0

구글 스프레드시트 통합 대장(`1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ`) 및 Google Apps Script 웹앱 API와 실시간 직결되는 순수 프론트엔드 협업 검수 웹앱입니다. (정적 이미지·영상·스냅샷 파일을 GitHub 저장소에 직접 적재하지 않고 시트·드라이브 원본만 실시간 조회합니다.)

- **라이브 웹앱**: https://himart-gj.github.io/himart-content-studio/
- **교차검수 통합 대장 (V5.0)**: https://docs.google.com/spreadsheets/d/1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ/edit
- **05_Muse_교차검수센터 (Drive)**: https://drive.google.com/drive/folders/1iY7IVd9IwLnelBZyU8GQ8w39TDqQxbEx

## Apps Script V5.0 연동 방법 (1회)
1. 통합 대장 구글 시트 상단 메뉴 **확장 프로그램 > Apps Script**(`뮤즈검수`)를 엽니다.
2. 웹앱 우측 상단 **[API 설정] → [Apps Script V5.0 전체 코드 복사하기]** 버튼으로 코드를 복사해 붙여넣고 저장(`Ctrl+S`)합니다.
3. **배포 > 새 배포** (또는 기존 배포의 **배포 관리 > 수정(연필) > 새 버전**) → 유형: **웹 앱**, 다음 사용자 인증 정보로 실행: **나**, 액세스 권한이 있는 사용자: **모든 사용자**로 배포합니다.
4. 발급된 `https://script.google.com/macros/s/.../exec` URL을 웹앱 **[API 설정]**에 붙여넣고 **[API 연결 및 동기화]**를 누르면 시트 5개 탭, 드라이브 `post_data.json` 원고·이미지, 승인/재수정 기록 및 메타광고 의뢰 Gmail 신호가 실시간 연동됩니다.
