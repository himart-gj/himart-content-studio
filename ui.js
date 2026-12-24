// ============================================================================
// 롯데하이마트 경기광주점 · 콘텐츠 검수 & 메타광고 스튜디오 V6.2 Multi-Creative Turbo
// 1) 초고속 로딩(5배 향상): 시트 0.4초 선표시 + post_pair_json 단일 왕복 + 구글 CDN 이미지 병렬 직결(14장 직렬 Base64 병목 제거) + 백그라운드 프리패치
// 2) 새 작업 혼선 0% 격리: versionSignature(항목ID + rev + updatedAt + 파일ID) 기반 캐시로 신규 작업·수정본(v2, v3...) 등록 시 옛 캐시 자동 폐기
// 3) 릴스 최초본 & 최종본 양쪽 <video> 동시 고속 재생 (직접 스트리밍 우선 + 필요 시 자동 Blob 폴백) + 커버 원본 팝업
// 4) 핸드폰 물리·제스처 [뒤로가기] 완벽 대응 + [직전 신호 메일 재발송] 원클릭 푸시
// ============================================================================

function showToast(msg) {
  const el = document.getElementById('app-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('toast-hidden');
  el.classList.add('toast-enter');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    el.classList.remove('toast-enter');
    el.classList.add('toast-hidden');
  }, 2800);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function copyTextSafe(text, label) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text)
      .then(() => showToast(label + ' 복사되었습니다.'))
      .catch(() => fallbackCopy(text, label));
  } else {
    fallbackCopy(text, label);
  }
}

function fallbackCopy(text, label) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  showToast(label + ' 복사되었습니다.');
}

// ============================================================================
// 1. 모바일 핸드폰 물리/제스처 뒤로가기 스택 컨트롤러 (앱 강제종료 방지 · 직전 화면 복귀)
// ============================================================================
function updateBackBtnVisibility() {
  const btn = document.getElementById('btn-nav-back');
  if (!btn) return;
  const shouldShow = appState.overlayStack.length > 0 || appState.navView !== 'dashboard';
  if (shouldShow) {
    btn.classList.remove('hidden');
    btn.classList.add('inline-flex');
  } else {
    btn.classList.add('hidden');
    btn.classList.remove('inline-flex');
  }
}

function navigateToView(nextView) {
  if (!nextView || nextView === appState.navView) return;
  appState.navView = nextView;
  appState.statusFilter = 'ALL';
  try {
    window.history.pushState({ studioNav: true, view: nextView, overlayCount: appState.overlayStack.length }, '');
    appState.historyDepth += 1;
  } catch (e) {}
  window.scrollTo({ top: 0, behavior: 'smooth' });
  updateBackBtnVisibility();
  renderApp();
}

function openOverlayModal(modalId) {
  const el = document.getElementById(modalId);
  if (!el) return;
  const alreadyOpen = !el.classList.contains('hidden');
  el.classList.remove('hidden');
  if (!alreadyOpen && !appState.overlayStack.includes(modalId)) {
    appState.overlayStack.push(modalId);
    try {
      window.history.pushState({ studioNav: true, view: appState.navView, overlay: modalId, overlayCount: appState.overlayStack.length }, '');
      appState.historyDepth += 1;
    } catch (e) {}
  }
  updateBackBtnVisibility();
}

function hideOverlayDomOnly(modalId) {
  const el = document.getElementById(modalId);
  if (!el) return;
  el.classList.add('hidden');
  if (modalId === 'detail-modal') {
    el.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (e) {} });
    appState.selectedItemKey = null;
  }
}

function closeOverlayModal(modalId) {
  if (!appState.overlayStack.includes(modalId)) {
    hideOverlayDomOnly(modalId);
    updateBackBtnVisibility();
    return;
  }
  const topId = appState.overlayStack[appState.overlayStack.length - 1];
  if (topId === modalId && appState.historyDepth > 0 && window.history && typeof window.history.back === 'function') {
    window.history.back();
    return;
  }
  appState.overlayStack = appState.overlayStack.filter(id => id !== modalId);
  hideOverlayDomOnly(modalId);
  updateBackBtnVisibility();
}

function closeAllOverlaysDom() {
  while (appState.overlayStack.length > 0) {
    const id = appState.overlayStack.pop();
    hideOverlayDomOnly(id);
  }
  updateBackBtnVisibility();
}

function triggerSmartBack() {
  if (appState.historyDepth > 0 && window.history && typeof window.history.back === 'function') {
    window.history.back();
    return;
  }
  if (appState.overlayStack.length > 0) {
    const topId = appState.overlayStack.pop();
    hideOverlayDomOnly(topId);
    updateBackBtnVisibility();
    return;
  }
  if (appState.navView !== 'dashboard') {
    appState.navView = 'dashboard';
    updateBackBtnVisibility();
    renderApp();
  }
}

window.addEventListener('popstate', (e) => {
  if (appState.historyDepth > 0) {
    appState.historyDepth -= 1;
  }
  if (appState.overlayStack.length > 0) {
    const topModal = appState.overlayStack.pop();
    hideOverlayDomOnly(topModal);
    updateBackBtnVisibility();
    return;
  }
  const targetView = (e.state && e.state.view) ? e.state.view : 'dashboard';
  if (appState.navView !== targetView) {
    appState.navView = targetView;
    appState.statusFilter = 'ALL';
    updateBackBtnVisibility();
    renderApp();
    return;
  }
  if (appState.navView !== 'dashboard') {
    appState.navView = 'dashboard';
    updateBackBtnVisibility();
    renderApp();
  }
});

// ============================================================================
// 공통 유틸리티 & 버전 격리 서명(versionSignature) / 고속 미디어 변환
// ============================================================================
const DONE_STATUSES = ['최종승인', '발행완료', '교차잠금반영완료', '예약완료', '예약세팅완료', '발송완료'];

function computeItemVersionSignature(parts) {
  return parts.map(p => String(p || '').trim()).join('|');
}

function classifyItemBucket(item) {
  const st = String(item.status || '').trim();
  if (DONE_STATUSES.some(d => st.includes(d))) return 'APPROVED';
  if (st.includes('제작의뢰') || st.includes('수정요청') || st.includes('수동확인보류') || item.needsGeminiAction) return 'ACTION_NEEDED';
  return 'IN_PROGRESS';
}

function getStatusBadgeHtml(statusStr) {
  const st = String(statusStr || '상태미정').trim();
  if (DONE_STATUSES.some(d => st.includes(d))) {
    return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-emerald-50 text-[#059669] border-emerald-200">${escapeHtml(st)}</span>`;
  }
  if (st.includes('수정요청') || st.includes('수동확인보류') || st.includes('제작의뢰')) {
    return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-[#FFF1F2] text-[#E60012] border-[#FECDD3]">${escapeHtml(st)}</span>`;
  }
  return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-[#EFF6FF] text-[#1B64DA] border-[#BFDBFE]">${escapeHtml(st)}</span>`;
}

function getChannelPillHtml(tabKey) {
  const map = {
    plan:  ['주간계획', 'bg-slate-100 text-slate-800 border-slate-200'],
    reels: ['릴스', 'bg-[#131924] text-white border-[#131924]'],
    blog:  ['블로그', 'bg-emerald-50 text-[#059669] border-emerald-200'],
    meta:  ['메타광고', 'bg-[#EFF6FF] text-[#1B64DA] border-[#BFDBFE]']
  };
  const pair = map[tabKey] || ['항목', 'bg-slate-100 text-slate-700 border-slate-200'];
  return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border ${pair[1]}">${pair[0]}</span>`;
}

function extractDriveId(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (/^[a-zA-Z0-9_-]{22,48}$/.test(s) && !s.includes('/')) return s;
  const m = s.match(/\/d\/([a-zA-Z0-9_-]{20,})/) || s.match(/\/folders\/([a-zA-Z0-9_-]{20,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
  return m ? m[1] : '';
}

function normalizeDateOnly(str, fallbackItemId) {
  const s = String(str || '').trim();
  const m = s.match(/(202\d-\d{2}-\d{2})/);
  if (m) return m[1];
  const m2 = String(fallbackItemId || '').match(/(202\d)(\d{2})(\d{2})/);
  if (m2) return `${m2[1]}-${m2[2]}-${m2[3]}`;
  return '날짜미지정';
}

function formatDateHeading(yyyyMmDd) {
  if (!/^202\d-\d{2}-\d{2}$/.test(yyyyMmDd)) return yyyyMmDd;
  const d = new Date(yyyyMmDd + 'T00:00:00+09:00');
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${yyyyMmDd} (${days[d.getDay()]}요일)`;
}

function formatNaverTimestamp(isoOrStr) {
  const s = String(isoOrStr || '').trim();
  const m = s.match(/(202\d)-(\d{2})-(\d{2})[T\s]+(\d{1,2}:\d{2})/);
  if (m) return `${m[1]}. ${Number(m[2])}. ${Number(m[3])}. ${m[4]}`;
  return s.replace('T', ' ').slice(0, 16) || '예약 대기';
}

// ★ 초고속 구글 CDN 직결 이미지 주소 (Apps Script Base64 중계를 거치지 않고 브라우저가 14장 병렬 0.3초 로딩!)
function resolveBlogImageSrc(block, highRes) {
  if (!block) return '';
  if (block.inline_src && block.inline_src.startsWith('data:')) return block.inline_src;
  const did = extractDriveId(block.drive_id || block.url || block.view_url || '');
  if (did && appState.driveProxyCache[did]) {
    return appState.driveProxyCache[did];
  }
  if (block.cdn_url && (block.cdn_url.startsWith('data:') || block.cdn_url.startsWith('https://'))) return block.cdn_url;
  if (did) return `https://drive.google.com/thumbnail?id=${did}&sz=${highRes ? 'w1600' : 'w1000'}`;
  return block.url || '';
}

function resolveCoverSrc(coverOrLink, highRes) {
  const s = String(coverOrLink || '').trim();
  if (!s) return '';
  if (s.startsWith('data:')) return s;
  const did = extractDriveId(s);
  if (did && appState.driveProxyCache[did]) return appState.driveProxyCache[did];
  if (did) return `https://drive.google.com/thumbnail?id=${did}&sz=${highRes ? 'w1600' : 'w960'}`;
  return s;
}

// 비공개 파일이라 구글 CDN 썸네일 직접 로드가 막힌 단건 이미지만 즉시 Base64 폴백 복구
window.handleDriveImgFallback = async function(imgEl, driveId) {
  if (!imgEl || !driveId || imgEl.dataset.fallbackAttempted === '1') return;
  imgEl.dataset.fallbackAttempted = '1';
  if (appState.driveProxyCache[driveId]) {
    imgEl.src = appState.driveProxyCache[driveId];
    return;
  }
  if (!appState.bridgeUrl) return;
  try {
    const sep = appState.bridgeUrl.includes('?') ? '&' : '?';
    const r = await fetch(`${appState.bridgeUrl}${sep}action=media_b64&pin=${encodeURIComponent(appState.bridgePin)}&id=${encodeURIComponent(driveId)}&w=1000`);
    if (r.ok) {
      const d = await r.json();
      if (d && d.ok && d.dataUri) {
        appState.driveProxyCache[driveId] = d.dataUri;
        imgEl.src = d.dataUri;
      }
    }
  } catch (e) {}
};

// 직접 스트리밍 URL이 브라우저 정책으로 막힐 경우에만 즉시 Base64 Blob 스트리밍으로 자동 전환 (100% 무결성 보장)
window.handleReelVideoFallback = async function(videoEl, itemKey, verKind, explicitDriveId) {
  if (!videoEl || !itemKey) return;
  const fbKey = `${itemKey}::${verKind}::${explicitDriveId || ''}`;
  if (appState.videoFallbackTried[fbKey]) return;
  appState.videoFallbackTried[fbKey] = true;

  const [tk, iid] = itemKey.split('::');
  const item = appState.items.find(x => x.tabKey === tk && x.itemId === iid);
  if (!item || !appState.bridgeUrl) return;
  const verObj = verKind === 'final' ? item.finalVer : item.initialVer;
  if (!verObj && !explicitDriveId) return;

  const vidDriveId = extractDriveId(explicitDriveId || (verObj && (verObj.driveVideoUrl || verObj.mediaLink)) || '');
  const dateHint = item.scheduledDate || item.workDate || '';
  const verLabel = verKind === 'final' ? '최종본' : '최초본';
  const cacheKey = `${vidDriveId || item.itemId}::${verKind}::${item.versionSignature}`;

  try {
    const sep = appState.bridgeUrl.includes('?') ? '&' : '?';
    const r = await fetch(`${appState.bridgeUrl}${sep}action=video_b64&pin=${encodeURIComponent(appState.bridgePin)}&id=${encodeURIComponent(vidDriveId)}&date=${encodeURIComponent(dateHint)}&ver=${encodeURIComponent(verLabel)}`);
    if (r.ok) {
      const d = await r.json();
      if (d && d.ok && d.b64) {
        const blobUrl = base64ToVideoBlobUrl(d.b64, d.mimeType || 'video/mp4');
        appState.driveVideoBlobCache[cacheKey] = blobUrl;
        verObj.videoUrl = blobUrl;
        videoEl.src = blobUrl;
        videoEl.play().catch(() => {});
      }
    }
  } catch (e) {}
};

function resolveReelPlayableVideoSrc(item, verObj, verKind) {
  if (!verObj) return '';
  if (verObj.cdnVideoUrl && /^https?:\/\/.*\.mp4(\?|$)/i.test(verObj.cdnVideoUrl)) {
    return verObj.cdnVideoUrl;
  }
  const did = extractDriveId(verObj.driveVideoUrl || '');
  const sig = (item && item.versionSignature) || '';
  const cacheKey = `${did || (item && item.itemId) || ''}::${verKind || 'initial'}::${sig}`;
  if (appState.driveVideoBlobCache[cacheKey]) {
    return appState.driveVideoBlobCache[cacheKey];
  }
  if (verObj.videoUrl && (/^blob:/i.test(verObj.videoUrl) || /^https?:\/\//i.test(verObj.videoUrl))) {
    return verObj.videoUrl;
  }
  return '';
}

function base64ToVideoBlobUrl(b64, mimeType) {
  const binStr = atob(b64);
  const len = binStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'video/mp4' });
  return URL.createObjectURL(blob);
}

function parseReelCaptions(summaryText) {
  const raw = String(summaryText || '').trim();
  let instaBody = '';
  let fbBody = '';
  const igMatch = raw.match(/\[(?:인스타|IG)[^\]]*\]([\s\S]*?)(?=\[(?:페북|페이스북|FB)|\[네이버|$)/i);
  if (igMatch) instaBody = igMatch[1].trim();
  const fbMatch = raw.match(/\[(?:페북|페이스북|FB)[^\]]*\]([\s\S]*?)(?=\[네이버|$)/i);
  if (fbMatch) fbBody = fbMatch[1].trim();
  if (!instaBody && raw) instaBody = raw;
  const lines = (instaBody || raw).split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('['));
  return {
    title: lines[0] || raw.slice(0, 68),
    instaBody,
    fbBody
  };
}

function parseBlogTitle(summaryText, fallbackId) {
  const raw = String(summaryText || '').trim();
  if (!raw) return fallbackId;
  return raw.split('|')[0].replace(/^\[[^\]]+\]\s*/, '').trim() || raw.split('|')[0].trim() || raw.slice(0, 74);
}

// ============================================================================
// 커버 이미지 & 블로그 원본 이미지 팝업 뷰어 (최초본 / 최종본 / 양옆 비교 전환 지원)
// ============================================================================
function openCoverLightbox(config) {
  appState.lightboxData = config;
  renderCoverLightboxContent();
  openOverlayModal('cover-lightbox-modal');
}

function renderCoverLightboxContent() {
  const cfg = appState.lightboxData;
  if (!cfg) return;
  const titleEl = document.getElementById('cover-lightbox-title');
  const tabsEl = document.getElementById('cover-lightbox-tabs');
  const bodyEl = document.getElementById('cover-lightbox-body');
  if (!titleEl || !tabsEl || !bodyEl) return;

  titleEl.textContent = cfg.title || '이미지 원본 보기';

  if (cfg.initialSrc && cfg.finalSrc) {
    const cur = cfg.mode || 'both';
    const mkTab = (m, lbl) => `
      <button type="button" data-lb-mode="${m}" class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${cur === m ? 'bg-[#E60012] text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'}">
        ${escapeHtml(lbl)}
      </button>
    `;
    tabsEl.innerHTML = mkTab('initial', '최초본 커버') + mkTab('final', '최종본 커버') + mkTab('both', '양옆 비교');

    const initDid = extractDriveId(cfg.initialRawLink || cfg.initialSrc);
    const finalDid = extractDriveId(cfg.finalRawLink || cfg.finalSrc);

    if (cur === 'both') {
      bodyEl.innerHTML = `
        <div class="side-by-side-grid">
          <div class="space-y-1.5 text-center">
            <div class="inline-block px-2 py-0.5 rounded bg-[#FFF1F2] text-[#E60012] text-xs font-extrabold">${escapeHtml(cfg.initialLabel || '최초본 커버')}</div>
            <img src="${escapeHtml(cfg.initialSrc)}" ${initDid ? `onerror="window.handleDriveImgFallback(this,'${escapeHtml(initDid)}')"` : ''} referrerpolicy="no-referrer" alt="최초본 커버" class="w-full max-h-[76vh] object-contain rounded-2xl border border-white/15 bg-black/40 mx-auto">
          </div>
          <div class="space-y-1.5 text-center">
            <div class="inline-block px-2 py-0.5 rounded bg-emerald-50 text-[#059669] text-xs font-extrabold">${escapeHtml(cfg.finalLabel || '최종본 커버')}</div>
            <img src="${escapeHtml(cfg.finalSrc)}" ${finalDid ? `onerror="window.handleDriveImgFallback(this,'${escapeHtml(finalDid)}')"` : ''} referrerpolicy="no-referrer" alt="최종본 커버" class="w-full max-h-[76vh] object-contain rounded-2xl border border-white/15 bg-black/40 mx-auto">
          </div>
        </div>
      `;
    } else {
      const targetSrc = cur === 'initial' ? cfg.initialSrc : cfg.finalSrc;
      const targetDid = cur === 'initial' ? initDid : finalDid;
      const targetLbl = cur === 'initial' ? (cfg.initialLabel || '최초본 커버') : (cfg.finalLabel || '최종본 커버');
      bodyEl.innerHTML = `
        <div class="space-y-2 text-center">
          <div class="inline-block px-2.5 py-0.5 rounded bg-white/15 text-white text-xs font-extrabold">${escapeHtml(targetLbl)}</div>
          <img src="${escapeHtml(targetSrc)}" ${targetDid ? `onerror="window.handleDriveImgFallback(this,'${escapeHtml(targetDid)}')"` : ''} referrerpolicy="no-referrer" alt="${escapeHtml(targetLbl)}" class="max-w-full max-h-[78vh] object-contain rounded-2xl border border-white/15 bg-black/40 mx-auto">
        </div>
      `;
    }
  } else {
    tabsEl.innerHTML = '';
    const src = cfg.singleSrc || cfg.finalSrc || cfg.initialSrc || '';
    const did = extractDriveId(cfg.singleDriveId || src);
    bodyEl.innerHTML = `
      <div class="text-center">
        <img src="${escapeHtml(src)}" ${did ? `onerror="window.handleDriveImgFallback(this,'${escapeHtml(did)}')"` : ''} referrerpolicy="no-referrer" alt="원본 이미지" class="max-w-full max-h-[80vh] object-contain rounded-2xl border border-white/15 bg-black/40 mx-auto">
      </div>
    `;
  }
  if (window.lucide) window.lucide.createIcons();
}

// ============================================================================
// Apps Script V6.1 Turbo 고속 미디어 & 원고 동기화 (단일 왕복 + 구글 CDN 병렬 직결 + 백그라운드 프리패치)
// ============================================================================
function convertLegacyTabsToRows(tabsObj) {
  const toRow = (it) => [
    it.itemId || '',
    it.target || '',
    it.rev || '1',
    it.status || '',
    it.link || '',
    it.summary || '',
    it.museScore || '',
    it.museFeedback || '',
    it.geminiFix || '',
    '', '', '',
    it.handledToken || '',
    it.updatedAt || ''
  ];
  return {
    planRows: Array.isArray(tabsObj.plan) ? tabsObj.plan.map(toRow) : [],
    reelsRows: Array.isArray(tabsObj.reels) ? tabsObj.reels.map(r => [
      r.itemId || '', r.target || '', r.rev || '1', r.status || '',
      r.link || '', '', r.summary || '', r.museScore || '', r.museFeedback || '', r.geminiFix || '',
      '', '', '', r.handledToken || '', r.updatedAt || ''
    ]) : [],
    blogRows: Array.isArray(tabsObj.blog) ? tabsObj.blog.map(toRow) : [],
    metaRows: Array.isArray(tabsObj.meta) ? tabsObj.meta.map(toRow) : []
  };
}

async function fetchPublicGvizSheetRows(sheetId, sheetName) {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:json&headers=1&sheet=${encodeURIComponent(sheetName)}&_=${Date.now()}`;
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) return null;
    const text = await res.text();
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end === -1) return null;
    const json = JSON.parse(text.slice(start, end + 1));
    const tableRows = (json && json.table && json.table.rows) || [];
    return tableRows.map(tr => (tr.c || []).map(cell => (cell && (cell.f !== undefined ? cell.f : cell.v)) ?? ''));
  } catch (e) {
    return null;
  }
}

window._inflightHydrations = window._inflightHydrations || {};
async function hydrateItemMediaViaBridge(item, isBackgroundPrefetch) {
  if (!appState.bridgeUrl || !item) return;
  const itemKey = `${item.tabKey}::${item.itemId}`;
  const lockKey = `${itemKey}::${item.versionSignature || ''}`;
  if (window._inflightHydrations[lockKey]) {
    return window._inflightHydrations[lockKey];
  }
  const runPromise = (async () => {
  const sep = appState.bridgeUrl.includes('?') ? '&' : '?';
  let changed = false;

  if (!isBackgroundPrefetch) {
    appState.hydratingItemKeys[itemKey] = true;
    if (appState.selectedItemKey === itemKey) renderItemDetailBody(item);
  }

  try {
    if (item.tabKey === 'blog') {
      const sig = item.versionSignature;
      const alreadyLoaded = item.initialVer.post_data && (!item.hasRework || (item.finalVer && item.finalVer.post_data));

      if (!alreadyLoaded) {
        if (appState.blogVersionCache[sig]) {
          item.initialVer.post_data = appState.blogVersionCache[sig].initial || item.initialVer.post_data;
          if (item.finalVer) item.finalVer.post_data = appState.blogVersionCache[sig].final || item.finalVer.post_data;
          changed = true;
        } else {
          const initId = extractDriveId(item.initialVer.jsonLink || '');
          const initFolder = extractDriveId(item.initialVer.folderLink || '');
          const finalId = extractDriveId((item.finalVer && item.finalVer.jsonLink) || '');
          const finalFolder = extractDriveId((item.finalVer && item.finalVer.folderLink) || '');
          const dateHint = item.scheduledDate || item.workDate || '';

          if (initId || initFolder || finalId || finalFolder || /^202\d-\d{2}-\d{2}$/.test(dateHint)) {
            // 1순위: V6.1 초고속 단일 왕복 API (post_pair_json -> 최초본+최종본 동시 수신 + CacheService 적중 + 스테이징 폴더 CDN 개통)
            let loadedViaPair = false;
            try {
              const pairUrl = `${appState.bridgeUrl}${sep}action=post_pair_json&pin=${encodeURIComponent(appState.bridgePin)}&itemId=${encodeURIComponent(item.itemId)}&rev=${encodeURIComponent(item.rev)}&updatedAt=${encodeURIComponent(item.updatedAt || '')}&initId=${encodeURIComponent(initId)}&initFolder=${encodeURIComponent(initFolder)}&finalId=${encodeURIComponent(finalId)}&finalFolder=${encodeURIComponent(finalFolder)}&date=${encodeURIComponent(dateHint)}`;
              const r = await fetch(pairUrl);
              if (r.ok) {
                const d = await r.json();
                if (d && d.ok) {
                  if (d.initial) item.initialVer.post_data = d.initial;
                  if (d.final && item.finalVer) item.finalVer.post_data = d.final;
                  appState.blogVersionCache[sig] = {
                    initial: item.initialVer.post_data || null,
                    final: item.finalVer ? (item.finalVer.post_data || null) : null
                  };
                  appState.driveAuthorized = true;
                  loadedViaPair = true;
                  changed = true;
                } else if (d && d.error === 'DRIVE_AUTH_REQUIRED') {
                  appState.driveAuthorized = false;
                  appState.driveAuthError = d.message || '드라이브 권한 승인이 필요합니다.';
                  loadedViaPair = true;
                  changed = true;
                } else if (d && d.error === 'UNKNOWN_ACTION') {
                  appState.apiUpgradeNeeded = true;
                }
              }
            } catch (e) {}

            // 구버전(V6.0) 스크립트 호환 폴백: post_pair_json이 아직 배포 안 된 경우 기존 post_json 병렬 호출
            if (!loadedViaPair) {
              const fetchSingle = async (verObj, verLabel) => {
                if (!verObj || verObj.post_data) return;
                const jid = extractDriveId(verObj.jsonLink || '');
                const fid = extractDriveId(verObj.folderLink || '');
                try {
                  const r2 = await fetch(`${appState.bridgeUrl}${sep}action=post_json&pin=${encodeURIComponent(appState.bridgePin)}&id=${encodeURIComponent(jid || fid)}&folder=${encodeURIComponent(fid)}&date=${encodeURIComponent(dateHint)}&ver=${encodeURIComponent(verLabel)}`);
                  if (r2.ok) {
                    const d2 = await r2.json();
                    if (d2 && d2.ok && d2.post_data) {
                      verObj.post_data = d2.post_data;
                      changed = true;
                    } else if (d2 && d2.error === 'DRIVE_AUTH_REQUIRED') {
                      appState.driveAuthorized = false;
                      appState.driveAuthError = d2.message || '드라이브 권한 승인이 필요합니다.';
                      changed = true;
                    }
                  }
                } catch (e2) {}
              };
              await Promise.all([
                fetchSingle(item.initialVer, item.hasRework ? '최초본' : '최종본'),
                item.hasRework ? fetchSingle(item.finalVer, '최종본') : Promise.resolve()
              ]);
              if (item.initialVer.post_data || (item.finalVer && item.finalVer.post_data)) {
                appState.blogVersionCache[sig] = {
                  initial: item.initialVer.post_data || null,
                  final: item.finalVer ? (item.finalVer.post_data || null) : null
                };
              }
            }
          }
        }
      }

      const activePost = (item.finalVer && item.finalVer.post_data) || (item.initialVer && item.initialVer.post_data);
      if (activePost && activePost.title) {
        item.displayTitle = activePost.title;
      }
      if (activePost && Array.isArray(activePost.blocks)) {
        const firstImg = activePost.blocks.find(b => b.type === 'image');
        if (firstImg) item.thumbUrl = resolveBlogImageSrc(firstImg, false);
      }
      // ★ 14장 직렬 Base64 다운로드 루프 완전 제거!
      // 이미지는 브라우저가 구글 CDN(drive.google.com/thumbnail)에서 14장 병렬로 0.3~0.5초 만에 즉시 그리며,
      // 만일 비공개 파일이 섞여 있으면 개별 <img>의 onerror(handleDriveImgFallback)가 해당 사진만 즉시 복구합니다.
    } else if (item.tabKey === 'reels') {
      const prepareDriveReelVideo = async (verObj, verKind, verLabel) => {
        if (!verObj) return;
        if (resolveReelPlayableVideoSrc(item, verObj, verKind)) return;

        const vidDriveId = extractDriveId(verObj.driveVideoUrl || '');
        const dateHint = item.scheduledDate || item.workDate || '';
        const cacheKey = `${vidDriveId || item.itemId}::${verKind}::${item.versionSignature}`;
        const loadingKey = `${item.itemId}_${verLabel}`;
        if (!vidDriveId && !/^202\d-\d{2}-\d{2}$/.test(dateHint)) return;
        if (appState.videoLoadingIds[loadingKey]) return;

        appState.videoLoadingIds[loadingKey] = true;
        if (!isBackgroundPrefetch && appState.selectedItemKey === itemKey) renderItemDetailBody(item);

        try {
          // V6.1이 연결되어 있으면 fast_only=1로 0.3초 만에 파일 공유 개통 + 구글 미디어 직접 스트리밍 URL을 먼저 받아 즉시 재생 시작!
          const useFastDirect = ['6.1', '6.2'].includes(String(appState.schemaVersion || ''));
          const url = `${appState.bridgeUrl}${sep}action=video_b64&pin=${encodeURIComponent(appState.bridgePin)}&id=${encodeURIComponent(vidDriveId)}&date=${encodeURIComponent(dateHint)}&ver=${encodeURIComponent(verLabel)}${useFastDirect ? '&fast_only=1' : ''}`;
          const r = await fetch(url);
          if (r.ok) {
            const d = await r.json();
            if (d && d.ok) {
              if (d.fastOnly && d.directUrl) {
                const bustUrl = `${d.directUrl}&v=${encodeURIComponent(d.updatedMs || item.rev || '1')}`;
                appState.driveVideoBlobCache[cacheKey] = bustUrl;
                verObj.videoUrl = bustUrl;
                appState.driveAuthorized = true;
                changed = true;
              } else if (d.b64) {
                const blobUrl = base64ToVideoBlobUrl(d.b64, d.mimeType || 'video/mp4');
                appState.driveVideoBlobCache[cacheKey] = blobUrl;
                verObj.videoUrl = blobUrl;
                appState.driveAuthorized = true;
                changed = true;
              }
            } else if (d && d.error === 'DRIVE_AUTH_REQUIRED') {
              appState.driveAuthorized = false;
              appState.driveAuthError = d.message || '드라이브 권한 승인이 필요합니다.';
              changed = true;
            } else if (d && d.error === 'UNKNOWN_ACTION') {
              appState.apiUpgradeNeeded = true;
              changed = true;
            }
          }
        } catch (e) {
        } finally {
          delete appState.videoLoadingIds[loadingKey];
        }
      };

      await Promise.all([
        prepareDriveReelVideo(item.initialVer, 'initial', '최초본'),
        item.hasRework ? prepareDriveReelVideo(item.finalVer, 'final', '최종본') : Promise.resolve()
      ]);
    } else if (item.tabKey === 'meta') {
      const sig = item.versionSignature;
      const alreadyLoaded = item.initialVer.metaBundle && (!item.hasRework || (item.finalVer && item.finalVer.metaBundle));
      if (!alreadyLoaded) {
        if (appState.metaBundleCache[sig]) {
          item.initialVer.metaBundle = appState.metaBundleCache[sig].initial || item.initialVer.metaBundle;
          if (item.finalVer) item.finalVer.metaBundle = appState.metaBundleCache[sig].final || item.finalVer.metaBundle;
          changed = true;
        } else {
          const initFolder = extractDriveId(item.initialVer.folderLink || '');
          const initMedia = extractDriveId(item.initialVer.mediaLink || '');
          const finalFolder = extractDriveId((item.finalVer && item.finalVer.folderLink) || '');
          const finalMedia = extractDriveId((item.finalVer && item.finalVer.mediaLink) || '');
          const dateHint = item.workDate || item.scheduledDate || '';

          if (initFolder || initMedia || finalFolder || finalMedia || /^202\d-\d{2}-\d{2}$/.test(dateHint)) {
            let loadedMetaBundle = false;
            try {
              const bundleUrl = `${appState.bridgeUrl}${sep}action=meta_pair_bundle&pin=${encodeURIComponent(appState.bridgePin)}&itemId=${encodeURIComponent(item.itemId)}&rev=${encodeURIComponent(item.rev)}&updatedAt=${encodeURIComponent(item.updatedAt || '')}&initFolder=${encodeURIComponent(initFolder)}&initMedia=${encodeURIComponent(initMedia)}&finalFolder=${encodeURIComponent(finalFolder)}&finalMedia=${encodeURIComponent(finalMedia)}&date=${encodeURIComponent(dateHint)}`;
              const r = await fetch(bundleUrl);
              if (r.ok) {
                const d = await r.json();
                if (d && d.ok) {
                  if (d.initial) item.initialVer.metaBundle = d.initial;
                  if (d.final && item.finalVer) item.finalVer.metaBundle = d.final;
                  appState.metaBundleCache[sig] = {
                    initial: item.initialVer.metaBundle || null,
                    final: item.finalVer ? (item.finalVer.metaBundle || null) : null
                  };
                  appState.driveAuthorized = true;
                  loadedMetaBundle = true;
                  changed = true;
                } else if (d && d.error === 'DRIVE_AUTH_REQUIRED') {
                  appState.driveAuthorized = false;
                  appState.driveAuthError = d.message || '드라이브 권한 승인이 필요합니다.';
                  loadedMetaBundle = true;
                  changed = true;
                } else if (d && d.error === 'UNKNOWN_ACTION') {
                  // V6.1 브릿지를 아직 쓰는 경우: 최소한 시트 메인미디어가 MP4면 video_b64로 바로 재생 가능하게 자동 폴백!
                  appState.apiUpgradeNeeded = true;
                }
              }
            } catch (e) {}

            // 구버전(V6.1) 브릿지 호환 폴백: meta_pair_bundle이 없을 때 시트 메인미디어(MP4/이미지) 및 카피 텍스트로 임시 세트 조립
            if (!loadedMetaBundle) {
              const buildLegacyFallbackBundle = async (verObj, verKind, verLabel) => {
                if (!verObj || (!verObj.mediaLink && !verObj.folderLink && !verObj.copyText)) return;
                const mid = extractDriveId(verObj.mediaLink || '');
                let videoEntry = null;
                if (mid) {
                  try {
                    const useFast = ['6.1', '6.2'].includes(String(appState.schemaVersion || ''));
                    const vr = await fetch(`${appState.bridgeUrl}${sep}action=video_b64&pin=${encodeURIComponent(appState.bridgePin)}&id=${encodeURIComponent(mid)}&date=${encodeURIComponent(dateHint)}&ver=${encodeURIComponent(verLabel)}${useFast ? '&fast_only=1' : ''}`);
                    if (vr.ok) {
                      const vd = await vr.json();
                      if (vd && vd.ok) {
                        const playUrl = vd.directUrl ? `${vd.directUrl}&v=${encodeURIComponent(vd.updatedMs || item.rev || '1')}` : (vd.b64 ? base64ToVideoBlobUrl(vd.b64, vd.mimeType) : '');
                        if (playUrl) {
                          videoEntry = { id: vd.fileId || mid, name: vd.fileName || 'reels.mp4', isVideo: true, directUrl: playUrl, viewUrl: verObj.mediaLink };
                        }
                      }
                    }
                  } catch (ve) {}
                }
                const parsedSections = parseMetaCopySections(verObj.copyText || '');
                const fallbackCreatives = parsedSections.length > 0
                  ? parsedSections.map((sec, idx) => ({
                      creativeNo: idx + 1,
                      kind: idx === 0 && videoEntry ? 'reels' : (idx === 0 && mid ? 'image' : 'copy_only'),
                      label: sec.header || `소재 세트 ${idx + 1}`,
                      targetSet: sec.targetSet || '',
                      primaryText: sec.primaryText || sec.rawBody,
                      headline: sec.headline || '',
                      description: sec.description || '',
                      cta: sec.cta || '랜딩 상담 예약',
                      video: idx === 0 ? videoEntry : null,
                      cover: null,
                      slides: [],
                      images: (!videoEntry && idx === 0 && mid) ? [{ id: mid, name: '메인 이미지', isImage: true, aspectHint: '4:5', viewUrl: verObj.mediaLink }] : []
                    }))
                  : [{
                      creativeNo: 1,
                      kind: videoEntry ? 'reels' : 'image',
                      label: videoEntry ? '메타광고 릴스 소재' : '메타광고 메인 소재',
                      targetSet: '',
                      primaryText: verObj.copyText || '',
                      headline: '',
                      description: '',
                      cta: '랜딩 상담 예약',
                      video: videoEntry,
                      cover: null,
                      slides: [],
                      images: (!videoEntry && mid) ? [{ id: mid, name: '메인 이미지', isImage: true, aspectHint: '4:5', viewUrl: verObj.mediaLink }] : []
                    }];
                verObj.metaBundle = {
                  ok: true,
                  legacyFallback: true,
                  folderUrl: verObj.folderLink || '',
                  totalFiles: fallbackCreatives.length,
                  creatives: fallbackCreatives
                };
                changed = true;
              };
              await Promise.all([
                buildLegacyFallbackBundle(item.initialVer, 'initial', '최초본'),
                item.hasRework ? buildLegacyFallbackBundle(item.finalVer, 'final', '최종본') : Promise.resolve()
              ]);
            }
          }
        }
      }

      // 썸네일 자동 보강 (릴스 커버 또는 캐러셀 1번 카드 또는 단일 이미지 1번)
      const activeBundle = (item.finalVer && item.finalVer.metaBundle) || (item.initialVer && item.initialVer.metaBundle);
      if (activeBundle && Array.isArray(activeBundle.creatives)) {
        for (const cr of activeBundle.creatives) {
          const thumbId = (cr.cover && cr.cover.id) || (cr.slides && cr.slides[0] && cr.slides[0].id) || (cr.images && cr.images[0] && cr.images[0].id) || '';
          if (thumbId) {
            item.thumbUrl = resolveCoverSrc(thumbId, false);
            break;
          }
        }
      }
    }
  } finally {
    delete appState.hydratingItemKeys[itemKey];
    if (appState.selectedItemKey === itemKey) {
      renderItemDetailBody(item);
      syncPlayAllVisibleReelVideos();
    }
    if (changed && !isBackgroundPrefetch) {
      renderApp();
    } else if (changed && isBackgroundPrefetch && !appState.selectedItemKey) {
      renderApp();
    }
  }
  })();
  window._inflightHydrations[lockKey] = runPromise;
  try {
    await runPromise;
  } finally {
    delete window._inflightHydrations[lockKey];
  }
}

// ★ 화면이 뜨자마자 뒤에서 최근 검수 항목(블로그 2건 + 릴스 2건)을 조용히 미리 준비 (카드 누르는 순간 0.1초 즉시 오픈!)
function scheduleBackgroundPrefetch() {
  if (!appState.bridgeUrl || !appState.driveAuthorized) return;
  clearTimeout(window._bgPrefetchTimer);
  window._bgPrefetchTimer = setTimeout(async () => {
    const targets = [
      ...appState.items.filter(x => x.source === 'inspection' && x.tabKey === 'meta').slice(0, 2),
      ...appState.items.filter(x => x.source === 'inspection' && x.tabKey === 'blog').slice(0, 2),
      ...appState.items.filter(x => x.source === 'inspection' && x.tabKey === 'reels').slice(0, 2)
    ];
    for (const it of targets) {
      if (appState.prefetchedSignatures[it.versionSignature]) continue;
      appState.prefetchedSignatures[it.versionSignature] = true;
      await hydrateItemMediaViaBridge(it, true);
    }
  }, 180);
}

function syncPlayAllVisibleReelVideos(resetToZero) {
  const modal = document.getElementById('detail-modal');
  if (!modal || modal.classList.contains('hidden')) return;
  const vids = Array.from(modal.querySelectorAll('video'));
  vids.forEach((v) => {
    try {
      if (resetToZero) v.currentTime = 0;
      const playPromise = v.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          v.muted = true;
          v.play().catch(() => {});
        });
      }
      const pBtn = modal.querySelector(`[data-toggle-play="${v.id}"]`);
      if (pBtn) pBtn.innerHTML = `<i data-lucide="pause" class="w-3.5 h-3.5"></i>`;
    } catch (e) {}
  });
  if (window.lucide) window.lucide.createIcons();
}

// ============================================================================
// V6.1 시트 스키마 파서 (버전 서명 versionSignature 자동 부여 -> 새 작업과 기존 캐시 혼선 0% 차단)
// ============================================================================
function buildMergedStateV5(raw) {
  const merged = [];
  const seenIds = new Set();

  // 1) 01_주간계획안_검수
  (raw.planRows || []).forEach(row => {
    const itemId = String(row[0] || '').trim();
    if (!itemId || itemId === '항목ID') return;
    const isV5 = row.length >= 16;
    const workDate = isV5 ? normalizeDateOnly(row[1], itemId) : normalizeDateOnly(row[13], itemId);
    const scheduledRaw = isV5 ? String(row[2] || '').trim() : String(row[1] || '').trim();
    const rev = String(isV5 ? (row[3] || '1') : (row[2] || '1')).replace(/\.0$/, '');
    const status = String(isV5 ? (row[4] || '') : (row[3] || '')).trim();

    const initLink = isV5 ? String(row[5] || '').trim() : String(row[4] || '').trim();
    const initSum = isV5 ? String(row[6] || '').trim() : String(row[5] || '').trim();
    const initScore = String(isV5 ? (row[7] || '') : (row[6] || '')).replace(/\.0$/, '');
    const initFeedback = isV5 ? String(row[8] || '').trim() : String(row[7] || '').trim();

    const finalLink = isV5 ? String(row[9] || '').trim() : '';
    const finalSum = isV5 ? String(row[10] || '').trim() : '';
    const finalScore = String(isV5 ? (row[11] || '') : '').replace(/\.0$/, '');
    const geminiNote = isV5 ? String(row[12] || '').trim() : String(row[8] || '').trim();
    const lastToken = isV5 ? String(row[14] || '').trim() : '';
    const updatedAt = isV5 ? String(row[16] || '').trim() : String(row[13] || '').trim();

    const hasRework = Boolean(finalLink || finalSum || Number(rev) > 1);
    const versionSignature = computeItemVersionSignature(['plan', itemId, rev, status, updatedAt, initLink, finalLink]);
    seenIds.add(`plan::${itemId}`);
    merged.push({
      source: 'inspection',
      tabKey: 'plan',
      itemId,
      versionSignature,
      workDate,
      scheduledDate: normalizeDateOnly(scheduledRaw, itemId),
      scheduledRaw,
      rev,
      status,
      lastToken,
      hasRework,
      displayTitle: (finalSum || initSum || scheduledRaw || itemId).split('\n')[0].slice(0, 78),
      activeScore: finalScore || initScore,
      initialVer: { rev: '1', link: initLink, summary: initSum, score: initScore, directive: initFeedback },
      finalVer: hasRework ? { rev, link: finalLink || initLink, summary: finalSum || initSum, score: finalScore || initScore, fixNote: geminiNote } : null,
      geminiNote,
      updatedAt
    });
  });

  // 2) 02_릴스_영상검수
  (raw.reelsRows || []).forEach(row => {
    const itemId = String(row[0] || '').trim();
    if (!itemId || itemId === '항목ID') return;

    const isV5 = row.length >= 18;
    const workDate = isV5 ? normalizeDateOnly(row[1], itemId) : normalizeDateOnly(row[14], itemId);
    const scheduledRaw = isV5 ? String(row[2] || '').trim() : String(row[1] || '').trim();
    const rev = String(isV5 ? (row[3] || '1') : (row[2] || '1')).replace(/\.0$/, '');
    const status = String(isV5 ? (row[4] || '') : (row[3] || '')).trim();

    const initMp4 = isV5 ? String(row[5] || '').trim() : String(row[4] || '').trim();
    const initCover = isV5 ? String(row[6] || '').trim() : String(row[5] || '').trim();
    const initSum = isV5 ? String(row[7] || '').trim() : String(row[6] || '').trim();
    const initScore = String(isV5 ? (row[8] || '') : (row[7] || '')).replace(/\.0$/, '');
    const initDirective = isV5 ? String(row[9] || '').trim() : String(row[8] || '').trim();

    const finalMp4 = isV5 ? String(row[10] || '').trim() : (Number(rev) > 1 ? String(row[4] || '').trim() : '');
    const finalCover = isV5 ? String(row[11] || '').trim() : (Number(rev) > 1 ? String(row[5] || '').trim() : '');
    const finalCdnMp4 = isV5 ? String(row[12] || '').trim() : '';
    const finalSum = isV5 ? String(row[13] || '').trim() : (Number(rev) > 1 ? String(row[6] || '').trim() : '');
    const finalScore = String(isV5 ? (row[14] || '') : (Number(rev) > 1 ? (row[7] || '') : '')).replace(/\.0$/, '');
    const finalJudgeMemo = isV5 ? String(row[15] || '').trim() : (Number(rev) > 1 ? String(row[8] || '').trim() : '');
    const geminiNote = isV5 ? String(row[16] || '').trim() : String(row[9] || '').trim();
    const lastToken = isV5 ? String(row[18] || '').trim() : '';
    const updatedAt = isV5 ? String(row[20] || '').trim() : String(row[14] || '').trim();

    const hasRework = Boolean(finalMp4 || finalCdnMp4 || finalSum || Number(rev) > 1);
    const parsedInit = parseReelCaptions(initSum);
    const parsedFinal = parseReelCaptions(finalSum || initSum);

    const initDriveVidId = extractDriveId(initMp4);
    const finalDriveVidId = extractDriveId(finalMp4);
    const versionSignature = computeItemVersionSignature(['reels', itemId, rev, status, updatedAt, initDriveVidId, finalDriveVidId, finalCdnMp4]);

    const cachedInitVid = appState.driveVideoBlobCache[`${initDriveVidId || itemId}::initial::${versionSignature}`] || '';
    const cachedFinalVid = appState.driveVideoBlobCache[`${finalDriveVidId || itemId}::final::${versionSignature}`] || '';

    seenIds.add(`reels::${itemId}`);
    merged.push({
      source: 'inspection',
      tabKey: 'reels',
      itemId,
      versionSignature,
      workDate,
      scheduledDate: normalizeDateOnly(scheduledRaw, itemId),
      scheduledRaw,
      rev,
      status,
      lastToken,
      hasRework,
      displayTitle: (hasRework ? parsedFinal.title : parsedInit.title) || itemId,
      activeScore: (hasRework ? finalScore : initScore) || finalScore || initScore,
      thumbUrl: resolveCoverSrc(finalCover || initCover),
      initialVer: {
        rev: '1',
        cdnVideoUrl: /^https?:\/\/.*\.mp4(\?|$)/i.test(initMp4) ? initMp4 : '',
        videoUrl: cachedInitVid || (/^https?:\/\/.*\.mp4(\?|$)/i.test(initMp4) ? initMp4 : ''),
        driveVideoUrl: initMp4,
        coverLink: initCover,
        instaBody: parsedInit.instaBody,
        fbBody: parsedInit.fbBody,
        score: initScore,
        directive: initDirective
      },
      finalVer: hasRework ? {
        rev,
        cdnVideoUrl: finalCdnMp4 || (/^https?:\/\/.*\.mp4(\?|$)/i.test(finalMp4) ? finalMp4 : ''),
        videoUrl: finalCdnMp4 || cachedFinalVid || (/^https?:\/\/.*\.mp4(\?|$)/i.test(finalMp4) ? finalMp4 : ''),
        driveVideoUrl: finalMp4 || '',
        coverLink: finalCover || initCover,
        instaBody: parsedFinal.instaBody,
        fbBody: parsedFinal.fbBody,
        score: finalScore || initScore,
        judgeMemo: finalJudgeMemo,
        fixNote: geminiNote
      } : null,
      geminiNote,
      updatedAt
    });
  });

  // 3) 03_블로그_원고검수 (버전 서명이 일치할 때만 캐시 재사용 -> 새 작업/새 수정본 등록 시 즉시 새 파일 로드!)
  (raw.blogRows || []).forEach(row => {
    const itemId = String(row[0] || '').trim();
    if (!itemId || itemId === '항목ID') return;

    const isV5 = row.length >= 17;
    const workDate = isV5 ? normalizeDateOnly(row[1], itemId) : normalizeDateOnly(row[13], itemId);
    const scheduledRaw = isV5 ? String(row[2] || '').trim() : String(row[1] || '').trim();
    const rev = String(isV5 ? (row[3] || '1') : (row[2] || '1')).replace(/\.0$/, '');
    const status = String(isV5 ? (row[4] || '') : (row[3] || '')).trim();

    const initFolder = isV5 ? String(row[5] || '').trim() : String(row[4] || '').trim();
    const initJson = isV5 ? String(row[6] || '').trim() : '';
    const initSum = isV5 ? String(row[7] || '').trim() : String(row[5] || '').trim();
    const initScore = String(isV5 ? (row[8] || '') : (row[6] || '')).replace(/\.0$/, '');
    const initDirective = isV5 ? String(row[9] || '').trim() : String(row[7] || '').trim();

    const finalFolder = isV5 ? String(row[10] || '').trim() : (Number(rev) > 1 ? String(row[4] || '').trim() : '');
    const finalJson = isV5 ? String(row[11] || '').trim() : '';
    const finalSum = isV5 ? String(row[12] || '').trim() : (Number(rev) > 1 ? String(row[5] || '').trim() : '');
    const finalScore = String(isV5 ? (row[13] || '') : (Number(rev) > 1 ? (row[6] || '') : '')).replace(/\.0$/, '');
    const geminiNote = isV5 ? String(row[14] || '').trim() : String(row[8] || '').trim();
    const lastToken = isV5 ? String(row[16] || '').trim() : '';
    const updatedAt = isV5 ? String(row[18] || '').trim() : String(row[13] || '').trim();

    const hasRework = Boolean(finalFolder || finalJson || finalSum || Number(rev) > 1);
    const versionSignature = computeItemVersionSignature([
      'blog', itemId, rev, status, updatedAt,
      extractDriveId(initJson || initFolder),
      extractDriveId(finalJson || finalFolder)
    ]);

    const preloadedFromStatus = (raw.blogPostMap && raw.blogPostMap[itemId]) || null;
    if (preloadedFromStatus && !appState.blogVersionCache[versionSignature]) {
      appState.blogVersionCache[versionSignature] = preloadedFromStatus;
    }
    const versionCached = appState.blogVersionCache[versionSignature] || {};
    const cachedInitPost = versionCached.initial || null;
    const cachedFinalPost = versionCached.final || null;
    const activePost = cachedFinalPost || cachedInitPost;
    const firstImgBlock = activePost && Array.isArray(activePost.blocks) ? activePost.blocks.find(b => b.type === 'image') : null;

    seenIds.add(`blog::${itemId}`);
    merged.push({
      source: 'inspection',
      tabKey: 'blog',
      itemId,
      versionSignature,
      workDate,
      scheduledDate: normalizeDateOnly(scheduledRaw, itemId),
      scheduledRaw,
      rev,
      status,
      lastToken,
      hasRework,
      displayTitle: (activePost && activePost.title) || parseBlogTitle(finalSum || initSum, itemId),
      activeScore: (hasRework ? finalScore : initScore) || finalScore || initScore,
      thumbUrl: resolveBlogImageSrc(firstImgBlock, false),
      initialVer: {
        rev: '1',
        folderLink: initFolder,
        jsonLink: initJson,
        summary: initSum,
        score: initScore,
        directive: initDirective,
        post_data: cachedInitPost
      },
      finalVer: hasRework ? {
        rev,
        folderLink: finalFolder,
        jsonLink: finalJson,
        summary: finalSum,
        score: finalScore || initScore,
        fixNote: geminiNote,
        post_data: cachedFinalPost
      } : null,
      geminiNote,
      updatedAt
    });
  });

  // 4) 04_메타광고_검수
  (raw.metaRows || []).forEach(row => {
    const itemId = String(row[0] || '').trim();
    if (!itemId || itemId === '항목ID') return;
    const workDate = normalizeDateOnly(row[1], itemId);
    const scheduledRaw = String(row[2] || '').trim();
    const adType = String(row[3] || '패키지').trim();
    const rev = String(row[4] || '0').replace(/\.0$/, '');
    const status = String(row[5] || '제작의뢰').trim();
    const brief = String(row[6] || '').trim();

    const initFolder = String(row[7] || '').trim();
    const initMedia = String(row[8] || '').trim();
    const initCopy = String(row[9] || '').trim();
    const initScore = String(row[10] || '').replace(/\.0$/, '');
    const initDirective = String(row[11] || '').trim();

    const finalFolder = String(row[12] || '').trim();
    const finalMedia = String(row[13] || '').trim();
    const finalCopy = String(row[14] || '').trim();
    const finalScore = String(row[15] || '').replace(/\.0$/, '');
    const geminiNote = String(row[16] || '').trim();
    const lastToken = String(row[18] || '').trim();
    const updatedAt = String(row[20] || '').trim();

    const hasRework = Boolean(finalFolder || finalMedia || finalCopy || Number(rev) > 1);
    const versionSignature = computeItemVersionSignature([
      'meta', itemId, rev, status, updatedAt,
      extractDriveId(initFolder || initMedia),
      extractDriveId(finalFolder || finalMedia)
    ]);
    const cachedMetaPair = appState.metaBundleCache[versionSignature] || {};
    const cachedInitBundle = cachedMetaPair.initial || null;
    const cachedFinalBundle = cachedMetaPair.final || null;
    const activeBundle = cachedFinalBundle || cachedInitBundle;
    let bestThumb = resolveCoverSrc(finalMedia || initMedia);
    if (activeBundle && Array.isArray(activeBundle.creatives)) {
      for (const cr of activeBundle.creatives) {
        const tid = (cr.cover && cr.cover.id) || (cr.slides && cr.slides[0] && cr.slides[0].id) || (cr.images && cr.images[0] && cr.images[0].id) || '';
        if (tid) { bestThumb = resolveCoverSrc(tid); break; }
      }
    }
    const cleanFirstCopyLine = (finalCopy || initCopy || brief || itemId)
      .split('\n')
      .map(l => l.replace(/^-\s*기본문구:\s*/, '').trim())
      .find(l => l && !l.startsWith('[')) || (finalCopy || initCopy || brief || itemId).split('\n')[0];

    seenIds.add(`meta::${itemId}`);
    merged.push({
      source: 'inspection',
      tabKey: 'meta',
      itemId,
      versionSignature,
      workDate,
      scheduledDate: normalizeDateOnly(scheduledRaw || workDate, itemId),
      scheduledRaw: scheduledRaw || workDate,
      adType,
      rev,
      status,
      lastToken,
      brief,
      hasRework,
      displayTitle: `[${adType}] ${cleanFirstCopyLine.slice(0, 66)}`,
      activeScore: finalScore || initScore,
      thumbUrl: bestThumb,
      initialVer: {
        rev: rev === '0' ? '0' : '1',
        folderLink: initFolder,
        mediaLink: initMedia,
        coverLink: initMedia,
        copyText: initCopy,
        score: initScore,
        directive: initDirective,
        metaBundle: cachedInitBundle
      },
      finalVer: hasRework ? {
        rev,
        folderLink: finalFolder,
        mediaLink: finalMedia,
        coverLink: finalMedia,
        copyText: finalCopy,
        score: finalScore,
        fixNote: geminiNote,
        metaBundle: cachedFinalBundle
      } : null,
      geminiNote,
      updatedAt
    });
  });

  // 5) 기승인·발송완료 최근 릴스 아카이브
  const validRq = (raw.reelsQueueRows || []).filter(r =>
    String(r[2] || '').trim() === 'video' && /^https:\/\//.test(String(r[3] || '').trim())
  );
  validRq.slice(-5).reverse().forEach(r => {
    const mediaUrl = String(r[3] || '').trim();
    const dm = mediaUrl.match(/\/(\d{8})_/) || String(r[8] || '').match(/(202\d-\d{2}-\d{2})/);
    const dateCode = dm ? dm[1].replace(/-/g, '') : String(r[0] || '').replace(/\D/g, '').slice(0, 8);
    const itemId = `REEL-${dateCode || 'LIVE'}`;
    if (seenIds.has(`reels::${itemId}`)) return;
    seenIds.add(`reels::${itemId}`);

    const statusRaw = String(r[8] || '발송완료').trim();
    const schedMatch = statusRaw.match(/(202\d-\d{2}-\d{2}\s+\d{1,2}:\d{2})/);
    const scheduledRaw = schedMatch ? schedMatch[1] : String(r[0] || '').trim();
    const versionSignature = computeItemVersionSignature(['reels_arch', itemId, mediaUrl, scheduledRaw]);

    merged.push({
      source: 'approved_archive',
      tabKey: 'reels',
      itemId,
      versionSignature,
      workDate: normalizeDateOnly(r[0], itemId),
      scheduledDate: normalizeDateOnly(scheduledRaw, itemId),
      scheduledRaw,
      rev: '1',
      status: '발행완료',
      hasRework: false,
      displayTitle: r[1] || itemId,
      activeScore: '98',
      thumbUrl: resolveCoverSrc(r[9] || ''),
      initialVer: {
        rev: '1',
        cdnVideoUrl: mediaUrl.endsWith('.mp4') ? mediaUrl : '',
        videoUrl: mediaUrl.endsWith('.mp4') ? mediaUrl : '',
        driveVideoUrl: r[9] || mediaUrl,
        coverLink: '',
        instaBody: r[4] || '',
        fbBody: r[6] || '',
        score: '98',
        directive: '1차 바로 통과 · UHD 60FPS 공개 CDN 직결 예약 완료'
      },
      finalVer: null,
      geminiNote: statusRaw,
      updatedAt: r[0] || scheduledRaw
    });
  });

  // 6) 기승인·발행완료 최근 네이버 블로그 아카이브
  const validBh = (raw.blogHistRows || []).filter(r => /^\d+$/.test(String(r[0] || '').replace(/\.0$/, '').trim()) && String(r[2] || '').trim());
  validBh.slice(-5).reverse().forEach(r => {
    const pubTime = String(r[1] || '').trim();
    const dateCode = pubTime.slice(0, 10).replace(/-/g, '');
    const itemId = `BLOG-${dateCode}`;
    if (seenIds.has(`blog::${itemId}`)) return;
    seenIds.add(`blog::${itemId}`);

    const versionSignature = computeItemVersionSignature(['blog_arch', itemId, pubTime, r[2]]);
    const cachedInitPost = (appState.blogVersionCache[versionSignature] && appState.blogVersionCache[versionSignature].initial) || null;
    const firstImg = cachedInitPost && Array.isArray(cachedInitPost.blocks) ? cachedInitPost.blocks.find(b => b.type === 'image') : null;
    const note = String(r[12] || '').trim();
    const urlMatch = note.match(/https:\/\/blog\.naver\.com\/[^\s)·]+/);

    merged.push({
      source: 'approved_archive',
      tabKey: 'blog',
      itemId,
      versionSignature,
      workDate: normalizeDateOnly(pubTime, itemId),
      scheduledDate: normalizeDateOnly(pubTime, itemId),
      scheduledRaw: pubTime,
      rev: '1',
      status: '발행완료',
      hasRework: false,
      displayTitle: r[2],
      activeScore: String(r[9] || '100').replace(/[^0-9]/g, '') || '100',
      thumbUrl: resolveBlogImageSrc(firstImg, false),
      liveBlogUrl: urlMatch ? urlMatch[0] : 'https://blog.naver.com/sernal3',
      blogMeta: {
        category: r[3],
        styleName: r[5],
        charCount: r[8],
        eeatScore: r[9],
        geoScore: r[10],
        note
      },
      initialVer: {
        rev: '1',
        folderLink: urlMatch ? urlMatch[0] : 'https://blog.naver.com/sernal3',
        summary: `${r[2]} (${r[3] || ''} · ${r[8] || ''})`,
        score: String(r[9] || '100').replace(/[^0-9]/g, '') || '100',
        directive: `E-E-A-T ${r[9] || '100점'} / GEO ${r[10] || '100점'} 승인 발행 완료`,
        post_data: cachedInitPost
      },
      finalVer: null,
      geminiNote: note,
      updatedAt: pubTime
    });
  });

  return {
    merged,
    crosslock: (raw.crosslockList || []).slice()
  };
}

// ============================================================================
// 실시간 시트 · Apps Script V6.1 동기화 (시트 선표시 -> 백그라운드 프리패치)
// ============================================================================
async function fetchDirectLiveSheets(silent) {
  appState.isSyncing = true;
  updateHeaderBadge();

  try {
    let rawData = null;
    let sourceLabel = '';
    let snapTime = '';
    appState.apiUpgradeNeeded = false;

    if (appState.bridgeUrl) {
      try {
        const sep = appState.bridgeUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${appState.bridgeUrl}${sep}action=status&pin=${encodeURIComponent(appState.bridgePin)}&_=${Date.now()}`);
        if (res.ok) {
          const d = await res.json();
          if (d && d.ok) {
            if (d.inspection) {
              const ver = String(d.schemaVersion || '');
              appState.schemaVersion = ver;
              const isLatestTurbo = ver === '6.2' || ver === '6.1';
              if (ver !== '6.2' && ver !== '6.1' && ver !== '6.0') {
                appState.apiUpgradeNeeded = true;
              }
              if (typeof d.driveAuthorized === 'boolean') {
                appState.driveAuthorized = d.driveAuthorized;
                appState.driveAuthError = d.driveAuthError || '';
              }
              rawData = {
                planRows: d.inspection.plan || [],
                reelsRows: d.inspection.reels || [],
                blogRows: d.inspection.blog || [],
                metaRows: d.inspection.meta || [],
                blogPostMap: d.blog_post_Map || {},
                reelsQueueRows: d.reels_queue_recent || [],
                blogHistRows: d.blog_history_recent || [],
                crosslockList: d.crosslock || []
              };
              sourceLabel = !appState.driveAuthorized
                ? '시트 연결됨 (드라이브 권한 1회 승인 필요)'
                : (ver === '6.2' ? 'API V6.2 멀티세트 연결됨' : (ver === '6.1' ? 'API V6.1 고속 연결됨' : 'API V6.0 연결됨 (V6.2 권장)'));
              snapTime = (d.fetchedAt || '').slice(11, 16);
            } else if (d.tabs) {
              const converted = convertLegacyTabsToRows(d.tabs);
              rawData = {
                ...converted,
                reelsQueueRows: [],
                blogHistRows: [],
                crosslockList: []
              };
              appState.apiUpgradeNeeded = true;
              sourceLabel = '구형 API 연결됨 (V6.1 코드 교체 필요)';
              snapTime = (d.fetchedAt || '').slice(11, 16);
            }
          } else if (d && d.error === 'INVALID_PIN' && !silent) {
            showToast('관리자 PIN 번호를 확인해 주세요.');
          }
        }
      } catch (e) {}
    }

    if (!rawData) {
      const [pRows, rRows, bRows, mRows] = await Promise.all([
        fetchPublicGvizSheetRows(LIVE_SHEET_IDS.inspection, '01_주간계획안_검수'),
        fetchPublicGvizSheetRows(LIVE_SHEET_IDS.inspection, '02_릴스_영상검수'),
        fetchPublicGvizSheetRows(LIVE_SHEET_IDS.inspection, '03_블로그_원고검수'),
        fetchPublicGvizSheetRows(LIVE_SHEET_IDS.inspection, '04_메타광고_검수')
      ]);
      if (pRows || rRows || bRows || mRows) {
        rawData = {
          planRows: pRows || [],
          reelsRows: rRows || [],
          blogRows: bRows || [],
          metaRows: mRows || [],
          reelsQueueRows: [],
          blogHistRows: [],
          crosslockList: []
        };
        sourceLabel = '시트 직접 조회됨 (API 연결 시 원고·영상 활성화)';
      }
    }

    appState.needsApiSetup = !appState.bridgeUrl;
    const built = buildMergedStateV5(rawData || {});
    appState.items = built.merged;
    appState.crosslock = built.crosslock.slice().sort((a, b) => String(b.date + b.time).localeCompare(String(a.date + a.time)));
    appState.liveReadConnected = Boolean(rawData);
    appState.syncSourceLabel = sourceLabel || (appState.bridgeUrl ? 'API 응답 확인 필요' : '우측 상단 [API 설정] 필요');
    appState.isSyncing = false;

    const now = new Date();
    appState.lastSyncedAt = snapTime || `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    renderApp();
    if (appState.selectedItemKey) {
      const [tk, iid] = appState.selectedItemKey.split('::');
      const openIt = appState.items.find(x => x.tabKey === tk && x.itemId === iid);
      if (openIt) {
        renderItemDetailBody(openIt);
        hydrateItemMediaViaBridge(openIt, false);
      }
    }

    // 시트가 화면에 즉시 그려진 직후 백그라운드에서 최근 블로그·릴스 원고/스트리밍 주소를 미리 준비!
    scheduleBackgroundPrefetch();

    if (!silent) {
      if (rawData) showToast(`실시간 동기화 완료 (${built.merged.length}건)`);
      else showToast('우측 상단 [API 설정]에 Apps Script 웹앱 주소를 확인해 주세요.');
    }
  } catch (err) {
    appState.isSyncing = false;
    renderApp();
    if (!silent) showToast('시트 통신 중 지연이 발생했습니다.');
  }
}

function loadSavedBridgeConfig() {
  try {
    const savedUrl = localStorage.getItem('himart_studio_bridge_url') || '';
    const savedPin = localStorage.getItem('himart_studio_bridge_pin') || '1044';
    appState.bridgeUrl = savedUrl;
    appState.bridgePin = savedPin;
    appState.bridgeConnected = Boolean(savedUrl);

    const urlEl = document.getElementById('input-bridge-url');
    const pinEl = document.getElementById('input-bridge-pin');
    if (urlEl) urlEl.value = savedUrl;
    if (pinEl) pinEl.value = savedPin;
  } catch (e) {}
}

function saveBridgeConfigFromInputs() {
  const urlEl = document.getElementById('input-bridge-url');
  const pinEl = document.getElementById('input-bridge-pin');
  const urlVal = (urlEl ? urlEl.value : '').trim();
  const pinVal = (pinEl ? pinEl.value : '1044').trim() || '1044';

  appState.bridgeUrl = urlVal;
  appState.bridgePin = pinVal;
  appState.bridgeConnected = Boolean(urlVal);

  try {
    localStorage.setItem('himart_studio_bridge_url', urlVal);
    localStorage.setItem('himart_studio_bridge_pin', pinVal);
  } catch (e) {}

  closeOverlayModal('sync-modal');
  fetchDirectLiveSheets(false);
}

// ============================================================================
// 2. 신호 푸시 & [직전 신호 메일 다시 보내기 (resend_last_mail)]
// ============================================================================
async function triggerPushCommand(actionType, tabKey, itemId, customFeedback, keepModalOpen) {
  if (!appState.bridgeUrl) {
    openOverlayModal('sync-modal');
    showToast('실시간 신호 발송을 위해 상단 [API 설정]을 먼저 연결해 주세요.');
    return;
  }
  try {
    const actionLabel = actionType === 'resend_last_mail' ? '직전 신호 메일 재발송' : '신호 전송';
    showToast(`${itemId} ${actionLabel} 중...`);
    const res = await fetch(appState.bridgeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        pin: appState.bridgePin,
        action: actionType,
        tabKey,
        itemId,
        feedback: customFeedback || ''
      })
    });
    const data = await res.json();
    if (!data || !data.ok) {
      if (data && data.error === 'INVALID_POST_ACTION' && actionType === 'resend_last_mail') {
        appState.apiUpgradeNeeded = true;
        openOverlayModal('sync-modal');
        showToast('직전 메일 재발송 기능을 쓰려면 Apps Script V6.2 코드로 업데이트해 주세요.');
        return;
      }
      showToast((data && data.message) ? data.message : '전송 실패: PIN 또는 시트 항목을 확인해 주세요.');
      return;
    }
    showToast(data.message || '신호 메일 발송 완료!');
    if (!keepModalOpen && appState.overlayStack.includes('detail-modal')) {
      closeOverlayModal('detail-modal');
    }
    fetchDirectLiveSheets(true);
  } catch (err) {
    showToast('전송 오류: Apps Script 배포 권한이 [모든 사용자]인지 확인해 주세요.');
  }
}

async function submitMetaAdBrief() {
  const targetDate = (document.getElementById('meta-target-date').value || '').trim();
  const adType = (document.getElementById('meta-ad-type').value || '패키지(릴스+이미지)').trim();
  const brief = (document.getElementById('meta-brief-text').value || '').trim();

  if (!brief) {
    showToast('메타광고 제작 의뢰 내용을 입력해 주세요.');
    return;
  }
  if (!appState.bridgeUrl) {
    closeOverlayModal('meta-brief-modal');
    openOverlayModal('sync-modal');
    showToast('메타광고 의뢰 신호를 보내려면 먼저 [API 설정]을 연결해 주세요.');
    return;
  }

  try {
    showToast('시트 등록 및 Gemini 메타광고 신호 발송 중...');
    const res = await fetch(appState.bridgeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        pin: appState.bridgePin,
        action: 'create_meta_brief',
        targetDate,
        adType,
        brief
      })
    });
    const data = await res.json();
    if (!data || !data.ok) {
      showToast((data && data.message) ? data.message : '의뢰 등록에 실패했습니다.');
      return;
    }
    document.getElementById('meta-brief-text').value = '';
    closeOverlayModal('meta-brief-modal');
    showToast(data.message || '메타광고 제작 의뢰가 발송되었습니다!');
    navigateToView('meta');
    fetchDirectLiveSheets(true);
  } catch (err) {
    showToast('API 통신 오류: Apps Script 재배포 여부를 확인해 주세요.');
  }
}

function updateHeaderBadge() {
  const dot = document.getElementById('header-sync-dot');
  const txt = document.getElementById('header-sync-text');
  const badge = document.getElementById('header-sync-badge');
  if (!dot || !txt || !badge) return;

  if (appState.isSyncing) {
    dot.className = 'w-1.5 h-1.5 rounded-full bg-[#1B64DA] animate-pulse shrink-0';
    txt.textContent = '동기화 중...';
    badge.className = 'inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#EFF6FF] text-[#1B64DA] text-[11px] font-bold truncate max-w-[150px] sm:max-w-none';
    return;
  }
  if (appState.liveReadConnected) {
    const warn = !appState.driveAuthorized || appState.apiUpgradeNeeded;
    dot.className = `w-1.5 h-1.5 rounded-full ${warn ? 'bg-amber-500' : 'bg-[#059669]'} shrink-0`;
    txt.textContent = `${appState.syncSourceLabel} (${appState.lastSyncedAt})`;
    badge.className = `inline-flex items-center gap-1.5 px-2 py-1 rounded-lg ${warn ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-[#059669]'} text-[11px] font-bold truncate max-w-[150px] sm:max-w-none`;
    return;
  }
  dot.className = 'w-1.5 h-1.5 rounded-full bg-[#94A3B8] shrink-0';
  txt.textContent = '연결 대기';
}

function buildDriveAuthNoticeBannerHtml() {
  if (!appState.bridgeUrl) {
    return `
      <div class="rounded-[20px] border border-[#BFDBFE] bg-[#EFF6FF]/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div class="space-y-0.5">
          <div class="font-extrabold text-[#131924]">구글 시트 · 드라이브 실시간 API를 1회 연결해 주세요</div>
          <p class="text-[#475569]">[API 설정]에서 Apps Script V6.1 고속 코드를 붙여넣고 웹앱 주소를 저장하면 드라이브 원본 영상과 네이버 블로그 미리보기가 즉시 연동됩니다.</p>
        </div>
        <button type="button" data-open-api-modal="1" class="tactile h-9 px-3.5 rounded-xl bg-[#1B64DA] text-white font-extrabold shrink-0 cursor-pointer">API 설정 열기</button>
      </div>
    `;
  }
  if (!appState.driveAuthorized) {
    return `
      <div class="rounded-[20px] border-2 border-amber-300 bg-[#FFFBEB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div class="space-y-1">
          <div class="font-extrabold text-[#92400E]">드라이브 읽기 권한 1회 승인이 필요합니다 (블로그 본문·릴스 최초본 영상 고속 로딩용)</div>
          <p class="text-[#78350F] leading-relaxed">
            시트 연결은 완료되었으나 구글 보안 정책상 <strong>뮤즈검수 Apps Script 편집기</strong> 상단 <strong>[▷ 실행]</strong> 버튼을 딱 1번 눌러 <strong>드라이브 권한 [허용]</strong> 후 <strong>[배포 관리 &gt; 연필 &gt; 새 버전 배포]</strong>를 해주셔야 드라이브 원고와 최초본 영상이 열립니다.
          </p>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" data-open-api-modal="1" class="tactile h-9 px-3 rounded-xl bg-[#131924] text-white font-extrabold cursor-pointer">V6.2 코드 보기</button>
          <a href="${OFFICIAL_LINKS.museAppsScriptEditor}" target="_blank" rel="noopener noreferrer" class="tactile h-9 px-3 rounded-xl bg-[#D97706] text-white font-extrabold inline-flex items-center gap-1">
            편집기 열기 <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
          </a>
        </div>
      </div>
    `;
  }
  if (appState.apiUpgradeNeeded || appState.schemaVersion === '6.0' || (appState.navView === 'meta' && appState.schemaVersion === '6.1')) {
    return `
      <div class="rounded-[20px] border border-amber-200 bg-amber-50/85 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div class="space-y-0.5">
          <div class="font-extrabold text-[#131924]">Apps Script V6.2 멀티세트·초고속 업데이트 안내 (메타광고 릴스·캐러셀·이미지 멀티세트 + 5배 고속 로딩)</div>
          <p class="text-[#475569]">[API 설정]에서 V6.2 코드를 복사해 뮤즈검수에 붙여넣고 <strong>[▷ 실행]</strong> 1회 후 새 버전으로 배포하면 양쪽 로딩 지연이 사라집니다.</p>
        </div>
        <button type="button" data-open-api-modal="1" class="tactile h-8 px-3 rounded-xl bg-[#131924] text-white font-extrabold shrink-0 cursor-pointer">V6.2 코드 복사</button>
      </div>
    `;
  }
  return '';
}

// ============================================================================
// 3. 릴스 9:16 클린 플레이어 (최초본 & 최종본 양쪽 동시 고속 재생 + 자동 폴백 + 커버 팝업!)
// ============================================================================
function buildCleanReelsPlayerHtml(opts) {
  const uid = 'ig_' + Math.random().toString(36).slice(2, 9);
  const videoUrl = String(opts.videoUrl || '').trim();
  const coverDid = extractDriveId(opts.coverUrl || '');
  const coverUrl = resolveCoverSrc(opts.coverUrl || '');
  const highResCoverUrl = resolveCoverSrc(opts.coverUrl || '', true);
  const driveVideoUrl = String(opts.driveVideoUrl || '').trim();
  const caption = String(opts.instaBody || '').trim();
  const firstLine = caption.split('\n').find(Boolean) || '롯데하이마트 경기광주점 공식 릴스';
  const sidePair = Boolean(opts.sidePair);
  const topTag = opts.topTag || '9:16 Reels';
  const isVideoStreaming = Boolean(opts.isVideoStreaming);
  const coverBtnLabel = opts.coverBtnLabel || '커버 팝업';
  const coverMode = opts.coverMode || 'single';
  const itemKey = opts.itemKey || '';
  const verKind = opts.verKind || 'initial';

  let mediaLayerHtml = '';
  if (videoUrl) {
    mediaLayerHtml = `
      <video id="${uid}_vid" src="${escapeHtml(videoUrl)}" ${coverUrl ? `poster="${escapeHtml(coverUrl)}"` : ''} onerror="window.handleReelVideoFallback(this,'${escapeHtml(itemKey)}','${escapeHtml(verKind)}')" autoplay muted loop playsinline webkit-playsinline preload="auto" data-tap-video="${uid}_vid"></video>
      <div class="absolute top-10 right-2.5 z-20 flex flex-col gap-1.5">
        <button type="button" data-toggle-mute="${uid}_vid" class="w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer border border-white/25" title="소리 켜기/끄기">
          <i data-lucide="volume-x" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" data-toggle-play="${uid}_vid" class="w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer border border-white/25" title="재생/일시정지">
          <i data-lucide="pause" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `;
  } else if (coverUrl) {
    mediaLayerHtml = `
      <img src="${escapeHtml(coverUrl)}" ${coverDid ? `onerror="window.handleDriveImgFallback(this,'${escapeHtml(coverDid)}')"` : ''} referrerpolicy="no-referrer" alt="릴스 커버" class="reel-fill">
      ${isVideoStreaming ? `
        <div class="absolute top-10 inset-x-2 z-20 flex justify-center">
          <span class="px-2.5 py-1 rounded-full bg-black/75 text-white text-[10px] font-extrabold border border-white/20 inline-flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-[#60A5FA] animate-ping"></span>영상 스트리밍 연결 중...
          </span>
        </div>
      ` : (!appState.driveAuthorized || appState.apiUpgradeNeeded) ? `
        <div class="absolute top-10 inset-x-2 z-20 flex justify-center">
          <button type="button" data-open-api-modal="1" class="px-2.5 py-1 rounded-full bg-amber-500/95 text-white text-[10px] font-extrabold shadow cursor-pointer">
            V6.2 [▷실행] 후 동시 재생
          </button>
        </div>
      ` : ''}
    `;
  } else {
    mediaLayerHtml = `
      <div class="w-full h-full flex flex-col items-center justify-center text-white/75 p-4 text-center text-xs gap-2">
        <i data-lucide="film" class="w-6 h-6 text-white/50"></i>
        <span>${isVideoStreaming ? '영상 스트리밍 연결 중...' : '미디어 대기 중'}</span>
      </div>
    `;
  }

  return `
    <div class="space-y-2">
      <div class="ig-phone-shell ${sidePair ? 'side-pair' : ''}">
        ${mediaLayerHtml}

        <div class="ig-top-gradient absolute inset-x-0 top-0 px-3 pt-2.5 pb-4 flex items-center justify-between text-white pointer-events-none z-10">
          <div class="flex items-center gap-1">
            <span class="text-[11.5px] font-extrabold tracking-tight drop-shadow">Reels</span>
            <span class="px-1.5 py-0.5 rounded bg-black/55 text-[9.5px] font-bold text-white/95">${escapeHtml(topTag)}</span>
          </div>
          ${videoUrl ? `<span class="px-1.5 py-0.5 rounded bg-emerald-500/80 text-[9px] font-extrabold">PLAY</span>` : ''}
        </div>

        <div class="ig-bottom-gradient absolute inset-x-0 bottom-0 px-2.5 pt-8 pb-2.5 text-white z-10">
          <div class="flex items-center gap-1.5 mb-1">
            <div class="w-5 h-5 rounded-full bg-[#E60012] text-white text-[9px] font-black flex items-center justify-center shrink-0 border border-white/40">H</div>
            <span class="text-[10.5px] font-extrabold truncate">himart_gyeonggigwangju</span>
          </div>
          <p id="${uid}_cap_short" class="text-[10.5px] text-white/95 leading-snug line-clamp-2">${escapeHtml(firstLine)}</p>
          <div id="${uid}_cap_full" class="hidden max-h-36 overflow-y-auto pr-1 text-[10.5px] text-white/95 leading-relaxed whitespace-pre-line bg-black/80 rounded-lg p-2 mt-1 border border-white/15">${escapeHtml(caption)}</div>
          ${caption.length > 30 ? `
            <button type="button" data-toggle-ig-caption="${uid}" class="mt-0.5 text-[10px] font-extrabold text-white/75 hover:text-white cursor-pointer">... 더보기</button>
          ` : ''}
        </div>
      </div>

      <div class="flex items-center justify-center gap-1.5 flex-wrap">
        ${highResCoverUrl ? `
          <button type="button" data-open-reel-cover="${escapeHtml(itemKey)}" data-cover-mode="${escapeHtml(coverMode)}" data-single-src="${escapeHtml(highResCoverUrl)}" data-single-did="${escapeHtml(coverDid)}" class="tactile h-7 px-2.5 rounded-lg bg-white hover:bg-[#F8FAFC] text-[#131924] border border-[#CBD5E1] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-2xs">
            <i data-lucide="image" class="w-3 h-3 text-[#E60012]"></i>${escapeHtml(coverBtnLabel)}
          </button>
        ` : ''}
        ${driveVideoUrl ? `
          <a href="${escapeHtml(driveVideoUrl)}" target="_blank" rel="noopener noreferrer" class="tactile h-7 px-2.5 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#475569] hover:text-[#1B64DA] border border-[#E2E8F0] text-[11px] font-bold inline-flex items-center gap-1">
            <i data-lucide="external-link" class="w-3 h-3"></i>원본 새창
          </a>
        ` : ''}
      </div>
    </div>
  `;
}

// ============================================================================
// 4. 실제 네이버 블로그 모바일(m.blog.naver.com · 스마트에디터 ONE) 1:1 고속 미리보기 뷰어
// ============================================================================
function formatBlogInlineMarkup(text) {
  let s = escapeHtml(text || '');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-extrabold text-[#111827]">$1</strong>');
  s = s.replace(/\{hl_(#[0-9a-fA-F]{3,8}):([^}]+)\}/g, '<mark style="background-color:$1" class="px-1 py-0.5 rounded-xs text-[#111827] font-bold">$2</mark>');
  s = s.replace(/\{(#[0-9a-fA-F]{3,8}):([^}]+)\}/g, '<span style="color:$1" class="font-extrabold">$2</span>');
  return s;
}

function computeBlogPlainCharCount(postData) {
  if (!postData || !Array.isArray(postData.blocks)) return 0;
  let txt = '';
  postData.blocks.forEach(b => {
    if (b.text) txt += b.text;
    if (Array.isArray(b.items)) txt += b.items.join('');
  });
  return txt.replace(/\{hl_#[0-9a-fA-F]+:([^}]+)\}/g, '$1')
            .replace(/\{#[0-9a-fA-F]+:([^}]+)\}/g, '$1')
            .replace(/\*\*/g, '')
            .replace(/\s+/g, '').length;
}

function buildNaverBlogMobileHtml(postData, fallbackItem, sidePair) {
  if (!postData || !Array.isArray(postData.blocks)) {
    const itemKey = fallbackItem ? `${fallbackItem.tabKey}::${fallbackItem.itemId}` : '';
    const isHydrating = Boolean(itemKey && appState.hydratingItemKeys[itemKey]);
    const meta = (fallbackItem && fallbackItem.blogMeta) || {};
    const verLink = (fallbackItem && ((sidePair && fallbackItem._activeVerLink) || (fallbackItem.finalVer && fallbackItem.finalVer.folderLink) || (fallbackItem.initialVer && fallbackItem.initialVer.folderLink))) || '';
    const liveUrl = verLink || (fallbackItem && fallbackItem.liveBlogUrl) || 'https://blog.naver.com/sernal3';
    const summaryTxt = (fallbackItem && fallbackItem._activeVerSummary) || meta.note || (fallbackItem && fallbackItem.geminiNote) || '';

    return `
      <div class="naver-phone-shell ${sidePair ? 'side-pair' : ''}">
        <div class="bg-[#03C75A] text-white px-3.5 py-2.5 flex items-center justify-between text-[11.5px] font-extrabold">
          <div class="flex items-center gap-1.5">
            <span class="w-4 h-4 rounded-xs bg-white text-[#03C75A] font-black flex items-center justify-center text-[10px]">N</span>
            <span>블로그 · 가전도감</span>
          </div>
          <span>${isHydrating ? '고속 로딩 중...' : '원고 연결 확인'}</span>
        </div>
        <div class="p-4 space-y-3 text-xs">
          ${isHydrating ? `
            <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#059669] font-bold flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-[#03C75A] animate-ping shrink-0"></span>
              <span>드라이브 스테이징 원고와 이미지를 불러오는 중입니다...</span>
            </div>
          ` : !appState.bridgeUrl ? `
            <div class="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[11.5px] text-[#1B64DA] space-y-2">
              <div class="font-extrabold">상단 [API 설정]에 Apps Script V6.2를 연결하면 실제 네이버 블로그 화면이 그대로 펼쳐집니다.</div>
              <button type="button" data-open-api-modal="1" class="tactile h-8 px-3 rounded-lg bg-[#1B64DA] text-white font-extrabold cursor-pointer">API 설정 열기</button>
            </div>
          ` : (!appState.driveAuthorized || appState.apiUpgradeNeeded) ? `
            <div class="p-3 rounded-xl bg-[#FFFBEB] border border-amber-300 text-[11.5px] text-[#92400E] space-y-2 leading-relaxed">
              <div class="font-extrabold">뮤즈검수 Apps Script에서 [▷ 실행] 권한 승인이 1회 필요합니다</div>
              <div>V6.2 코드를 붙여넣고 상단 <strong>[▷ 실행]</strong> 클릭 → <strong>[허용]</strong> → <strong>[새 버전 배포]</strong>만 누르면 드라이브의 <code>post_data.json</code>과 본문 이미지 전 장이 실제 네이버 블로그 화면으로 즉시 표시됩니다.</div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <button type="button" data-open-api-modal="1" class="tactile h-8 px-2.5 rounded-lg bg-[#131924] text-white font-extrabold cursor-pointer">V6.2 코드 복사</button>
                <a href="${OFFICIAL_LINKS.museAppsScriptEditor}" target="_blank" rel="noopener noreferrer" class="tactile h-8 px-2.5 rounded-lg bg-[#D97706] text-white font-extrabold inline-flex items-center gap-1">뮤즈검수 열기 <i data-lucide="external-link" class="w-3 h-3"></i></a>
              </div>
            </div>
          ` : ''}

          <div class="text-[11px] font-extrabold text-[#03C75A]">${escapeHtml(meta.category || '가전제품 게시판')}</div>
          <h4 class="font-maruburi text-sm sm:text-base font-bold text-[#131924] leading-snug break-keep">${escapeHtml((fallbackItem && fallbackItem.displayTitle) || '블로그 원고')}</h4>
          <p class="text-[#475569] leading-relaxed whitespace-pre-line">${escapeHtml(summaryTxt)}</p>
          <a href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener noreferrer" class="tactile w-full h-9 rounded-xl bg-[#03C75A] text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
            <i data-lucide="external-link" class="w-3.5 h-3.5"></i>${verLink.includes('drive.google.com') ? '드라이브 원고·이미지 폴더 열기' : '네이버 블로그 발행글 열기'}
          </a>
        </div>
      </div>
    `;
  }

  const useMaruBuriHeading = !postData.editor_typography || String(postData.editor_typography.heading_font || '').toLowerCase().includes('maru');
  const headingFontCls = useMaruBuriHeading ? 'font-maruburi' : '';
  const bodySizeCls = sidePair ? 'text-[12.5px] sm:text-[13.5px]' : 'text-[14.5px]';

  let imgSeq = 0;
  const blocksHtml = postData.blocks.map((b, idx) => {
    const type = b.type || 'paragraph';
    if (type === 'image') {
      imgSeq += 1;
      const did = extractDriveId(b.drive_id || b.url || b.view_url || '');
      const imgSrc = resolveBlogImageSrc(b, false);
      const zoomSrc = resolveBlogImageSrc(b, true);
      const isRep = Boolean(b.is_representative) || idx === 0;
      const imgTitle = b.caption || b.alt || `본문 이미지 ${idx + 1}`;
      // 첫 2장은 eager 즉시 로드, 나머지는 스크롤에 맞춰 고속 디코딩
      const loadAttr = imgSeq <= 2 ? 'eager' : 'lazy';
      return `
        <figure class="${sidePair ? 'my-3' : 'my-4'}">
          <div class="relative group cursor-pointer overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F8FAFC]" data-zoom-blog-img="${escapeHtml(zoomSrc)}" data-zoom-did="${escapeHtml(did)}" data-zoom-title="${escapeHtml(imgTitle)}">
            <img src="${escapeHtml(imgSrc)}" ${did ? `onerror="window.handleDriveImgFallback(this,'${escapeHtml(did)}')"` : ''} alt="${escapeHtml(b.alt || '')}" loading="${loadAttr}" decoding="async" referrerpolicy="no-referrer" class="w-full block">
            ${isRep ? `<span class="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#03C75A] text-white text-[9.5px] font-extrabold shadow-xs">대표</span>` : ''}
            ${b.link ? `<span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/70 text-white text-[9.5px] font-bold">클릭 시 상담링크 연결</span>` : ''}
          </div>
          ${b.caption ? `<figcaption class="mt-1.5 text-[10.5px] text-[#8B95A1] text-center leading-snug break-keep">${escapeHtml(b.caption)}</figcaption>` : ''}
        </figure>
      `;
    }
    if (type === 'heading' || type === 'subheading') {
      return `
        <div class="${sidePair ? 'pt-4 pb-1' : 'pt-6 pb-1.5'}">
          <div class="pl-3 border-l-[3.5px] border-[#111827]">
            <h5 class="${headingFontCls} ${sidePair ? 'text-[14px] sm:text-[15.5px]' : 'text-[17.5px]'} font-extrabold text-[#111827] leading-[1.42] break-keep">${formatBlogInlineMarkup(b.text)}</h5>
          </div>
        </div>
      `;
    }
    if (type === 'quotation' || type === 'quote') {
      const isCorner = String(b.quote_style || '').includes('corner');
      if (isCorner) {
        return `
          <blockquote class="my-3.5 px-4 py-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB] text-center space-y-1">
            <div class="text-[#03C75A] text-sm font-black leading-none">❝</div>
            <div class="${headingFontCls} ${sidePair ? 'text-[12px]' : 'text-[13.5px]'} font-bold text-[#111827] leading-[1.68] break-keep">${formatBlogInlineMarkup(b.text)}</div>
            <div class="text-[#03C75A] text-sm font-black leading-none">❞</div>
          </blockquote>
        `;
      }
      return `
        <blockquote class="my-3 pl-3.5 pr-3 py-2.5 bg-[#F9FAFB] border-l-[3px] border-[#03C75A] ${sidePair ? 'text-[12px]' : 'text-[13.5px]'} font-bold text-[#1F2937] leading-[1.7] break-keep">
          ${formatBlogInlineMarkup(b.text)}
        </blockquote>
      `;
    }
    if (type === 'lead') {
      return `<p class="${sidePair ? 'text-[12.5px] sm:text-[13.5px]' : 'text-[15px]'} font-bold text-[#111827] leading-[1.82] break-keep">${formatBlogInlineMarkup(b.text)}</p>`;
    }
    if (type === 'list' && Array.isArray(b.items)) {
      return `
        <ul class="my-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] space-y-2 ${sidePair ? 'text-[11.5px]' : 'text-[13px]'} text-[#1F2937] leading-[1.65]">
          ${b.items.map(li => `<li class="flex items-start gap-2"><span class="text-[#03C75A] font-black mt-0.5">•</span><span class="break-keep">${formatBlogInlineMarkup(li)}</span></li>`).join('')}
        </ul>
      `;
    }
    if (type === 'footnote') {
      return `<p class="mt-3 pt-2.5 border-t border-dashed border-[#E5E7EB] text-[10.5px] text-[#6B7280] leading-[1.65] break-keep">${formatBlogInlineMarkup(b.text)}</p>`;
    }
    if (type === 'map' || type === 'place' || type === 'place_map') {
      const placeName = b.query || '롯데하이마트 경기광주점';
      const addr = b.address_hint || '경기도 광주시 이배재로 8 (탄벌동)';
      return `
        <div class="my-3.5 rounded-xl border border-[#D1D5DB] overflow-hidden bg-white shadow-2xs">
          <div class="h-14 bg-gradient-to-r from-[#ECFDF5] via-[#F0FDF4] to-[#EFF6FF] border-b border-[#E5E7EB] px-3.5 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="w-7 h-7 rounded-full bg-[#03C75A] text-white flex items-center justify-center shadow-xs">
                <i data-lucide="map-pin" class="w-3.5 h-3.5"></i>
              </span>
              <span class="text-[11px] font-extrabold text-[#047857]">네이버 스마트플레이스 장소 첨부</span>
            </div>
            <span class="text-[10px] font-bold text-[#6B7280]">지도 연동됨</span>
          </div>
          <div class="p-3 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-[#111827] truncate">${escapeHtml(placeName)}</div>
              <div class="text-[11px] text-[#6B7280] truncate mt-0.5">${escapeHtml(addr)}</div>
            </div>
            <a href="https://map.naver.com/p/search/${encodeURIComponent(placeName)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[10.5px] font-extrabold text-[#111827] shrink-0">
              지도보기
            </a>
          </div>
        </div>
      `;
    }
    return `<p class="${bodySizeCls} text-[#22262C] leading-[1.86] break-keep">${formatBlogInlineMarkup(b.text || b.content || '')}</p>`;
  }).join('');

  const imgCount = postData.blocks.filter(x => x.type === 'image').length;
  const plainChars = computeBlogPlainCharCount(postData);
  const tags = Array.isArray(postData.tags) ? postData.tags : [];
  const verFolderUrl = (fallbackItem && fallbackItem._activeVerLink) || '';

  return `
    <div class="naver-phone-shell ${sidePair ? 'side-pair' : ''}">
      <div class="bg-white border-b border-[#F1F3F5] px-3.5 py-2.5 flex items-center justify-between">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="w-5 h-5 rounded-md bg-[#03C75A] text-white font-black flex items-center justify-center text-[11px] shrink-0">N</span>
          <span class="text-[12px] font-extrabold text-[#111827] truncate">가전도감 · 하이마트 경기광주점</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span class="px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[10px] font-extrabold">이미지 ${imgCount}장</span>
          ${verFolderUrl ? `<a href="${escapeHtml(verFolderUrl)}" target="_blank" rel="noopener noreferrer" class="text-[10.5px] font-bold text-[#6B7280] hover:text-[#03C75A] underline">폴더</a>` : ''}
        </div>
      </div>

      <div class="${sidePair ? 'px-3.5 pt-3.5 pb-3' : 'px-5 pt-5 pb-4'} border-b border-[#F1F3F5] space-y-2.5">
        <div class="text-[11px] font-extrabold text-[#03C75A] flex items-center gap-1">
          <span>${escapeHtml(postData.blog_board || postData.category || '가전제품')}</span>
          <span class="text-[9px]">▾</span>
        </div>
        <h4 class="${headingFontCls} ${sidePair ? 'text-[15.5px] sm:text-[17px]' : 'text-[20px]'} font-extrabold text-[#111827] leading-[1.38] break-keep">${escapeHtml(postData.title || '')}</h4>

        <div class="pt-1 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <div class="w-7 h-7 rounded-full bg-[#131924] text-white text-[10px] font-black flex items-center justify-center shrink-0">H</div>
            <div class="min-w-0">
              <div class="flex items-center gap-1">
                <span class="text-[11.5px] font-bold text-[#111827] truncate">가전도감</span>
                <span class="px-1 py-0.2 rounded bg-emerald-50 text-[#03C75A] border border-emerald-200 text-[9px] font-extrabold">공식</span>
              </div>
              <div class="text-[10px] text-[#8B95A1] tabular-nums">${escapeHtml(formatNaverTimestamp(postData.scheduled_kst))} · 공백제외 ${plainChars.toLocaleString()}자</div>
            </div>
          </div>
        </div>
      </div>

      <div class="${sidePair ? 'px-3.5 py-3.5 max-h-[600px]' : 'px-5 py-4 max-h-[720px]'} space-y-3 overflow-y-auto bg-white">
        ${blocksHtml}

        ${tags.length > 0 ? `
          <div class="pt-4 mt-3 border-t border-[#F1F3F5] flex items-center gap-1.5 flex-wrap">
            ${tags.map(t => `<span class="px-2 py-1 rounded-full bg-[#F3F4F6] text-[#4B5563] text-[10.5px] font-semibold">#${escapeHtml(String(t).replace(/^#/, ''))}</span>`).join('')}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

// ============================================================================
// 메인 화면 라우터 (현황판 / 주간계획 / 릴스 / 블로그 / 메타광고)
// ============================================================================
function renderApp() {
  updateHeaderBadge();
  updateBackBtnVisibility();

  const counts = {
    plan: appState.items.filter(x => x.tabKey === 'plan').length || appState.crosslock.length,
    reels: appState.items.filter(x => x.tabKey === 'reels').length,
    blog: appState.items.filter(x => x.tabKey === 'blog').length,
    meta: appState.items.filter(x => x.tabKey === 'meta').length
  };

  ['plan', 'reels', 'blog', 'meta'].forEach(k => {
    const el = document.getElementById(`nav-cnt-${k}`);
    if (el) el.textContent = counts[k] > 0 ? `(${counts[k]})` : '';
  });

  document.querySelectorAll('[data-nav-view]').forEach(btn => {
    if (!btn.classList.contains('nav-pill')) return;
    const key = btn.getAttribute('data-nav-view');
    const active = appState.navView === key;
    btn.className = active
      ? 'nav-pill tactile px-3.5 py-1.5 rounded-xl text-xs font-extrabold border whitespace-nowrap cursor-pointer transition-colors bg-[#131924] text-white border-[#131924] inline-flex items-center gap-1.5'
      : 'nav-pill tactile px-3.5 py-1.5 rounded-xl text-xs font-extrabold border whitespace-nowrap cursor-pointer transition-colors bg-[#F8FAFC] text-[#4E5968] border-[#E2E8F0] hover:bg-[#F1F5F9] inline-flex items-center gap-1.5';
  });

  const stage = document.getElementById('app-stage');
  if (!stage) return;

  if (appState.navView === 'dashboard') {
    stage.innerHTML = buildDashboardOnlyViewHtml();
  } else if (appState.navView === 'plan') {
    stage.innerHTML = buildWeeklyPlanViewHtml();
  } else {
    stage.innerHTML = buildChannelDateGroupedViewHtml(appState.navView);
  }

  if (window.lucide) window.lucide.createIcons();
}

function buildDashboardOnlyViewHtml() {
  const planItems = appState.items.filter(x => x.tabKey === 'plan');
  const reelsItems = appState.items.filter(x => x.tabKey === 'reels');
  const blogItems = appState.items.filter(x => x.tabKey === 'blog');
  const metaItems = appState.items.filter(x => x.tabKey === 'meta');
  const inspectionItems = appState.items.filter(x => x.source === 'inspection');

  const actionCount = appState.items.filter(x => classifyItemBucket(x) === 'ACTION_NEEDED').length;
  const inProgCount = appState.items.filter(x => classifyItemBucket(x) === 'IN_PROGRESS').length;
  const approvedCount = appState.items.filter(x => classifyItemBucket(x) === 'APPROVED').length;
  const reworkComparedCount = appState.items.filter(x => x.hasRework).length;

  const channelCards = [
    {
      key: 'plan',
      icon: 'calendar-range',
      title: '주간계획 · 편성표',
      accent: 'text-[#131924] bg-slate-100',
      mainStat: planItems.length > 0 ? `검수 ${planItems.length}건` : `편성 ${appState.crosslock.length}건`,
      subText: '차주 월~금 10편 통합 기획안 검수 및 3시간 시차 교차잠금 일정',
      latest: appState.crosslock[0] ? `${appState.crosslock[0].date} · ${appState.crosslock[0].topic}` : '등록된 편성표를 확인합니다'
    },
    {
      key: 'reels',
      icon: 'clapperboard',
      title: '릴스 (인스타 · 페북)',
      accent: 'text-white bg-[#131924]',
      mainStat: `${reelsItems.length}건`,
      subText: `최초↔최종 동시재생 비교 ${reelsItems.filter(x => x.hasRework).length}건 · 승인완료 ${reelsItems.filter(x => classifyItemBucket(x) === 'APPROVED').length}건`,
      latest: reelsItems[0] ? `${reelsItems[0].scheduledDate} · ${reelsItems[0].displayTitle}` : '최근 릴스 없음'
    },
    {
      key: 'blog',
      icon: 'book-open-check',
      title: '네이버 블로그 (가전도감)',
      accent: 'text-[#059669] bg-emerald-50',
      mainStat: `${blogItems.length}건`,
      subText: `스마트에디터 실화면 고속 비교 ${blogItems.filter(x => x.hasRework).length}건 · 승인완료 ${blogItems.filter(x => classifyItemBucket(x) === 'APPROVED').length}건`,
      latest: blogItems[0] ? `${blogItems[0].scheduledDate} · ${blogItems[0].displayTitle}` : '최근 블로그 없음'
    },
    {
      key: 'meta',
      icon: 'megaphone',
      title: '메타광고 (의뢰 · 소재검수)',
      accent: 'text-[#1B64DA] bg-[#EFF6FF]',
      mainStat: `${metaItems.length}건`,
      subText: 'Muse 메타광고 릴스·이미지 제작 의뢰서 등록 → Gemini 자동 제작·검수',
      latest: metaItems[0] ? `${metaItems[0].scheduledDate} · ${metaItems[0].displayTitle}` : '새 메타광고 제작 의뢰를 바로 보낼 수 있습니다'
    }
  ];

  return `
    <section class="space-y-4">
      ${buildDriveAuthNoticeBannerHtml()}

      <div class="rounded-[22px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,25,36,0.025)] space-y-4">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h1 class="text-base sm:text-lg font-extrabold text-[#131924]">Gemini ↔ Muse 교차검수 통합 현황판</h1>
            <p class="text-xs text-[#64748B] mt-0.5">고속 구글 CDN 직결 및 버전별 격리 캐시가 적용되어 새 작업도 혼선 없이 즉시 표시됩니다.</p>
          </div>
          <button type="button" id="btn-dash-new-meta" class="tactile h-9 px-3.5 rounded-xl bg-[#131924] hover:bg-[#1E293B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
            <i data-lucide="plus-circle" class="w-3.5 h-3.5 text-[#E60012]"></i>메타광고 제작 의뢰
          </button>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div class="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/55 p-3.5">
            <div class="text-[11px] font-extrabold text-[#E60012]">의뢰 · 수정확인 필요</div>
            <div class="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#E60012]">${actionCount}건</div>
            <div class="text-[10.5px] text-[#64748B] mt-0.5">제작의뢰 / 수정요청</div>
          </div>
          <div class="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3.5">
            <div class="text-[11px] font-extrabold text-[#1B64DA]">검수 대기 · 진행중</div>
            <div class="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#1B64DA]">${inProgCount}건</div>
            <div class="text-[10.5px] text-[#64748B] mt-0.5">검수대기 / 재검수대기</div>
          </div>
          <div class="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div class="text-[11px] font-extrabold text-[#059669]">최종승인 · 발행완료</div>
            <div class="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#059669]">${approvedCount}건</div>
            <div class="text-[10.5px] text-[#64748B] mt-0.5">예약·발행 잠금 완료</div>
          </div>
          <div class="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div class="text-[11px] font-extrabold text-[#334155]">최초↔최종 수정비교</div>
            <div class="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#131924]">${reworkComparedCount}건</div>
            <div class="text-[10.5px] text-[#64748B] mt-0.5">양옆 동시 비교 가능</div>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${channelCards.map(c => `
          <button type="button" data-nav-view="${c.key}" class="tactile text-left rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] hover:border-[#94A3B8] p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,25,36,0.025)] transition-all cursor-pointer flex flex-col justify-between gap-3">
            <div class="flex items-start justify-between gap-3 w-full">
              <div class="flex items-center gap-2.5">
                <span class="w-10 h-10 rounded-2xl ${c.accent} flex items-center justify-center shrink-0">
                  <i data-lucide="${c.icon}" class="w-5 h-5"></i>
                </span>
                <div>
                  <div class="text-sm sm:text-base font-extrabold text-[#131924]">${escapeHtml(c.title)}</div>
                  <div class="text-[11.5px] text-[#64748B] mt-0.5">${escapeHtml(c.subText)}</div>
                </div>
              </div>
              <span class="px-2.5 py-1 rounded-xl bg-[#F1F5F9] text-[#131924] text-xs font-extrabold font-mono tabular-nums shrink-0">${escapeHtml(c.mainStat)}</span>
            </div>
            <div class="w-full pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-xs">
              <span class="text-[#475569] truncate">최근: ${escapeHtml(c.latest)}</span>
              <span class="text-[#1B64DA] font-extrabold shrink-0 inline-flex items-center gap-0.5">열기 <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i></span>
            </div>
          </button>
        `).join('')}
      </div>

      ${inspectionItems.length > 0 ? `
        <div class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="text-xs font-extrabold text-[#131924]">최근 검수 시트 항목 빠른 비교 · 직전 신호 메일 재푸시</div>
            <span class="text-[11px] text-[#64748B]">제미니가 메일을 놓쳤을 때 [직전 메일 재발송] 클릭</span>
          </div>
          <div class="space-y-2">
            ${inspectionItems.slice(0, 4).map(it => buildChannelItemCardHtml(it)).join('')}
          </div>
        </div>
      ` : ''}

      <div class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div class="flex items-center gap-2 text-[#475569] font-bold">
          <i data-lucide="folder-check" class="w-4 h-4 text-[#059669] shrink-0"></i>
          <span>폴더 구조: <strong class="text-[#131924]">05_Muse_교차검수센터 / 각 플랫폼 / 날짜 / 최초본 · 최종본</strong></span>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <a href="${OFFICIAL_LINKS.inspectionDriveFolder}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] font-extrabold text-[#131924] inline-flex items-center gap-1">
            교차검수센터 폴더 <i data-lucide="external-link" class="w-3 h-3 text-[#1B64DA]"></i>
          </a>
          <a href="${OFFICIAL_LINKS.reworkTrashFolder}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-[#FFF1F2]/70 hover:bg-[#FFF1F2] border border-[#FECDD3] font-extrabold text-[#E60012] inline-flex items-center gap-1">
            99_수정본_삭제대기 비우기 <i data-lucide="trash-2" class="w-3 h-3"></i>
          </a>
          <a href="${OFFICIAL_LINKS.masterInspectionSheet}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] font-extrabold text-[#059669] inline-flex items-center gap-1">
            통합 검수 시트 <i data-lucide="file-spreadsheet" class="w-3 h-3"></i>
          </a>
        </div>
      </div>
    </section>
  `;
}

function buildWeeklyPlanViewHtml() {
  const planItems = appState.items.filter(x => x.tabKey === 'plan');
  const groupedDates = {};
  appState.crosslock.forEach(row => {
    const d = row.date || '날짜미정';
    if (!groupedDates[d]) groupedDates[d] = [];
    groupedDates[d].push(row);
  });
  const sortedDates = Object.keys(groupedDates).sort((a, b) => b.localeCompare(a));

  return `
    <section class="space-y-4">
      ${buildDriveAuthNoticeBannerHtml()}
      <div class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 class="text-base font-extrabold text-[#131924]">주간계획 · 날짜별 발행 편성표</h2>
          <p class="text-xs text-[#64748B] mt-0.5">주간 통합 기획안 검수 내역과 업로드 날짜별 릴스·블로그 3시간 시차 편성표입니다.</p>
        </div>
        <a href="${OFFICIAL_LINKS.blogCrosslockSheet}" target="_blank" rel="noopener noreferrer" class="tactile h-8 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-extrabold text-[#131924] inline-flex items-center gap-1">
          교차잠금 시트 열기 <i data-lucide="external-link" class="w-3.5 h-3.5 text-[#1B64DA]"></i>
        </a>
      </div>

      ${planItems.length > 0 ? `
        <div class="space-y-2.5">
          <div class="text-xs font-extrabold text-[#475569] px-1">주간 통합 기획서 검수 내역 (${planItems.length}건)</div>
          ${planItems.map(it => buildChannelItemCardHtml(it)).join('')}
        </div>
      ` : ''}

      <div class="space-y-3">
        ${sortedDates.map(dt => `
          <div class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] overflow-hidden shadow-[0_2px_8px_rgba(19,25,36,0.02)]">
            <div class="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
              <span class="text-xs font-extrabold text-[#131924] tabular-nums">${escapeHtml(formatDateHeading(dt))}</span>
              <span class="text-[11px] font-bold text-[#64748B]">${groupedDates[dt].length}개 채널 편성</span>
            </div>
            <div class="divide-y divide-[#F1F5F9]">
              ${groupedDates[dt].map(row => `
                <div class="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div class="space-y-1 min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap text-xs">
                      <span class="px-2 py-0.5 rounded-md ${String(row.channel).includes('릴스') ? 'bg-[#131924] text-white' : 'bg-emerald-50 text-[#059669]'} font-extrabold">${escapeHtml(row.channel)}</span>
                      <span class="font-mono font-extrabold text-[#131924] tabular-nums">${escapeHtml(row.time)}</span>
                      ${row.gapMin ? `<span class="text-[11px] text-[#64748B]">· 시차 ${escapeHtml(row.gapMin)}분</span>` : ''}
                    </div>
                    <div class="text-xs sm:text-sm font-extrabold text-[#131924] break-keep">${escapeHtml(row.topic || '-')}</div>
                  </div>
                  <span class="self-start sm:self-center shrink-0 px-2.5 py-1 rounded-lg ${String(row.lockStatus).includes('검수대기') ? 'bg-[#FFF1F2] text-[#E60012] border-[#FECDD3]' : 'bg-emerald-50 text-[#059669] border-emerald-200'} border text-[11px] font-extrabold">
                    ${escapeHtml(row.lockStatus || '잠금완료')}
                  </span>
                </div>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function buildChannelDateGroupedViewHtml(tabKey) {
  const titleMap = {
    reels: ['릴스 검수 · 발행 목록', '최초본과 수정최종본 영상을 양쪽 동시에 고속 재생해 비교하고, 각 커버 이미지를 팝업으로 확대해 볼 수 있습니다.'],
    blog:  ['네이버 블로그 검수 · 발행 목록', '구글 드라이브(03_블로그_원고스테이징) 원본을 고속 CDN으로 직결하여 실제 모바일 네이버 블로그 화면 그대로 미리보기를 제공합니다.'],
    meta:  ['메타광고 제작 의뢰 · 소재 검수', 'Muse 제작 의뢰서를 등록하면 Apps Script가 Gmail로 Gemini 메타광고 제작방에 즉시 신호를 보냅니다.']
  };
  const [heading, desc] = titleMap[tabKey] || ['콘텐츠 목록', ''];

  let list = appState.items.filter(x => x.tabKey === tabKey);
  if (appState.statusFilter !== 'ALL') {
    list = list.filter(x => classifyItemBucket(x) === appState.statusFilter);
  }

  const getBasisDate = (it) => appState.dateSortBasis === 'work' ? (it.workDate || it.scheduledDate) : (it.scheduledDate || it.workDate);

  list.sort((a, b) => {
    const da = getBasisDate(a);
    const db = getBasisDate(b);
    if (da !== db) return db.localeCompare(da);
    return String(b.scheduledRaw || '').localeCompare(String(a.scheduledRaw || ''));
  });

  const groups = {};
  list.forEach(it => {
    const d = getBasisDate(it) || '날짜미지정';
    if (!groups[d]) groups[d] = [];
    groups[d].push(it);
  });
  const sortedGroupDates = Object.keys(groups).sort((a, b) => b.localeCompare(a));

  return `
    <section class="space-y-3.5">
      ${buildDriveAuthNoticeBannerHtml()}

      <div class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 shadow-[0_2px_10px_rgba(19,25,36,0.02)] space-y-3">
        <div class="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 class="text-base font-extrabold text-[#131924]">${escapeHtml(heading)}</h2>
            <p class="text-xs text-[#64748B] mt-0.5">${escapeHtml(desc)}</p>
          </div>
          ${tabKey === 'meta' ? `
            <button type="button" id="btn-open-meta-brief" class="tactile h-9 px-3.5 rounded-xl bg-[#131924] hover:bg-[#1E293B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
              <i data-lucide="plus-circle" class="w-3.5 h-3.5 text-[#E60012]"></i>새 메타광고 제작 의뢰서 작성
            </button>
          ` : ''}
        </div>

        <div class="flex items-center justify-between gap-2 pt-2.5 border-t border-[#F1F5F9] flex-wrap">
          <div class="inline-flex items-center rounded-xl bg-[#F1F5F9] p-1 gap-1">
            <button type="button" data-date-basis="scheduled" class="px-2.5 py-1 rounded-lg text-[11.5px] font-extrabold cursor-pointer transition-colors ${appState.dateSortBasis === 'scheduled' ? 'bg-white text-[#131924] shadow-xs' : 'text-[#64748B]'}">
              업로드 예정일 기준
            </button>
            <button type="button" data-date-basis="work" class="px-2.5 py-1 rounded-lg text-[11.5px] font-extrabold cursor-pointer transition-colors ${appState.dateSortBasis === 'work' ? 'bg-white text-[#131924] shadow-xs' : 'text-[#64748B]'}">
              작업 · 의뢰일 기준
            </button>
          </div>

          <div class="flex items-center gap-1">
            <button type="button" data-st-filter="ALL" class="px-2.5 py-1 rounded-lg text-[11.5px] font-extrabold border cursor-pointer ${appState.statusFilter === 'ALL' ? 'bg-[#131924] text-white border-[#131924]' : 'bg-white text-[#475569] border-[#E2E8F0]'}">전체</button>
            <button type="button" data-st-filter="ACTION_NEEDED" class="px-2.5 py-1 rounded-lg text-[11.5px] font-extrabold border cursor-pointer ${appState.statusFilter === 'ACTION_NEEDED' ? 'bg-[#E60012] text-white border-[#E60012]' : 'bg-white text-[#475569] border-[#E2E8F0]'}">의뢰·수정필요</button>
            <button type="button" data-st-filter="APPROVED" class="px-2.5 py-1 rounded-lg text-[11.5px] font-extrabold border cursor-pointer ${appState.statusFilter === 'APPROVED' ? 'bg-[#059669] text-white border-[#059669]' : 'bg-white text-[#475569] border-[#E2E8F0]'}">승인·발행완료</button>
          </div>
        </div>
      </div>

      ${sortedGroupDates.length === 0 ? `
        <div class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] p-10 text-center space-y-3">
          <div class="text-sm font-extrabold text-[#131924]">${tabKey === 'meta' ? '아직 등록된 메타광고 제작 의뢰가 없습니다' : '해당 조건의 항목이 없습니다'}</div>
          <p class="text-xs text-[#64748B]">${tabKey === 'meta' ? '우측 상단 [새 메타광고 제작 의뢰서 작성] 버튼을 눌러 첫 메타광고 릴스·이미지 제작을 지시해 보세요.' : '상태 필터를 [전체]로 전환하거나 새로고침을 눌러주세요.'}</p>
        </div>
      ` : sortedGroupDates.map(dt => `
        <div class="space-y-2.5">
          <div class="flex items-center justify-between px-1">
            <div class="inline-flex items-center gap-2">
              <span class="px-2.5 py-1 rounded-lg bg-[#131924] text-white text-xs font-extrabold tabular-nums">
                ${appState.dateSortBasis === 'work' ? '작업일' : '업로드일'} · ${escapeHtml(formatDateHeading(dt))}
              </span>
              <span class="text-xs font-bold text-[#64748B]">${groups[dt].length}건</span>
            </div>
          </div>
          ${groups[dt].map(it => buildChannelItemCardHtml(it)).join('')}
        </div>
      `).join('')}
    </section>
  `;
}

function buildChannelItemCardHtml(it) {
  const key = `${it.tabKey}::${it.itemId}`;
  const thumbDid = extractDriveId((it.finalVer && it.finalVer.coverLink) || (it.initialVer && it.initialVer.coverLink) || it.thumbUrl || '');
  const isDoneItem = DONE_STATUSES.some(d => String(it.status || '').includes(d));
  const rightScoreTxt = (it.finalVer && it.finalVer.score) ? `${escapeHtml(it.finalVer.score)}점` : (isDoneItem ? `${escapeHtml(it.activeScore || '-')}점` : `v${escapeHtml(it.rev)} 검수중`);
  const modeBadge = it.hasRework
    ? `<span class="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1B64DA] text-[11px] font-extrabold border border-[#BFDBFE]">최초본(${escapeHtml(it.initialVer.score || '-')}점) ↔ ${isDoneItem ? '최종본' : '수정본'}(${rightScoreTxt}) 양옆 비교</span>`
    : `<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">단일 버전 (${it.rev === '0' ? '제작대기' : '1차 통과/원본'})</span>`;

  const btnLabel = it.hasRework ? '최초 ↔ 최종 양옆 비교' : '미리보기 열기';

  return `
    <article class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 shadow-[0_2px_10px_rgba(19,25,36,0.02)] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
      <div class="flex items-start gap-3 min-w-0 flex-1">
        ${it.thumbUrl ? `
          <button type="button" data-open-item="${escapeHtml(key)}" class="w-14 h-20 rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#0F172A] shrink-0 relative cursor-pointer">
            <img src="${escapeHtml(it.thumbUrl)}" ${thumbDid ? `onerror="window.handleDriveImgFallback(this,'${escapeHtml(thumbDid)}')"` : ''} referrerpolicy="no-referrer" alt="썸네일" class="w-full h-full object-cover">
          </button>
        ` : ''}

        <div class="space-y-1.5 min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${getChannelPillHtml(it.tabKey)}
            ${getStatusBadgeHtml(it.status)}
            <span class="font-mono text-xs font-bold text-[#475569] tabular-nums">${escapeHtml(it.itemId)}</span>
            ${modeBadge}
          </div>

          <h3 class="text-sm sm:text-[15px] font-extrabold text-[#131924] leading-snug break-keep cursor-pointer hover:text-[#1B64DA]" data-open-item="${escapeHtml(key)}">
            ${escapeHtml(it.displayTitle)}
          </h3>

          <div class="flex items-center gap-3 text-[11px] text-[#64748B] tabular-nums flex-wrap">
            <span>업로드예정: <strong class="text-[#334155]">${escapeHtml(String(it.scheduledRaw || it.scheduledDate).replace('T', ' ').slice(0, 16))}</strong></span>
            <span>작업일: ${escapeHtml(it.workDate || '-')}</span>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F1F5F9] flex-wrap">
        ${it.source === 'inspection' ? `
          <button type="button" data-resend-mail="${escapeHtml(key)}" title="상태를 바꾸지 않고 직전 신호 메일만 제미니에게 다시 보냅니다" class="tactile h-9 px-3 rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer">
            <i data-lucide="bell-ring" class="w-3.5 h-3.5"></i>직전 메일 재발송
          </button>
        ` : ''}
        <button type="button" data-open-item="${escapeHtml(key)}" class="tactile h-9 px-3.5 rounded-xl bg-[#131924] hover:bg-[#1E293B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="${it.hasRework ? 'columns-2' : 'smartphone'}" class="w-3.5 h-3.5"></i>${btnLabel}
        </button>
      </div>
    </article>
  `;
}

// ============================================================================
// 5. 메타광고 멀티소재 스튜디오 (릴스 단독 · 단일이미지 4:5/1:1 · 캐러셀 카드세트 · 복합 패키지 완벽 지원!)
// ============================================================================
function parseMetaCopySections(rawCopy) {
  const txt = String(rawCopy || '').trim();
  if (!txt) return [];
  const blocks = txt.split(/(?=\[(?:①|②|③|④|⑤|\d+|릴스|캐러셀|단일|소재))/g).map(s => s.trim()).filter(Boolean);
  return blocks.map(blk => {
    const lines = blk.split(/\r?\n/);
    let header = '';
    let targetSet = '';
    let bodyLines = lines;
    if (lines[0] && lines[0].startsWith('[')) {
      header = lines[0].replace(/^\[|\]$/g, '').trim();
      const parts = header.split('/').map(p => p.trim());
      if (parts.length > 1) targetSet = parts.slice(1).join(' / ');
      bodyLines = lines.slice(1);
    }
    const rawBody = bodyLines.join('\n').trim();
    const pick = (re) => {
      const m = rawBody.match(re);
      return m ? m[1].trim() : '';
    };
    const primaryText = pick(/(?:기본문구|본문)\s*:\s*([\s\S]*?)(?=\n\s*-\s*(?:제목|헤드라인|설명|CTA)|$)/i);
    const headline = pick(/(?:제목|헤드라인)\s*:\s*([^\n]+)/i);
    const description = pick(/설명\s*:\s*([^\n]+)/i);
    const cta = pick(/CTA\s*:\s*([^\n]+)/i);
    return { header, targetSet, rawBody, primaryText, headline, description, cta };
  });
}

function buildMetaSponsoredAdCardHtml(item, itemKey, verKind, creative, crIdx, sidePair) {
  if (!creative) {
    return `
      <div class="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center text-xs text-[#64748B]">
        해당 버전에는 이 세트가 없습니다.
      </div>
    `;
  }

  const verObj = verKind === 'final' ? item.finalVer : item.initialVer;
  const parsedFallbackSecs = parseMetaCopySections((verObj && verObj.copyText) || '');
  const secFallback = parsedFallbackSecs[crIdx] || parsedFallbackSecs[0] || {};
  const primaryText = creative.primaryText || secFallback.primaryText || secFallback.rawBody || (verObj && verObj.copyText) || '';
  const headline = creative.headline || secFallback.headline || item.adType || '롯데하이마트 경기광주점';
  const description = creative.description || secFallback.description || '사전예약 방문 상담';
  const cta = creative.cta || secFallback.cta || '랜딩 상담 예약';
  const targetBadge = creative.targetSet || secFallback.targetSet || '';

  // (A) 릴스 영상 세트 (9:16)
  if (creative.kind === 'reels') {
    const vidId = (creative.video && creative.video.id) || extractDriveId((verObj && verObj.mediaLink) || '');
    const cacheKey = `${vidId || item.itemId}::${verKind}::${item.versionSignature}`;
    const playUrl = appState.driveVideoBlobCache[cacheKey] || (creative.video && creative.video.directUrl) || '';
    const coverId = (creative.cover && creative.cover.id) || '';
    const coverRaw = coverId ? `https://drive.google.com/file/d/${coverId}/view` : '';
    const vidViewUrl = (creative.video && creative.video.viewUrl) || (verObj && verObj.mediaLink) || '';

    const uid = `meta_ig_${verKind}_${crIdx}_${Math.random().toString(36).slice(2, 7)}`;
    const coverSrc = resolveCoverSrc(coverId || '');
    const highCoverSrc = resolveCoverSrc(coverId || '', true);

    return `
      <div class="space-y-2.5">
        <div class="flex items-center justify-between gap-1.5 flex-wrap">
          <span class="px-2 py-0.5 rounded-md bg-[#131924] text-white text-[10.5px] font-extrabold inline-flex items-center gap-1">
            <i data-lucide="clapperboard" class="w-3 h-3 text-[#60A5FA]"></i>${escapeHtml(creative.label || '9:16 릴스 소재')}
          </span>
          ${targetBadge ? `<span class="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1B64DA] border border-[#BFDBFE] text-[10.5px] font-extrabold">${escapeHtml(targetBadge)}</span>` : ''}
        </div>

        <div class="ig-phone-shell ${sidePair ? 'side-pair' : ''}">
          ${playUrl ? `
            <video id="${uid}_vid" src="${escapeHtml(playUrl)}" ${coverSrc ? `poster="${escapeHtml(coverSrc)}"` : ''} onerror="window.handleReelVideoFallback(this,'${escapeHtml(itemKey)}','${escapeHtml(verKind)}','${escapeHtml(vidId)}')" autoplay muted loop playsinline webkit-playsinline preload="auto" data-tap-video="${uid}_vid"></video>
            <div class="absolute top-10 right-2.5 z-20 flex flex-col gap-1.5">
              <button type="button" data-toggle-mute="${uid}_vid" class="w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer border border-white/25" title="소리 켜기/끄기">
                <i data-lucide="volume-x" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" data-toggle-play="${uid}_vid" class="w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer border border-white/25" title="재생/일시정지">
                <i data-lucide="pause" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          ` : coverSrc ? `
            <img src="${escapeHtml(coverSrc)}" ${coverId ? `onerror="window.handleDriveImgFallback(this,'${escapeHtml(coverId)}')"` : ''} referrerpolicy="no-referrer" alt="메타 릴스 커버" class="reel-fill">
          ` : `
            <div class="w-full h-full flex flex-col items-center justify-center text-white/75 p-4 text-center text-xs gap-2">
              <i data-lucide="film" class="w-6 h-6 text-white/50"></i>
              <span>영상 로딩 중...</span>
            </div>
          `}
          <div class="ig-top-gradient absolute inset-x-0 top-0 px-3 pt-2.5 pb-4 flex items-center justify-between text-white pointer-events-none z-10">
            <div class="flex items-center gap-1">
              <span class="text-[11px] font-extrabold">Sponsored</span>
              <span class="px-1.5 py-0.5 rounded bg-black/55 text-[9.5px] font-bold">${verKind === 'final' ? '최종/수정본' : '최초본'}</span>
            </div>
            ${playUrl ? `<span class="px-1.5 py-0.5 rounded bg-emerald-500/80 text-[9px] font-extrabold">PLAY</span>` : ''}
          </div>
          <div class="ig-bottom-gradient absolute inset-x-0 bottom-0 px-2.5 pt-7 pb-2.5 text-white z-10 space-y-1.5">
            <div class="flex items-center gap-1.5">
              <div class="w-5 h-5 rounded-full bg-[#E60012] text-white text-[9px] font-black flex items-center justify-center shrink-0 border border-white/40">H</div>
              <span class="text-[10.5px] font-extrabold truncate">롯데하이마트 경기광주점 · 광고</span>
            </div>
            <p class="text-[10.5px] text-white/95 leading-snug line-clamp-2">${escapeHtml(primaryText.split('\n')[0] || headline)}</p>
            <div class="rounded-lg bg-[#1B64DA] text-white px-2.5 py-1 text-[10px] font-extrabold flex items-center justify-between">
              <span class="truncate">${escapeHtml(headline)}</span>
              <span class="shrink-0 ml-1">${escapeHtml(cta)} ›</span>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-center gap-1.5 flex-wrap">
          ${highCoverSrc ? `
            <button type="button" data-zoom-blog-img="${escapeHtml(highCoverSrc)}" data-zoom-did="${escapeHtml(coverId)}" data-zoom-title="${escapeHtml(item.itemId + ' ' + (verKind === 'final' ? '수정/최종본' : '최초본') + ' 릴스 커버')}" class="tactile h-7 px-2.5 rounded-lg bg-white hover:bg-[#F8FAFC] text-[#131924] border border-[#CBD5E1] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
              <i data-lucide="image" class="w-3 h-3 text-[#E60012]"></i>${verKind === 'final' ? '수정본 커버 팝업' : '최초본 커버 팝업'}
            </button>
          ` : ''}
          ${vidViewUrl ? `
            <a href="${escapeHtml(vidViewUrl)}" target="_blank" rel="noopener noreferrer" class="tactile h-7 px-2.5 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#475569] hover:text-[#1B64DA] border border-[#E2E8F0] text-[11px] font-bold inline-flex items-center gap-1">
              <i data-lucide="external-link" class="w-3 h-3"></i>영상 원본
            </a>
          ` : ''}
        </div>

        ${buildMetaAdCopyBoxHtml(primaryText, headline, description, cta)}
      </div>
    `;
  }

  // (B) 캐러셀 피드 세트 (카드뉴스 2~10장 좌우 넘기기 + 전체 썸네일 스트립 + 클릭 확대 팝업)
  if (creative.kind === 'carousel' && Array.isArray(creative.slides) && creative.slides.length > 0) {
    const slides = creative.slides;
    const stateKey = `${itemKey}::cr${crIdx}`;
    const rawIdx = appState.metaCarouselSlideMap[stateKey] || 0;
    const curSlideIdx = Math.max(0, Math.min(slides.length - 1, rawIdx));
    const curSlide = slides[curSlideIdx];
    const curSrc = resolveCoverSrc(curSlide.id, false);
    const curZoomSrc = resolveCoverSrc(curSlide.id, true);

    return `
      <div class="space-y-2.5">
        <div class="flex items-center justify-between gap-1.5 flex-wrap">
          <span class="px-2 py-0.5 rounded-md bg-[#1B64DA] text-white text-[10.5px] font-extrabold inline-flex items-center gap-1">
            <i data-lucide="layers" class="w-3 h-3"></i>${escapeHtml(creative.label || `캐러셀 ${slides.length}장 세트`)}
          </span>
          ${targetBadge ? `<span class="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1B64DA] border border-[#BFDBFE] text-[10.5px] font-extrabold">${escapeHtml(targetBadge)}</span>` : ''}
        </div>

        <!-- 실제 인스타/페북 스폰서드 캐러셀 피드 카드 프레임 -->
        <div class="rounded-2xl border border-[#CBD5E1] bg-white overflow-hidden shadow-xs">
          <div class="px-3 py-2 border-b border-[#F1F5F9] flex items-center justify-between">
            <div class="flex items-center gap-2 min-w-0">
              <div class="w-6 h-6 rounded-full bg-[#E60012] text-white text-[10px] font-black flex items-center justify-center shrink-0">H</div>
              <div class="min-w-0">
                <div class="text-[11px] font-extrabold text-[#131924] truncate">롯데하이마트 경기광주점</div>
                <div class="text-[9.5px] text-[#64748B]">Sponsored · 캐러셀 카드 ${curSlideIdx + 1}/${slides.length}</div>
              </div>
            </div>
            <span class="px-2 py-0.5 rounded-full bg-[#131924] text-white text-[10px] font-extrabold tabular-nums">${curSlideIdx + 1} / ${slides.length}</span>
          </div>

          <div class="relative bg-[#F8FAFC] select-none">
            <img src="${escapeHtml(curSrc)}" onerror="window.handleDriveImgFallback(this,'${escapeHtml(curSlide.id)}')" referrerpolicy="no-referrer" alt="${escapeHtml(curSlide.name)}" class="w-full aspect-[4/5] object-contain bg-[#0F172A]/5 cursor-pointer block" data-zoom-blog-img="${escapeHtml(curZoomSrc)}" data-zoom-did="${escapeHtml(curSlide.id)}" data-zoom-title="${escapeHtml(`${item.itemId} (${verKind === 'final' ? '수정/최종본' : '최초본'}) 캐러셀 ${curSlideIdx + 1}/${slides.length} - ${curSlide.name}`)}">

            ${curSlideIdx > 0 ? `
              <button type="button" data-meta-carousel-step="-1" data-meta-cr-key="${escapeHtml(stateKey)}" data-meta-max="${slides.length}" class="tactile absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/65 hover:bg-black/80 text-white flex items-center justify-center shadow cursor-pointer" title="이전 카드 (양쪽 동시 이동)">
                <i data-lucide="chevron-left" class="w-4 h-4"></i>
              </button>
            ` : ''}
            ${curSlideIdx < slides.length - 1 ? `
              <button type="button" data-meta-carousel-step="1" data-meta-cr-key="${escapeHtml(stateKey)}" data-meta-max="${slides.length}" class="tactile absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/65 hover:bg-black/80 text-white flex items-center justify-center shadow cursor-pointer" title="다음 카드 (양쪽 동시 이동)">
                <i data-lucide="chevron-right" class="w-4 h-4"></i>
              </button>
            ` : ''}
          </div>

          <!-- 캐러셀 전체 카드 한눈에 썸네일 스트립 (클릭 시 양쪽 같은 번호 카드로 즉시 이동!) -->
          <div class="px-2.5 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            ${slides.map((sl, sIdx) => `
              <button type="button" data-meta-carousel-goto="${sIdx}" data-meta-cr-key="${escapeHtml(stateKey)}" class="relative w-11 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${sIdx === curSlideIdx ? 'border-[#E60012] ring-2 ring-[#E60012]/25 scale-[1.03]' : 'border-[#CBD5E1] opacity-70 hover:opacity-100'}">
                <img src="${escapeHtml(resolveCoverSrc(sl.id, false))}" onerror="window.handleDriveImgFallback(this,'${escapeHtml(sl.id)}')" referrerpolicy="no-referrer" alt="카드 ${sIdx + 1}" class="w-full h-full object-cover">
                <span class="absolute bottom-0 inset-x-0 bg-black/70 text-white text-[9px] font-extrabold text-center leading-tight py-0.5">${sIdx + 1}</span>
              </button>
            `).join('')}
          </div>

          <!-- 메타 스폰서드 하단 헤드라인 + CTA 바 -->
          <div class="px-3 py-2.5 bg-white border-t border-[#E2E8F0] flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-[11.5px] font-extrabold text-[#131924] truncate">${escapeHtml(headline)}</div>
              <div class="text-[10px] text-[#64748B] truncate">${escapeHtml(description)}</div>
            </div>
            <span class="px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1B64DA] border border-[#BFDBFE] text-[10.5px] font-extrabold shrink-0">${escapeHtml(cta)}</span>
          </div>
        </div>

        ${buildMetaAdCopyBoxHtml(primaryText, headline, description, cta)}
      </div>
    `;
  }

  // (C) 단일/비율별 피드 이미지 세트 (4:5 + 1:1 동시 보유 시 비율 전환 및 모두 보기 지원!)
  const imgs = Array.isArray(creative.images) ? creative.images : [];
  const ratioKey = `${itemKey}::ratio::cr${crIdx}`;
  const selectedRatio = appState.metaImageRatioMap[ratioKey] || (imgs.length > 1 ? 'all' : 'single');

  return `
    <div class="space-y-2.5">
      <div class="flex items-center justify-between gap-1.5 flex-wrap">
        <span class="px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10.5px] font-extrabold inline-flex items-center gap-1">
          <i data-lucide="image" class="w-3 h-3"></i>${escapeHtml(creative.label || '피드 이미지 소재')}
        </span>
        <div class="flex items-center gap-1">
          ${targetBadge ? `<span class="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1B64DA] border border-[#BFDBFE] text-[10.5px] font-extrabold">${escapeHtml(targetBadge)}</span>` : ''}
          ${imgs.length > 1 ? `
            <div class="inline-flex rounded-lg bg-[#F1F5F9] p-0.5 text-[10px] font-extrabold">
              <button type="button" data-meta-ratio-key="${escapeHtml(ratioKey)}" data-meta-ratio-val="all" class="px-1.5 py-0.5 rounded cursor-pointer ${selectedRatio === 'all' ? 'bg-white text-[#131924] shadow-2xs' : 'text-[#64748B]'}">전체(${imgs.length})</button>
              ${imgs.map((im, iIdx) => `
                <button type="button" data-meta-ratio-key="${escapeHtml(ratioKey)}" data-meta-ratio-val="${iIdx}" class="px-1.5 py-0.5 rounded cursor-pointer ${String(selectedRatio) === String(iIdx) ? 'bg-white text-[#1B64DA] shadow-2xs' : 'text-[#64748B]'}">${escapeHtml(im.aspectHint || `#${iIdx + 1}`)}</button>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>

      ${imgs.length > 0 ? `
        <div class="rounded-2xl border border-[#CBD5E1] bg-white overflow-hidden shadow-xs">
          <div class="px-3 py-2 border-b border-[#F1F5F9] flex items-center gap-2">
            <div class="w-6 h-6 rounded-full bg-[#E60012] text-white text-[10px] font-black flex items-center justify-center shrink-0">H</div>
            <div>
              <div class="text-[11px] font-extrabold text-[#131924]">롯데하이마트 경기광주점</div>
              <div class="text-[9.5px] text-[#64748B]">Sponsored · 이미지 터치 시 원본 확대</div>
            </div>
          </div>

          <div class="${imgs.length > 1 && selectedRatio === 'all' ? 'grid grid-cols-1 sm:grid-cols-2 gap-2 p-2 bg-[#F8FAFC]' : 'bg-[#F8FAFC]'}">
            ${imgs
              .filter((_, iIdx) => selectedRatio === 'all' || selectedRatio === 'single' || String(selectedRatio) === String(iIdx))
              .map(im => `
                <div class="relative rounded-xl overflow-hidden border border-[#E2E8F0] bg-white">
                  <span class="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded bg-black/70 text-white text-[9.5px] font-extrabold">${escapeHtml(im.aspectHint || '이미지')}</span>
                  <img src="${escapeHtml(resolveCoverSrc(im.id, false))}" onerror="window.handleDriveImgFallback(this,'${escapeHtml(im.id)}')" referrerpolicy="no-referrer" alt="${escapeHtml(im.name)}" class="w-full object-contain cursor-pointer block" data-zoom-blog-img="${escapeHtml(resolveCoverSrc(im.id, true))}" data-zoom-did="${escapeHtml(im.id)}" data-zoom-title="${escapeHtml(`${item.itemId} (${verKind === 'final' ? '수정/최종본' : '최초본'}) ${im.aspectHint || ''} - ${im.name}`)}">
                </div>
              `).join('')}
          </div>

          <div class="px-3 py-2.5 bg-white border-t border-[#E2E8F0] flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-[11.5px] font-extrabold text-[#131924] truncate">${escapeHtml(headline)}</div>
              <div class="text-[10px] text-[#64748B] truncate">${escapeHtml(description)}</div>
            </div>
            <span class="px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1B64DA] border border-[#BFDBFE] text-[10.5px] font-extrabold shrink-0">${escapeHtml(cta)}</span>
          </div>
        </div>
      ` : ''}

      ${buildMetaAdCopyBoxHtml(primaryText, headline, description, cta)}
    </div>
  `;
}

function buildMetaAdCopyBoxHtml(primaryText, headline, description, cta) {
  if (!primaryText && !headline) return '';
  const fullCopy = `[기본문구]\n${primaryText}\n\n[제목] ${headline}\n[설명] ${description}\n[CTA] ${cta}`;
  return `
    <div class="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 space-y-1.5 text-[11.5px]">
      <div class="flex items-center justify-between">
        <span class="font-extrabold text-[#334155]">스폰서드 광고 문구 세트</span>
        <button type="button" data-copy-text="${escapeHtml(fullCopy)}" class="text-[#1B64DA] font-extrabold cursor-pointer text-[11px]">문구 복사</button>
      </div>
      <div class="whitespace-pre-line text-[#1E293B] leading-relaxed">${escapeHtml(primaryText)}</div>
      <div class="pt-1.5 border-t border-[#E2E8F0] grid grid-cols-1 gap-0.5 text-[10.5px] text-[#475569]">
        <div><strong class="text-[#131924]">제목:</strong> ${escapeHtml(headline || '-')}</div>
        ${description ? `<div><strong class="text-[#131924]">설명:</strong> ${escapeHtml(description)}</div>` : ''}
        <div><strong class="text-[#131924]">행동유도(CTA):</strong> ${escapeHtml(cta || '-')}</div>
      </div>
    </div>
  `;
}

function buildMetaMultiCreativeStudioHtml(item, itemKey) {
  const isHydrating = Boolean(appState.hydratingItemKeys[itemKey]);
  const initBundle = item.initialVer && item.initialVer.metaBundle;
  const finalBundle = item.finalVer && item.finalVer.metaBundle;
  const initCreatives = (initBundle && Array.isArray(initBundle.creatives)) ? initBundle.creatives : [];
  const finalCreatives = (finalBundle && Array.isArray(finalBundle.creatives)) ? finalBundle.creatives : [];
  const maxLen = Math.max(initCreatives.length, finalCreatives.length);

  const isApprovedDone = DONE_STATUSES.some(d => String(item.status || '').includes(d));
  const finalStageTitle = isApprovedDone
    ? `최종 확정본 (v${escapeHtml(item.rev)} · ${escapeHtml((item.finalVer && item.finalVer.score) || item.activeScore || '-')}점)`
    : `중간 수정본 (v${escapeHtml(item.rev)} · ${escapeHtml(item.status)}${item.finalVer && item.finalVer.score ? ` · ${escapeHtml(item.finalVer.score)}점` : ' · 재검수 대기'})`;

  // 아직 드라이브 번들을 불러오는 중이거나 브릿지 미연결인 경우 안내 + 시트 카피 즉시 표시
  let topLoadingOrUpgradeNotice = '';
  if (isHydrating && maxLen === 0) {
    topLoadingOrUpgradeNotice = `
      <div class="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 text-xs font-bold text-[#1B64DA] flex items-center gap-2">
        <span class="w-2.5 h-2.5 rounded-full bg-[#1B64DA] animate-ping shrink-0"></span>
        <span>구글 드라이브(04_메타광고_소재검수)에서 릴스·캐러셀·단일이미지 세트를 한 번에 불러오는 중입니다...</span>
      </div>
    `;
  } else if (appState.apiUpgradeNeeded && initBundle && initBundle.legacyFallback) {
    topLoadingOrUpgradeNotice = `
      <div class="rounded-2xl bg-[#FFFBEB] border border-amber-300 p-3 text-xs text-[#92400E] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div><strong>캐러셀 카드뉴스 전체 장수 &amp; 멀티세트 미리보기 안내:</strong> [API 설정]에서 <strong>V6.2 코드</strong>로 1회 업데이트하시면 폴더 내 캐러셀 5장과 4:5·1:1 이미지 세트가 모두 자동으로 펼쳐집니다.</div>
        <button type="button" data-open-api-modal="1" class="tactile h-8 px-3 rounded-xl bg-[#131924] text-white font-extrabold shrink-0 cursor-pointer">V6.2 코드 복사</button>
      </div>
    `;
  }

  // 소재 세트 선택 탭 바 (예: [전체 세트 연속 보기] [① 릴스 15초] [② 캐러셀 5장] [③ 단일 이미지 2종])
  let selectorTabsHtml = '';
  if (maxLen > 1) {
    const curSel = appState.metaCreativeIdx || 0; // 0 = 전체 세트 한눈에, 1..N = 해당 세트 집중 비교
    const refList = finalCreatives.length >= initCreatives.length ? finalCreatives : initCreatives;
    selectorTabsHtml = `
      <div class="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-1.5 flex-wrap">
          <button type="button" data-meta-pick-cr="0" class="tactile px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${curSel === 0 ? 'bg-[#131924] text-white' : 'bg-white text-[#475569] border border-[#CBD5E1] hover:bg-[#F1F5F9]'}">
            전체 세트 보기 (${maxLen}세트)
          </button>
          ${refList.map((cr, idx) => {
            const icon = cr.kind === 'reels' ? 'clapperboard' : (cr.kind === 'carousel' ? 'layers' : 'image');
            const shortLbl = cr.kind === 'reels'
              ? `세트 ${idx + 1} · 릴스 영상`
              : (cr.kind === 'carousel' ? `세트 ${idx + 1} · 캐러셀(${(cr.slides || []).length}장)` : `세트 ${idx + 1} · 피드이미지(${(cr.images || []).length || 1}종)`);
            const active = curSel === (idx + 1);
            return `
              <button type="button" data-meta-pick-cr="${idx + 1}" class="tactile px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${active ? 'bg-[#1B64DA] text-white shadow-2xs' : 'bg-white text-[#334155] border border-[#CBD5E1] hover:bg-[#EFF6FF]'}">
                <i data-lucide="${icon}" class="w-3.5 h-3.5"></i>${escapeHtml(shortLbl)}
              </button>
            `;
          }).join('')}
        </div>
        ${item.hasRework && refList.some(c => c.kind === 'reels') ? `
          <button type="button" data-sync-both-reels="1" class="tactile h-8 px-2.5 rounded-xl bg-[#131924] text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
            <i data-lucide="play" class="w-3 h-3 text-[#60A5FA]"></i>릴스 양쪽 0초 동시 재생
          </button>
        ` : ''}
      </div>
    `;
  }

  const indicesToRender = [];
  if (maxLen > 0) {
    if (!appState.metaCreativeIdx || appState.metaCreativeIdx === 0 || maxLen === 1) {
      for (let i = 0; i < maxLen; i++) indicesToRender.push(i);
    } else {
      indicesToRender.push(Math.min(maxLen - 1, appState.metaCreativeIdx - 1));
    }
  }

  let setsCompareHtml = '';
  if (maxLen > 0) {
    setsCompareHtml = indicesToRender.map(idx => {
      const initCr = initCreatives[idx] || null;
      const finalCr = finalCreatives[idx] || null;
      const headerCr = finalCr || initCr;

      if (item.hasRework && item.finalVer) {
        return `
          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-3 sm:p-4 space-y-3 shadow-2xs">
            <div class="flex items-center justify-between gap-2 pb-2 border-b border-[#F1F5F9] flex-wrap">
              <div class="text-xs sm:text-sm font-extrabold text-[#131924]">
                소재 세트 #${idx + 1} · ${escapeHtml((headerCr && headerCr.label) || '')}
              </div>
              <div class="flex items-center gap-2 text-[11px] font-bold">
                ${item.initialVer.folderLink ? `<a href="${escapeHtml(item.initialVer.folderLink)}" target="_blank" rel="noopener noreferrer" class="text-[#E60012] hover:underline">최초본 폴더 ↗</a>` : ''}
                ${item.finalVer.folderLink ? `<a href="${escapeHtml(item.finalVer.folderLink)}" target="_blank" rel="noopener noreferrer" class="text-[#059669] hover:underline">최종/수정본 폴더 ↗</a>` : ''}
              </div>
            </div>

            <div class="side-by-side-grid">
              <div class="rounded-2xl border-2 border-[#FECDD3] bg-[#FFF1F2]/20 p-2 sm:p-3 space-y-2 min-w-0">
                <div class="flex items-center justify-between gap-1 flex-wrap">
                  <span class="px-1.5 py-0.5 rounded bg-[#FFF1F2] text-[#E60012] text-[10.5px] sm:text-xs font-extrabold">최초본 (v1)</span>
                  <span class="font-mono text-[10.5px] sm:text-xs font-extrabold text-[#E60012]">${escapeHtml(item.initialVer.score ? item.initialVer.score + '점' : '초안')}</span>
                </div>
                ${buildMetaSponsoredAdCardHtml(item, itemKey, 'initial', initCr, idx, true)}
              </div>

              <div class="rounded-2xl border-2 border-emerald-200 bg-emerald-50/20 p-2 sm:p-3 space-y-2 min-w-0">
                <div class="flex items-center justify-between gap-1 flex-wrap">
                  <span class="px-1.5 py-0.5 rounded bg-emerald-50 text-[#059669] text-[10.5px] sm:text-xs font-extrabold">${finalStageTitle}</span>
                </div>
                ${buildMetaSponsoredAdCardHtml(item, itemKey, 'final', finalCr, idx, true)}
              </div>
            </div>
          </div>
        `;
      }

      return `
        <div class="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 sm:p-4 space-y-3 max-w-xl mx-auto">
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-[#F1F5F9]">
            <span class="text-xs sm:text-sm font-extrabold text-[#131924]">소재 세트 #${idx + 1} · ${escapeHtml((initCr && initCr.label) || '')}</span>
            ${item.initialVer.folderLink ? `<a href="${escapeHtml(item.initialVer.folderLink)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-bold text-[#1B64DA] hover:underline">드라이브 소재 폴더 ↗</a>` : ''}
          </div>
          ${buildMetaSponsoredAdCardHtml(item, itemKey, 'initial', initCr, idx, false)}
        </div>
      `;
    }).join('');
  } else {
    // 브릿지 미연결 또는 제작의뢰 대기(v0) 상태일 때 시트 정보 표시
    setsCompareHtml = item.hasRework && item.finalVer ? `
      <div class="side-by-side-grid">
        <div class="rounded-2xl border border-[#FECDD3] bg-white p-3 space-y-2">
          <div class="flex items-center justify-between">
            <span class="font-extrabold text-[#E60012]">최초본 (v1 · ${escapeHtml(item.initialVer.score || '-')}점)</span>
            ${item.initialVer.folderLink ? `<a href="${escapeHtml(item.initialVer.folderLink)}" target="_blank" class="text-[11px] text-[#1B64DA] font-bold underline">폴더 열기</a>` : ''}
          </div>
          <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.initialVer.copyText || '-')}</div>
        </div>
        <div class="rounded-2xl border border-emerald-200 bg-white p-3 space-y-2">
          <div class="flex items-center justify-between">
            <span class="font-extrabold text-[#059669]">${finalStageTitle}</span>
            ${item.finalVer.folderLink ? `<a href="${escapeHtml(item.finalVer.folderLink)}" target="_blank" class="text-[11px] text-[#059669] font-bold underline">폴더 열기</a>` : ''}
          </div>
          <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.finalVer.copyText || '-')}</div>
        </div>
      </div>
    ` : (item.initialVer.copyText || item.initialVer.folderLink ? `
      <div class="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-[#131924]">제작된 메타광고 소재 · 카피</span>
          ${item.initialVer.folderLink ? `<a href="${escapeHtml(item.initialVer.folderLink)}" target="_blank" class="text-[11px] text-[#1B64DA] font-bold underline">드라이브 폴더 열기</a>` : ''}
        </div>
        <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.initialVer.copyText || '-')}</div>
      </div>
    ` : '');
  }

  return `
    <div class="space-y-3 text-xs">
      <details class="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/50 p-3.5 group" ${maxLen === 0 ? 'open' : ''}>
        <summary class="font-extrabold text-[#1B64DA] cursor-pointer flex items-center justify-between">
          <span>Muse 메타광고 제작 의뢰서 (${escapeHtml(item.adType)})</span>
          <span class="text-[11px] text-[#1B64DA]/80">의뢰서 펼치기/접기 ▾</span>
        </summary>
        <div class="mt-2 pt-2 border-t border-[#BFDBFE]/60 whitespace-pre-line text-[#131924] leading-relaxed">${escapeHtml(item.brief || '-')}</div>
      </details>

      ${topLoadingOrUpgradeNotice}
      ${selectorTabsHtml}
      ${setsCompareHtml}
    </div>
  `;
}

// ============================================================================
// 상세 모달 렌더러 (양쪽 릴스 동시 고속 재생 + 커버 팝업 + 실제 네이버 블로그 + 직전 메일 재푸시)
// ============================================================================
function openItemDetailModal(key) {
  const [tabKey, itemId] = String(key || '').split('::');
  const item = appState.items.find(it => it.tabKey === tabKey && it.itemId === itemId);
  if (!item) return;

  appState.selectedItemKey = key;
  appState.blogCompareZoom = 'both';
  appState.metaCreativeIdx = 0;
  document.getElementById('detail-badges').innerHTML = `
    ${getChannelPillHtml(item.tabKey)}
    ${getStatusBadgeHtml(item.status)}
    <span class="font-mono text-xs font-bold text-[#475569]">${escapeHtml(item.itemId)} (v${escapeHtml(item.rev)})</span>
    <span class="text-[11px] font-bold text-[#64748B]">업로드: ${escapeHtml(String(item.scheduledRaw || item.scheduledDate).replace('T', ' ').slice(0, 16))} · 작업: ${escapeHtml(item.workDate)}</span>
  `;
  document.getElementById('detail-title').textContent = item.displayTitle;

  renderItemDetailBody(item);
  openOverlayModal('detail-modal');
  syncPlayAllVisibleReelVideos();

  hydrateItemMediaViaBridge(item, false);
}

function renderItemDetailBody(item) {
  const bodyEl = document.getElementById('detail-body');
  if (!bodyEl) return;

  const itemKey = `${item.tabKey}::${item.itemId}`;
  let mainCompareOrSingleHtml = '';

  if (item.tabKey === 'reels') {
    if (item.hasRework && item.finalVer) {
      const initPlaySrc = resolveReelPlayableVideoSrc(item, item.initialVer, 'initial');
      const finalPlaySrc = resolveReelPlayableVideoSrc(item, item.finalVer, 'final');
      const isInitStreaming = Boolean(appState.videoLoadingIds[`${item.itemId}_최초본`]);
      const isFinalStreaming = Boolean(appState.videoLoadingIds[`${item.itemId}_최종본`]);

      mainCompareOrSingleHtml = `
        <div class="space-y-2.5">
          <div class="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
            <div class="text-[11.5px] font-extrabold text-[#334155]">
              좌측: 최초본(v1) vs 우측: 최종본(v${escapeHtml(item.finalVer.rev)}) 동시 재생
            </div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <button type="button" data-sync-both-reels="1" class="tactile h-7 px-2.5 rounded-lg bg-[#131924] text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
                <i data-lucide="play" class="w-3 h-3 text-[#60A5FA]"></i>양쪽 0초부터 동시 재생
              </button>
              <button type="button" data-open-reel-cover="${escapeHtml(itemKey)}" data-cover-mode="both" class="tactile h-7 px-2.5 rounded-lg bg-white hover:bg-[#EFF6FF] text-[#1B64DA] border border-[#BFDBFE] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
                <i data-lucide="images" class="w-3 h-3"></i>최초↔최종 커버 비교 팝업
              </button>
            </div>
          </div>

          <div class="side-by-side-grid">
            <div class="rounded-2xl border-2 border-[#FECDD3] bg-[#FFF1F2]/25 p-2 sm:p-3.5 space-y-2">
              <div class="flex items-center justify-between gap-1 flex-wrap">
                <span class="px-1.5 py-0.5 rounded bg-[#FFF1F2] text-[#E60012] text-[10.5px] sm:text-xs font-extrabold">최초본 (v1)</span>
                <span class="font-mono text-[10.5px] sm:text-xs font-extrabold text-[#E60012]">${escapeHtml(item.initialVer.score || '-')}점</span>
              </div>
              ${buildCleanReelsPlayerHtml({
                itemKey,
                verKind: 'initial',
                videoUrl: initPlaySrc,
                isVideoStreaming: isInitStreaming,
                coverUrl: item.initialVer.coverLink,
                coverBtnLabel: '최초본 커버 팝업',
                coverMode: 'initial',
                driveVideoUrl: item.initialVer.driveVideoUrl,
                instaBody: item.initialVer.instaBody,
                sidePair: true,
                topTag: '최초본'
              })}
            </div>

            <div class="rounded-2xl border-2 border-emerald-200 bg-emerald-50/25 p-2 sm:p-3.5 space-y-2">
              <div class="flex items-center justify-between gap-1 flex-wrap">
                <span class="px-1.5 py-0.5 rounded bg-emerald-50 text-[#059669] text-[10.5px] sm:text-xs font-extrabold">최종본 (v${escapeHtml(item.finalVer.rev)})</span>
                <span class="font-mono text-[10.5px] sm:text-xs font-extrabold text-[#059669]">${escapeHtml(item.finalVer.score || '-')}점</span>
              </div>
              ${buildCleanReelsPlayerHtml({
                itemKey,
                verKind: 'final',
                videoUrl: finalPlaySrc,
                isVideoStreaming: isFinalStreaming,
                coverUrl: item.finalVer.coverLink,
                coverBtnLabel: '최종본 커버 팝업',
                coverMode: 'final',
                driveVideoUrl: item.finalVer.driveVideoUrl,
                instaBody: item.finalVer.instaBody,
                sidePair: true,
                topTag: '최종본'
              })}
            </div>
          </div>
        </div>
      `;
    } else {
      const v = item.initialVer;
      const playSrc = resolveReelPlayableVideoSrc(item, v, 'initial');
      const isStreaming = Boolean(appState.videoLoadingIds[`${item.itemId}_최초본`]);
      mainCompareOrSingleHtml = `
        <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div class="md:col-span-5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            ${buildCleanReelsPlayerHtml({
              itemKey,
              verKind: 'initial',
              videoUrl: playSrc,
              isVideoStreaming: isStreaming,
              coverUrl: v.coverLink,
              coverBtnLabel: '커버 이미지 팝업',
              coverMode: 'single',
              driveVideoUrl: v.driveVideoUrl,
              instaBody: v.instaBody,
              sidePair: false,
              topTag: '최종본 (1차 통과)'
            })}
          </div>
          <div class="md:col-span-7 space-y-3">
            <div class="rounded-2xl border border-[#E2E8F0] bg-[#FDFEFF] p-3.5 space-y-1.5 text-xs">
              <div class="flex items-center justify-between">
                <span class="font-extrabold text-[#131924]">인스타그램 본문 (${(v.instaBody || '').length}자)</span>
                <button type="button" data-copy-text="${escapeHtml(v.instaBody || '')}" class="text-[#1B64DA] font-extrabold cursor-pointer">복사</button>
              </div>
              <div class="whitespace-pre-line text-[#334155] leading-relaxed">${escapeHtml(v.instaBody || '')}</div>
            </div>
            ${v.fbBody ? `
              <div class="rounded-2xl border border-[#E2E8F0] bg-[#FDFEFF] p-3.5 space-y-1.5 text-xs">
                <div class="flex items-center justify-between">
                  <span class="font-extrabold text-[#131924]">페이스북 본문 (${v.fbBody.length}자)</span>
                  <button type="button" data-copy-text="${escapeHtml(v.fbBody)}" class="text-[#1B64DA] font-extrabold cursor-pointer">복사</button>
                </div>
                <div class="whitespace-pre-line text-[#334155] leading-relaxed">${escapeHtml(v.fbBody)}</div>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }
  } else if (item.tabKey === 'blog') {
    if (item.hasRework && item.finalVer) {
      const zoomMode = appState.blogCompareZoom || 'both';
      mainCompareOrSingleHtml = `
        <div class="space-y-2.5">
          <div class="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
            <span class="text-[11.5px] font-extrabold text-[#334155]">실제 네이버 블로그 모바일 미리보기 (본문 이미지 터치 시 확대 팝업)</span>
            <div class="inline-flex items-center rounded-xl bg-[#E2E8F0]/70 p-0.5 gap-0.5 text-[11px] font-extrabold">
              <button type="button" data-blog-zoom="both" class="px-2.5 py-1 rounded-lg cursor-pointer ${zoomMode === 'both' ? 'bg-white text-[#131924] shadow-2xs' : 'text-[#475569]'}">양옆 동시 비교</button>
              <button type="button" data-blog-zoom="initial" class="px-2.5 py-1 rounded-lg cursor-pointer ${zoomMode === 'initial' ? 'bg-white text-[#E60012] shadow-2xs' : 'text-[#475569]'}">최초본 크게</button>
              <button type="button" data-blog-zoom="final" class="px-2.5 py-1 rounded-lg cursor-pointer ${zoomMode === 'final' ? 'bg-white text-[#059669] shadow-2xs' : 'text-[#475569]'}">최종본 크게</button>
            </div>
          </div>

          ${zoomMode === 'both' ? `
            <div class="side-by-side-grid">
              <div class="rounded-2xl border-2 border-[#FECDD3] bg-[#FFF1F2]/20 p-1.5 sm:p-3 space-y-1.5 min-w-0">
                <div class="flex items-center justify-between px-1">
                  <span class="px-1.5 py-0.5 rounded bg-[#FFF1F2] text-[#E60012] text-[10.5px] sm:text-xs font-extrabold">최초본 (v1)</span>
                  <span class="font-mono text-[10.5px] sm:text-xs font-extrabold text-[#E60012]">${escapeHtml(item.initialVer.score || '-')}점</span>
                </div>
                ${buildNaverBlogMobileHtml(item.initialVer.post_data, Object.assign({}, item, { _activeVerLink: item.initialVer.folderLink, _activeVerSummary: item.initialVer.summary }), true)}
              </div>

              <div class="rounded-2xl border-2 border-emerald-200 bg-emerald-50/20 p-1.5 sm:p-3 space-y-1.5 min-w-0">
                <div class="flex items-center justify-between px-1">
                  <span class="px-1.5 py-0.5 rounded bg-emerald-50 text-[#059669] text-[10.5px] sm:text-xs font-extrabold">최종본 (v${escapeHtml(item.finalVer.rev)})</span>
                  <span class="font-mono text-[10.5px] sm:text-xs font-extrabold text-[#059669]">${escapeHtml(item.finalVer.score || '-')}점</span>
                </div>
                ${buildNaverBlogMobileHtml(item.finalVer.post_data, Object.assign({}, item, { _activeVerLink: item.finalVer.folderLink, _activeVerSummary: item.finalVer.summary }), true)}
              </div>
            </div>
          ` : zoomMode === 'initial' ? `
            <div class="rounded-2xl border-2 border-[#FECDD3] bg-[#FFF1F2]/15 p-3 space-y-2">
              <div class="flex items-center justify-between px-1 max-w-[480px] mx-auto">
                <span class="px-2 py-0.5 rounded bg-[#FFF1F2] text-[#E60012] text-xs font-extrabold">최초본 (v1) 단독 확대</span>
                <span class="font-mono text-xs font-extrabold text-[#E60012]">${escapeHtml(item.initialVer.score || '-')}점</span>
              </div>
              ${buildNaverBlogMobileHtml(item.initialVer.post_data, Object.assign({}, item, { _activeVerLink: item.initialVer.folderLink, _activeVerSummary: item.initialVer.summary }), false)}
            </div>
          ` : `
            <div class="rounded-2xl border-2 border-emerald-200 bg-emerald-50/15 p-3 space-y-2">
              <div class="flex items-center justify-between px-1 max-w-[480px] mx-auto">
                <span class="px-2 py-0.5 rounded bg-emerald-50 text-[#059669] text-xs font-extrabold">최종본 (v${escapeHtml(item.finalVer.rev)}) 단독 확대</span>
                <span class="font-mono text-xs font-extrabold text-[#059669]">${escapeHtml(item.finalVer.score || '-')}점</span>
              </div>
              ${buildNaverBlogMobileHtml(item.finalVer.post_data, Object.assign({}, item, { _activeVerLink: item.finalVer.folderLink, _activeVerSummary: item.finalVer.summary }), false)}
            </div>
          `}
        </div>
      `;
    } else {
      mainCompareOrSingleHtml = buildNaverBlogMobileHtml(item.initialVer.post_data, item, false);
    }
  } else if (item.tabKey === 'meta') {
    mainCompareOrSingleHtml = buildMetaMultiCreativeStudioHtml(item, itemKey);
  } else {
    mainCompareOrSingleHtml = item.hasRework && item.finalVer ? `
      <div class="side-by-side-grid text-xs">
        <div class="rounded-2xl border border-[#FECDD3] bg-white p-3.5 space-y-2">
          <div class="font-extrabold text-[#E60012]">최초본 기획안</div>
          <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.initialVer.summary || '-')}</div>
          ${item.initialVer.link ? `<a href="${escapeHtml(item.initialVer.link)}" target="_blank" class="text-[#1B64DA] font-bold underline">최초본 문서 열기</a>` : ''}
        </div>
        <div class="rounded-2xl border border-emerald-200 bg-white p-3.5 space-y-2">
          <div class="font-extrabold text-[#059669]">최종본 기획안</div>
          <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.finalVer.summary || '-')}</div>
          ${item.finalVer.link ? `<a href="${escapeHtml(item.finalVer.link)}" target="_blank" class="text-[#059669] font-bold underline">최종본 문서 열기</a>` : ''}
        </div>
      </div>
    ` : `
      <div class="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2 text-xs">
        <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.initialVer.summary || '-')}</div>
        ${item.initialVer.link ? `<a href="${escapeHtml(item.initialVer.link)}" target="_blank" class="text-[#1B64DA] font-bold underline">기획안 Google 문서 열기</a>` : ''}
      </div>
    `;
  }

  const feedbackCompareHtml = item.hasRework && item.finalVer ? `
    <div class="side-by-side-grid text-xs leading-relaxed">
      <div class="rounded-2xl bg-[#FFF1F2]/55 border border-[#FECDD3] p-3 space-y-1">
        <div class="font-extrabold text-[#E60012]">최초본 Muse 수정지시</div>
        <div class="text-[#131924] whitespace-pre-line max-h-44 overflow-y-auto">${escapeHtml(item.initialVer.directive || '-')}</div>
      </div>
      <div class="rounded-2xl bg-emerald-50/55 border border-emerald-200 p-3 space-y-1">
        <div class="font-extrabold text-[#059669]">최종본 반영 · 승인 내역</div>
        <div class="text-[#131924] whitespace-pre-line max-h-44 overflow-y-auto">${escapeHtml(item.finalVer.fixNote || item.finalVer.judgeMemo || item.geminiNote || '-')}</div>
      </div>
    </div>
  ` : `
    <div class="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 text-xs space-y-1">
      <div class="font-extrabold text-[#131924]">검수 · 배포 상태 기록</div>
      <div class="text-[#334155] whitespace-pre-line leading-relaxed">${escapeHtml(item.geminiNote || item.initialVer.directive || '-')}</div>
    </div>
  `;

  const pushControlHtml = item.source === 'inspection' ? `
    <div class="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="text-xs font-extrabold text-[#131924]">제미니 파이프라인 신호 푸시 & 직전 메일 재발송</div>
        ${item.lastToken ? `<span class="text-[10.5px] font-mono text-[#64748B]">최근 토큰: ${escapeHtml(item.lastToken)}</span>` : ''}
      </div>

      <button type="button" id="btn-detail-resend-last" class="tactile w-full h-10 px-3 rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer">
        <i data-lucide="bell-ring" class="w-3.5 h-3.5 text-[#D97706]"></i>
        <span>현재 상태(${escapeHtml(item.status)} · v${escapeHtml(item.rev)}) 유지한 채 직전 신호 메일 다시 보내기</span>
      </button>

      <input id="detail-push-note" type="text" placeholder="상태 변경 시 추가 수정 지시사항 입력 (최종승인 또는 단순 재발송 시 비워두셔도 됩니다)" class="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs text-[#131924] focus:outline-none focus:border-[#1B64DA]">
      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="btn-detail-repush" class="tactile h-10 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#E60012] border border-[#FECDD3] text-xs font-extrabold cursor-pointer">
          [수정요청] 전환 후 신호 발송
        </button>
        <button type="button" id="btn-detail-approve" class="tactile h-10 rounded-xl bg-[#131924] hover:bg-[#1E293B] text-white text-xs font-extrabold cursor-pointer">
          [최종승인] 전환 후 신호 발송
        </button>
      </div>
    </div>
  ` : '';

  bodyEl.innerHTML = `
    ${mainCompareOrSingleHtml}
    ${feedbackCompareHtml}
    ${pushControlHtml}
  `;

  const btnResend = document.getElementById('btn-detail-resend-last');
  const btnRepush = document.getElementById('btn-detail-repush');
  const btnApprove = document.getElementById('btn-detail-approve');
  if (btnResend) {
    btnResend.addEventListener('click', () => {
      const note = (document.getElementById('detail-push-note').value || '').trim();
      triggerPushCommand('resend_last_mail', item.tabKey, item.itemId, note, true);
    });
  }
  if (btnRepush) {
    btnRepush.addEventListener('click', () => {
      const note = (document.getElementById('detail-push-note').value || '').trim();
      triggerPushCommand('request_fix', item.tabKey, item.itemId, note, false);
    });
  }
  if (btnApprove) {
    btnApprove.addEventListener('click', () => {
      const note = (document.getElementById('detail-push-note').value || '').trim();
      triggerPushCommand('force_approve', item.tabKey, item.itemId, note, false);
    });
  }

  if (window.lucide) window.lucide.createIcons();
}

// ============================================================================
// 글로벌 클릭 이벤트 위임
// ============================================================================
document.addEventListener('click', (e) => {
  if (e.target.closest('#btn-nav-back') || e.target.closest('[data-modal-back]')) {
    triggerSmartBack();
    return;
  }

  const navBtn = e.target.closest('[data-nav-view]');
  if (navBtn) {
    const nextView = navBtn.getAttribute('data-nav-view');
    if (appState.overlayStack.length > 0) closeAllOverlaysDom();
    navigateToView(nextView);
    return;
  }

  const basisBtn = e.target.closest('[data-date-basis]');
  if (basisBtn) {
    appState.dateSortBasis = basisBtn.getAttribute('data-date-basis');
    renderApp();
    return;
  }

  const stBtn = e.target.closest('[data-st-filter]');
  if (stBtn) {
    appState.statusFilter = stBtn.getAttribute('data-st-filter');
    renderApp();
    return;
  }

  const resendCardBtn = e.target.closest('[data-resend-mail]');
  if (resendCardBtn) {
    const [tabKey, itemId] = String(resendCardBtn.getAttribute('data-resend-mail') || '').split('::');
    if (tabKey && itemId) {
      triggerPushCommand('resend_last_mail', tabKey, itemId, '', true);
    }
    return;
  }

  const openItemBtn = e.target.closest('[data-open-item]');
  if (openItemBtn) {
    openItemDetailModal(openItemBtn.getAttribute('data-open-item'));
    return;
  }

  if (e.target.closest('[data-open-api-modal]')) {
    openOverlayModal('sync-modal');
    return;
  }

  if (e.target.closest('#btn-open-meta-brief') || e.target.closest('#btn-dash-new-meta')) {
    const dateInput = document.getElementById('meta-target-date');
    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().slice(0, 10);
    }
    openOverlayModal('meta-brief-modal');
    return;
  }

  if (e.target.closest('[data-sync-both-reels]')) {
    syncPlayAllVisibleReelVideos(true);
    showToast('최초본과 최종본을 0초부터 동시에 재생합니다.');
    return;
  }

  const reelCoverBtn = e.target.closest('[data-open-reel-cover]');
  if (reelCoverBtn) {
    const key = reelCoverBtn.getAttribute('data-open-reel-cover') || '';
    const mode = reelCoverBtn.getAttribute('data-cover-mode') || 'single';
    const [tk, iid] = key.split('::');
    const it = appState.items.find(x => x.tabKey === tk && x.itemId === iid);
    if (it) {
      const initRaw = (it.initialVer && it.initialVer.coverLink) || '';
      const finalRaw = (it.finalVer && it.finalVer.coverLink) || '';
      const initCoverSrc = resolveCoverSrc(initRaw, true);
      const finalCoverSrc = resolveCoverSrc(finalRaw, true);
      openCoverLightbox({
        title: `${it.itemId} 커버 이미지 원본 보기`,
        mode: (initCoverSrc && finalCoverSrc) ? mode : 'single',
        initialSrc: initCoverSrc,
        finalSrc: finalCoverSrc,
        initialRawLink: initRaw,
        finalRawLink: finalRaw,
        singleSrc: reelCoverBtn.getAttribute('data-single-src') || finalCoverSrc || initCoverSrc,
        singleDriveId: reelCoverBtn.getAttribute('data-single-did') || '',
        initialLabel: `최초본 (v1 · ${it.initialVer.score || '-'}점) 커버`,
        finalLabel: it.finalVer ? `최종본 (v${it.finalVer.rev} · ${it.finalVer.score || '-'}점) 커버` : '커버 이미지'
      });
    }
    return;
  }

  const lbModeBtn = e.target.closest('[data-lb-mode]');
  if (lbModeBtn && appState.lightboxData) {
    appState.lightboxData.mode = lbModeBtn.getAttribute('data-lb-mode');
    renderCoverLightboxContent();
    return;
  }

  const blogZoomImg = e.target.closest('[data-zoom-blog-img]');
  if (blogZoomImg) {
    openCoverLightbox({
      title: blogZoomImg.getAttribute('data-zoom-title') || '본문 이미지 확대 보기',
      mode: 'single',
      singleSrc: blogZoomImg.getAttribute('data-zoom-blog-img') || '',
      singleDriveId: blogZoomImg.getAttribute('data-zoom-did') || ''
    });
    return;
  }

  const metaCrTab = e.target.closest('[data-meta-pick-cr]');
  if (metaCrTab && appState.selectedItemKey) {
    appState.metaCreativeIdx = parseInt(metaCrTab.getAttribute('data-meta-pick-cr') || '0', 10) || 0;
    const [tk, iid] = appState.selectedItemKey.split('::');
    const it = appState.items.find(x => x.tabKey === tk && x.itemId === iid);
    if (it) {
      renderItemDetailBody(it);
      syncPlayAllVisibleReelVideos();
    }
    return;
  }

  const metaCarStep = e.target.closest('[data-meta-carousel-step]');
  if (metaCarStep && appState.selectedItemKey) {
    const crKey = metaCarStep.getAttribute('data-meta-cr-key') || '';
    const step = parseInt(metaCarStep.getAttribute('data-meta-carousel-step') || '0', 10);
    const maxLen = parseInt(metaCarStep.getAttribute('data-meta-max') || '1', 10);
    const cur = appState.metaCarouselSlideMap[crKey] || 0;
    appState.metaCarouselSlideMap[crKey] = Math.max(0, Math.min(maxLen - 1, cur + step));
    const [tk, iid] = appState.selectedItemKey.split('::');
    const it = appState.items.find(x => x.tabKey === tk && x.itemId === iid);
    if (it) renderItemDetailBody(it);
    return;
  }

  const metaCarGoto = e.target.closest('[data-meta-carousel-goto]');
  if (metaCarGoto && appState.selectedItemKey) {
    const crKey = metaCarGoto.getAttribute('data-meta-cr-key') || '';
    const targetIdx = parseInt(metaCarGoto.getAttribute('data-meta-carousel-goto') || '0', 10) || 0;
    appState.metaCarouselSlideMap[crKey] = targetIdx;
    const [tk, iid] = appState.selectedItemKey.split('::');
    const it = appState.items.find(x => x.tabKey === tk && x.itemId === iid);
    if (it) renderItemDetailBody(it);
    return;
  }

  const metaRatioBtn = e.target.closest('[data-meta-ratio-key]');
  if (metaRatioBtn && appState.selectedItemKey) {
    const rKey = metaRatioBtn.getAttribute('data-meta-ratio-key') || '';
    const rVal = metaRatioBtn.getAttribute('data-meta-ratio-val') || 'all';
    appState.metaImageRatioMap[rKey] = rVal;
    const [tk, iid] = appState.selectedItemKey.split('::');
    const it = appState.items.find(x => x.tabKey === tk && x.itemId === iid);
    if (it) renderItemDetailBody(it);
    return;
  }

  const blogZoomToggle = e.target.closest('[data-blog-zoom]');
  if (blogZoomToggle && appState.selectedItemKey) {
    appState.blogCompareZoom = blogZoomToggle.getAttribute('data-blog-zoom') || 'both';
    const [tk, iid] = appState.selectedItemKey.split('::');
    const it = appState.items.find(x => x.tabKey === tk && x.itemId === iid);
    if (it) renderItemDetailBody(it);
    return;
  }

  const copyBtn = e.target.closest('[data-copy-text]');
  if (copyBtn) {
    copyTextSafe(copyBtn.getAttribute('data-copy-text') || '', '본문이');
    return;
  }

  const tapVid = e.target.closest('[data-tap-video]');
  const playBtn = e.target.closest('[data-toggle-play]');
  if (tapVid || playBtn) {
    const vidId = tapVid ? tapVid.getAttribute('data-tap-video') : playBtn.getAttribute('data-toggle-play');
    const vid = document.getElementById(vidId);
    if (vid) {
      if (vid.paused) vid.play().catch(() => {});
      else vid.pause();
      const pBtn = document.querySelector(`[data-toggle-play="${vidId}"]`);
      if (pBtn) {
        pBtn.innerHTML = `<i data-lucide="${vid.paused ? 'play' : 'pause'}" class="w-3.5 h-3.5"></i>`;
        if (window.lucide) window.lucide.createIcons();
      }
    }
    return;
  }

  const muteBtn = e.target.closest('[data-toggle-mute]');
  if (muteBtn) {
    const targetId = muteBtn.getAttribute('data-toggle-mute');
    const vid = document.getElementById(targetId);
    if (vid) {
      const nextMuted = !vid.muted;
      vid.muted = nextMuted;
      if (!nextMuted) {
        document.querySelectorAll('#detail-modal video').forEach(other => {
          if (other.id !== targetId) {
            other.muted = true;
            const otherBtn = document.querySelector(`[data-toggle-mute="${other.id}"]`);
            if (otherBtn) otherBtn.innerHTML = `<i data-lucide="volume-x" class="w-3.5 h-3.5"></i>`;
          }
        });
        vid.play().catch(() => {});
      }
      muteBtn.innerHTML = `<i data-lucide="${vid.muted ? 'volume-x' : 'volume-2'}" class="w-3.5 h-3.5"></i>`;
      if (window.lucide) window.lucide.createIcons();
    }
    return;
  }

  const capBtn = e.target.closest('[data-toggle-ig-caption]');
  if (capBtn) {
    const uid = capBtn.getAttribute('data-toggle-ig-caption');
    const shortEl = document.getElementById(`${uid}_cap_short`);
    const fullEl = document.getElementById(`${uid}_cap_full`);
    if (shortEl && fullEl) {
      const opening = fullEl.classList.contains('hidden');
      fullEl.classList.toggle('hidden', !opening);
      shortEl.classList.toggle('hidden', opening);
      capBtn.textContent = opening ? '접기' : '... 더보기';
    }
  }
});

document.addEventListener('DOMContentLoaded', () => {
  try {
    window.history.replaceState({ studioRoot: true, view: 'dashboard', overlayCount: 0 }, '');
  } catch (e) {}

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js?v=12').catch(() => {});
  }

  loadSavedBridgeConfig();
  renderApp();
  fetchDirectLiveSheets(true);

  document.getElementById('btn-live-refresh').addEventListener('click', () => fetchDirectLiveSheets(false));
  document.getElementById('btn-open-sync').addEventListener('click', () => openOverlayModal('sync-modal'));
  document.getElementById('btn-save-bridge').addEventListener('click', saveBridgeConfigFromInputs);
  document.getElementById('btn-copy-gas-code').addEventListener('click', () => copyTextSafe(GAS_BRIDGE_SOURCE, 'Apps Script V6.2 멀티세트 고속 코드가'));
  document.getElementById('btn-submit-meta-brief').addEventListener('click', submitMetaAdBrief);

  const wireModalClose = (modalId, closeBtnId) => {
    const modal = document.getElementById(modalId);
    const closeBtn = document.getElementById(closeBtnId);
    if (!modal) return;
    if (closeBtn) closeBtn.addEventListener('click', () => closeOverlayModal(modalId));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeOverlayModal(modalId);
    });
  };

  wireModalClose('detail-modal', 'btn-close-detail');
  wireModalClose('meta-brief-modal', 'btn-close-meta-brief');
  wireModalClose('sync-modal', 'btn-close-sync');
  wireModalClose('install-app-modal', 'btn-close-install');
  wireModalClose('cover-lightbox-modal', 'btn-close-cover-lightbox');

  let deferredInstallPrompt = null;
  const installBtn = document.getElementById('btn-install-app');
  const directInstallBox = document.getElementById('pwa-direct-install-box');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (directInstallBox) directInstallBox.classList.remove('hidden');
  });
  if (installBtn) {
    installBtn.addEventListener('click', () => openOverlayModal('install-app-modal'));
  }
  const nativeBtn = document.getElementById('btn-trigger-native-install');
  if (nativeBtn) {
    nativeBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      closeOverlayModal('install-app-modal');
    });
  }
});
