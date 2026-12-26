// 롯데하이마트 경기광주점 · 콘텐츠 검수 & 실제 게시 검증 통합 스튜디오 V6.4 (발행예정/게시확인/미게시감지 루프 + 메타광고 멀티세트 + 고속 CDN)
const GAS_BRIDGE_SOURCE = String.raw`// ============================================================================
// 롯데하이마트 경기광주점 Gemini ↔ Muse 교차검수 통합 브릿지 & 무승인 자동 격리 엔진 (Apps Script V6.4)
// ★ [V6.4 핵심 — 사용자 동의창 0건 구버전 자동 격리(Auto-Quarantine)]
//   - 수정본(v2, v3) 제작 시 '최종본/v2', '최종본/v3' 하위 폴더 자동 인식 및 5분 트리거 백그라운드에서
//     밀려난 구버전과 완료된 임시 .bin 청크를 '99_수정본_삭제대기'로 조용히 이동(최초본 및 시트 활성 파일 100% 보호)
// ★ [V6.3 통합 — 실제 게시 검증 루프]
//   - 02_릴스_영상검수(V~Y열) · 03_블로그_원고검수(T~W열) 4개 열(발행예정시각/게시확인상태/확인시각/실제링크) 연동
//   - 게시확인상태='미게시감지' 시 [미게시감지] 전용 제목으로 Gemini 제작방 재발행 신호 메일 자동 발송 (PII 마스킹)
// ★ [V6.2 유지] 메타광고 멀티세트(릴스·캐러셀·단일이미지) meta_pair_bundle + 0.4초 초고속 status 응답
// ============================================================================

var SPREADSHEET_ID = "1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ";
var MASTER_CROSSLOCK_ID = "1BHfwuJ7zMrWlItQGU35QZSdXAS62HRj8grDR_4fPzqs";
var REELS_QUEUE_ID = "1rZnhmHqHYsWEeJvhI8LFuzPZuOUPW9q4zN1V_nHrWvQ";

// 05_Muse_교차검수센터 하위 스테이징 루트 및 99_수정본_삭제대기 폴더 ID
var PLAN_STAGING_ROOT_ID = "1mVHIRs2DhTcyZaVzUZ8n3RC-gyi157w5";
var REELS_STAGING_ROOT_ID = "18S2X4QxJ3ZB_gmO_Dtm1FrBJfhXfe1lC";
var BLOG_STAGING_ROOT_ID = "1U13KREi_6F9sEah8U4vdCRPLuHDszPkN";
var META_STAGING_ROOT_ID = "111QlMccDugDgBtb4ABzj8tPXk2nd9L8r";
var REWORK_TRASH_FOLDER_ID = "1BWByLZpc1ZzL1odfSvdODEUwgzlQLkRU";

// 웹앱에서 조회·미디어호출·푸시할 때 사용할 개인 관리자 비밀번호 (기본 1044)
var ADMIN_PIN = "1044";

// ★ 1번 함수(기본 선택됨): 편집기 상단 [▷ 실행]을 1회 눌러 드라이브·시트·메일 권한을 승인하고 스테이징 고속 로딩을 활성화합니다!
function authorizeDriveAndMail() {
  var rootName = DriveApp.getRootFolder().getName();
  var ssName = SpreadsheetApp.openById(SPREADSHEET_ID).getName();
  var ping = UrlFetchApp.fetch("https://www.google.com/robots.txt", { muteHttpExceptions: true }).getResponseCode();
  var email = Session.getEffectiveUser().getEmail();
  ensureAnyoneWithLinkView_(DriveApp.getFolderById(REELS_STAGING_ROOT_ID));
  ensureAnyoneWithLinkView_(DriveApp.getFolderById(BLOG_STAGING_ROOT_ID));
  ensureAnyoneWithLinkView_(DriveApp.getFolderById(META_STAGING_ROOT_ID));
  Logger.log("V6.4 권한·발행검증·자동격리 승인 완료! Drive=" + rootName + " / Sheet=" + ssName + " / Fetch=" + ping + " / User=" + email);
}

// V6.3 탭별 1-based 컬럼 인덱스 매핑 (기존 A~U / A~S 열 위치 100% 보존 + 릴스·블로그 우측 끝에 발행검증 4개 열 추가)
var SHEET_CONFIGS = [
  {
    key: "plan",
    name: "01_주간계획안_검수",
    tag: "MUSE-주간기획",
    stagingRootId: PLAN_STAGING_ROOT_ID,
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
    channelLabel: "인스타·페북 릴스",
    stagingRootId: REELS_STAGING_ROOT_ID,
    workDateCol: 2, targetCol: 3, revCol: 4, statusCol: 5,
    initLinkCol: 6, initCoverCol: 7, initSumCol: 8, initScoreCol: 9, initFeedbackCol: 10,
    finalLinkCol: 11, finalCoverCol: 12, finalCdnCol: 13, finalSumCol: 14, finalScoreCol: 15, finalFeedbackCol: 16,
    geminiNoteCol: 17, lockOwnerCol: 18, tokenCol: 19, handledCol: 20, updatedCol: 21,
    pubSchedCol: 22, pubVerifyStatusCol: 23, pubVerifyAtCol: 24, pubActualUrlCol: 25,
    signalTargets: ["수정요청", "최종승인", "수동확인보류"]
  },
  {
    key: "blog",
    name: "03_블로그_원고검수",
    tag: "MUSE-블로그",
    channelLabel: "네이버 블로그",
    stagingRootId: BLOG_STAGING_ROOT_ID,
    workDateCol: 2, targetCol: 3, revCol: 4, statusCol: 5,
    initLinkCol: 6, initJsonCol: 7, initSumCol: 8, initScoreCol: 9, initFeedbackCol: 10,
    finalLinkCol: 11, finalJsonCol: 12, finalSumCol: 13, finalScoreCol: 14,
    geminiNoteCol: 15, lockOwnerCol: 16, tokenCol: 17, handledCol: 18, updatedCol: 19,
    pubSchedCol: 20, pubVerifyStatusCol: 21, pubVerifyAtCol: 22, pubActualUrlCol: 23,
    signalTargets: ["수정요청", "최종승인", "수동확인보류"]
  },
  {
    key: "meta",
    name: "04_메타광고_검수",
    tag: "MUSE-메타광고",
    stagingRootId: META_STAGING_ROOT_ID,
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

// 고객 개인정보(휴대폰 번호·이메일 등) 메일 유출 원천 차단 (매장 대표번호 031-767-1044만 예외 허용)
function sanitizeNoPii_(text) {
  var s = String(text || "");
  if (!s) return "";
  s = s.replace(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/g, "[고객연락처마스킹]");
  s = s.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, function(m) {
    return /himart|wjpreed|preed/i.test(m) ? m : "[이메일마스킹]";
  });
  return s;
}

function maskPiiSafe_(text) {
  return sanitizeNoPii_(text);
}

// "2026-12-25 16:51:00" 또는 "2026-12-25T16:51:00+09:00" -> "16:51" 추출
function extractShortTime_(schedStr) {
  var s = String(schedStr || "").trim();
  var m = s.match(/(\d{1,2}:\d{2})(?::\d{2})?/);
  if (m) {
    var parts = m[1].split(":");
    return ("0" + parts[0]).slice(-2) + ":" + parts[1];
  }
  return s || "예정시각미상";
}

function normalizeSchedDateTime_(schedStr) {
  var s = String(schedStr || "").trim();
  if (!s) return "";
  var m = s.match(/(202\d-\d{2}-\d{2})[T\s]+(\d{1,2}:\d{2})/);
  if (m) {
    var hm = m[2].split(":");
    return m[1] + " " + ("0" + hm[0]).slice(-2) + ":" + hm[1];
  }
  return s;
}

function extractDriveId_(val) {
  var s = String(val || "").trim();
  if (!s) return "";
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
  var m = s.match(/\/d\/([a-zA-Z0-9_-]{20,})/) || s.match(/\/folders\/([a-zA-Z0-9_-]{20,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
  return m ? m[1] : "";
}

function isDriveAuthError_(err) {
  var msg = String(err || "");
  return msg.indexOf("permission") !== -1 || msg.indexOf("DriveApp") !== -1 || msg.indexOf("권한") !== -1 || msg.indexOf("Authorization") !== -1;
}

function ensureAnyoneWithLinkView_(fileOrFolder) {
  if (!fileOrFolder) return;
  try {
    fileOrFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}
}

function checkDriveAccess_() {
  try {
    var cache = CacheService.getScriptCache();
    var cachedFlag = cache.get("V64_DRIVE_AUTH_OK");
    if (cachedFlag === "1") {
      return { authorized: true, error: "" };
    }
    DriveApp.getFolderById(BLOG_STAGING_ROOT_ID).getName();
    cache.put("V64_DRIVE_AUTH_OK", "1", 600);
    return { authorized: true, error: "" };
  } catch (err) {
    return { authorized: false, error: String(err) };
  }
}

// 버전 문자열 파싱 ('v2', 'META-20261225-01_v2', 'META-..._01_reels_v2.mp4' -> 2)
function parseRevisionTagFromName_(name, isFolder) {
  var s = String(name || "").trim();
  if (!s) return 0;
  if (isFolder) {
    var mf = s.match(/(?:^|[_\-\s])v(\d+)(?:$|[_\-\s])/i);
    return mf ? parseInt(mf[1], 10) : 0;
  }
  var mFile = s.match(/(?:^|[_\-])v(\d+)(?=[._\-]|$)/i);
  return mFile ? parseInt(mFile[1], 10) : 0;
}

function getOrCreateQuarantineBucket_(trashRoot, bucketName) {
  var it = trashRoot.getFoldersByName(bucketName);
  if (it.hasNext()) return it.next();
  return trashRoot.createFolder(bucketName);
}

// 날짜 폴더 아래 원본 '최종본' 컨테이너 폴더 자체를 반환
function findRawFinalContainer_(rootFolderId, dateStr) {
  var m = String(dateStr || "").match(/(202\d-\d{2}-\d{2})/);
  if (!m || !rootFolderId || typeof DriveApp === "undefined") return null;
  try {
    var root = DriveApp.getFolderById(rootFolderId);
    var dateFolders = root.getFoldersByName(m[1]);
    if (!dateFolders.hasNext()) return null;
    var sub = dateFolders.next().getFoldersByName("최종본");
    return sub.hasNext() ? sub.next() : null;
  } catch (e) {
    return null;
  }
}

// ★ [V6.4 핵심] 사용자 동의창 없이 밀려난 이전 중간 수정본(v2 등)과 완료된 .bin 청크를 99_수정본_삭제대기로 자동 격리
function autoQuarantineSupersededRevisions_(ssOpt, forceRescan) {
  var summary = { ok: true, movedFolders: [], movedFiles: [], movedChunks: [], skippedCached: 0, errors: [] };
  if (typeof DriveApp === "undefined") return summary;
  try {
    var ss = ssOpt || SpreadsheetApp.openById(SPREADSHEET_ID);
    var trashRoot = DriveApp.getFolderById(REWORK_TRASH_FOLDER_ID);
    var cache = (typeof CacheService !== "undefined" && CacheService.getScriptCache) ? CacheService.getScriptCache() : null;

    var allTabRows = [];
    var protectedIds = {};
    protectedIds[PLAN_STAGING_ROOT_ID] = true;
    protectedIds[REELS_STAGING_ROOT_ID] = true;
    protectedIds[BLOG_STAGING_ROOT_ID] = true;
    protectedIds[META_STAGING_ROOT_ID] = true;
    protectedIds[REWORK_TRASH_FOLDER_ID] = true;

    var linkCols = ["initLinkCol", "initMediaCol", "initCoverCol", "initJsonCol", "finalLinkCol", "finalMediaCol", "finalCoverCol", "finalJsonCol"];
    for (var c = 0; c < SHEET_CONFIGS.length; c++) {
      var cfg = SHEET_CONFIGS[c];
      var sheet = ss.getSheetByName(cfg.name);
      if (!sheet || sheet.getLastRow() < 2) continue;
      var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
      allTabRows.push({ cfg: cfg, rows: rows });
      for (var r = 0; r < rows.length; r++) {
        for (var lc = 0; lc < linkCols.length; lc++) {
          var colIdx = cfg[linkCols[lc]];
          if (!colIdx) continue;
          var did = extractDriveId_(getCell_(rows[r], colIdx));
          if (did) protectedIds[did] = true;
        }
      }
    }

    for (var t = 0; t < allTabRows.length; t++) {
      var tabObj = allTabRows[t];
      var tCfg = tabObj.cfg;
      var tRows = tabObj.rows;

      for (var i = 0; i < tRows.length; i++) {
        var row = tRows[i];
        var itemId = getCell_(row, 1);
        if (!itemId) continue;
        var currentRev = parseInt(getCell_(row, tCfg.revCol) || "0", 10) || 0;
        var status = getCell_(row, tCfg.statusCol);
        var isCompleted = (status === "발행예정" || status === "발행완료" || status === "교차잠금반영완료");

        if (currentRev < 2 && !isCompleted) continue;
        if (status === "수정요청" && currentRev < 3) continue;

        var finalLinkId = extractDriveId_(getCell_(row, tCfg.finalLinkCol));
        var finalMediaId = extractDriveId_(getCell_(row, tCfg.finalMediaCol || tCfg.finalJsonCol || tCfg.finalCoverCol));
        var sigKey = "V64_Q_" + itemId + "_v" + currentRev + "_" + status + "_" + (finalLinkId || finalMediaId || "").slice(0, 16);
        if (!forceRescan && cache && cache.get(sigKey) === "1") {
          summary.skippedCached++;
          continue;
        }

        var finalContainer = null;
        var activeVersionSubfolderId = "";
        var candidateId = finalLinkId || finalMediaId;
        if (candidateId) {
          try {
            var item = DriveApp.getFileById(candidateId);
            var mime = String(item.getMimeType() || "");
            var folderCursor = (mime === "application/vnd.google-apps.folder")
              ? DriveApp.getFolderById(candidateId)
              : (item.getParents && item.getParents().hasNext() ? item.getParents().next() : null);

            if (folderCursor) {
              var fName = String(folderCursor.getName() || "");
              if (fName === "최초본") {
                folderCursor = null;
              } else if (fName === "최종본") {
                finalContainer = folderCursor;
              } else if (parseRevisionTagFromName_(fName, true) > 0) {
                activeVersionSubfolderId = folderCursor.getId();
                protectedIds[activeVersionSubfolderId] = true;
                var pIt = folderCursor.getParents ? folderCursor.getParents() : null;
                if (pIt && pIt.hasNext()) {
                  var pFld = pIt.next();
                  if (String(pFld.getName() || "") === "최종본") {
                    finalContainer = pFld;
                  }
                }
              }
            }
          } catch (eFind) {}
        }

        if (!finalContainer && tCfg.stagingRootId) {
          var dateHint = getCell_(row, tCfg.workDateCol) || getCell_(row, tCfg.targetCol);
          finalContainer = findRawFinalContainer_(tCfg.stagingRootId, dateHint);
        }
        if (!finalContainer || String(finalContainer.getName() || "") === "최초본" || typeof finalContainer.getFiles !== "function") {
          continue;
        }

        if (currentRev >= 3 && typeof finalContainer.getFolders === "function") {
          var subIt = finalContainer.getFolders();
          var subFolders = [];
          while (subIt.hasNext()) subFolders.push(subIt.next());
          for (var sf = 0; sf < subFolders.length; sf++) {
            var subFld = subFolders[sf];
            var subId = subFld.getId();
            var subName = String(subFld.getName() || "");
            if (subId === activeVersionSubfolderId || protectedIds[subId]) continue;
            var subVer = parseRevisionTagFromName_(subName, true);
            if (subVer > 0 && subVer < currentRev) {
              var newFolderTitle = itemId + "_v" + subVer + "_중간수정본";
              try {
                if (subName.indexOf(itemId) === -1) subFld.setName(newFolderTitle);
              } catch (eRename) {}
              subFld.moveTo(trashRoot);
              summary.movedFolders.push(newFolderTitle + " (" + subId + ")");
            }
          }
        }

        var fileIt = finalContainer.getFiles();
        var directFiles = [];
        while (fileIt.hasNext()) directFiles.push(fileIt.next());
        for (var df = 0; df < directFiles.length; df++) {
          var dFile = directFiles[df];
          var dId = dFile.getId();
          var dName = String(dFile.getName() || "");
          if (protectedIds[dId]) continue;

          if (isCompleted && (/\.bin$/i.test(dName) || /\.part\d*$/i.test(dName))) {
            var chunkBucket = getOrCreateQuarantineBucket_(trashRoot, itemId + "_임시분할청크");
            dFile.moveTo(chunkBucket);
            summary.movedChunks.push(dName);
            continue;
          }

          if (currentRev >= 3) {
            var fVer = parseRevisionTagFromName_(dName, false);
            if (fVer > 0 && fVer < currentRev) {
              var verBucket = getOrCreateQuarantineBucket_(trashRoot, itemId + "_v" + fVer + "_중간수정본");
              dFile.moveTo(verBucket);
              summary.movedFiles.push(dName);
            }
          }
        }

        if (isCompleted && activeVersionSubfolderId) {
          try {
            var actFld = DriveApp.getFolderById(activeVersionSubfolderId);
            var actIt = actFld.getFiles();
            var actFiles = [];
            while (actIt.hasNext()) actFiles.push(actIt.next());
            for (var af = 0; af < actFiles.length; af++) {
              var aFile = actFiles[af];
              var aName = String(aFile.getName() || "");
              if (!protectedIds[aFile.getId()] && (/\.bin$/i.test(aName) || /\.part\d*$/i.test(aName))) {
                var cBucket = getOrCreateQuarantineBucket_(trashRoot, itemId + "_임시분할청크");
                aFile.moveTo(cBucket);
                summary.movedChunks.push(aName);
              }
            }
          } catch (eChunk) {}
        }

        if (cache) {
          try { cache.put(sigKey, "1", 21600); } catch (eCache) {}
        }
      }
    }
  } catch (err) {
    summary.ok = false;
    summary.errors.push(String(err));
  }
  return summary;
}

function quarantineSupersededNow() {
  var res = autoQuarantineSupersededRevisions_(null, true);
  Logger.log("V6.4 무승인 구버전 자동 격리 결과: " + JSON.stringify(res));
  return res;
}

function scanAndSendMuseSignals() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var recipient = Session.getEffectiveUser().getEmail();

  // ★ 0순위: [V6.4 무승인 자동 격리] 밀려난 중간 수정본(v2 등)을 동의창 없이 99_수정본_삭제대기로 자동 수거
  autoQuarantineSupersededRevisions_(ss, false);

  for (var c = 0; c < SHEET_CONFIGS.length; c++) {
    var cfg = SHEET_CONFIGS[c];
    var sheet = ss.getSheetByName(cfg.name);
    if (!sheet || sheet.getLastRow() < 2) continue;

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getDisplayValues
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getDisplayValues()
      : sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();

    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      var itemId = getCell_(row, 1);
      if (!itemId) continue;

      var targetInfo = getCell_(row, cfg.targetCol) || getCell_(row, cfg.workDateCol);
      var rev = String(getCell_(row, cfg.revCol) || (cfg.key === "meta" ? "0" : "1")).replace(/\.0$/, "");
      var status = getCell_(row, cfg.statusCol);
      var lastToken = getCell_(row, cfg.tokenCol);
      var activeLink = getCell_(row, cfg.finalLinkCol) || getCell_(row, cfg.initLinkCol);
      var activeSummary = getCell_(row, cfg.finalSumCol) || getCell_(row, cfg.initSumCol) || (cfg.briefCol ? getCell_(row, cfg.briefCol) : "");
      var activeScore = getCell_(row, cfg.finalScoreCol) || getCell_(row, cfg.initScoreCol);
      var activeFeedback = "";
      if (cfg.key === "meta" && status === "제작의뢰") {
        activeFeedback = "[광고유형: " + (getCell_(row, cfg.adTypeCol) || "패키지") + "]\n" + getCell_(row, cfg.briefCol);
      } else {
        var fMemo = cfg.finalFeedbackCol ? getCell_(row, cfg.finalFeedbackCol) : "";
        var iMemo = getCell_(row, cfg.initFeedbackCol);
        activeFeedback = (fMemo && iMemo && fMemo !== iMemo) ? (fMemo + "\n" + iMemo) : (fMemo || iMemo);
      }

      // ★ 1순위: [V6.3 실제 게시 검증 루프] 게시확인상태가 '미게시감지'인 경우 전용 미게시 신호 메일 발송!
      if (cfg.pubVerifyStatusCol && status !== "수동확인보류") {
        var pubVerifyStatus = getCell_(row, cfg.pubVerifyStatusCol);
        if (pubVerifyStatus === "미게시감지") {
          var pubSchedRaw = normalizeSchedDateTime_(getCell_(row, cfg.pubSchedCol) || targetInfo);
          var pubVerifyAt = normalizeSchedDateTime_(getCell_(row, cfg.pubVerifyAtCol));
          var unpostedToken = itemId + ":v" + rev + ":미게시감지:" + (pubVerifyAt || pubSchedRaw || "1");
          if (!lastToken || lastToken.indexOf(unpostedToken) !== 0) {
            sendUnpostedSignalMail_(
              recipient, cfg, itemId, pubSchedRaw || targetInfo, pubVerifyAt,
              rev, status, activeLink, activeSummary, activeFeedback, ss.getUrl(), ""
            );
            sheet.getRange(r + 2, cfg.tokenCol).setValue(unpostedToken);
          }
          continue;
        }
      }

      // ★ 2순위: 기존 검수 판정(수정요청 / 최종승인 / 수동확인보류 / 제작의뢰) 신호 메일 발송
      if (cfg.signalTargets.indexOf(status) === -1) continue;

      var currentToken = itemId + ":v" + rev + ":" + status;
      if (lastToken && lastToken.indexOf(currentToken) === 0) continue;

      sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, status, activeScore, activeLink, activeSummary, activeFeedback, ss.getUrl(), "");
      sheet.getRange(r + 2, cfg.tokenCol).setValue(currentToken);
    }
  }
}

function sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, status, score, fileLink, summary, feedback, sheetUrl, pushBadge) {
  var prefix = pushBadge ? ("[" + pushBadge + "]") : "";
  var subject = "[" + cfg.tag + "][" + status + "]" + prefix + " " + itemId + " (v" + rev + ")";
  var body = "채널: " + cfg.name + "\n"
    + "항목ID: " + itemId + " (v" + rev + ")\n"
    + "대상일시: " + (targetInfo || "-") + "\n"
    + "상태: " + status + (pushBadge ? (" (" + pushBadge + ")") : "") + "\n"
    + "점수: " + (score || "-") + "\n"
    + "파일/폴더링크: " + (fileLink || "-") + "\n"
    + "요약: " + sanitizeNoPii_(summary || "-") + "\n\n"
    + "[Muse 의뢰서 / 검수 피드백 / 지시사항]\n" + sanitizeNoPii_(feedback || "특이사항 없음 - 즉시 진행") + "\n\n"
    + "통합 검수 시트: " + sheetUrl;
  GmailApp.sendEmail(recipient, subject, body);
}

// ★ [신규 V6.3] 기존 검수 신호와 제목으로 명확히 구분되는 미게시감지 전용 긴급 복구 메일
// 제목 포맷 예: [미게시감지] BLOG-20261225 16:51 예정 / 네이버 블로그 미게시
function sendUnpostedSignalMail_(recipient, cfg, itemId, pubSched, pubVerifyAt, rev, status, fileLink, summary, feedback, sheetUrl, pushBadge) {
  var shortTime = extractShortTime_(pubSched);
  var chLabel = cfg.channelLabel || cfg.name;
  var badgePart = pushBadge ? (" [" + pushBadge + "]") : "";
  var subject = "[미게시감지] " + itemId + " " + shortTime + " 예정 / " + chLabel + " 미게시" + badgePart;
  var body = "신호유형: 미게시감지 (실제 채널 미노출 긴급 원인 확인 및 재발행 요청)\n"
    + "채널: " + cfg.name + " (" + chLabel + ")\n"
    + "항목ID: " + itemId + " (v" + rev + ")\n"
    + "검수상태: " + (status || "발행예정") + "\n"
    + "발행예정시각: " + (pubSched || "-") + "\n"
    + "게시확인상태: 미게시감지\n"
    + "Muse확인시각: " + (pubVerifyAt || "-") + "\n"
    + "승인본 파일/폴더링크: " + (fileLink || "-") + "\n"
    + "요약: " + sanitizeNoPii_(summary || "-") + "\n\n"
    + "[Muse 미게시 감지 기록 / 피드백]\n" + sanitizeNoPii_(feedback || (chLabel + " " + shortTime + " 예정 게시물 미노출 감지 - 즉시 재발행 또는 원인 확인 요망")) + "\n\n"
    + "통합 검수 시트: " + sheetUrl;
  GmailApp.sendEmail(recipient, subject, body);
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function pickLatestVersionSubfolderIfPresent_(folder) {
  if (!folder || typeof folder.getFolders !== "function") return folder;
  try {
    var subIt = folder.getFolders();
    var bestFolder = null;
    var bestVer = 0;
    while (subIt.hasNext()) {
      var sf = subIt.next();
      var vNum = parseRevisionTagFromName_(sf.getName(), true);
      if (vNum > bestVer) {
        bestVer = vNum;
        bestFolder = sf;
      }
    }
    return bestFolder || folder;
  } catch (e) {
    return folder;
  }
}

function findStagingSubfolder_(rootFolderId, dateStr, versionLabel) {
  var m = String(dateStr || "").match(/(202\d-\d{2}-\d{2})/);
  if (!m || !rootFolderId) return null;
  try {
    var root = DriveApp.getFolderById(rootFolderId);
    var dateFolders = root.getFoldersByName(m[1]);
    if (!dateFolders.hasNext()) return null;
    var dateFolder = dateFolders.next();
    if (versionLabel) {
      var sub = dateFolder.getFoldersByName(versionLabel);
      if (sub.hasNext()) {
        var found = sub.next();
        return (versionLabel === "최종본") ? pickLatestVersionSubfolderIfPresent_(found) : found;
      }
    }
    return dateFolder;
  } catch (e) {
    return null;
  }
}

function serveDriveImageBase64_(fileIdOrUrl, maxWidth) {
  var fid = extractDriveId_(fileIdOrUrl);
  if (!fid) return { ok: false, error: "INVALID_FILE_ID" };
  try {
    var file = DriveApp.getFileById(fid);
    ensureAnyoneWithLinkView_(file);
    var w = parseInt(maxWidth || "960", 10) || 960;
    try {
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
    } catch (thumbErr) {}

    var rawBlob = file.getBlob();
    var rawType = rawBlob.getContentType() || "image/png";
    return {
      ok: true,
      fileId: fid,
      dataUri: "data:" + rawType + ";base64," + Utilities.base64Encode(rawBlob.getBytes())
    };
  } catch (err) {
    if (isDriveAuthError_(err)) {
      return { ok: false, error: "DRIVE_AUTH_REQUIRED", message: "Apps Script 편집기에서 [▷ 실행]을 1회 눌러 드라이브 권한을 허용해 주세요.", detail: String(err) };
    }
    return { ok: false, error: String(err) };
  }
}

function serveDriveVideoBase64_(fileOrFolderId, dateHint, versionLabel, fastOnly) {
  var id = extractDriveId_(fileOrFolderId);
  try {
    var videoFile = null;
    if (id) {
      var f = DriveApp.getFileById(id);
      var mt = String(f.getMimeType() || "");
      if (mt === "application/vnd.google-apps.folder") {
        var folder = DriveApp.getFolderById(id);
        ensureAnyoneWithLinkView_(folder);
        var files = folder.getFiles();
        while (files.hasNext()) {
          var cf = files.next();
          if (String(cf.getMimeType() || "").indexOf("video/") === 0 || /\.mp4$/i.test(cf.getName())) {
            videoFile = cf;
            break;
          }
        }
      } else {
        videoFile = f;
      }
    }
    if (!videoFile && dateHint) {
      var autoFolder = findStagingSubfolder_(REELS_STAGING_ROOT_ID, dateHint, versionLabel)
                    || findStagingSubfolder_(META_STAGING_ROOT_ID, dateHint, versionLabel);
      if (autoFolder) {
        ensureAnyoneWithLinkView_(autoFolder);
        var afs = autoFolder.getFiles();
        while (afs.hasNext()) {
          var vf = afs.next();
          if (String(vf.getMimeType() || "").indexOf("video/") === 0 || /\.mp4$/i.test(vf.getName())) {
            videoFile = vf;
            break;
          }
        }
      }
    }
    if (!videoFile) return { ok: false, error: "VIDEO_NOT_FOUND" };

    ensureAnyoneWithLinkView_(videoFile);
    var vidId = videoFile.getId();
    var size = videoFile.getSize();
    var updatedMs = videoFile.getLastUpdated() ? videoFile.getLastUpdated().getTime() : 0;
    var directUrl = "https://drive.usercontent.google.com/download?id=" + vidId + "&export=download&confirm=t";

    if (String(fastOnly || "") === "1") {
      return {
        ok: true,
        fastOnly: true,
        fileId: vidId,
        fileName: videoFile.getName(),
        size: size,
        updatedMs: updatedMs,
        directUrl: directUrl
      };
    }

    if (size > 26 * 1024 * 1024) {
      return { ok: false, error: "VIDEO_TOO_LARGE", size: size, fileId: vidId, directUrl: directUrl };
    }
    var blob = videoFile.getBlob();
    return {
      ok: true,
      fileId: vidId,
      fileName: videoFile.getName(),
      mimeType: blob.getContentType() || "video/mp4",
      size: size,
      updatedMs: updatedMs,
      directUrl: directUrl,
      b64: Utilities.base64Encode(blob.getBytes())
    };
  } catch (err) {
    if (isDriveAuthError_(err)) {
      return { ok: false, error: "DRIVE_AUTH_REQUIRED", message: "Apps Script 편집기에서 [▷ 실행]을 1회 눌러 드라이브 권한을 허용해 주세요.", detail: String(err) };
    }
    return { ok: false, error: String(err) };
  }
}

function collectMetaFolderInventory_(folder) {
  if (folder && typeof folder.getName === "function" && String(folder.getName() || "") === "최종본") {
    folder = pickLatestVersionSubfolderIfPresent_(folder);
  }
  ensureAnyoneWithLinkView_(folder);
  var allFiles = [];
  var jsonMetaObj = null;

  function scanOneFolder_(fld, groupPrefix) {
    ensureAnyoneWithLinkView_(fld);
    var it = fld.getFiles();
    while (it.hasNext()) {
      var f = it.next();
      var nm = String(f.getName() || "");
      var mt = String(f.getMimeType() || "");
      if (/\.bin$/i.test(nm)) continue;
      if ((mt.indexOf("json") !== -1 || /\.json$/i.test(nm)) && !jsonMetaObj) {
        try {
          var parsed = JSON.parse(f.getBlob().getDataAsString("UTF-8"));
          if (parsed && (Array.isArray(parsed.creatives) || parsed.item_id || parsed.ad_type)) {
            jsonMetaObj = parsed;
          }
        } catch (je) {}
        continue;
      }
      var isVid = mt.indexOf("video/") === 0 || /\.(mp4|mov|webm)$/i.test(nm);
      var isImg = mt.indexOf("image/") === 0 || /\.(png|jpe?g|webp)$/i.test(nm);
      if (!isVid && !isImg) continue;

      if (isVid) ensureAnyoneWithLinkView_(f);
      var fid = f.getId();
      var updatedMs = f.getLastUpdated() ? f.getLastUpdated().getTime() : 0;
      allFiles.push({
        id: fid,
        name: nm,
        groupHint: groupPrefix || "",
        isVideo: isVid,
        isImage: isImg,
        size: f.getSize ? f.getSize() : 0,
        updatedMs: updatedMs,
        viewUrl: "https://drive.google.com/file/d/" + fid + "/view",
        directUrl: isVid ? ("https://drive.usercontent.google.com/download?id=" + fid + "&export=download&confirm=t&v=" + updatedMs) : "",
        aspectHint: (/1x1|1080x1080|square/i.test(nm) ? "1:1" : (/9x16|1080x1920|cover|reel/i.test(nm) ? "9:16" : "4:5"))
      });
    }
  }

  scanOneFolder_(folder, "");
  try {
    if (typeof folder.getFolders === "function") {
      var subIt = folder.getFolders();
      var subList = [];
      while (subIt.hasNext()) {
        subList.push(subIt.next());
      }
      subList.sort(function(a, b) { return String(a.getName()).localeCompare(String(b.getName())); });
      for (var s = 0; s < subList.length; s++) {
        var sfName = String(subList[s].getName() || "");
        if (sfName.indexOf("삭제") !== -1 || sfName.indexOf("trash") !== -1) continue;
        scanOneFolder_(subList[s], sfName);
      }
    }
  } catch (se) {}

  allFiles.sort(function(a, b) {
    var ka = (a.groupHint ? a.groupHint + "/" : "") + a.name;
    var kb = (b.groupHint ? b.groupHint + "/" : "") + b.name;
    return ka.localeCompare(kb);
  });

  return { files: allFiles, metaJson: jsonMetaObj };
}

function buildMetaCreativeDescriptor_(idx, rawMetaCreative, matchedFiles) {
  var videos = [];
  var images = [];
  for (var i = 0; i < matchedFiles.length; i++) {
    if (matchedFiles[i].isVideo) videos.push(matchedFiles[i]);
    else if (matchedFiles[i].isImage) images.push(matchedFiles[i]);
  }
  var fmtStr = String((rawMetaCreative && (rawMetaCreative.format || rawMetaCreative.type || rawMetaCreative.title)) || "");
  var kind = "image";
  if (videos.length > 0 || /릴스|reel|video|영상/i.test(fmtStr)) {
    kind = "reels";
  } else if (images.length >= 3 || /캐러셀|카드|carousel|슬라이드/i.test(fmtStr) || images.some(function(im) { return /carousel|card|slide/i.test(im.name); })) {
    var allRatioVariants = images.length === 2 && images.some(function(x) { return /4x5/i.test(x.name); }) && images.some(function(x) { return /1x1/i.test(x.name); });
    kind = allRatioVariants ? "image" : (images.length >= 2 && (/캐러셀|카드|carousel|slide/i.test(fmtStr) || images.some(function(im) { return /carousel|card|slide/i.test(im.name); })) ? "carousel" : (images.length >= 3 ? "carousel" : "image"));
  }

  var label = fmtStr || (kind === "reels" ? "릴스 영상 소재 (9:16)" : (kind === "carousel" ? ("캐러셀 카드 세트 (" + images.length + "장)") : ("피드 이미지 소재 (" + images.length + "종)")));
  return {
    creativeNo: (rawMetaCreative && rawMetaCreative.creative_no) || idx,
    kind: kind,
    label: label,
    targetSet: (rawMetaCreative && (rawMetaCreative.target_set || rawMetaCreative.ad_set || "")) || "",
    primaryText: (rawMetaCreative && (rawMetaCreative.primary_text || rawMetaCreative.body || "")) || "",
    headline: (rawMetaCreative && (rawMetaCreative.headline || rawMetaCreative.title || "")) || "",
    description: (rawMetaCreative && rawMetaCreative.description) || "",
    cta: (rawMetaCreative && (rawMetaCreative.cta || "자세히 알아보기")) || "랜딩 상담 예약",
    video: videos[0] || null,
    cover: (kind === "reels" ? (images[0] || null) : null),
    slides: (kind === "carousel" ? images : []),
    images: (kind === "image" ? images : [])
  };
}

function serveDriveMetaVersionBundle_(folderOrFileId, fallbackMediaId, dateHint, versionLabel) {
  var id = extractDriveId_(folderOrFileId);
  var mediaId = extractDriveId_(fallbackMediaId);
  try {
    var targetFolder = null;
    if (id) {
      try {
        var f = DriveApp.getFileById(id);
        if (String(f.getMimeType() || "") === "application/vnd.google-apps.folder") {
          targetFolder = DriveApp.getFolderById(id);
        } else {
          var parents = f.getParents();
          if (parents.hasNext()) targetFolder = parents.next();
        }
      } catch (e1) {
        if (isDriveAuthError_(e1)) throw e1;
        try { targetFolder = DriveApp.getFolderById(id); } catch (e1b) {}
      }
    }
    if (!targetFolder && mediaId) {
      try {
        var mf = DriveApp.getFileById(mediaId);
        var mp = mf.getParents();
        if (mp.hasNext()) targetFolder = mp.next();
      } catch (e2) {
        if (isDriveAuthError_(e2)) throw e2;
      }
    }
    if (!targetFolder && dateHint) {
      targetFolder = findStagingSubfolder_(META_STAGING_ROOT_ID, dateHint, versionLabel);
    }
    if (!targetFolder) {
      return { ok: false, error: "META_FOLDER_NOT_FOUND" };
    }

    var inv = collectMetaFolderInventory_(targetFolder);
    var files = inv.files;
    var metaJson = inv.metaJson;
    if (files.length === 0 && !metaJson) {
      return { ok: false, error: "META_ASSETS_EMPTY" };
    }

    var byName = {};
    for (var i = 0; i < files.length; i++) {
      byName[files[i].name] = files[i];
      byName[files[i].name.toLowerCase()] = files[i];
    }

    var creatives = [];
    var usedIds = {};

    if (metaJson && Array.isArray(metaJson.creatives) && metaJson.creatives.length > 0) {
      for (var c = 0; c < metaJson.creatives.length; c++) {
        var mc = metaJson.creatives[c];
        var fNames = Array.isArray(mc.files) ? mc.files : [];
        var matched = [];
        for (var fn = 0; fn < fNames.length; fn++) {
          var base = String(fNames[fn] || "").split("/").pop();
          var hit = byName[base] || byName[base.toLowerCase()];
          if (hit) {
            matched.push(hit);
            usedIds[hit.id] = true;
          }
        }
        if (matched.length > 0) {
          creatives.push(buildMetaCreativeDescriptor_(c + 1, mc, matched));
        }
      }
    }

    var remaining = [];
    for (var r = 0; r < files.length; r++) {
      if (!usedIds[files[r].id]) remaining.push(files[r]);
    }

    if (remaining.length > 0) {
      var reelGroup = [];
      var carouselBuckets = {};
      var imageBuckets = {};

      for (var k = 0; k < remaining.length; k++) {
        var rf = remaining[k];
        var lower = (rf.groupHint + "/" + rf.name).toLowerCase();
        if (rf.isVideo || (/reel|cover/.test(lower) && !/carousel|card|slide/.test(lower))) {
          reelGroup.push(rf);
        } else if (/carousel|card|slide|캐러셀|카드/.test(lower)) {
          var cKey = rf.groupHint || (lower.match(/(?:^|_)(\d{2})_(?:carousel|card|slide)/) ? RegExp.$1 : "carousel_main");
          if (!carouselBuckets[cKey]) carouselBuckets[cKey] = [];
          carouselBuckets[cKey].push(rf);
        } else {
          var iKey = rf.groupHint || (lower.match(/(?:^|_)(\d{2})_/) ? ("set_" + RegExp.$1) : "image_main");
          if (!imageBuckets[iKey]) imageBuckets[iKey] = [];
          imageBuckets[iKey].push(rf);
        }
      }

      if (reelGroup.length > 0) {
        creatives.push(buildMetaCreativeDescriptor_(creatives.length + 1, { format: "릴스 영상 소재 (9:16 UHD)" }, reelGroup));
      }
      var cKeys = Object.keys(carouselBuckets).sort();
      for (var ck = 0; ck < cKeys.length; ck++) {
        var cArr = carouselBuckets[cKeys[ck]];
        creatives.push(buildMetaCreativeDescriptor_(creatives.length + 1, { format: "캐러셀 카드 세트 (" + cArr.length + "장)" }, cArr));
      }
      var iKeys = Object.keys(imageBuckets).sort();
      for (var ik = 0; ik < iKeys.length; ik++) {
        var iArr = imageBuckets[iKeys[ik]];
        var is45and11 = iArr.length === 2 && iArr.some(function(x) { return /4x5/i.test(x.name); }) && iArr.some(function(x) { return /1x1/i.test(x.name); });
        var fmtLabel = (!is45and11 && iArr.length >= 3)
          ? ("캐러셀 카드 세트 (" + iArr.length + "장)")
          : ("피드 이미지 소재 (" + iArr.map(function(x) { return x.aspectHint; }).join(" · ") + ")");
        creatives.push(buildMetaCreativeDescriptor_(creatives.length + 1, { format: fmtLabel }, iArr));
      }
    }

    return {
      ok: true,
      folderId: targetFolder.getId(),
      folderUrl: "https://drive.google.com/drive/folders/" + targetFolder.getId(),
      totalFiles: files.length,
      promoPeriod: (metaJson && metaJson.promo_period) || null,
      bgmInfo: (metaJson && metaJson.bgm) || null,
      reworkNotes: (metaJson && metaJson.rework_applied_from_muse_v1) || [],
      creatives: creatives
    };
  } catch (err) {
    if (isDriveAuthError_(err)) {
      return { ok: false, error: "DRIVE_AUTH_REQUIRED", message: "Apps Script 편집기 상단에서 [▷ 실행]을 1회 눌러 드라이브 권한을 허용해 주세요.", detail: String(err) };
    }
    return { ok: false, error: String(err) };
  }
}

function serveDriveMetaPairBundle_(params) {
  var itemId = String(params.itemId || "").trim();
  var rev = String(params.rev || "1").trim();
  var updatedAt = String(params.updatedAt || "").trim();
  var initFolder = extractDriveId_(params.initFolder || "");
  var initMedia = extractDriveId_(params.initMedia || "");
  var finalFolder = extractDriveId_(params.finalFolder || "");
  var finalMedia = extractDriveId_(params.finalMedia || "");
  var dateHint = String(params.date || "").trim();
  var hasFinal = Boolean(finalFolder || finalMedia || parseInt(rev, 10) > 1);

  var cacheKey = "V64_META_" + [itemId, rev, updatedAt, initFolder || initMedia, finalFolder || finalMedia].join("|").slice(0, 220);
  var cache = CacheService.getScriptCache();
  var hit = cache.get(cacheKey);
  if (hit) {
    try {
      var cachedObj = JSON.parse(hit);
      cachedObj.cached = true;
      return cachedObj;
    } catch (e) {}
  }

  var initRes = serveDriveMetaVersionBundle_(initFolder, initMedia, dateHint, "최초본");
  if (!initRes.ok && initRes.error === "DRIVE_AUTH_REQUIRED") return initRes;

  var finalRes = hasFinal
    ? serveDriveMetaVersionBundle_(finalFolder, finalMedia, dateHint, "최종본")
    : { ok: false };
  if (!finalRes.ok && finalRes.error === "DRIVE_AUTH_REQUIRED") return finalRes;

  var out = {
    ok: Boolean(initRes.ok || finalRes.ok),
    cached: false,
    versionKey: cacheKey,
    initial: initRes.ok ? initRes : null,
    final: finalRes.ok ? finalRes : null
  };

  if (out.ok) {
    try {
      var serialized = JSON.stringify(out);
      if (serialized.length < 95000) {
        cache.put(cacheKey, serialized, 21600);
      }
    } catch (ce) {}
  }
  return out;
}

function buildFallbackPostFromFolder_(folder) {
  if (!folder) return null;
  ensureAnyoneWithLinkView_(folder);
  var images = [];
  var mdText = "";
  var files = folder.getFiles();
  while (files.hasNext()) {
    var f = files.next();
    var mt = String(f.getMimeType() || "");
    var nm = f.getName();
    if (mt.indexOf("image/") === 0) {
      images.push({ name: nm, id: f.getId() });
    } else if (nm.indexOf("draft_preview") !== -1 || /\.md$/i.test(nm)) {
      try {
        if (mt === "application/vnd.google-apps.document") {
          mdText = DocumentApp.openById(f.getId()).getBody().getText();
        } else {
          mdText = f.getBlob().getDataAsString("UTF-8");
        }
      } catch (e) {}
    }
  }
  images.sort(function(a, b) { return a.name.localeCompare(b.name); });
  if (!mdText && images.length === 0) return null;

  var blocks = [];
  var title = folder.getName();
  var lines = String(mdText || "").split(/\r?\n/);
  var imgIdx = 0;

  if (images.length > 0) {
    blocks.push({ type: "image", file_name: images[0].name, drive_id: images[0].id, is_representative: true });
    imgIdx = 1;
  }
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line) continue;
    if (line.indexOf("# ") === 0 && title === folder.getName()) {
      title = line.replace(/^#+\s*/, "");
      continue;
    }
    if (/^#{2,3}\s+/.test(line)) {
      blocks.push({ type: "heading", text: line.replace(/^#{2,3}\s+/, "") });
      if (imgIdx < images.length) {
        blocks.push({ type: "image", file_name: images[imgIdx].name, drive_id: images[imgIdx].id });
        imgIdx++;
      }
    } else if (line.indexOf("> ") === 0) {
      blocks.push({ type: "quotation", text: line.replace(/^>\s+/, "") });
    } else {
      blocks.push({ type: "paragraph", text: line });
    }
  }
  while (imgIdx < images.length) {
    blocks.push({ type: "image", file_name: images[imgIdx].name, drive_id: images[imgIdx].id });
    imgIdx++;
  }
  return {
    title: title,
    blog_board: "가전제품",
    blocks: blocks
  };
}

function serveDrivePostJson_(fileOrFolderId, optionalFolderId, dateHint, versionLabel) {
  var id = extractDriveId_(fileOrFolderId);
  var folderId = extractDriveId_(optionalFolderId);
  try {
    var targetFile = null;
    var parentFolder = null;
    var lastErr = null;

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
      } catch (e1) {
        if (isDriveAuthError_(e1)) throw e1;
        lastErr = e1;
      }
    }
    if (!parentFolder && folderId) {
      try {
        parentFolder = DriveApp.getFolderById(folderId);
      } catch (e2) {
        if (isDriveAuthError_(e2)) throw e2;
        lastErr = e2;
      }
    }
    if (!parentFolder && dateHint) {
      parentFolder = findStagingSubfolder_(BLOG_STAGING_ROOT_ID, dateHint, versionLabel);
    }
    if (parentFolder) {
      ensureAnyoneWithLinkView_(parentFolder);
    }
    if (!targetFile && parentFolder) {
      var files = parentFolder.getFilesByName("post_data.json");
      if (files.hasNext()) targetFile = files.next();
    }

    var parsed = null;
    if (targetFile) {
      parsed = JSON.parse(targetFile.getBlob().getDataAsString("UTF-8"));
    } else if (parentFolder) {
      parsed = buildFallbackPostFromFolder_(parentFolder);
    }

    if (!parsed) {
      return { ok: false, error: lastErr ? String(lastErr) : "POST_DATA_NOT_FOUND" };
    }

    if (parentFolder && Array.isArray(parsed.blocks)) {
      var imgMap = null;
      for (var bi = 0; bi < parsed.blocks.length; bi++) {
        var blk = parsed.blocks[bi];
        if (!blk || blk.type !== "image") continue;
        var existingDid = extractDriveId_(blk.drive_id || blk.url || blk.view_url || "");
        if (existingDid) {
          blk.drive_id = existingDid;
          continue;
        }
        if (!imgMap) {
          imgMap = {};
          var allFiles = parentFolder.getFiles();
          while (allFiles.hasNext()) {
            var cf = allFiles.next();
            if (String(cf.getMimeType() || "").indexOf("image/") === 0) {
              imgMap[cf.getName()] = cf.getId();
            }
          }
        }
        var rawName = String(blk.file_name || blk.src || "").split("/").pop();
        if (rawName && imgMap[rawName]) {
          blk.drive_id = imgMap[rawName];
        }
      }
    }

    return { ok: true, id: id || folderId || "", post_data: parsed };
  } catch (err) {
    if (isDriveAuthError_(err)) {
      return { ok: false, error: "DRIVE_AUTH_REQUIRED", message: "Apps Script 편집기 상단에서 [▷ 실행]을 1회 눌러 드라이브 권한을 허용해 주세요.", detail: String(err) };
    }
    return { ok: false, error: String(err) };
  }
}

function serveDrivePostPairJson_(params) {
  var itemId = String(params.itemId || "").trim();
  var rev = String(params.rev || "1").trim();
  var updatedAt = String(params.updatedAt || "").trim();
  var initId = extractDriveId_(params.initId || "");
  var initFolder = extractDriveId_(params.initFolder || "");
  var finalId = extractDriveId_(params.finalId || "");
  var finalFolder = extractDriveId_(params.finalFolder || "");
  var dateHint = String(params.date || "").trim();
  var hasFinal = Boolean(finalId || finalFolder || parseInt(rev, 10) > 1);

  var cacheKey = "V64_PAIR_" + [itemId, rev, updatedAt, initId || initFolder, finalId || finalFolder].join("|").slice(0, 220);
  var cache = CacheService.getScriptCache();
  var hit = cache.get(cacheKey);
  if (hit) {
    try {
      var cachedObj = JSON.parse(hit);
      cachedObj.cached = true;
      return cachedObj;
    } catch (e) {}
  }

  var initRes = serveDrivePostJson_(initId || initFolder, initFolder, dateHint, hasFinal ? "최초본" : "최종본");
  if (!initRes.ok && !hasFinal) {
    initRes = serveDrivePostJson_(initId || initFolder, initFolder, dateHint, "최초본");
  }
  if (!initRes.ok && initRes.error === "DRIVE_AUTH_REQUIRED") {
    return initRes;
  }

  var finalRes = hasFinal
    ? serveDrivePostJson_(finalId || finalFolder, finalFolder, dateHint, "최종본")
    : { ok: false };
  if (!finalRes.ok && finalRes.error === "DRIVE_AUTH_REQUIRED") {
    return finalRes;
  }

  var out = {
    ok: Boolean(initRes.ok || finalRes.ok),
    cached: false,
    versionKey: cacheKey,
    initial: initRes.ok ? initRes.post_data : null,
    final: finalRes.ok ? finalRes.post_data : null
  };

  if (out.ok) {
    try {
      var serialized = JSON.stringify(out);
      if (serialized.length < 95000) {
        cache.put(cacheKey, serialized, 21600);
      }
    } catch (ce) {}
  }
  return out;
}

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  var pin = String(params.pin || "").trim();
  if (pin !== ADMIN_PIN) {
    return jsonResponse_({ ok: false, error: "INVALID_PIN", message: "관리자 PIN 번호가 일치하지 않습니다." });
  }

  var action = String(params.action || "status").trim();
  if (action === "status") {
    return jsonResponse_(readAllInspectionData_(String(params.bust_aux || "") === "1"));
  }
  if (action === "quarantine_old") {
    return jsonResponse_(autoQuarantineSupersededRevisions_(null, true));
  }
  if (action === "meta_pair_bundle") {
    return jsonResponse_(serveDriveMetaPairBundle_(params));
  }
  if (action === "post_pair_json") {
    return jsonResponse_(serveDrivePostPairJson_(params));
  }
  if (action === "post_json") {
    return jsonResponse_(serveDrivePostJson_(params.id || params.url || "", params.folder || "", params.date || "", params.ver || ""));
  }
  if (action === "video_b64") {
    return jsonResponse_(serveDriveVideoBase64_(params.id || params.url || "", params.date || "", params.ver || "", params.fast_only || ""));
  }
  if (action === "media_b64") {
    return jsonResponse_(serveDriveImageBase64_(params.id || params.url || "", params.w || "1080"));
  }
  if (action === "batch_media_b64") {
    var ids = String(params.ids || "").split(",").map(function(x) { return x.trim(); }).filter(Boolean).slice(0, 12);
    var map = {};
    var authErr = "";
    for (var i = 0; i < ids.length; i++) {
      var r = serveDriveImageBase64_(ids[i], params.w || "1000");
      if (r.ok) map[ids[i]] = r.dataUri;
      else if (r.error === "DRIVE_AUTH_REQUIRED") authErr = r.message;
    }
    return jsonResponse_({ ok: !authErr || Object.keys(map).length > 0, images: map, authError: authErr });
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
  if (action === "status") return jsonResponse_(readAllInspectionData_(Boolean(payload.bust_aux)));
  if (action === "quarantine_old") return jsonResponse_(autoQuarantineSupersededRevisions_(null, true));
  if (action === "meta_pair_bundle") return jsonResponse_(serveDriveMetaPairBundle_(payload));
  if (action === "post_pair_json") return jsonResponse_(serveDrivePostPairJson_(payload));
  if (action === "post_json") return jsonResponse_(serveDrivePostJson_(payload.id || payload.url || "", payload.folder || "", payload.date || "", payload.ver || ""));
  if (action === "video_b64") return jsonResponse_(serveDriveVideoBase64_(payload.id || payload.url || "", payload.date || "", payload.ver || "", payload.fast_only || ""));
  if (action === "batch_media_b64") {
    var idList = Array.isArray(payload.ids) ? payload.ids.slice(0, 12) : [];
    var outMap = {};
    for (var m = 0; m < idList.length; m++) {
      var resImg = serveDriveImageBase64_(idList[m], payload.w || "1000");
      if (resImg.ok) outMap[extractDriveId_(idList[m])] = resImg.dataUri;
    }
    return jsonResponse_({ ok: true, images: outMap });
  }

  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var recipient = Session.getEffectiveUser().getEmail();
  var nowKst = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss");
  var todayStr = nowKst.slice(0, 10);

  if (action === "create_meta_brief") {
    var metaCfg = SHEET_CONFIGS[3];
    var metaSheet = ss.getSheetByName(metaCfg.name);
    if (!metaSheet) return jsonResponse_({ ok: false, error: "META_TAB_MISSING" });

    var targetDate = String(payload.targetDate || todayStr).trim();
    var adType = String(payload.adType || "패키지(릴스+캐러셀+이미지)").trim();
    var briefText = sanitizeNoPii_(String(payload.brief || "").trim());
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
      ss.getUrl(), "웹앱직접신호"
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

  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getDisplayValues
    ? sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getDisplayValues()
    : sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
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
  var rev = String(getCell_(rowData, cfg.revCol) || "1").replace(/\.0$/, "");
  var curStatus = getCell_(rowData, cfg.statusCol) || "검수대기";
  var activeLink = getCell_(rowData, cfg.finalLinkCol) || getCell_(rowData, cfg.initLinkCol);
  var activeSummary = getCell_(rowData, cfg.finalSumCol) || getCell_(rowData, cfg.initSumCol) || (cfg.briefCol ? getCell_(rowData, cfg.briefCol) : "");
  var activeScore = getCell_(rowData, cfg.finalScoreCol) || getCell_(rowData, cfg.initScoreCol);
  var feedbackColToWrite = (parseInt(rev, 10) > 1 && cfg.finalFeedbackCol) ? cfg.finalFeedbackCol : cfg.initFeedbackCol;
  var existingFeedback = "";
  if (cfg.key === "meta" && curStatus === "제작의뢰") {
    existingFeedback = "[광고유형: " + (getCell_(rowData, cfg.adTypeCol) || "패키지") + "]\n" + getCell_(rowData, cfg.briefCol);
  } else {
    existingFeedback = (cfg.finalFeedbackCol ? getCell_(rowData, cfg.finalFeedbackCol) : "") || getCell_(rowData, cfg.initFeedbackCol) || getCell_(rowData, cfg.geminiNoteCol);
  }
  var feedback = sanitizeNoPii_(String(payload.feedback || existingFeedback || "").trim());

  // ★ [신규 V6.3] 웹앱에서 원클릭 [미게시 감지 · 즉시 재발행 신호 발송] 실행 시
  if (action === "report_unposted") {
    if (!cfg.pubVerifyStatusCol) {
      return jsonResponse_({ ok: false, error: "UNSUPPORTED_TAB", message: "릴스·블로그 항목에서만 미게시 재발행 신호를 보낼 수 있습니다." });
    }
    var pubSched = normalizeSchedDateTime_(getCell_(rowData, cfg.pubSchedCol) || targetInfo);
    var checkStamp = nowKst.slice(0, 16);
    var unpostLine = "[미게시감지 " + checkStamp + "] " + (cfg.channelLabel || cfg.name) + " " + extractShortTime_(pubSched) + " 예정 게시물 미노출 확인" + (payload.feedback ? (" - " + sanitizeNoPii_(payload.feedback)) : "");
    var prevFb = feedbackColToWrite ? getCell_(rowData, feedbackColToWrite) : "";
    var mergedFb = prevFb ? (prevFb + "\n" + unpostLine) : unpostLine;

    if (feedbackColToWrite) sheet.getRange(targetRowNum, feedbackColToWrite).setValue(mergedFb);
    sheet.getRange(targetRowNum, cfg.statusCol).setValue("발행예정");
    if (cfg.pubSchedCol && !getCell_(rowData, cfg.pubSchedCol)) {
      sheet.getRange(targetRowNum, cfg.pubSchedCol).setValue(pubSched);
    }
    sheet.getRange(targetRowNum, cfg.pubVerifyStatusCol).setValue("미게시감지");
    sheet.getRange(targetRowNum, cfg.pubVerifyAtCol).setValue(checkStamp);
    sheet.getRange(targetRowNum, cfg.handledCol).setValue("");
    var manualUnpostToken = itemId + ":v" + rev + ":미게시감지:" + checkStamp;
    sheet.getRange(targetRowNum, cfg.tokenCol).setValue(manualUnpostToken);
    sheet.getRange(targetRowNum, cfg.updatedCol).setValue(nowKst);

    sendUnpostedSignalMail_(
      recipient, cfg, itemId, pubSched, checkStamp, rev, "발행예정",
      activeLink, activeSummary, mergedFb, ss.getUrl(), ""
    );
    return jsonResponse_({
      ok: true,
      message: "[미게시감지] " + itemId + " 재발행 신호 메일을 발송하고 Gemini 제작방을 깨웠습니다.",
      updatedAt: nowKst
    });
  }

  if (action === "resend_last_mail") {
    var stamp = nowKst.slice(11, 19).replace(/:/g, "") || "repush";
    var curVerifySt = cfg.pubVerifyStatusCol ? getCell_(rowData, cfg.pubVerifyStatusCol) : "";
    sheet.getRange(targetRowNum, cfg.handledCol).setValue("");

    if (curVerifySt === "미게시감지") {
      var pubSched2 = normalizeSchedDateTime_(getCell_(rowData, cfg.pubSchedCol) || targetInfo);
      var verifyAt2 = normalizeSchedDateTime_(getCell_(rowData, cfg.pubVerifyAtCol)) || nowKst.slice(0, 16);
      var resendUnpostToken = itemId + ":v" + rev + ":미게시감지:" + verifyAt2 + ":repush_" + stamp;
      sheet.getRange(targetRowNum, cfg.tokenCol).setValue(resendUnpostToken);
      sheet.getRange(targetRowNum, cfg.updatedCol).setValue(nowKst);

      sendUnpostedSignalMail_(
        recipient, cfg, itemId, pubSched2, verifyAt2, rev, curStatus,
        activeLink, activeSummary, feedback, ss.getUrl(), "재발송푸시"
      );
      return jsonResponse_({
        ok: true,
        message: "[미게시감지] " + itemId + " 재발행 요청 신호 메일을 다시 발송했습니다.",
        updatedAt: nowKst
      });
    }

    var resendToken = itemId + ":v" + rev + ":" + curStatus + ":repush_" + stamp;
    sheet.getRange(targetRowNum, cfg.tokenCol).setValue(resendToken);
    sheet.getRange(targetRowNum, cfg.updatedCol).setValue(nowKst);

    sendSignalMail_(
      recipient, cfg, itemId, targetInfo, rev, curStatus,
      activeScore || "-", activeLink, activeSummary, feedback,
      ss.getUrl(), "재발송푸시"
    );
    return jsonResponse_({
      ok: true,
      message: itemId + " (v" + rev + " · " + curStatus + ") 직전 신호 메일을 다시 발송하고 파이프라인 감지 대기열을 깨웠습니다.",
      updatedAt: nowKst
    });
  }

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
    if (nextStatus === "최종승인" && cfg.pubVerifyStatusCol) {
      var schedNorm = normalizeSchedDateTime_(targetInfo);
      if (schedNorm && cfg.pubSchedCol) sheet.getRange(targetRowNum, cfg.pubSchedCol).setValue(schedNorm);
      sheet.getRange(targetRowNum, cfg.pubVerifyStatusCol).setValue("대기");
    }
    sheet.getRange(targetRowNum, cfg.handledCol).setValue("");
    var nextToken = itemId + ":v" + rev + ":" + nextStatus;
    sheet.getRange(targetRowNum, cfg.tokenCol).setValue(nextToken);
    sheet.getRange(targetRowNum, cfg.updatedCol).setValue(nowKst);

    sendSignalMail_(recipient, cfg, itemId, targetInfo, rev, nextStatus, activeScore || "웹앱판정", activeLink, activeSummary, feedback, ss.getUrl(), "웹앱직접신호");
    return jsonResponse_({
      ok: true,
      message: itemId + " 항목을 [" + nextStatus + "] 상태로 전환하고 Gemini 실행 신호를 발송했습니다.",
      updatedAt: nowKst
    });
  }

  return jsonResponse_({ ok: false, error: "INVALID_POST_ACTION" });
}

function readAllInspectionData_(bustAux) {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var driveCheck = checkDriveAccess_();
  var result = {
    ok: true,
    schemaVersion: "6.4",
    driveAuthorized: driveCheck.authorized,
    driveAuthError: driveCheck.error,
    fetchedAt: Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd HH:mm:ss"),
    inspection: { plan: [], reels: [], blog: [], meta: [] },
    reels_queue_recent: [],
    blog_history_recent: [],
    crosslock: []
  };

  // 1) 메인 교차검수 통합 대장은 항상 100% 실시간 직결 조회 (~0.3초)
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

  // 2) 대용량 보조 시트 2개(마스터 교차잠금 1.5MB + 릴스 발송큐)는 5분 메모리 캐시로 2초 병목 제거!
  var cache = (typeof CacheService !== "undefined" && CacheService.getScriptCache) ? CacheService.getScriptCache() : null;
  var auxCacheKey = "V64_AUX_SHEETS_CACHE";
  if (!bustAux && cache) {
    var cachedAux = cache.get(auxCacheKey);
    if (cachedAux) {
      try {
        var parsedAux = JSON.parse(cachedAux);
        result.crosslock = parsedAux.crosslock || [];
        result.blog_history_recent = parsedAux.blog_history_recent || [];
        result.reels_queue_recent = parsedAux.reels_queue_recent || [];
        result.auxCached = true;
        return result;
      } catch (eAux) {}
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

  if (cache) {
    try {
      var auxPayload = JSON.stringify({
        crosslock: result.crosslock,
        blog_history_recent: result.blog_history_recent,
        reels_queue_recent: result.reels_queue_recent
      });
      if (auxPayload.length < 95000) {
        cache.put(auxCacheKey, auxPayload, 300);
      }
    } catch (ePut) {}
  }

  return result;
}
`;

const OFFICIAL_LINKS = {
  masterInspectionSheet: 'https://docs.google.com/spreadsheets/d/1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ/edit',
  museAppsScriptEditor: 'https://script.google.com/d/1zyim4taJv0yt5LxAY0RolsQy_hvLs2AvXgFBSbyDE6XlhH3CUdTIcFBc/edit',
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
  schemaVersion: '',
  driveAuthorized: true,
  driveAuthError: '',
  syncSourceLabel: '',
  isSyncing: false,
  lastSyncedAt: '',
  lastSyncEpochMs: 0,
  lastBoardSignature: '',
  navView: 'dashboard',       // 'dashboard' | 'plan' | 'reels' | 'blog' | 'meta'
  dateSortBasis: 'scheduled', // 'scheduled' (업로드 예정일) | 'work' (작업/의뢰일)
  statusFilter: 'ALL',        // 'ALL' | 'ACTION_NEEDED' | 'APPROVED'
  blogCompareZoom: 'both',    // 'both' | 'initial' | 'final'
  metaCreativeIdx: 0,         // 메타광고 멀티세트 선택 탭 (0: 전체 또는 세트 번호)
  metaCarouselSlideMap: {},   // 캐러셀 슬라이드 현재 인덱스 상태
  metaImageRatioMap: {},      // 단일 이미지 비율 탭('4:5' | '1:1' | 'both') 상태
  items: [],
  crosslock: [],
  blogVersionCache: {},       // versionSignature -> { initial, final }
  metaBundleCache: {},        // versionSignature -> { initial, final } (메타광고 멀티소재 버전 격리 캐시!)
  driveProxyCache: {},        // driveFileId -> dataUri
  driveVideoBlobCache: {},    // driveFileId::versionSignature -> playableUrl
  videoFallbackTried: {},
  videoLoadingIds: {},
  hydratingItemKeys: {},
  prefetchedSignatures: {},
  selectedItemKey: null,
  overlayStack: [],
  historyDepth: 0,
  lightboxData: null
};
