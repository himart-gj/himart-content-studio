// ============================================================================
// 롯데하이마트 경기광주점 Gemini ↔ Muse 교차검수 통합 브릿지 (Apps Script V3.0)
// 1) 5분 주기 자동 Gmail 신호 발송기 (기존 기능 100% 유지)
// 2) 비공개 시트 보호 상태에서도 웹앱(himart-content-studio) 실시간 전체 조회 & 원클릭 푸시 API
// ============================================================================

var SPREADSHEET_ID = "1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ";
var MASTER_CROSSLOCK_ID = "1BHfwuJ7zMrWlItQGU35QZSdXAS62HRj8grDR_4fPzqs";
var REELS_QUEUE_ID = "1rZnhmHqHYsWEeJvhI8LFuzPZuOUPW9q4zN1V_nHrWvQ";

// 웹앱에서 조회·푸시할 때 사용할 개인 관리자 비밀번호 (원하는 숫자로 변경 가능)
var ADMIN_PIN = "1044";

var SHEET_CONFIGS = [
  { key: "plan",  name: "01_주간계획안_검수", tag: "MUSE-주간기획", feedbackCol: 8, tokenCol: 12, handledCol: 13, updatedCol: 14 },
  { key: "reels", name: "02_릴스_영상검수",   tag: "MUSE-릴스",     feedbackCol: 9, tokenCol: 13, handledCol: 14, updatedCol: 15 },
  { key: "blog",  name: "03_블로그_원고검수", tag: "MUSE-블로그",   feedbackCol: 8, tokenCol: 12, handledCol: 13, updatedCol: 14 }
];

function installTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "scanAndSendMuseSignals") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger("scanAndSendMuseSignals").timeBased().everyMinutes(5).create();
}

function scanAndSendMuseSignals() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var recipient = Session.getEffectiveUser().getEmail();
  var targets = ["수정요청", "최종승인", "수동확인보류"];

  for (var c = 0; c < SHEET_CONFIGS.length; c++) {
    var cfg = SHEET_CONFIGS[c];
    var sheet = ss.getSheetByName(cfg.name);
    if (!sheet || sheet.getLastRow() < 2) continue;

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var itemId = String(row[0] || "").trim();
      var targetInfo = String(row[1] || "").trim();
      var rev = String(row[2] || "1").trim();
      var status = String(row[3] || "").trim();
      var fileLink = String(row[4] || "").trim();
      var summary = String(cfg.key === "reels" ? (row[6] || row[5] || "") : (row[5] || "")).trim();
      var score = String(row[cfg.feedbackCol - 2] || "").trim();
      var feedback = String(row[cfg.feedbackCol - 1] || "").trim();
      var lastToken = String(row[cfg.tokenCol - 1] || "").trim();

      if (!itemId || targets.indexOf(status) === -1) continue;

      var currentToken = itemId + ":v" + rev + ":" + status;
      if (lastToken === currentToken) continue;

      sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, status, score, fileLink, summary, feedback, ss.getUrl(), false);
      sheet.getRange(r + 2, cfg.tokenCol).setValue(currentToken);
    }
  }
}

function sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, status, score, fileLink, summary, feedback, sheetUrl, isManualPush) {
  var pushPrefix = isManualPush ? "[웹앱재푸시]" : "";
  var subject = "[" + cfg.tag + "][" + status + "]" + pushPrefix + " " + itemId + " (v" + rev + ")";
  var body = "채널: " + cfg.name + "\n"
    + "항목ID: " + itemId + " (v" + rev + ")\n"
    + "대상: " + targetInfo + "\n"
    + "상태: " + status + (isManualPush ? " (사용자 웹앱 수동 푸시 호출)" : "") + "\n"
    + "점수: " + (score || "-") + "\n"
    + "파일링크: " + (fileLink || "-") + "\n"
    + "요약: " + (summary || "-") + "\n\n"
    + "[검수 피드백 / 지시사항]\n" + (feedback || "특이사항 없음 - 즉시 진행") + "\n\n"
    + "검수 시트: " + sheetUrl;
  GmailApp.sendEmail(recipient, subject, body);
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var pin = String(params.pin || "").trim();
  if (pin !== ADMIN_PIN) {
    return jsonResponse_({ ok: false, error: "INVALID_PIN", message: "관리자 PIN 번호가 일치하지 않습니다." });
  }

  var action = String(params.action || "status").trim();
  if (action === "status") {
    return jsonResponse_(readAllInspectionData_());
  }
  return jsonResponse_({ ok: false, error: "UNKNOWN_ACTION" });
}

function doPost(e) {
  var payload = {};
  try {
    payload = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : "{}");
  } catch (err) {
    return jsonResponse_({ ok: false, error: "BAD_JSON" });
  }

  if (String(payload.pin || "").trim() !== ADMIN_PIN) {
    return jsonResponse_({ ok: false, error: "INVALID_PIN", message: "관리자 PIN 번호가 일치하지 않습니다." });
  }

  var action = String(payload.action || "").trim();
  if (action === "status") {
    return jsonResponse_(readAllInspectionData_());
  }

  var tabKey = String(payload.tabKey || "").trim();
  var itemId = String(payload.itemId || "").trim();
  var cfg = null;
  for (var i = 0; i < SHEET_CONFIGS.length; i++) {
    if (SHEET_CONFIGS[i].key === tabKey || SHEET_CONFIGS[i].name === tabKey) cfg = SHEET_CONFIGS[i];
  }
  if (!cfg || !itemId) {
    return jsonResponse_({ ok: false, error: "MISSING_TARGET", message: "대상 탭 또는 항목ID가 없습니다." });
  }

  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName(cfg.name);
  if (!sheet || sheet.getLastRow() < 2) {
    return jsonResponse_({ ok: false, error: "EMPTY_SHEET", message: "검수 시트에 등록된 행이 아직 없습니다." });
  }

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  var targetRowNum = -1;
  var rowData = null;
  for (var r = rows.length - 1; r >= 0; r--) {
    if (String(rows[r][0] || "").trim() === itemId) {
      targetRowNum = r + 2;
      rowData = rows[r];
      break;
    }
  }

  if (targetRowNum === -1) {
    return jsonResponse_({ ok: false, error: "ITEM_NOT_FOUND", message: "시트에서 " + itemId + " 항목을 찾을 수 없습니다." });
  }

  var recipient = Session.getEffectiveUser().getEmail();
  var nowKst = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
  var targetInfo = String(rowData[1] || "").trim();
  var rev = String(rowData[2] || "1").trim();
  var curStatus = String(rowData[3] || "").trim();
  var fileLink = String(rowData[4] || "").trim();
  var summary = String(cfg.key === "reels" ? (rowData[6] || rowData[5] || "") : (rowData[5] || "")).trim();
  var score = String(rowData[cfg.feedbackCol - 2] || "").trim();
  var feedback = String(payload.feedback || rowData[cfg.feedbackCol - 1] || "").trim();

  if (action === "repush") {
    var pushStatus = (curStatus === "검수대기" || curStatus === "검수중") ? "수정요청" : curStatus;
    if (payload.forceStatus) pushStatus = String(payload.forceStatus).trim();
    if (payload.feedback) sheet.getRange(targetRowNum, cfg.feedbackCol - 1).setValue(feedback);
    sheet.getRange(targetRowNum, 4).setValue(pushStatus);
    sheet.getRange(targetRowNum, cfg.handledCol).setValue("");
    var token = itemId + ":v" + rev + ":" + pushStatus;
    sheet.getRange(targetRowNum, cfg.tokenCol).setValue(token);
    sheet.getRange(targetRowNum, cfg.updatedCol).setValue(nowKst);

    sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, pushStatus, score, fileLink, summary, feedback, ss.getUrl(), true);
    return jsonResponse_({
      ok: true,
      message: itemId + " (" + pushStatus + ") 재푸시 메일을 발송했습니다. 약 1~2분 내 Gemini가 자동 실행됩니다.",
      updatedAt: nowKst
    });
  }

  if (action === "force_approve" || action === "request_fix") {
    var nextStatus = (action === "force_approve") ? "최종승인" : "수정요청";
    if (feedback) sheet.getRange(targetRowNum, cfg.feedbackCol - 1).setValue(feedback);
    sheet.getRange(targetRowNum, 4).setValue(nextStatus);
    sheet.getRange(targetRowNum, cfg.handledCol).setValue("");
    var nextToken = itemId + ":v" + rev + ":" + nextStatus;
    sheet.getRange(targetRowNum, cfg.tokenCol).setValue(nextToken);
    sheet.getRange(targetRowNum, cfg.updatedCol).setValue(nowKst);

    sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, nextStatus, score || "사용자직접판정", fileLink, summary, feedback, ss.getUrl(), true);
    return jsonResponse_({
      ok: true,
      message: itemId + " 항목을 [" + nextStatus + "] 상태로 전환하고 Gemini 실행 신호를 푸시했습니다.",
      updatedAt: nowKst
    });
  }

  return jsonResponse_({ ok: false, error: "INVALID_POST_ACTION" });
}

function readAllInspectionData_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var result = {
    ok: true,
    fetchedAt: Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss"),
    inspection: { plan: [], reels: [], blog: [] },
    reels_queue_recent: [],
    blog_history_recent: [],
    crosslock: []
  };

  for (var c = 0; c < SHEET_CONFIGS.length; c++) {
    var cfg = SHEET_CONFIGS[c];
    var sheet = ss.getSheetByName(cfg.name);
    if (sheet && sheet.getLastRow() >= 2) {
      var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getDisplayValues();
      for (var r = 0; r < rows.length; r++) {
        if (!String(rows[r][0] || "").trim()) continue;
        result.inspection[cfg.key].push(rows[r]);
      }
    }
  }

  try {
    var masterSs = SpreadsheetApp.openById(MASTER_CROSSLOCK_ID);
    var lockSheet = masterSs.getSheetByName("주간기획_교차잠금");
    if (lockSheet && lockSheet.getLastRow() >= 9) {
      var lockRows = lockSheet.getRange(9, 1, lockSheet.getLastRow() - 8, 11).getDisplayValues();
      for (var k = 0; k < lockRows.length; k++) {
        var dt = String(lockRows[k][0] || "").trim().slice(0, 10);
        if (!/^202\d-\d{2}-\d{2}$/.test(dt)) continue;
        result.crosslock.push({
          date: dt,
          day: lockRows[k][1],
          channel: lockRows[k][2],
          time: lockRows[k][3],
          timeBand: lockRows[k][4],
          palette: lockRows[k][5],
          mood: lockRows[k][6],
          roleOrDur: lockRows[k][7],
          topic: lockRows[k][8],
          gapMin: lockRows[k][9],
          lockStatus: lockRows[k][10]
        });
      }
    }
    var blogHistSheet = masterSs.getSheetByName("블로그_발행이력") || masterSs.getSheetByName("발행이력");
    if (blogHistSheet && blogHistSheet.getLastRow() >= 8) {
      var bhRows = blogHistSheet.getRange(8, 1, blogHistSheet.getLastRow() - 7, 13).getDisplayValues();
      var validBh = [];
      for (var b = 0; b < bhRows.length; b++) {
        if (/^\d+$/.test(String(bhRows[b][0] || "").trim()) && String(bhRows[b][2] || "").trim()) {
          validBh.push(bhRows[b]);
        }
      }
      result.blog_history_recent = validBh.slice(-5);
    }
  } catch (e) {}

  try {
    var rqSs = SpreadsheetApp.openById(REELS_QUEUE_ID);
    var rqSheet = rqSs.getSheetByName("자동발송큐");
    if (rqSheet && rqSheet.getLastRow() >= 2) {
      var rqRows = rqSheet.getRange(2, 1, rqSheet.getLastRow() - 1, 11).getDisplayValues();
      var validRq = [];
      for (var q = 0; q < rqRows.length; q++) {
        if (String(rqRows[q][2] || "").trim() === "video" && /^https:\/\//.test(String(rqRows[q][3] || "").trim()) && String(rqRows[q][8] || "").indexOf("발송완료") !== -1) {
          validRq.push(rqRows[q]);
        }
      }
      result.reels_queue_recent = validRq.slice(-5);
    }
  } catch (e2) {}

  return result;
}
