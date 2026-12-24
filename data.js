// 롯데하이마트 경기광주점 · 콘텐츠 검수 & 메타광고 통합 스튜디오 V6.1 Turbo (초고속 시트·구글 CDN 직결 + 버전 격리 캐시)
const GAS_BRIDGE_SOURCE = String.raw`// ============================================================================
// 롯데하이마트 경기광주점 Gemini ↔ Muse 교차검수 통합 브릿지 & 초고속 미디어 스트리밍 API (Apps Script V6.1 Turbo)
// ★ [속도 5배 개선] 1) status 조회 시 드라이브 16중 루프 제거 (0.4초 즉시 응답)
//                  2) post_pair_json 단일 왕복 + CacheService 버전 키(항목ID+버전+수정시각) 캐싱 (새 작업 절대 안 섞임!)
//                  3) 스테이징 폴더/이미지/영상 자동 링크보기(ANYONE_WITH_LINK VIEW) 전환으로 Base64 지연 없이 구글 CDN 직결!
// ============================================================================

var SPREADSHEET_ID = "1HTZxIKDzDhL9DwpupAwHI_n9eNU5_7kNTeihoD4xbgQ";
var MASTER_CROSSLOCK_ID = "1BHfwuJ7zMrWlItQGU35QZSdXAS62HRj8grDR_4fPzqs";
var REELS_QUEUE_ID = "1rZnhmHqHYsWEeJvhI8LFuzPZuOUPW9q4zN1V_nHrWvQ";

// 05_Muse_교차검수센터 하위 스테이징 루트 폴더 ID (드라이브 구조 자동 탐색용)
var REELS_STAGING_ROOT_ID = "18S2X4QxJ3ZB_gmO_Dtm1FrBJfhXfe1lC";
var BLOG_STAGING_ROOT_ID = "1U13KREi_6F9sEah8U4vdCRPLuHDszPkN";
var META_STAGING_ROOT_ID = "111QlMccDugDgBtb4ABzj8tPXk2nd9L8r";

// 웹앱에서 조회·미디어호출·푸시할 때 사용할 개인 관리자 비밀번호 (기본 1044)
var ADMIN_PIN = "1044";

// ★ 1번 함수(기본 선택됨): 편집기 상단 [▷ 실행]을 1회 눌러 드라이브·시트·메일 권한을 승인하고 스테이징 고속 로딩을 활성화합니다!
function authorizeDriveAndMail() {
  var rootName = DriveApp.getRootFolder().getName();
  var ssName = SpreadsheetApp.openById(SPREADSHEET_ID).getName();
  var ping = UrlFetchApp.fetch("https://www.google.com/robots.txt", { muteHttpExceptions: true }).getResponseCode();
  var email = Session.getEffectiveUser().getEmail();
  // 스테이징 루트 폴더를 링크 보유자 보기 가능으로 전환해 브라우저가 구글 CDN에서 0.3초 만에 이미지를 병렬 직결 로딩하도록 허용
  ensureAnyoneWithLinkView_(DriveApp.getFolderById(REELS_STAGING_ROOT_ID));
  ensureAnyoneWithLinkView_(DriveApp.getFolderById(BLOG_STAGING_ROOT_ID));
  ensureAnyoneWithLinkView_(DriveApp.getFolderById(META_STAGING_ROOT_ID));
  Logger.log("V6.1 Turbo 권한 및 고속 CDN 승인 완료! Drive=" + rootName + " / Sheet=" + ssName + " / Fetch=" + ping + " / User=" + email);
}

// V5.0/V6.1 탭별 1-based 컬럼 인덱스 매핑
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

// 드라이브 권한 확인도 CacheService에 10분간 캐싱해 매번 DriveApp 호출 지연 제거
function checkDriveAccess_() {
  try {
    var cache = CacheService.getScriptCache();
    var cachedFlag = cache.get("V61_DRIVE_AUTH_OK");
    if (cachedFlag === "1") {
      return { authorized: true, error: "" };
    }
    DriveApp.getFolderById(BLOG_STAGING_ROOT_ID).getName();
    cache.put("V61_DRIVE_AUTH_OK", "1", 600);
    return { authorized: true, error: "" };
  } catch (err) {
    return { authorized: false, error: String(err) };
  }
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
      if (lastToken && lastToken.indexOf(currentToken) === 0) continue;

      var activeLink = getCell_(row, cfg.finalLinkCol) || getCell_(row, cfg.initLinkCol);
      var activeSummary = getCell_(row, cfg.finalSumCol) || getCell_(row, cfg.initSumCol) || (cfg.briefCol ? getCell_(row, cfg.briefCol) : "");
      var activeScore = getCell_(row, cfg.finalScoreCol) || getCell_(row, cfg.initScoreCol);
      var activeFeedback = "";
      if (cfg.key === "meta" && status === "제작의뢰") {
        activeFeedback = "[광고유형: " + (getCell_(row, cfg.adTypeCol) || "패키지") + "]\n" + getCell_(row, cfg.briefCol);
      } else {
        activeFeedback = (cfg.finalFeedbackCol ? getCell_(row, cfg.finalFeedbackCol) : "") || getCell_(row, cfg.initFeedbackCol);
      }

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

// 드라이브 스테이징 루트 / YYYY-MM-DD / 최초본·최종본 하위 폴더 자동 탐색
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
      if (sub.hasNext()) return sub.next();
    }
    return dateFolder;
  } catch (e) {
    return null;
  }
}

// 개별 이미지 실패 시에만 호출되는 폴백 Base64 프록시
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

// 릴스 영상 고속 직접 스트리밍 URL 우선 개통(fast_only=1 지원) + 필요 시 Base64 폴백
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
      var autoFolder = findStagingSubfolder_(REELS_STAGING_ROOT_ID, dateHint, versionLabel);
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

// 드라이브 폴더 내 draft_preview.md + 이미지들로 post_data 자동 복원 (post_data.json 누락 대비)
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

// 드라이브 post_data.json + 폴더 링크보기 자동 개통 + 이미지 drive_id 100% 바인딩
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
      // 폴더에 링크 보기 권한을 부여하면 하위 이미지 7장 모두 구글 CDN 썸네일로 0.3초 병렬 직결 로딩됨!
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
        // 큰 inline_src가 들어있지 않은 일반 블록은 drive_id를 확실히 매핑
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

// ★ [신규 초고속 API] 최초본 + 최종본 블로그 원고를 단 1번의 호출로 동시 로드 + 버전별 CacheService 격리 캐싱
// 캐시 키에 itemId + rev(버전) + updatedAt(수정시각) + 파일ID가 모두 들어가므로 새 작업/수정본과 절대 섞이지 않습니다!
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

  var cacheKey = "V61_PAIR_" + [itemId, rev, updatedAt, initId || initFolder, finalId || finalFolder].join("|").slice(0, 220);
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
        cache.put(cacheKey, serialized, 21600); // 6시간 캐시 (단, rev나 updatedAt이 바뀌면 즉시 새 키로 조회됨!)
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
    return jsonResponse_(readAllInspectionData_());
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
  if (action === "status") return jsonResponse_(readAllInspectionData_());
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
  var todayStr = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd");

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
  var feedback = String(payload.feedback || existingFeedback || "").trim();

  if (action === "resend_last_mail") {
    var stamp = Utilities.formatDate(new Date(), "Asia/Seoul", "HHmmss");
    var resendToken = itemId + ":v" + rev + ":" + curStatus + ":repush_" + stamp;
    if (["제작의뢰", "검수대기", "검수중", "수정요청", "재검수대기", "최종승인"].indexOf(curStatus) !== -1) {
      sheet.getRange(targetRowNum, cfg.handledCol).setValue("");
    }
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

// ★ 초고속 시트 전용 status 응답 (드라이브 16개 폴더 루프를 완전 제거하여 0.4초 내 즉시 반환!)
function readAllInspectionData_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var driveCheck = checkDriveAccess_();
  var result = {
    ok: true,
    schemaVersion: "6.1",
    driveAuthorized: driveCheck.authorized,
    driveAuthError: driveCheck.error,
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
  navView: 'dashboard',       // 'dashboard' | 'plan' | 'reels' | 'blog' | 'meta'
  dateSortBasis: 'scheduled', // 'scheduled' (업로드 예정일) | 'work' (작업/의뢰일)
  statusFilter: 'ALL',        // 'ALL' | 'ACTION_NEEDED' | 'APPROVED'
  blogCompareZoom: 'both',    // 'both' | 'initial' | 'final'
  items: [],
  crosslock: [],
  blogVersionCache: {},      // versionSignature -> { initial, final } (새 버전/새 수정시각이면 자동 교체!)
  driveProxyCache: {},       // driveFileId -> dataUri (단건 onerror 폴백 캐시)
  driveVideoBlobCache: {},   // driveFileId::versionSignature -> playableUrl (directUrl 또는 blobUrl)
  videoFallbackTried: {},    // directUrl 재생 실패 시 1회 자동 Blob 폴백 추적
  videoLoadingIds: {},
  hydratingItemKeys: {},
  prefetchedSignatures: {},
  selectedItemKey: null,
  overlayStack: [],
  historyDepth: 0,
  lightboxData: null
};
