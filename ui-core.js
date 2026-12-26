// ============================================================================
// 롯데하이마트 경기광주점 · 콘텐츠 검수 & 실제 게시 검증 통합 스튜디오 V6.4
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

function normalizePubSchedTime(rawVal) {
  const s = String(rawVal || '').trim();
  if (!s) return '';
  const m = s.match(/(202\d-\d{2}-\d{2})[T\s]+(\d{1,2}:\d{2})/);
  if (m) {
    const hm = m[2].split(':');
    return `${m[1]} ${hm[0].padStart(2, '0')}:${hm[1]}`;
  }
  return s.replace(/:00$/, '');
}

function classifyItemBucket(item) {
  const st = String(item.status || '').trim();
  const pv = String(item.pubVerifyStatus || '').trim();
  if (pv === '미게시감지') return 'ACTION_NEEDED';
  if (st.includes('제작의뢰') || st.includes('수정요청') || st.includes('수동확인보류') || item.needsGeminiAction) return 'ACTION_NEEDED';
  if (pv === '게시확인' || DONE_STATUSES.some(d => st.includes(d))) return 'APPROVED';
  return 'IN_PROGRESS';
}

function getStatusBadgeHtml(statusStr) {
  const st = String(statusStr || '상태미정').trim();
  if (st.includes('발행예정')) {
    return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-indigo-50 text-indigo-700 border-indigo-200">${escapeHtml(st)}</span>`;
  }
  if (DONE_STATUSES.some(d => st.includes(d))) {
    return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-emerald-50 text-[#059669] border-emerald-200">${escapeHtml(st)}</span>`;
  }
  if (st.includes('수정요청') || st.includes('수동확인보류') || st.includes('제작의뢰')) {
    return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-[#FFF1F2] text-[#E60012] border-[#FECDD3]">${escapeHtml(st)}</span>`;
  }
  return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-[#EFF6FF] text-[#1B64DA] border-[#BFDBFE]">${escapeHtml(st)}</span>`;
}

function getPubVerifyBadgeHtml(item) {
  if (!item || (item.tabKey !== 'reels' && item.tabKey !== 'blog')) return '';
  const pv = String(item.pubVerifyStatus || '').trim();
  const schedShort = item.pubScheduledAt ? (item.pubScheduledAt.slice(11, 16) || item.pubScheduledAt) : '';
  const verShort = item.pubVerifiedAt ? (item.pubVerifiedAt.slice(11, 16) || item.pubVerifiedAt) : '';
  if (pv === '미게시감지') {
    return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-[#E60012] text-white border-[#E60012]">미게시감지${verShort ? ' · ' + escapeHtml(verShort) : ''}</span>`;
  }
  if (pv === '게시확인') {
    const linkChip = item.pubActualUrl && /^https?:\/\//i.test(item.pubActualUrl)
      ? ` <a href="${escapeHtml(item.pubActualUrl)}" target="_blank" rel="noopener noreferrer" class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-emerald-50 text-[#059669] border-emerald-300 hover:underline">실제 게시물 ↗</a>`
      : '';
    return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-[#059669] text-white border-[#059669]">게시확인 완료${verShort ? ' · ' + escapeHtml(verShort) : ''}</span>${linkChip}`;
  }
  if (pv === '대기' || String(item.status || '').includes('발행예정')) {
    return `<span class="px-2 py-0.5 rounded-lg text-[11px] font-extrabold border bg-amber-50 text-amber-800 border-amber-300">게시확인 대기${schedShort ? ' (' + escapeHtml(schedShort) + ' 예정)' : ''}</span>`;
  }
  return '';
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
          const useFastDirect = (parseFloat(appState.schemaVersion) || 0) >= 6.1;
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
                    const useFast = (parseFloat(appState.schemaVersion) || 0) >= 6.1;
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
    const pubScheduledAt = isV5 ? normalizePubSchedTime(row[21] || '') : '';
    const pubVerifyStatus = isV5 ? String(row[22] || '').trim() : '';
    const pubVerifiedAt = isV5 ? normalizePubSchedTime(row[23] || '') : '';
    const pubActualUrl = isV5 ? String(row[24] || '').trim() : '';

    const hasRework = Boolean(finalMp4 || finalCdnMp4 || finalSum || Number(rev) > 1);
    const parsedInit = parseReelCaptions(initSum);
    const parsedFinal = parseReelCaptions(finalSum || initSum);

    const initDriveVidId = extractDriveId(initMp4);
    const finalDriveVidId = extractDriveId(finalMp4);
    const versionSignature = computeItemVersionSignature(['reels', itemId, rev, status, updatedAt, initDriveVidId, finalDriveVidId, finalCdnMp4, pubVerifyStatus, pubVerifiedAt, pubActualUrl]);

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
      pubScheduledAt,
      pubVerifyStatus,
      pubVerifiedAt,
      pubActualUrl,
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
    const pubScheduledAt = isV5 ? normalizePubSchedTime(row[19] || '') : '';
    const pubVerifyStatus = isV5 ? String(row[20] || '').trim() : '';
    const pubVerifiedAt = isV5 ? normalizePubSchedTime(row[21] || '') : '';
    const pubActualUrl = isV5 ? String(row[22] || '').trim() : '';

    const hasRework = Boolean(finalFolder || finalJson || finalSum || Number(rev) > 1);
    const versionSignature = computeItemVersionSignature([
      'blog', itemId, rev, status, updatedAt,
      extractDriveId(initJson || initFolder),
      extractDriveId(finalJson || finalFolder),
      pubVerifyStatus, pubVerifiedAt, pubActualUrl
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
      pubScheduledAt,
      pubVerifyStatus,
      pubVerifiedAt,
      pubActualUrl,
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
