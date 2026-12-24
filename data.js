// 롯데하이마트 경기광주점 · 콘텐츠 검수 & 메타광고 통합 스튜디오 V5.0 (순수 시트 · Apps Script API 실시간 직결 전용 — 정적 이미지 업로드 제로)
const GAS_BRIDGE_SOURCE = String.raw`// ============================================================================
// 롯데하이마트 경기광주점 Gemini ↔ Muse 교차검수 통합 브릿지 & 미디어 프록시 API (Apps Script V5.0)
// 1) 시트 V5.0 완벽 대응 (최초본 vs 수정·최종본 컬럼 분리 + 04_메타광고_검수 '제작의뢰' 신호 발송)
// 2) 비공개 구글 드라이브 이미지·JSON 실시간 미디어 프록시 (action=media_b64 / post_json)
//    -> GitHub에 이미지 수십 개나 영상 청크를 느리게 푸시할 필요 없이 앱에서 즉시 원본 로딩!
// 3) 웹앱(himart-content-studio) 실시간 현황 조회 · 원클릭 판정 · 메타광고 신규 제작 의뢰 API
// ============================================================================

var SPREADSHEET_ID = "1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ";
var MASTER_CROSSLOCK_ID = "1BHfwuJ7zMrWlItQGU35QZSdXAS62HRj8grDR_4fPzqs";
var REELS_QUEUE_ID = "1rZnhmHqHYsWEeJvhI8LFuzPZuOUPW9q4zN1V_nHrWvQ";

// 웹앱에서 조회·미디어호출·푸시할 때 사용할 개인 관리자 비밀번호 (기본 1044)
var ADMIN_PIN = "1044";

// V5.0 탭별 1-based 컬럼 인덱스 매핑
var SHEET_CONFIGS = [
  {
    key: "plan",
    name: "01_주간계획안_검수",
    tag: "MUSE-주간기획",
    workDateCol: 2, targetCol: 3, revCol: 4, statusCol: 5,
    initLinkCol: 6, initSumCol: 7, initScoreCol: 8, initFeedbackCol: 9,
    finalLinkCol: 10, finalSumCol: 11, finalScoreCol: 12,
    geminiNoteCol: 13, lockOwnerCol: 14, tokenCol: 15, handledCol: 16, updatedCol: 17,
    signalTargets: ["수정요청", "최종승인", "수동확인보류"]
  },
  {
    key: "reels",
    name: "02_릴스_영상검수",
    tag: "MUSE-릴스",
    workDateCol: 2, targetCol: 3, revCol: 4, statusCol: 5,
    initLinkCol: 6, initCoverCol: 7, initSumCol: 8, initScoreCol: 9, initFeedbackCol: 10,
    finalLinkCol: 11, finalCoverCol: 12, finalCdnCol: 13, finalSumCol: 14, finalScoreCol: 15, finalFeedbackCol: 16,
    geminiNoteCol: 17, lockOwnerCol: 18, tokenCol: 19, handledCol: 20, updatedCol: 21,
    signalTargets: ["수정요청", "최종승인", "수동확인보류"]
  },
  {
    key: "blog",
    name: "03_블로그_원고검수",
    tag: "MUSE-블로그",
    workDateCol: 2, targetCol: 3, revCol: 4, statusCol: 5,
    initLinkCol: 6, initJsonCol: 7, initSumCol: 8, initScoreCol: 9, initFeedbackCol: 10,
    finalLinkCol: 11, finalJsonCol: 12, finalSumCol: 13, finalScoreCol: 14,
    geminiNoteCol: 15, lockOwnerCol: 16, tokenCol: 17, handledCol: 18, updatedCol: 19,
    signalTargets: ["수정요청", "최종승인", "수동확인보류"]
  },
  {
    key: "meta",
    name: "04_메타광고_검수",
    tag: "MUSE-메타광고",
    workDateCol: 2, targetCol: 3, adTypeCol: 4, revCol: 5, statusCol: 6, briefCol: 7,
    initLinkCol: 8, initMediaCol: 9, initSumCol: 10, initScoreCol: 11, initFeedbackCol: 12,
    finalLinkCol: 13, finalMediaCol: 14, finalSumCol: 15, finalScoreCol: 16,
    geminiNoteCol: 17, lockOwnerCol: 18, tokenCol: 19, handledCol: 20, updatedCol: 21,
    signalTargets: ["제작의뢰", "수정요청", "최종승인", "수동확인보류"]
  }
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

function getCell_(row, col1Based) {
  if (!col1Based || col1Based < 1 || col1Based > row.length) return "";
  return String(row[col1Based - 1] || "").trim();
}

function extractDriveId_(val) {
  var s = String(val || "").trim();
  if (!s) return "";
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
  var m = s.match(/\/d\/([a-zA-Z0-9_-]{20,})/) || s.match(/\/folders\/([a-zA-Z0-9_-]{20,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
  return m ? m[1] : "";
}

function scanAndSendMuseSignals() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var recipient = Session.getEffectiveUser().getEmail();

  for (var c = 0; c < SHEET_CONFIGS.length; c++) {
    var cfg = SHEET_CONFIGS[c];
    var sheet = ss.getSheetByName(cfg.name);
    if (!sheet || sheet.getLastRow() < 2) continue;

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var itemId = getCell_(row, 1);
      var targetInfo = getCell_(row, cfg.targetCol) || getCell_(row, cfg.workDateCol);
      var rev = getCell_(row, cfg.revCol) || (cfg.key === "meta" ? "0" : "1");
      var status = getCell_(row, cfg.statusCol);
      var lastToken = getCell_(row, cfg.tokenCol);

      if (!itemId || cfg.signalTargets.indexOf(status) === -1) continue;

      var currentToken = itemId + ":v" + rev + ":" + status;
      if (lastToken === currentToken) continue;

      var activeLink = getCell_(row, cfg.finalLinkCol) || getCell_(row, cfg.initLinkCol);
      var activeSummary = getCell_(row, cfg.finalSumCol) || getCell_(row, cfg.initSumCol) || (cfg.briefCol ? getCell_(row, cfg.briefCol) : "");
      var activeScore = getCell_(row, cfg.finalScoreCol) || getCell_(row, cfg.initScoreCol);
      var activeFeedback = "";
      if (cfg.key === "meta" && status === "제작의뢰") {
        activeFeedback = "[광고유형: " + (getCell_(row, cfg.adTypeCol) || "패키지") + "]\n" + getCell_(row, cfg.briefCol);
      } else {
        activeFeedback = (cfg.finalFeedbackCol ? getCell_(row, cfg.finalFeedbackCol) : "") || getCell_(row, cfg.initFeedbackCol);
      }

      sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, status, activeScore, activeLink, activeSummary, activeFeedback, ss.getUrl(), false);
      sheet.getRange(r + 2, cfg.tokenCol).setValue(currentToken);
    }
  }
}

function sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, status, score, fileLink, summary, feedback, sheetUrl, isManualPush) {
  var pushPrefix = isManualPush ? "[웹앱직접신호]" : "";
  var subject = "[" + cfg.tag + "][" + status + "]" + pushPrefix + " " + itemId + " (v" + rev + ")";
  var body = "채널: " + cfg.name + "\n"
    + "항목ID: " + itemId + " (v" + rev + ")\n"
    + "대상일시: " + (targetInfo || "-") + "\n"
    + "상태: " + status + (isManualPush ? " (사용자 웹앱 API 호출)" : "") + "\n"
    + "점수: " + (score || "-") + "\n"
    + "파일/폴더링크: " + (fileLink || "-") + "\n"
    + "요약: " + (summary || "-") + "\n\n"
    + "[Muse 의뢰서 / 검수 피드백 / 지시사항]\n" + (feedback || "특이사항 없음 - 즉시 진행") + "\n\n"
    + "통합 검수 시트(V5.0): " + sheetUrl;
  GmailApp.sendEmail(recipient, subject, body);
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// 비공개 구글 드라이브 이미지(썸네일/원본) -> Base64 Data URI 변환 프록시 (앱 내 깨짐 0%)
function serveDriveImageBase64_(fileIdOrUrl, maxWidth) {
  var fid = extractDriveId_(fileIdOrUrl);
  if (!fid) return { ok: false, error: "INVALID_FILE_ID" };
  try {
    var w = parseInt(maxWidth || "960", 10) || 960;
    var token = ScriptApp.getOAuthToken();
    var metaRes = UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/" + fid + "?fields=thumbnailLink,mimeType,size", {
      headers: { Authorization: "Bearer " + token },
      muteHttpExceptions: true
    });
    if (metaRes.getResponseCode() === 200) {
      var meta = JSON.parse(metaRes.getContentText());
      if (meta.thumbnailLink) {
        var thumbUrl = meta.thumbnailLink.replace(/=s\d+.*$/, "=w" + w);
        var imgRes = UrlFetchApp.fetch(thumbUrl, { muteHttpExceptions: true });
        if (imgRes.getResponseCode() === 200) {
          var blob = imgRes.getBlob();
          var ctype = blob.getContentType() || "image/png";
          return {
            ok: true,
            fileId: fid,
            dataUri: "data:" + ctype + ";base64," + Utilities.base64Encode(blob.getBytes())
          };
        }
      }
    }
    var file = DriveApp.getFileById(fid);
    var rawBlob = file.getBlob();
    var rawType = rawBlob.getContentType() || "image/png";
    return {
      ok: true,
      fileId: fid,
      dataUri: "data:" + rawType + ";base64," + Utilities.base64Encode(rawBlob.getBytes())
    };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

// 비공개 구글 드라이브 post_data.json 또는 폴더 내 post_data.json + 폴더 이미지 ID 자동 매칭 읽기 API
function serveDrivePostJson_(fileOrFolderId, optionalFolderId) {
  var id = extractDriveId_(fileOrFolderId);
  var folderId = extractDriveId_(optionalFolderId);
  if (!id && !folderId) return { ok: false, error: "INVALID_ID" };
  try {
    var targetFile = null;
    var parentFolder = null;
    if (id) {
      try {
        var f = DriveApp.getFileById(id);
        if (f.getMimeType() !== "application/vnd.google-apps.folder") {
          targetFile = f;
          var parents = f.getParents();
          if (parents.hasNext()) parentFolder = parents.next();
        } else {
          parentFolder = DriveApp.getFolderById(id);
        }
      } catch (e1) {}
    }
    if (!parentFolder && folderId) {
      try { parentFolder = DriveApp.getFolderById(folderId); } catch (e2) {}
    }
    if (!targetFile && parentFolder) {
      var files = parentFolder.getFilesByName("post_data.json");
      if (files.hasNext()) targetFile = files.next();
    }
    if (!targetFile) return { ok: false, error: "POST_DATA_NOT_FOUND" };

    var parsed = JSON.parse(targetFile.getBlob().getDataAsString("UTF-8"));
    // 블록에 drive_id가 빠져 있어도 같은 드라이브 폴더 안의 이미지 파일명으로 자동 매칭 (GitHub 정적 이미지 업로드 불필요)
    if (parentFolder && parsed && Array.isArray(parsed.blocks)) {
      var needFolderScan = parsed.blocks.some(function(b) {
        return b && b.type === "image" && !extractDriveId_(b.drive_id || b.url || b.view_url || "");
      });
      if (needFolderScan) {
        var imgMap = {};
        var allFiles = parentFolder.getFiles();
        while (allFiles.hasNext()) {
          var cf = allFiles.next();
          var mt = String(cf.getMimeType() || "");
          if (mt.indexOf("image/") === 0) {
            imgMap[cf.getName()] = cf.getId();
          }
        }
        for (var bi = 0; bi < parsed.blocks.length; bi++) {
          var blk = parsed.blocks[bi];
          if (!blk || blk.type !== "image") continue;
          if (extractDriveId_(blk.drive_id || blk.url || blk.view_url || "")) continue;
          var rawName = String(blk.file_name || blk.src || "").split("/").pop();
          if (rawName && imgMap[rawName]) {
            blk.drive_id = imgMap[rawName];
          }
        }
      }
    }
    return { ok: true, id: id || folderId, post_data: parsed };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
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
  if (action === "media_b64") {
    return jsonResponse_(serveDriveImageBase64_(params.id || params.url || "", params.w || "960"));
  }
  if (action === "batch_media_b64") {
    var ids = String(params.ids || "").split(",").map(function(x) { return x.trim(); }).filter(Boolean).slice(0, 10);
    var map = {};
    for (var i = 0; i < ids.length; i++) {
      var r = serveDriveImageBase64_(ids[i], params.w || "920");
      if (r.ok) map[ids[i]] = r.dataUri;
    }
    return jsonResponse_({ ok: true, images: map });
  }
  if (action === "post_json") {
    return jsonResponse_(serveDrivePostJson_(params.id || params.url || "", params.folder || ""));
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
  if (action === "status") return jsonResponse_(readAllInspectionData_());
  if (action === "post_json") return jsonResponse_(serveDrivePostJson_(payload.id || payload.url || "", payload.folder || ""));
  if (action === "batch_media_b64") {
    var idList = Array.isArray(payload.ids) ? payload.ids.slice(0, 12) : [];
    var outMap = {};
    for (var m = 0; m < idList.length; m++) {
      var resImg = serveDriveImageBase64_(idList[m], payload.w || "920");
      if (resImg.ok) outMap[extractDriveId_(idList[m])] = resImg.dataUri;
    }
    return jsonResponse_({ ok: true, images: outMap });
  }

  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var recipient = Session.getEffectiveUser().getEmail();
  var nowKst = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
  var todayStr = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd");

  // 신규 기능: 메타광고 제작 의뢰서 등록 + Gemini 메타광고 제작방에 즉시 Gmail 신호 전송
  if (action === "create_meta_brief") {
    var metaCfg = SHEET_CONFIGS[3];
    var metaSheet = ss.getSheetByName(metaCfg.name);
    if (!metaSheet) return jsonResponse_({ ok: false, error: "META_TAB_MISSING" });

    var targetDate = String(payload.targetDate || todayStr).trim();
    var adType = String(payload.adType || "패키지(릴스+이미지)").trim();
    var briefText = String(payload.brief || "").trim();
    if (!briefText) return jsonResponse_({ ok: false, error: "EMPTY_BRIEF", message: "메타광고 제작 의뢰 내용을 입력해 주세요." });

    var compactDate = targetDate.slice(0, 10).replace(/-/g, "");
    var seq = metaSheet.getLastRow();
    var newId = String(payload.itemId || ("META-" + compactDate + "-" + ("0" + seq).slice(-2))).trim();
    var token = newId + ":v0:제작의뢰";

    var newRow = [
      newId, todayStr, targetDate, adType, "0", "제작의뢰", briefText,
      "", "", "", "", "", "", "", "", "", "",
      "MUSE", token, "", nowKst
    ];
    metaSheet.appendRow(newRow);

    sendSignalMail_(
      recipient, metaCfg, newId, targetDate, "0", "제작의뢰", "-", "-",
      "[" + adType + "] 메타광고 신규 제작 의뢰",
      "[광고유형: " + adType + "]\n" + briefText,
      ss.getUrl(), true
    );
    return jsonResponse_({
      ok: true,
      itemId: newId,
      message: newId + " 메타광고 제작 의뢰서를 시트에 등록하고 Gemini 제작방에 신호 메일을 발송했습니다.",
      updatedAt: nowKst
    });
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

  var sheet = ss.getSheetByName(cfg.name);
  if (!sheet || sheet.getLastRow() < 2) {
    return jsonResponse_({ ok: false, error: "EMPTY_SHEET", message: "검수 시트에 등록된 행이 없습니다." });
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

  var targetInfo = getCell_(rowData, cfg.targetCol) || getCell_(rowData, cfg.workDateCol);
  var rev = getCell_(rowData, cfg.revCol) || "1";
  var curStatus = getCell_(rowData, cfg.statusCol);
  var activeLink = getCell_(rowData, cfg.finalLinkCol) || getCell_(rowData, cfg.initLinkCol);
  var activeSummary = getCell_(rowData, cfg.finalSumCol) || getCell_(rowData, cfg.initSumCol) || (cfg.briefCol ? getCell_(rowData, cfg.briefCol) : "");
  var activeScore = getCell_(rowData, cfg.finalScoreCol) || getCell_(rowData, cfg.initScoreCol);
  var feedbackColToWrite = (parseInt(rev, 10) > 1 && cfg.finalFeedbackCol) ? cfg.finalFeedbackCol : cfg.initFeedbackCol;
  var feedback = String(payload.feedback || getCell_(rowData, feedbackColToWrite) || getCell_(rowData, cfg.initFeedbackCol) || "").trim();

  if (action === "repush" || action === "force_approve" || action === "request_fix") {
    var nextStatus = curStatus;
    if (action === "force_approve") nextStatus = "최종승인";
    else if (action === "request_fix") nextStatus = "수정요청";
    else if (curStatus === "검수대기" || curStatus === "검수중") nextStatus = "수정요청";
    if (payload.forceStatus) nextStatus = String(payload.forceStatus).trim();

    if (payload.feedback && feedbackColToWrite) {
      sheet.getRange(targetRowNum, feedbackColToWrite).setValue(feedback);
    }
    sheet.getRange(targetRowNum, cfg.statusCol).setValue(nextStatus);
    sheet.getRange(targetRowNum, cfg.handledCol).setValue("");
    var nextToken = itemId + ":v" + rev + ":" + nextStatus;
    sheet.getRange(targetRowNum, cfg.tokenCol).setValue(nextToken);
    sheet.getRange(targetRowNum, cfg.updatedCol).setValue(nowKst);

    sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, nextStatus, activeScore || "웹앱판정", activeLink, activeSummary, feedback, ss.getUrl(), true);
    return jsonResponse_({
      ok: true,
      message: itemId + " 항목을 [" + nextStatus + "] 상태로 전환하고 Gemini 실행 신호를 발송했습니다.",
      updatedAt: nowKst
    });
  }

  return jsonResponse_({ ok: false, error: "INVALID_POST_ACTION" });
}

function readAllInspectionData_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var result = {
    ok: true,
    schemaVersion: "5.0",
    fetchedAt: Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss"),
    inspection: { plan: [], reels: [], blog: [], meta: [] },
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
      result.blog_history_recent = validBh.slice(-8);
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
      result.reels_queue_recent = validRq.slice(-8);
    }
  } catch (e2) {}

  return result;
}
`;

const OFFICIAL_LINKS = {
  masterInspectionSheet: 'https://docs.google.com/spreadsheets/d/1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ/edit',
  inspectionDriveFolder: 'https://drive.google.com/drive/folders/1iY7IVd9IwLnelBZyU8GQ8w39TDqQxbEx',
  reworkTrashFolder: 'https://drive.google.com/drive/folders/1BWByLZpc1ZzL1odfSvdODEUwgzlQLkRU',
  blogCrosslockSheet: 'https://docs.google.com/spreadsheets/d/1BHfwuJ7zMrWlItQGU35QZSdXAS62HRj8grDR_4fPzqs/edit',
  reelsQueueSheet: 'https://docs.google.com/spreadsheets/d/1rZnhmHqHYsWEeJvhI8LFuzPZuOUPW9q4zN1V_nHrWvQ/edit'
};

const LIVE_SHEET_IDS = {
  inspection: '1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ',
  crosslock: '1BHfwuJ7zMrWlItQGU35QZSdXAS62HRj8grDR_4fPzqs',
  reelsQueue: '1rZnhmHqHYsWEeJvhI8LFuzPZuOUPW9q4zN1V_nHrWvQ'
};

const appState = {
  bridgeUrl: '',
  bridgePin: '1044',
  bridgeConnected: false,
  liveReadConnected: false,
  needsApiSetup: false,
  apiUpgradeNeeded: false,
  syncSourceLabel: '',
  isSyncing: false,
  lastSyncedAt: '',
  navView: 'dashboard',       // 'dashboard' | 'plan' | 'reels' | 'blog' | 'meta'
  dateSortBasis: 'scheduled', // 'scheduled' (업로드 예정일) | 'work' (작업/의뢰일)
  statusFilter: 'ALL',        // 'ALL' | 'ACTION_NEEDED' | 'APPROVED'
  items: [],
  crosslock: [],
  driveProxyCache: {},
  hydratingItemKeys: {},
  selectedItemKey: null,
  customVideoUrl: null
};
