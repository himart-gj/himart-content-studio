const IMG_REELS_HERO = "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20720%201280%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22g1%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%231E293B%22/%3E%3Cstop%20offset%3D%2250%25%22%20stop-color%3D%22%230F172A%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%231E3A8A%22/%3E%3C/linearGradient%3E%3CradialGradient%20id%3D%22r1%22%20cx%3D%220.75%22%20cy%3D%220.2%22%20r%3D%220.6%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%2393C5FD%22%20stop-opacity%3D%220.35%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%230F172A%22%20stop-opacity%3D%220%22/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect%20width%3D%22720%22%20height%3D%221280%22%20fill%3D%22url%28%23g1%29%22/%3E%3Crect%20width%3D%22720%22%20height%3D%221280%22%20fill%3D%22url%28%23r1%29%22/%3E%3Crect%20x%3D%2284%22%20y%3D%22250%22%20width%3D%22248%22%20height%3D%22740%22%20rx%3D%228%22%20fill%3D%22%23334155%22%20stroke%3D%22%2364748B%22%20stroke-width%3D%222%22/%3E%3Cline%20x1%3D%22208%22%20y1%3D%22250%22%20x2%3D%22208%22%20y2%3D%22990%22%20stroke%3D%22%231E293B%22%20stroke-width%3D%223%22/%3E%3Cline%20x1%3D%2284%22%20y1%3D%22610%22%20x2%3D%22332%22%20y2%3D%22610%22%20stroke%3D%22%231E293B%22%20stroke-width%3D%223%22/%3E%3Crect%20x%3D%22364%22%20y%3D%22340%22%20width%3D%22252%22%20height%3D%22650%22%20rx%3D%228%22%20fill%3D%22%23475569%22%20stroke%3D%22%2394A3B8%22%20stroke-width%3D%222%22/%3E%3Ccircle%20cx%3D%22490%22%20cy%3D%22510%22%20r%3D%2278%22%20fill%3D%22%230F172A%22%20stroke%3D%22%23CBD5E1%22%20stroke-width%3D%224%22/%3E%3Ccircle%20cx%3D%22490%22%20cy%3D%22810%22%20r%3D%2278%22%20fill%3D%22%230F172A%22%20stroke%3D%22%23CBD5E1%22%20stroke-width%3D%224%22/%3E%3C/svg%3E";
const IMG_BLOG_LIVING = "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20960%20720%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22bg%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23F8FAFC%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23E2E8F0%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22960%22%20height%3D%22720%22%20fill%3D%22url%28%23bg%29%22/%3E%3Crect%20x%3D%2260%22%20y%3D%2290%22%20width%3D%22380%22%20height%3D%22440%22%20rx%3D%226%22%20fill%3D%22%23E0F2FE%22%20stroke%3D%22%23CBD5E1%22%20stroke-width%3D%224%22/%3E%3Cline%20x1%3D%22250%22%20y1%3D%2290%22%20x2%3D%22250%22%20y2%3D%22530%22%20stroke%3D%22%23CBD5E1%22%20stroke-width%3D%224%22/%3E%3Crect%20x%3D%22500%22%20y%3D%22110%22%20width%3D%22400%22%20height%3D%22420%22%20rx%3D%226%22%20fill%3D%22%23FFFFFF%22%20stroke%3D%22%23CBD5E1%22%20stroke-width%3D%222%22/%3E%3Crect%20x%3D%22740%22%20y%3D%22140%22%20width%3D%22140%22%20height%3D%22370%22%20rx%3D%224%22%20fill%3D%22%23F1F5F9%22%20stroke%3D%22%2394A3B8%22%20stroke-width%3D%222%22/%3E%3Cline%20x1%3D%22810%22%20y1%3D%22140%22%20x2%3D%22810%22%20y2%3D%22510%22%20stroke%3D%22%2394A3B8%22%20stroke-width%3D%222%22/%3E%3Crect%20x%3D%22160%22%20y%3D%22470%22%20width%3D%22480%22%20height%3D%22140%22%20rx%3D%2224%22%20fill%3D%22%23FFFFFF%22%20stroke%3D%22%23CBD5E1%22%20stroke-width%3D%222%22/%3E%3C/svg%3E";
const IMG_BLOG_DETAIL = "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20960%20720%22%3E%3Crect%20width%3D%22960%22%20height%3D%22720%22%20fill%3D%22%23F1F5F9%22/%3E%3Crect%20x%3D%220%22%20y%3D%220%22%20width%3D%22474%22%20height%3D%22354%22%20fill%3D%22%23FDFEFF%22%20stroke%3D%22%23CBD5E1%22%20stroke-width%3D%222%22/%3E%3Crect%20x%3D%220%22%20y%3D%22366%22%20width%3D%22474%22%20height%3D%22354%22%20fill%3D%22%23F8FAFC%22%20stroke%3D%22%23CBD5E1%22%20stroke-width%3D%222%22/%3E%3Crect%20x%3D%22486%22%20y%3D%220%22%20width%3D%22474%22%20height%3D%22330%22%20fill%3D%22%23FDFEFF%22%20stroke%3D%22%23CBD5E1%22%20stroke-width%3D%222%22/%3E%3Crect%20x%3D%22486%22%20y%3D%22366%22%20width%3D%22474%22%20height%3D%22354%22%20fill%3D%22%23CBD5E1%22%20stroke%3D%22%2394A3B8%22%20stroke-width%3D%222%22/%3E%3Crect%20x%3D%22486%22%20y%3D%22332%22%20width%3D%22474%22%20height%3D%2232%22%20fill%3D%22%23FEF3C7%22/%3E%3C/svg%3E";

const GAS_BRIDGE_SOURCE = "// ============================================================================\n// 롯데하이마트 경기광주점 Gemini ↔ Muse 교차검수 통합 브릿지 (Apps Script V2.0)\n// 1) 5분 주기 자동 Gmail 신호 발송기 (기존 기능 100% 유지)\n// 2) GitHub 배포 웹앱(himart-content-studio) 실시간 시트 조회 & 원클릭 재푸시/강제승인 API\n// ============================================================================\n\nvar SPREADSHEET_ID = \"1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ\";\nvar MASTER_CROSSLOCK_ID = \"1BHfwuJ7zMrWlItQGU35QZSdXAS62HRj8grDR_4fPzqs\";\nvar REELS_QUEUE_ID = \"1rZnhmHqHYsWEeJvhI8LFuzPZuOUPW9q4zN1V_nHrWvQ\";\nvar ADMIN_PIN = \"1044\";\n\nvar SHEET_CONFIGS = [\n  { key: \"plan\",  name: \"01_주간계획안_검수\", tag: \"MUSE-주간기획\", feedbackCol: 8, tokenCol: 12, handledCol: 13, updatedCol: 14 },\n  { key: \"reels\", name: \"02_릴스_영상검수\",   tag: \"MUSE-릴스\",     feedbackCol: 9, tokenCol: 13, handledCol: 14, updatedCol: 15 },\n  { key: \"blog\",  name: \"03_블로그_원고검수\", tag: \"MUSE-블로그\",   feedbackCol: 8, tokenCol: 12, handledCol: 13, updatedCol: 14 }\n];\n\nfunction installTrigger() {\n  var triggers = ScriptApp.getProjectTriggers();\n  for (var i = 0; i < triggers.length; i++) {\n    if (triggers[i].getHandlerFunction() === \"scanAndSendMuseSignals\") ScriptApp.deleteTrigger(triggers[i]);\n  }\n  ScriptApp.newTrigger(\"scanAndSendMuseSignals\").timeBased().everyMinutes(5).create();\n}\n\nfunction scanAndSendMuseSignals() {\n  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);\n  var recipient = Session.getEffectiveUser().getEmail();\n  var targets = [\"수정요청\", \"최종승인\", \"수동확인보류\"];\n  for (var c = 0; c < SHEET_CONFIGS.length; c++) {\n    var cfg = SHEET_CONFIGS[c];\n    var sheet = ss.getSheetByName(cfg.name);\n    if (!sheet || sheet.getLastRow() < 2) continue;\n    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();\n    for (var r = 0; r < rows.length; r++) {\n      var row = rows[r];\n      var itemId = String(row[0] || \"\").trim();\n      var targetInfo = String(row[1] || \"\").trim();\n      var rev = String(row[2] || \"1\").trim();\n      var status = String(row[3] || \"\").trim();\n      var fileLink = String(row[4] || \"\").trim();\n      var summary = String(row[5] || \"\").trim();\n      var score = String(row[cfg.feedbackCol - 2] || \"\").trim();\n      var feedback = String(row[cfg.feedbackCol - 1] || \"\").trim();\n      var lastToken = String(row[cfg.tokenCol - 1] || \"\").trim();\n      if (!itemId || targets.indexOf(status) === -1) continue;\n      var currentToken = itemId + \":v\" + rev + \":\" + status;\n      if (lastToken === currentToken) continue;\n      sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, status, score, fileLink, summary, feedback, ss.getUrl(), false);\n      sheet.getRange(r + 2, cfg.tokenCol).setValue(currentToken);\n    }\n  }\n}\n\nfunction sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, status, score, fileLink, summary, feedback, sheetUrl, isManualPush) {\n  var pushPrefix = isManualPush ? \"[웹앱재푸시]\" : \"\";\n  var subject = \"[\" + cfg.tag + \"][\" + status + \"]\" + pushPrefix + \" \" + itemId + \" (v\" + rev + \")\";\n  var body = \"채널: \" + cfg.name + \"\\n항목ID: \" + itemId + \" (v\" + rev + \")\\n대상: \" + targetInfo + \"\\n상태: \" + status + \"\\n점수: \" + (score || \"-\") + \"\\n파일링크: \" + (fileLink || \"-\") + \"\\n요약: \" + (summary || \"-\") + \"\\n\\n[검수 피드백]\\n\" + (feedback || \"특이사항 없음\") + \"\\n\\n검수 시트: \" + sheetUrl;\n  GmailApp.sendEmail(recipient, subject, body);\n}\n\nfunction jsonResponse_(obj) {\n  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);\n}\n\nfunction doGet(e) {\n  var params = (e && e.parameter) ? e.parameter : {};\n  if (String(params.pin || \"\").trim() !== ADMIN_PIN) return jsonResponse_({ ok: false, message: \"관리자 PIN 불일치\" });\n  return jsonResponse_(readAllInspectionData_());\n}\n\nfunction doPost(e) {\n  var payload = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : \"{}\");\n  if (String(payload.pin || \"\").trim() !== ADMIN_PIN) return jsonResponse_({ ok: false, message: \"관리자 PIN 불일치\" });\n  var cfg = null;\n  for (var i = 0; i < SHEET_CONFIGS.length; i++) if (SHEET_CONFIGS[i].key === payload.tabKey) cfg = SHEET_CONFIGS[i];\n  if (!cfg || !payload.itemId) return jsonResponse_({ ok: false, message: \"대상 누락\" });\n  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);\n  var sheet = ss.getSheetByName(cfg.name);\n  if (!sheet || sheet.getLastRow() < 2) return jsonResponse_({ ok: false, message: \"시트에 등록된 행이 없습니다.\" });\n  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();\n  var targetRowNum = -1, rowData = null;\n  for (var r = rows.length - 1; r >= 0; r--) {\n    if (String(rows[r][0] || \"\").trim() === payload.itemId) { targetRowNum = r + 2; rowData = rows[r]; break; }\n  }\n  if (targetRowNum === -1) return jsonResponse_({ ok: false, message: \"시트에서 해당 항목ID를 찾을 수 없습니다.\" });\n  var nowKst = Utilities.formatDate(new Date(), \"Asia/Seoul\", \"yyyy-MM-dd HH:mm:ss\");\n  var rev = String(rowData[2] || \"1\").trim();\n  var curStatus = String(rowData[3] || \"\").trim();\n  var feedback = String(payload.feedback || rowData[cfg.feedbackCol - 1] || \"\").trim();\n  var nextStatus = (payload.action === \"force_approve\") ? \"최종승인\" : ((curStatus === \"검수대기\" || curStatus === \"검수중\") ? \"수정요청\" : curStatus);\n  if (feedback) sheet.getRange(targetRowNum, cfg.feedbackCol).setValue(feedback);\n  sheet.getRange(targetRowNum, 4).setValue(nextStatus);\n  sheet.getRange(targetRowNum, cfg.handledCol).setValue(\"\");\n  sheet.getRange(targetRowNum, cfg.tokenCol).setValue(payload.itemId + \":v\" + rev + \":\" + nextStatus);\n  sheet.getRange(targetRowNum, cfg.updatedCol).setValue(nowKst);\n  sendSignalMail_(Session.getEffectiveUser().getEmail(), cfg, payload.itemId, String(rowData[1] || \"\"), rev, nextStatus, String(rowData[cfg.feedbackCol - 2] || \"\"), String(rowData[4] || \"\"), String(rowData[5] || \"\"), feedback, ss.getUrl(), true);\n  return jsonResponse_({ ok: true, message: payload.itemId + \" [\" + nextStatus + \"] Gmail 푸시 발송 완료!\" });\n}\n\nfunction readAllInspectionData_() {\n  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);\n  var result = { ok: true, fetchedAt: Utilities.formatDate(new Date(), \"Asia/Seoul\", \"yyyy-MM-dd HH:mm:ss\"), tabs: {} };\n  for (var c = 0; c < SHEET_CONFIGS.length; c++) {\n    var cfg = SHEET_CONFIGS[c], sheet = ss.getSheetByName(cfg.name), items = [];\n    if (sheet && sheet.getLastRow() >= 2) {\n      var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getDisplayValues();\n      for (var r = 0; r < rows.length; r++) {\n        var row = rows[r];\n        if (!String(row[0] || \"\").trim()) continue;\n        var itemId = String(row[0]).trim(), rev = String(row[2] || \"1\").trim(), status = String(row[3] || \"\").trim();\n        var handledToken = String(row[cfg.handledCol - 1] || \"\").trim();\n        items.push({\n          tabKey: cfg.key, itemId: itemId, target: row[1], rev: rev, status: status, link: row[4],\n          summary: cfg.key === \"reels\" ? row[6] : row[5], museScore: row[cfg.feedbackCol - 2],\n          museFeedback: row[cfg.feedbackCol - 1], geminiFix: row[cfg.feedbackCol],\n          handledToken: handledToken,\n          needsGeminiAction: (status === \"수정요청\" || status === \"최종승인\") && (handledToken !== (itemId + \":v\" + rev + \":\" + status)),\n          updatedAt: row[cfg.updatedCol - 1]\n        });\n      }\n    }\n    result.tabs[cfg.key] = items;\n  }\n  return result;\n}\n";

const appState = {
  currentView: 'plan',
  bridgeUrl: '',
  bridgePin: '1044',
  bridgeConnected: false,
  lastSyncedAt: null,
  pendingDrawerOpen: true,
  liveQueueItems: [
    {
      tabKey: 'blog',
      channelLabel: '네이버 블로그',
      itemId: 'BLOG-20261225',
      target: '2026-12-25 14:27 예정',
      rev: '1',
      status: '수정요청',
      handledToken: '',
      needsGeminiAction: true,
      summary: '신혼 가전 단품 쪼개기 손해 구간 및 다품목 결합·구독 비교표',
      museFeedback: '중반 비교표 아래 제휴카드 전월 실적 조건 안내 주석 1줄 보강 요청'
    },
    {
      tabKey: 'reels',
      channelLabel: '인스타·페북 릴스',
      itemId: 'REEL-20261225',
      target: '2026-12-25 18:33 예정',
      rev: '1',
      status: '검수대기',
      handledToken: '',
      needsGeminiAction: false,
      summary: '이사·웨딩 가전 다품목 계단식 혜택 19.1초 릴스',
      museFeedback: 'Muse 다음 정기 스케줄 검수 대기 중 (급할 경우 즉시 승인/수정 푸시 가능)'
    }
  ],
  dayFilter: 'ALL',
  statusFilter: 'ALL',
  selectedReelsId: 'REEL-20261224',
  selectedReelsVersion: 'v2',
  reelsDisplayMode: 'video',
  reelsSafezoneVisible: false,
  reelsPlaying: true,
  reelsTime: 0,
  reelsCaptionChannel: 'insta',
  customVideoObjectUrl: null,
  selectedBlogId: 'BLOG-20261224',
  selectedBlogVersion: 'v2',
  blogViewport: 'mobile',

  weeklyPairs: [
    {
      day: '월', date: '2026-12-21', gapMinutes: 348,
      blog: { id: 'BLOG-20261223', time: '15:29', role: '트로이 목마 주력형 (60%)', archetype: '살림 에세이·경험담형', title: '입주 앞두고 가전 맞춤장부터 짰다가 동선 다시 잡은 현장 기록', status: '발행완료', statusCategory: '발행완료', score: 98, version: 'v1' },
      reels: { id: 'REEL-20261222', time: '21:17', duration: '15.4초', mood: '슬림 주방 언더라이트 · 36개월 구독 체감 비교', title: '쿠쿠 에코웨일 메가 3L 건조분쇄형 · 월 체감 12,065원 구독 설계', status: '발행완료', statusCategory: '발행완료', score: 96, version: 'v1' }
    },
    {
      day: '화', date: '2026-12-22', gapMinutes: 231,
      blog: { id: 'BLOG-20261223', time: '08:47', role: '정책·정찰가 권위 가이드 (20%)', archetype: '소비자원·스펙 팩트체크형', title: '평수마다 다른 입주 홈서비스 단가표, 12월 숨고 정찰가 비교 기준', status: '발행완료', statusCategory: '발행완료', score: 99, version: 'v1' },
      reels: { id: 'REEL-20261222', time: '12:38', duration: '15.4초', mood: '한파 주방 공감 훅 · 22.8dB 저소음 타이포', title: '쿠쿠 에코웨일 메가 3L 음식물처리기 (기준가 47.6만 vs 구독 비교)', status: '발행완료', statusCategory: '발행완료', score: 96, version: 'v1' }
    },
    {
      day: '수', date: '2026-12-23', gapMinutes: 214,
      blog: { id: 'BLOG-20261223', time: '18:19', role: '트로이 목마 주력형 (60%)', archetype: '방별·평형별 매거진 큐레이션형', title: '가전 들어온 뒤 후회하는 입주 시공 순서, 12월 숨고 정찰가와 맞춤장 가이드', status: '발행완료', statusCategory: '발행완료', score: 100, version: 'v1' },
      reels: { id: 'REEL-20261223', time: '14:45', duration: '21.4초', mood: '플래그십 스팀 리프팅 모션 · 구독 역전 도표', title: '로보락 S10 MaxV 울트라 스팀 (월 체감 23,185원 · 198,900원 절감)', status: '발행완료', statusCategory: '발행완료', score: 97, version: 'v1' }
    },
    {
      day: '목', date: '2026-12-24', gapMinutes: 272,
      blog: { id: 'BLOG-20261224', time: '11:46', role: '시즌 빅행사 플래그십 허브 (20%)', archetype: '실패담·역발상 비교형', title: '견적만 비교하다 미룬 가전, 1월 1일 새해 첫 OPEN 사전오픈 결정 기준', status: '최종승인 · 예약완료', statusCategory: '승인완료', score: 98, version: 'v2' },
      reels: { id: 'REEL-20261224', time: '16:18', duration: '17.8초', mood: '알라바스터 프리즘 채광 · 오픈점 3중 혜택 도약', title: '새해 첫 OPEN 사전오픈 다품목·입주 증빙 더블 혜택 (~12/31 선점)', status: '최종승인 · 예약완료', statusCategory: '승인완료', score: 95, version: 'v2' }
    },
    {
      day: '금', date: '2026-12-25', gapMinutes: 246,
      blog: { id: 'BLOG-20261224', time: '14:27', role: '트로이 목마 주력형 (60%)', archetype: '현장 Q&A 상담노트형', title: '신혼 가전 단품으로 쪼개 사면 손해 보는 구간, 다품목 결합과 구독 비교표', status: 'Muse 검수진행 (v1→v2)', statusCategory: '검수진행', score: 94, version: 'v2' },
      reels: { id: 'REEL-20261224', time: '18:33', duration: '19.1초', mood: '쿨 슬레이트 스플릿 타이포 · 웨딩/입주 체감가 브릿지', title: '이사·웨딩 가전 견적 확정 전 꼭 확인할 다품목 계단식 혜택 구조', status: 'Muse 검수대기 (v1)', statusCategory: '검수진행', score: 92, version: 'v1' }
    }
  ],

  reelsItems: {
    'REEL-20261224': {
      id: 'REEL-20261224',
      dateLabel: '12/24(목) 16:18 예정 · 시차 272분',
      title: '새해 첫 OPEN 사전오픈 다품목·입주 더블 혜택',
      durationSec: 17.8,
      bgm: 'Lyria Instrumental · Modern Chamber Piano & Crisp Pulse (116 BPM)',
      image: IMG_REELS_HERO,
      versions: {
        v1: {
          status: '수정요청 (88점)', museScore: 88,
          museFeedback: '06.8초 자막에 "기존가 대비" 표현이 포함되어 있어 하이마트 표준 가격 용어("기준가") 위반입니다. 또한 첫 0.5초 메인 숫자 크기를 1.3배 키워 모바일 피드 주목도를 높여주세요.',
          geminiFix: '대기중 (v2에서 즉시 수정 완료)',
          coverHeadline: '1월 1일 새해 첫 OPEN\n사전오픈 견적 선점', coverSub: '다품목 결합 · 입주/웨딩 증빙 혜택',
          scenes: [
            { start: 0, end: 3.2, tag: '0.5초 메인 훅', kicker: '27.1.1 본행사 전 사전오픈 (~12/31)', headline: '가전 견적 비교만 하다\n배송일 놓치셨나요?', emphasis: '사전오픈 물량 선점' },
            { start: 3.2, end: 8.5, tag: '공감 & 역발상 브릿지', kicker: '단품 따로 결제 vs 오픈점 통합 설계', headline: '품목 묶을수록 커지는\n오픈점 전용 혜택 구간', emphasis: '기존가 대비 체감 폭 확대 (금칙어 검출)' },
            { start: 8.5, end: 14.2, tag: '클라이맥스 혜택 구조', kicker: '삼성·LG 신년 프로모션 동시 적용', headline: '다품목 + 웨딩·입주 증빙\n제휴카드 캐시백 중첩', emphasis: '원데이 합배송 일정 확보' },
            { start: 14.2, end: 17.8, tag: '엔딩 루프', kicker: '경기도 광주시 이배재로 8 · 전용 무료주차', headline: '롯데하이마트 경기광주점\n사전오픈 1:1 맞춤 견적', emphasis: '본행사 27.1.1(금) ~ 1.10(일)' }
          ],
          instaCaption: '연말까지 가전 견적만 비교하다 원하는 입주 배송일 놓칠까 걱정되셨나요?\n\n롯데하이마트 경기광주점 새해 첫 OPEN 사전오픈(~12/31) 기간에 인기 물량과 오픈점 전용 혜택을 먼저 선점해 보세요.\n\n• 삼성·LG 신년 프로모션 + 오픈점 전용 권한 혜택 동시 설계\n• 품목 수·금액대별 다품목 결합 및 웨딩·이사·입주 증빙 추가 특전\n• 제휴카드 캐시백(전월 실적 등 조건 충족 시) 맞춤 비교\n\n우리 집 입주 시기와 필요한 품목 구성을 댓글이나 프로필 링크로 편하게 물어보실 수 있습니다.\n\n#롯데하이마트경기광주점 #경기광주가전 #입주가전 #혼수가전',
          fbCaption: '연말까지 가전 견적만 비교하다 정작 필요한 입주 배송일을 놓칠까 고민이신가요?\n\n롯데하이마트 경기광주점 새해 첫 OPEN 사전오픈(~12/31 목, 본행사 27.1.1~1.10)에서 단품 할인을 넘어서는 오픈점 통합 견적을 미리 확인해 보세요.\n\n• 삼성·LG 다품목 결합 시 계단식 혜택 확대\n• 이사·입주·웨딩 증빙 고객 전용 중첩 특전 및 원데이 합배송 선점\n• 기준가 대비 최종 혜택가와 제휴카드 캐시백(전월 실적 등 조건 충족 시) 투명 비교\n\n궁금하신 품목 조합은 상단 경기광주하이마트 페이지 메시지나 댓글로 남겨주시면 안내해 드립니다.',
          clipTitle: '새해 첫 오픈점 입주·혼수 가전 사전오픈 체크포인트',
          clipTags: ['#롯데하이마트경기광주점', '#입주가전견적', '#혼수가전리스트', '#경기광주가전']
        },
        v2: {
          status: '최종승인 (95점)', museScore: 95,
          museFeedback: '06.8초 가격 표기가 "기준가 → 최종 혜택가" 표준으로 완벽히 교정되었고, 첫 0.5초 타이포 대비(Skip-a-Weight 900)와 비정각 예약(16:18) 및 인스타/페북 글자수·무링크 규율 모두 100% 통과입니다.',
          geminiFix: '① 06.8초 "기존가" → "기준가 → 최종 혜택가" 표준 교정 완료 · ② 첫 0.5초 핵심 숫자 스케일 3.2x 도약 적용',
          coverHeadline: '새해 첫 OPEN\n사전오픈 최종 견적 기준', coverSub: '사전오픈 ~12/31 · 본행사 1.1~1.10',
          scenes: [
            { start: 0, end: 3.2, tag: '0.5초 메인 훅', kicker: '사전오픈 ~12/31(목) · 본행사 1.1~1.10', headline: '단품으로 쪼개 사면\n놓치는 오픈점 3중 혜택', emphasis: '새해 첫 OPEN 지정점' },
            { start: 3.2, end: 8.5, tag: '공감 & 역발상 브릿지', kicker: '품목 수 · 금액대별 계단식 설계', headline: '기준가에서 최종 혜택가로\n격차 벌리는 다품목 결합', emphasis: '기준가 → 최종 혜택가 투명 비교' },
            { start: 8.5, end: 14.2, tag: '클라이맥스 혜택 구조', kicker: '웨딩 · 입주 · 이사 증빙 중첩 특전', headline: '브랜드 신년 혜택 + 오픈점 특전\n+ 제휴카드 캐시백 동시 설계', emphasis: '인기 모델 · 원데이 합배송 선점' },
            { start: 14.2, end: 17.8, tag: '엔딩 루프', kicker: '경기도 광주시 이배재로 8 · 무료주차 완비', headline: '롯데하이마트 경기광주점\n방문 전 맞춤 견적 비교', emphasis: '직통 상담 031-767-1044' }
          ],
          instaCaption: '단품 할인가만 따로 비교하다 정작 입주 날 배송 슬롯이 마감돼 당황하신 적 있으신가요?\n\n본사 지정 새해 첫 OPEN 매장으로 선정된 롯데하이마트 경기광주점 사전오픈(~12/31)에서 물량과 혜택을 먼저 잠가두세요.\n\n• 기준가 대비 최종 혜택가 격차를 키우는 다품목 결합 설계\n• 웨딩·입주·이사 증빙 중첩 특전 + 제휴카드 캐시백(전월 실적 등 조건 충족 시)\n• 삼성·LG 주력 라인업 한자리 실물 비교 및 원데이 합배송 선점\n\n입주 예정월과 고민 중인 가전 조합, 어떤 품목부터 비교해 보고 싶으신가요?\n\n#롯데하이마트경기광주점 #경기광주가전 #입주가전 #신혼가전',
          fbCaption: '가전을 단품으로 하나씩 따로 결제하면 다품목 결합 구간과 오픈점 전용 중첩 혜택을 놓치기 쉽습니다.\n\n롯데하이마트 경기광주점 새해 첫 OPEN 사전오픈(~12/31 목 · 본행사 27.1.1~1.10)에서 우리 집 평수와 예산에 맞춘 통합 견적을 비교해 보세요.\n\n• 삼성·LG 신년 프로모션 + 오픈점 전용 다품목 계단식 혜택\n• 웨딩·입주·이사 증빙 추가 특전 및 인기 물량 합배송 일정 확보\n• 기준가와 최종 혜택가, 제휴카드 캐시백(전월 실적 등 조건 충족 시) 1:1 안내\n\n궁금하신 품목 구성은 상단 경기광주하이마트 페이지 메시지 또는 댓글로 편하게 문의해 주세요.',
          clipTitle: '새해 첫 OPEN 사전오픈 입주·혼수 가전 결정 기준',
          clipTags: ['#롯데하이마트경기광주점', '#새해첫오픈', '#입주가전', '#다품목할인']
        }
      }
    },
    'REEL-20261223': {
      id: 'REEL-20261223',
      dateLabel: '12/23(수) 14:45 발행완료 · 시차 214분',
      title: '로보락 S10 MaxV 울트라 스팀 구독 가격 역전 (월 체감 23,185원)',
      durationSec: 21.4,
      bgm: 'Lyria Instrumental · Precision Tech Minimal Groove (122 BPM)',
      image: IMG_REELS_HERO,
      versions: {
        v1: {
          status: '발행완료 (97점)', museScore: 97,
          museFeedback: '기준가 1,590,000원 대비 60개월 가전구독 + 제휴카드 캐시백 적용 시 월 체감 23,185원(총 198,900원 절감) 수리 연산이 정확하며 금칙어 0건입니다.',
          geminiFix: '1차 검수 즉시 통과 → GitHub CDN 검증 및 Make 6930775 예약 발송 완료',
          coverHeadline: '로보락 스팀 플래그십\n월 체감 23,185원', coverSub: '일시불 대비 198,900원 아끼는 구독 공식',
          scenes: [
            { start: 0, end: 4.5, tag: '0.5초 숫자 역전 훅', kicker: '로보락 S10 MaxV 울트라 스팀 실물 입고', headline: '기준가 159만 원 로보락\n그냥 일시불로 사시나요?', emphasis: '총 198,900원 절감 구간 공개' },
            { start: 4.5, end: 11.0, tag: '핵심 스펙 검증', kicker: '110℃ 고온 스팀 · 36,000Pa 흡입력', headline: '7.95cm 초슬림 소파 밑 진입\n8.8cm 이중 문턱 거침없이 등반', emphasis: '매장 실물 주행 시연 가능' },
            { start: 11.0, end: 17.5, tag: '구독 손익 계산표', kicker: '60개월 구독 기본 월 41,185원', headline: '제휴카드 월 18,000원 혜택 시\n월 체감 23,185원 + 무상 케어', emphasis: '전월 실적 등 조건 충족 시' },
            { start: 17.5, end: 21.4, tag: '엔딩 안내', kicker: '경기도 광주시 이배재로 8 · 전용 무료주차', headline: '롯데하이마트 경기광주점에서\n실물 보고 구독 손익 비교하세요', emphasis: '상담 문의 031-767-1044' }
          ],
          instaCaption: '기준가 159만 원 신형 로보락 스팀, 일시불보다 총 198,900원 더 아끼면서 쓰는 구독 계산법 확인해 보셨나요?\n\n롯데하이마트 경기광주점에 실물 입고된 로보락 S10 MaxV 울트라 스팀 혜택입니다.\n\n• 110℃ 스팀 살균 · 36,000Pa 흡입 · 7.95cm 슬림 진입\n• 기준가 1,590,000원 vs 60개월 구독 기본 월 41,185원\n• 제휴카드 캐시백(전월 실적 등 조건 충족 시 월 18,000원) 적용 시 월 체감 23,185원\n\n우리 집 문턱 높이나 구독 조건이 궁금하시다면 어떤 점이 가장 걸리시나요?\n\n#롯데하이마트경기광주점 #로보락S10MaxV울트라 #로봇청소기구독 #경기광주가전',
          fbCaption: '기준가 159만 원 신형 로보락 S10 MaxV 울트라 스팀을 월 체감 23,185원으로 부담 없이 시작하는 가전구독 비교표입니다.\n\n롯데하이마트 경기광주점에서 직접 주행 성능과 문턱 등반 실물을 확인해 보세요.\n\n• 110℃ 고온 스팀 살균 및 36,000Pa 흡입, 7.95cm 초슬림 센서 수납\n• 60개월 구독 기본 월 41,185원 → 제휴카드 캐시백(전월 실적 등 조건 충족 시) 적용 시 월 체감 23,185원\n\n상단 경기광주하이마트 페이지 메시지나 댓글로 문의주시면 상세 조건을 안내해 드립니다.',
          clipTitle: '로보락 S10 MaxV 울트라 스팀 월 체감 23,185원 구독 비교',
          clipTags: ['#로보락S10MaxV', '#가전구독비교', '#롯데하이마트경기광주점', '#로봇청소기추천']
        }
      }
    },
    'REEL-20261222': {
      id: 'REEL-20261222',
      dateLabel: '12/22(화) 12:38 발행완료 · 시차 231분',
      title: '쿠쿠 에코웨일 메가 3L 음식물처리기 (월 체감 12,065원)',
      durationSec: 15.4,
      bgm: 'Lyria Instrumental · Warm Acoustic Rhodes & Soft Snap (108 BPM)',
      image: IMG_REELS_HERO,
      versions: {
        v1: {
          status: '발행완료 (96점)', museScore: 96,
          museFeedback: '15.4초 컴팩트 호흡 안에 한파 생활 공감 훅과 모델명(CFD-EFF301DCGW), 필터 3회 정기배송 혜택이 군더더기 없이 배치되었습니다.',
          geminiFix: '1차 검수 즉시 승인 및 발행 완료',
          coverHeadline: '영하 한파 음식물 쓰레기\n월 체감 12,065원 종결', coverSub: '쿠쿠 에코웨일 메가 3L · 필터 정기배송',
          scenes: [
            { start: 0, end: 3.5, tag: '0.5초 생활 공감 훅', kicker: '영하 날씨 주방 필수템 비교', headline: '오늘 밤도 추운데 음식물 봉투\n들고 밖으로 나가시나요?', emphasis: '가로 19.9cm 한 뼘 슬림 3L' },
            { start: 3.5, end: 9.8, tag: '스펙 포인트', kicker: '쿠쿠 에코웨일 메가 3L (CFD-EFF301DCGW)', headline: '고온 건조 분쇄로 부피 98% 감소\n22.8dB 저소음 야간 안심 가동', emphasis: '활성탄 + 제올라이트 복합 탈취' },
            { start: 9.8, end: 15.4, tag: '기준가 vs 구독 체감가', kicker: '기준가 476,000원 · 36개월 구독 비교', headline: '제휴카드 조건 충족 시 월 체감 12,065원\n정품 필터 3회 정기배송 포함', emphasis: '롯데하이마트 경기광주점 실물 전시' }
          ],
          instaCaption: '영하 추위에 오늘 밤도 음식물 봉투 들고 밖으로 나가시나요?\n\n롯데하이마트 경기광주점에서 쿠쿠 에코웨일 메가 3L(CFD-EFF301DCGW) 기준가와 36개월 구독 혜택을 한눈에 비교해 보세요.\n\n• 가로 19.9cm 초슬림 폭 · 3L 대용량 · 22.8dB 저소음 설계\n• 기준가 476,000원 vs 36개월 구독 제휴카드 캐시백(전월 실적 등 조건 충족 시) 월 체감 12,065원\n• 4·16·28개월 차 정품 탈취 필터 3회 정기배송 포함\n\n싱크대 위 여유 공간이나 구독 조건 중 어떤 점이 가장 궁금하신가요?\n\n#롯데하이마트경기광주점 #쿠쿠음식물처리기 #에코웨일메가 #주방가전구독',
          fbCaption: '추운 겨울밤 음식물 쓰레기 버리러 나가는 수고를 덜어줄 쿠쿠 에코웨일 메가 3L(CFD-EFF301DCGW) 실물 비교 안내입니다.\n\n• 가로 19.9cm 슬림 디자인에 3L 건조통, 22.8dB 저소음 가동\n• 기준가 476,000원 구매와 36개월 가전구독(제휴카드 전월 실적 등 조건 충족 시 월 체감 12,065원 · 필터 3회 정기배송) 손익 1:1 비교\n\n롯데하이마트 경기광주점 매장에서 실물 크기를 확인하시거나 페이지 메시지·댓글로 편하게 문의해 주세요.',
          clipTitle: '쿠쿠 에코웨일 3L 음식물처리기 구독 vs 일시불 비교',
          clipTags: ['#쿠쿠에코웨일', '#음식물처리기추천', '#롯데하이마트경기광주점', '#가전구독']
        }
      }
    }
  },

  blogItems: {
    'BLOG-20261224': {
      id: 'BLOG-20261224',
      scheduledAt: '2026-12-24 11:46 KST',
      board: '이사/혼수/입주 세트상품',
      archetype: 'contrarian_mistake_review (실패담·역발상 비교형)',
      charCount: 2339, eeatScore: 100, geoScore: 100,
      versions: {
        v1: {
          status: '수정요청 (89점)', museScore: 89,
          museFeedback: '도입부 몰입감은 우수하나 두 번째 소제목 아래에 주방 장 깊이(700mm) 예시가 관성적으로 1회 등장합니다. 오픈점 다품목·증빙 정산 구조와 원데이 합배송 선점 본질에만 집중하도록 해당 문단을 교체해 주세요.',
          geminiFix: '관성적 치수 문단 전면 삭제 → 오픈점 권한 혜택 + 다품목 계단식 정산 비교표로 교체 완료 (v2)',
          title: '견적만 비교하다 미룬 가전, 새해 첫 OPEN 사전오픈에서 먼저 잠그는 이유',
          blocks: [
            { type: 'lead', text: '입주나 이사를 두세 달 앞두고 온라인 최저가 캡처본만 열 장 넘게 모아두셨다가, 정작 원하는 이사 날짜에 배송 슬롯이 마감돼 급하게 모델을 바꾸시는 분들을 현장에서 자주 뵙습니다.' },
            { type: 'image', src: IMG_BLOG_LIVING, caption: '롯데하이마트 경기광주점 새해 첫 OPEN 플래그십 쇼룸 공간 (사전오픈 ~12/31 · 본행사 27.1.1~1.10)' },
            { type: 'heading', text: '단품 최저가 합산 vs 오픈점 통합 견적, 어디서 격차가 벌어질까요' },
            { type: 'paragraph', html: '가전을 품목별로 하나씩 따로 결제하면 당장 눈에 보이는 단품 가격은 비슷해 보여도, <span class="se-hl-sky">브랜드 다품목 결합 구간과 오픈점 전용 추가 권한 혜택</span>을 동시에 놓치게 됩니다. (※ v1 초안: 700mm 주방 장 깊이 언급 포함 — Muse 검수에서 주제 집중도를 위해 교정 요청됨)' },
            { type: 'quote', text: '핵심은 할인율 숫자가 아니라 내 입주일에 맞춘 인기 물량 확보와 다품목·증빙 중첩 정산입니다.' },
            { type: 'kakao_banner', headline: '우리 집 입주 품목 리스트, 사전오픈 통합 견적으로 비교해 볼까요?', sub: '카카오톡으로 모델명이나 예산만 남겨주시면 미리 계산표를 준비해 드립니다.' },
            { type: 'place_map', name: '롯데하이마트 경기광주점', address: '경기도 광주시 이배재로 8 (탄벌동 · 전용 무료주차 완비)' }
          ]
        },
        v2: {
          status: '최종승인 · 예약세팅완료 (98점)', museScore: 98,
          museFeedback: '관성적 치수 예시가 완벽히 제거되고 "사전오픈 물량 선점 + 기준가 대비 다품목·증빙 3중 혜택" 서사가 한 줄의 군더더기 없이 이어집니다. 스마트에디터 4단 타이포·배너 2종·최하단 지도 배치 모두 완벽합니다.',
          geminiFix: 'Muse 피드백 100% 반영 → 12/24 정시 발행 스테이징 패키지 분리 스테이징 및 11:46 정시 발행 예약 완료',
          title: '견적만 비교하다 미룬 가전, 1월 1일 새해 첫 OPEN 사전오픈 결정 기준',
          blocks: [
            { type: 'lead', text: '연말까지 가전 견적표만 여러 장 받아 두고 결정을 미루다 보면, 막상 1~2월 이사 철이 닥쳤을 때 주력 모델 재고가 빠지거나 가전마다 배송일이 뿔뿔이 흩어지는 일이 생깁니다.' },
            { type: 'image', src: IMG_BLOG_LIVING, caption: '본사 지정 새해 첫 OPEN 매장 · 롯데하이마트 경기광주점 플래그십 빌트인 존 (사전오픈 ~12/31 목 · 본행사 27.1.1 금 ~ 1.10 일)' },
            { type: 'heading', text: '단품 쪼개기 구매 vs 새해 첫 오픈점 통합 설계의 실질 체감 차이' },
            { type: 'paragraph', html: '냉장고·세탁기·TV·로봇청소기를 각각 다른 곳에서 단품으로 끊어 사면 개별 기준가 할인만 적용될 뿐입니다. 반면 본사 지정 오픈점 사전오픈 기간에는 <span class="se-hl-sky">삼성·LG 신년 프로모션에 오픈점 전용 혜택과 웨딩·입주·이사 증빙 특전</span>이 한 번에 포개져 최종 혜택가 격차가 크게 벌어집니다.' },
            { type: 'quote', text: '가전 예산의 앞자리를 바꾸는 건 단품 몇 만 원 차이가 아니라, 다품목 금액 구간과 증빙 중첩 설계입니다.' },
            { type: 'table', headers: ['비교 기준', '단품 개별 구매 시', '새해 첫 OPEN 사전오픈 통합 설계'], rows: [
              ['가격 적용 구조', '개별 품목 기준가 단순 할인', '다품목 계단식 혜택 + 오픈점 전용 권한 중첩'],
              ['추가 증빙 혜택', '적용 제한 또는 별도 신청 번거로움', '웨딩 · 신규입주 · 이사 증빙 즉시 추가 반영'],
              ['결제 · 유지 방식', '일시불 위주 단일 조건', '제휴카드 캐시백(전월 실적 등 조건 충족 시) vs 가전구독 손익 비교'],
              ['배송 · 설치 일정', '품목별 배송일 분산 (연차 중복 소모)', '원하는 입주일 기준 원데이 합배송 우선 선점']
            ]},
            { type: 'kakao_banner', headline: '받아두신 타점 견적표가 있다면 방문 전 카톡으로 편하게 비교해 보세요', sub: '롯데하이마트 경기광주점 전문 상담사가 품목별 기준가 → 최종 혜택가 비교표를 정리해 드립니다.' },
            { type: 'heading', text: '본행사(1월 1일) 당일이 아니라 사전오픈(~12월 31일)에 먼저 움직이는 이유' },
            { type: 'image', src: IMG_BLOG_DETAIL, caption: '거실·주방 가전 톤앤매너와 배송 일정을 한 번에 맞추는 원데이 합배송 상담 사례' },
            { type: 'paragraph', html: '본행사가 열리고 주말 방문객이 몰리면 상담 대기 시간이 길어지고 인기 색상 물량부터 빠르게 소진됩니다. <span class="se-hl-mint">12월 31일(목)까지 진행되는 사전오픈 기간</span>에 미리 견적과 재고를 잠가 두시면, 새해 첫 오픈 혜택은 동일하게 적용받으면서 가장 여유로운 시간대에 실물을 꼼꼼히 비교하실 수 있습니다.' },
            { type: 'note', text: '※ 제휴카드 캐시백 및 다품목 금액대별 혜택은 모델 구성과 전월 실적 등 카드사 조건 충족 여부에 따라 상이할 수 있으며, 매장에서 투명하게 1:1 시뮬레이션해 드립니다.' },
            { type: 'talktalk_banner', headline: '네이버 톡톡으로 새해 첫 OPEN 사전오픈 방문 시간 예약하기', sub: '대기 없이 전담 상담사와 실물 투어부터 맞춤 견적까지 차분하게 확인하실 수 있습니다.' },
            { type: 'place_map', name: '롯데하이마트 경기광주점', address: '경기도 광주시 이배재로 8 (탄벌동 · 대형 전용 무료주차장 완비 · 031-767-1044)' }
          ]
        }
      }
    },
    'BLOG-20261223': {
      id: 'BLOG-20261223',
      scheduledAt: '2026-12-23 18:19 KST (발행완료)',
      board: '홈케어 청소,장리폼 등',
      archetype: 'space_curation_magazine (방별·평형별 매거진 큐레이션형)',
      charCount: 2316, eeatScore: 100, geoScore: 100,
      versions: {
        v1: {
          status: '발행완료 (100점)', museScore: 100,
          museFeedback: '입주 시공 순서(장 리폼·매트·중문 → 대형 가전 반입)의 인과관계가 명쾌하고 숨고 홈서비스 정찰가 브릿지가 억지스러움 없이 자연스럽게 연결되었습니다.',
          geminiFix: 'sernal3 블로그 라이브 발행 및 이미지 7장 노출 검증 완료',
          title: '가전 들어온 뒤 후회하는 입주 시공 순서, 12월 숨고 정찰가와 맞춤장 가이드',
          blocks: [
            { type: 'lead', text: '냉장고와 워시타워가 먼저 자리를 잡고 나면, 뒤늦게 수납장 규격을 고치거나 거실 층간소음 매트를 깔 때 재이전 비용과 먼지 보양 수고가 두 배로 듭니다.' },
            { type: 'image', src: IMG_BLOG_DETAIL, caption: '가전 반입 전 라인을 맞춘 무몰딩 맞춤 수납장과 빌트인 마감 디테일' },
            { type: 'heading', text: '[입주 D-14 순서표] 분진 나는 장 리폼부터 바닥 매트·가전 반입까지' },
            { type: 'paragraph', html: '입주 현장에서 가장 깔끔하게 끝나는 표준 순서는 <span class="se-hl-sky">① 주방·로봇청소기 맞춤장 리폼 → ② 입주 청소 및 줄눈 → ③ 층간소음 TPU 매트 시공 → ④ 대형 가전 원데이 반입</span>입니다. 롯데하이마트 경기광주점에서는 가전 견적을 잡을 때 이 시공 일정을 한 테이블에서 함께 조율해 드립니다.' },
            { type: 'quote', text: '시공 업체 세 곳과 가전 배송 기사님 일정을 따로 맞추느라 연차를 세 번 쓰실 필요가 없습니다.' },
            { type: 'kakao_banner', headline: '우리 집 평수별 맞춤장 · 매트 정찰가와 가전 동시 견적 문의하기', sub: '평면도나 현장 사진 한 장만 카톡으로 보내주셔도 시공 가능 여부를 바로 체크해 드립니다.' },
            { type: 'note', text: '※ 현장 구조 및 기존 수납장 상태에 따라 사전 무료 실측 후 정확한 확정 금액을 안내해 드립니다.' },
            { type: 'talktalk_banner', headline: '네이버 톡톡으로 입주 가전 · 홈시공 원스톱 상담 신청하기', sub: '경기도 광주시 이배재로 8 매장 실물 쇼룸에서 자재 샘플을 직접 만져보실 수 있습니다.' },
            { type: 'place_map', name: '롯데하이마트 경기광주점', address: '경기도 광주시 이배재로 8 (탄벌동 · 대형 전용 무료주차장 완비 · 031-767-1044)' }
          ]
        }
      }
    }
  }
};

let reelsTimer = null;
