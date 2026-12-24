// ============================================================================
// 롯데하이마트 경기광주점 · 콘텐츠 검수 & 메타광고 스튜디오 V6.0
// 1) 핸드폰 물리·제스처 [뒤로가기] 완벽 대응 (History API 스택: 커버팝업 → 상세모달 → 이전메뉴 → 현황판)
// 2) [직전 신호 메일 재발송] 전용 푸시 (action=resend_last_mail: 상태 유지 + 처리잠금 초기화 + 메일 즉시 재전송)
// 3) 릴스 최초본 & 최종본 양쪽 <video> 동시 재생 (Drive MP4 -> Apps Script video_b64 -> Blob URL) + 커버 이미지 원본 팝업
// 4) GitHub 정적 파일 적재 0% · 구글 드라이브(03_블로그_원고스테이징/날짜/최초본·최종본) post_data.json 직결 실제 네이버 블로그 모바일(스마트에디터 ONE) 1:1 미리보기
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
  // 최상단 모달이면 history.back()을 호출해 브라우저 히스토리 스택과 1:1 동기화 (이중 뒤로가기 방지)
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
  // 1순위: 열려 있는 최상단 팝업/모달(커버 팝업 -> 상세 비교 모달 등)부터 한 겹씩 닫기
  if (appState.overlayStack.length > 0) {
    const topModal = appState.overlayStack.pop();
    hideOverlayDomOnly(topModal);
    updateBackBtnVisibility();
    return;
  }
  // 2순위: 메뉴 탭 이동 복귀 (예: 릴스/블로그 -> 직전 탭 또는 현황판)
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
// 공통 유틸리티 & 드라이브 ID / 미디어 변환
// ============================================================================
const DONE_STATUSES = ['최종승인', '발행완료', '교차잠금반영완료', '예약완료', '예약세팅완료', '발송완료'];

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

function resolveBlogImageSrc(block, highRes) {
  if (!block) return '';
  if (block.inline_src && block.inline_src.startsWith('data:')) return block.inline_src;
  const did = extractDriveId(block.drive_id || block.url || block.view_url || '');
  if (did && appState.driveProxyCache[did]) {
    return appState.driveProxyCache[did];
  }
  if (block.cdn_url && (block.cdn_url.startsWith('data:') || block.cdn_url.startsWith('https://'))) return block.cdn_url;
  if (did) return `https://drive.google.com/thumbnail?id=${did}&sz=${highRes ? 'w1600' : 'w1200'}`;
  return block.url || '';
}

function resolveCoverSrc(coverOrLink, highRes) {
  const s = String(coverOrLink || '').trim();
  if (!s) return '';
  if (s.startsWith('data:')) return s;
  const did = extractDriveId(s);
  if (did && appState.driveProxyCache[did]) return appState.driveProxyCache[did];
  if (did) return `https://drive.google.com/thumbnail?id=${did}&sz=${highRes ? 'w1600' : 'w1080'}`;
  return s;
}

function resolveReelPlayableVideoSrc(verObj) {
  if (!verObj) return '';
  if (verObj.cdnVideoUrl && /^https?:\/\/.*\.mp4(\?|$)/i.test(verObj.cdnVideoUrl)) {
    return verObj.cdnVideoUrl;
  }
  if (verObj.videoUrl && (/^blob:/i.test(verObj.videoUrl) || /^https?:\/\/.*\.mp4(\?|$)/i.test(verObj.videoUrl))) {
    return verObj.videoUrl;
  }
  const did = extractDriveId(verObj.driveVideoUrl || '');
  if (did && appState.driveVideoBlobCache[did]) {
    return appState.driveVideoBlobCache[did];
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
  // config: { title, mode: 'initial'|'final'|'both'|'single', initialSrc, finalSrc, singleSrc, initialLabel, finalLabel }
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

    if (cur === 'both') {
      bodyEl.innerHTML = `
        <div class="side-by-side-grid">
          <div class="space-y-1.5 text-center">
            <div class="inline-block px-2 py-0.5 rounded bg-[#FFF1F2] text-[#E60012] text-xs font-extrabold">${escapeHtml(cfg.initialLabel || '최초본 커버')}</div>
            <img src="${escapeHtml(cfg.initialSrc)}" referrerpolicy="no-referrer" alt="최초본 커버" class="w-full max-h-[76vh] object-contain rounded-2xl border border-white/15 bg-black/40 mx-auto">
          </div>
          <div class="space-y-1.5 text-center">
            <div class="inline-block px-2 py-0.5 rounded bg-emerald-50 text-[#059669] text-xs font-extrabold">${escapeHtml(cfg.finalLabel || '최종본 커버')}</div>
            <img src="${escapeHtml(cfg.finalSrc)}" referrerpolicy="no-referrer" alt="최종본 커버" class="w-full max-h-[76vh] object-contain rounded-2xl border border-white/15 bg-black/40 mx-auto">
          </div>
        </div>
      `;
    } else {
      const targetSrc = cur === 'initial' ? cfg.initialSrc : cfg.finalSrc;
      const targetLbl = cur === 'initial' ? (cfg.initialLabel || '최초본 커버') : (cfg.finalLabel || '최종본 커버');
      bodyEl.innerHTML = `
        <div class="space-y-2 text-center">
          <div class="inline-block px-2.5 py-0.5 rounded bg-white/15 text-white text-xs font-extrabold">${escapeHtml(targetLbl)}</div>
          <img src="${escapeHtml(targetSrc)}" referrerpolicy="no-referrer" alt="${escapeHtml(targetLbl)}" class="max-w-full max-h-[78vh] object-contain rounded-2xl border border-white/15 bg-black/40 mx-auto">
        </div>
      `;
    }
  } else {
    tabsEl.innerHTML = '';
    const src = cfg.singleSrc || cfg.finalSrc || cfg.initialSrc || '';
    bodyEl.innerHTML = `
      <div class="text-center">
        <img src="${escapeHtml(src)}" referrerpolicy="no-referrer" alt="원본 이미지" class="max-w-full max-h-[80vh] object-contain rounded-2xl border border-white/15 bg-black/40 mx-auto">
      </div>
    `;
  }
  if (window.lucide) window.lucide.createIcons();
}

// ============================================================================
// Apps Script V6.0 실시간 미디어 & 원고 동기화 (드라이브 MP4 양쪽 동시 스트리밍 + 블로그 post_data 직결)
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

async function hydrateItemMediaViaBridge(item) {
  if (!appState.bridgeUrl || !item) return;
  const itemKey = `${item.tabKey}::${item.itemId}`;
  const sep = appState.bridgeUrl.includes('?') ? '&' : '?';
  let changed = false;

  appState.hydratingItemKeys[itemKey] = true;
  if (appState.selectedItemKey === itemKey) renderItemDetailBody(item);

  try {
    if (item.tabKey === 'blog') {
      const fetchPostIfMissing = async (verObj, verLabel) => {
        if (!verObj || verObj.post_data) return;
        const jsonId = extractDriveId(verObj.jsonLink || '');
        const folderId = extractDriveId(verObj.folderLink || '');
        const dateHint = item.scheduledDate || item.workDate || '';
        if (!jsonId && !folderId && !/^202\d-\d{2}-\d{2}$/.test(dateHint)) return;
        try {
          const r = await fetch(`${appState.bridgeUrl}${sep}action=post_json&pin=${encodeURIComponent(appState.bridgePin)}&id=${encodeURIComponent(jsonId || folderId)}&folder=${encodeURIComponent(folderId)}&date=${encodeURIComponent(dateHint)}&ver=${encodeURIComponent(verLabel)}`);
          if (r.ok) {
            const d = await r.json();
            if (d && d.ok && d.post_data) {
              verObj.post_data = d.post_data;
              appState.driveAuthorized = true;
              changed = true;
            } else if (d && d.error === 'DRIVE_AUTH_REQUIRED') {
              appState.driveAuthorized = false;
              appState.driveAuthError = d.message || '드라이브 권한 승인이 필요합니다.';
              changed = true;
            }
          }
        } catch (e) {}
      };

      await Promise.all([
        fetchPostIfMissing(item.initialVer, item.hasRework ? '최초본' : '최종본'),
        item.hasRework ? fetchPostIfMissing(item.finalVer, '최종본') : Promise.resolve()
      ]);

      const activePost = (item.finalVer && item.finalVer.post_data) || (item.initialVer && item.initialVer.post_data);
      if (activePost && activePost.title) {
        item.displayTitle = activePost.title;
      }

      // 원고 본문이 도착하자마자 모달을 즉시 1차 렌더링 (썸네일 URL로 0초 표시 후 고화질 Base64 보강)
      if (changed && appState.selectedItemKey === itemKey) {
        renderItemDetailBody(item);
      }

      const driveIdsToLoad = [];
      [item.initialVer, item.finalVer].forEach(vo => {
        if (!vo || !vo.post_data || !Array.isArray(vo.post_data.blocks)) return;
        vo.post_data.blocks.forEach(b => {
          if (b.type !== 'image' || b.inline_src) return;
          const did = extractDriveId(b.drive_id || b.url || b.view_url || '');
          if (did && !appState.driveProxyCache[did] && !driveIdsToLoad.includes(did)) {
            driveIdsToLoad.push(did);
          }
        });
      });

      if (driveIdsToLoad.length > 0) {
        for (let i = 0; i < driveIdsToLoad.length; i += 6) {
          const chunk = driveIdsToLoad.slice(i, i + 6);
          try {
            const r = await fetch(`${appState.bridgeUrl}${sep}action=batch_media_b64&pin=${encodeURIComponent(appState.bridgePin)}&w=1000&ids=${encodeURIComponent(chunk.join(','))}`);
            if (r.ok) {
              const d = await r.json();
              if (d && d.images && Object.keys(d.images).length > 0) {
                Object.assign(appState.driveProxyCache, d.images);
                changed = true;
              }
              if (d && d.authError) {
                appState.driveAuthorized = false;
                appState.driveAuthError = d.authError;
              }
            }
          } catch (e) {}
        }
      }

      if (activePost && Array.isArray(activePost.blocks)) {
        const firstImg = activePost.blocks.find(b => b.type === 'image');
        if (firstImg) item.thumbUrl = resolveBlogImageSrc(firstImg);
      }
    } else if (item.tabKey === 'reels' || item.tabKey === 'meta') {
      // 1) 커버 이미지 Base64 프록시 보강
      const coverIds = [
        extractDriveId(item.initialVer && item.initialVer.coverLink),
        extractDriveId(item.finalVer && item.finalVer.coverLink)
      ].filter(id => id && !appState.driveProxyCache[id]);

      const coverPromise = coverIds.length > 0
        ? fetch(`${appState.bridgeUrl}${sep}action=batch_media_b64&pin=${encodeURIComponent(appState.bridgePin)}&w=960&ids=${encodeURIComponent(coverIds.join(','))}`)
            .then(r => r.ok ? r.json() : null)
            .then(d => {
              if (d && d.images && Object.keys(d.images).length > 0) {
                Object.assign(appState.driveProxyCache, d.images);
                item.thumbUrl = resolveCoverSrc((item.finalVer && item.finalVer.coverLink) || (item.initialVer && item.initialVer.coverLink));
                changed = true;
              }
            })
            .catch(() => {})
        : Promise.resolve();

      // 2) ★ 릴스 최초본(v1) / 최종본(v2) 중 공개 .mp4 CDN이 없는 구글 드라이브 MP4를 Blob URL로 스트리밍해 양쪽 동시 재생!
      const streamDriveReelVideo = async (verObj, verLabel) => {
        if (!verObj) return;
        if (resolveReelPlayableVideoSrc(verObj)) return; // 이미 CDN mp4 또는 캐시된 blob 존재
        const vidDriveId = extractDriveId(verObj.driveVideoUrl || '');
        const dateHint = item.scheduledDate || item.workDate || '';
        const cacheKey = vidDriveId || `${item.itemId}_${verLabel}`;
        if (!vidDriveId && !/^202\d-\d{2}-\d{2}$/.test(dateHint)) return;
        if (appState.videoLoadingIds[cacheKey]) return;

        appState.videoLoadingIds[cacheKey] = true;
        if (appState.selectedItemKey === itemKey) renderItemDetailBody(item);

        try {
          const r = await fetch(`${appState.bridgeUrl}${sep}action=video_b64&pin=${encodeURIComponent(appState.bridgePin)}&id=${encodeURIComponent(vidDriveId)}&date=${encodeURIComponent(dateHint)}&ver=${encodeURIComponent(verLabel)}`);
          if (r.ok) {
            const d = await r.json();
            if (d && d.ok && d.b64) {
              const blobUrl = base64ToVideoBlobUrl(d.b64, d.mimeType || 'video/mp4');
              if (vidDriveId) appState.driveVideoBlobCache[vidDriveId] = blobUrl;
              if (d.fileId) appState.driveVideoBlobCache[d.fileId] = blobUrl;
              verObj.videoUrl = blobUrl;
              appState.driveAuthorized = true;
              changed = true;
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
          delete appState.videoLoadingIds[cacheKey];
        }
      };

      await Promise.all([
        coverPromise,
        item.tabKey === 'reels' ? streamDriveReelVideo(item.initialVer, '최초본') : Promise.resolve(),
        (item.tabKey === 'reels' && item.hasRework) ? streamDriveReelVideo(item.finalVer, '최종본') : Promise.resolve()
      ]);
    }
  } finally {
    delete appState.hydratingItemKeys[itemKey];
    if (appState.selectedItemKey === itemKey) {
      renderItemDetailBody(item);
      syncPlayAllVisibleReelVideos();
    }
    if (changed) {
      renderApp();
    }
  }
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
// V6.0 시트 스키마 파서 (최초본 vs 수정최종본 분리 + Apps Script 사전 동봉 post_data 즉시 바인딩)
// ============================================================================
function buildMergedStateV5(raw) {
  const merged = [];
  const seenIds = new Set();
  const preloadBlogs = raw.blogPostMap || appState.blogPostPreloadMap || {};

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
    seenIds.add(`plan::${itemId}`);
    merged.push({
      source: 'inspection',
      tabKey: 'plan',
      itemId,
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

  // 2) 02_릴스_영상검수 (최초본 Drive MP4 + 최종본 CDN/Drive MP4 양쪽 동시 재생 대응)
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

    seenIds.add(`reels::${itemId}`);
    merged.push({
      source: 'inspection',
      tabKey: 'reels',
      itemId,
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
        videoUrl: (initDriveVidId && appState.driveVideoBlobCache[initDriveVidId]) || (/^https?:\/\/.*\.mp4(\?|$)/i.test(initMp4) ? initMp4 : ''),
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
        videoUrl: finalCdnMp4 || (finalDriveVidId && appState.driveVideoBlobCache[finalDriveVidId]) || (/^https?:\/\/.*\.mp4(\?|$)/i.test(finalMp4) ? finalMp4 : ''),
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

  // 3) 03_블로그_원고검수 (Apps Script 사전 동봉 post_data + 실시간 post_json 직결)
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
    const prevExisting = appState.items.find(x => x.tabKey === 'blog' && x.itemId === itemId);
    const preloaded = preloadBlogs[itemId] || {};
    const cachedInitPost = preloaded.initial || (prevExisting && prevExisting.initialVer ? prevExisting.initialVer.post_data : null);
    const cachedFinalPost = preloaded.final || (prevExisting && prevExisting.finalVer ? prevExisting.finalVer.post_data : null);
    const activePost = cachedFinalPost || cachedInitPost;
    const firstImgBlock = activePost && Array.isArray(activePost.blocks) ? activePost.blocks.find(b => b.type === 'image') : null;

    seenIds.add(`blog::${itemId}`);
    merged.push({
      source: 'inspection',
      tabKey: 'blog',
      itemId,
      workDate,
      scheduledDate: normalizeDateOnly(scheduledRaw, itemId),
      scheduledRaw,
      rev,
      status,
      lastToken,
      hasRework,
      displayTitle: (activePost && activePost.title) || parseBlogTitle(finalSum || initSum, itemId),
      activeScore: (hasRework ? finalScore : initScore) || finalScore || initScore,
      thumbUrl: resolveBlogImageSrc(firstImgBlock),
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
    seenIds.add(`meta::${itemId}`);
    merged.push({
      source: 'inspection',
      tabKey: 'meta',
      itemId,
      workDate,
      scheduledDate: normalizeDateOnly(scheduledRaw || workDate, itemId),
      scheduledRaw: scheduledRaw || workDate,
      adType,
      rev,
      status,
      lastToken,
      brief,
      hasRework,
      displayTitle: `[${adType}] ${(finalCopy || initCopy || brief || itemId).split('\n')[0].slice(0, 66)}`,
      activeScore: finalScore || initScore,
      thumbUrl: resolveCoverSrc(finalMedia || initMedia),
      initialVer: {
        rev: rev === '0' ? '0' : '1',
        folderLink: initFolder,
        mediaLink: initMedia,
        coverLink: initMedia,
        copyText: initCopy,
        score: initScore,
        directive: initDirective
      },
      finalVer: hasRework ? {
        rev,
        folderLink: finalFolder,
        mediaLink: finalMedia,
        coverLink: finalMedia,
        copyText: finalCopy,
        score: finalScore || initScore,
        fixNote: geminiNote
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

    merged.push({
      source: 'approved_archive',
      tabKey: 'reels',
      itemId,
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

    const prevExisting = appState.items.find(x => x.tabKey === 'blog' && x.itemId === itemId);
    const cachedInitPost = prevExisting && prevExisting.initialVer ? prevExisting.initialVer.post_data : null;
    const firstImg = cachedInitPost && Array.isArray(cachedInitPost.blocks) ? cachedInitPost.blocks.find(b => b.type === 'image') : null;
    const note = String(r[12] || '').trim();
    const urlMatch = note.match(/https:\/\/blog\.naver\.com\/[^\s)·]+/);

    merged.push({
      source: 'approved_archive',
      tabKey: 'blog',
      itemId,
      workDate: normalizeDateOnly(pubTime, itemId),
      scheduledDate: normalizeDateOnly(pubTime, itemId),
      scheduledRaw: pubTime,
      rev: '1',
      status: '발행완료',
      hasRework: false,
      displayTitle: r[2],
      activeScore: String(r[9] || '100').replace(/[^0-9]/g, '') || '100',
      thumbUrl: resolveBlogImageSrc(firstImg),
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
// 실시간 시트 · Apps Script V6.0 동기화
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
              const isV6 = String(d.schemaVersion || '') === '6.0';
              if (!isV6) {
                appState.apiUpgradeNeeded = true;
              }
              if (typeof d.driveAuthorized === 'boolean') {
                appState.driveAuthorized = d.driveAuthorized;
                appState.driveAuthError = d.driveAuthError || '';
              }
              if (d.blog_post_Map && typeof d.blog_post_Map === 'object') {
                appState.blogPostPreloadMap = d.blog_post_Map;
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
                : (isV6 ? 'API V6 실시간 연결됨' : 'API V5 연결됨 (V6 업데이트 권장)');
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
              sourceLabel = '구형 API 연결됨 (V6 코드 교체 필요)';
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
      if (openIt) renderItemDetailBody(openIt);
    }

    if (!silent) {
      if (rawData) showToast(`시트·드라이브 실시간 동기화 완료 (${built.merged.length}건)`);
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
        showToast('직전 메일 재발송 기능을 쓰려면 Apps Script V6.0 코드로 업데이트해 주세요.');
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
          <p class="text-[#475569]">[API 설정]에서 Apps Script V6.0 코드를 붙여넣고 웹앱 주소를 저장하면 드라이브 원본 영상과 네이버 블로그 미리보기가 즉시 연동됩니다.</p>
        </div>
        <button type="button" data-open-api-modal="1" class="tactile h-9 px-3.5 rounded-xl bg-[#1B64DA] text-white font-extrabold shrink-0 cursor-pointer">API 설정 열기</button>
      </div>
    `;
  }
  if (!appState.driveAuthorized) {
    return `
      <div class="rounded-[20px] border-2 border-amber-300 bg-[#FFFBEB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div class="space-y-1">
          <div class="font-extrabold text-[#92400E]">드라이브 읽기 권한 1회 승인이 필요합니다 (블로그 본문·릴스 최초본 영상 로딩용)</div>
          <p class="text-[#78350F] leading-relaxed">
            시트 연결은 완료되었으나 구글 보안 정책상 <strong>뮤즈검수 Apps Script 편집기</strong> 상단 <strong>[▷ 실행]</strong> 버튼을 딱 1번 눌러 <strong>드라이브 권한 [허용]</strong> 후 <strong>[배포 관리 &gt; 연필 &gt; 새 버전 배포]</strong>를 해주셔야 드라이브 원고와 최초본 영상이 열립니다.
          </p>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" data-open-api-modal="1" class="tactile h-9 px-3 rounded-xl bg-[#131924] text-white font-extrabold cursor-pointer">V6 코드 · 안내 보기</button>
          <a href="${OFFICIAL_LINKS.museAppsScriptEditor}" target="_blank" rel="noopener noreferrer" class="tactile h-9 px-3 rounded-xl bg-[#D97706] text-white font-extrabold inline-flex items-center gap-1">
            편집기 열기 <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
          </a>
        </div>
      </div>
    `;
  }
  if (appState.apiUpgradeNeeded) {
    return `
      <div class="rounded-[20px] border border-amber-200 bg-amber-50/85 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div class="space-y-0.5">
          <div class="font-extrabold text-[#131924]">Apps Script V6.0 업데이트 권장 (최초본 영상 동시 재생 + 직전 메일 재발송 + 블로그 즉시 프리뷰)</div>
          <p class="text-[#475569]">[API 설정]에서 V6.0 코드를 복사해 뮤즈검수에 붙여넣고 <strong>[▷ 실행]</strong> 1회 후 새 버전으로 배포해 주세요.</p>
        </div>
        <button type="button" data-open-api-modal="1" class="tactile h-8 px-3 rounded-xl bg-[#131924] text-white font-extrabold shrink-0 cursor-pointer">V6 코드 복사하기</button>
      </div>
    `;
  }
  return '';
}

// ============================================================================
// 3. 릴스 9:16 클린 플레이어 (최초본 & 최종본 양쪽 동시 재생 + 커버 이미지 팝업 버튼!)
// ============================================================================
function buildCleanReelsPlayerHtml(opts) {
  const uid = 'ig_' + Math.random().toString(36).slice(2, 9);
  const videoUrl = String(opts.videoUrl || '').trim();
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

  let mediaLayerHtml = '';
  if (videoUrl) {
    mediaLayerHtml = `
      <video id="${uid}_vid" src="${escapeHtml(videoUrl)}" ${coverUrl ? `poster="${escapeHtml(coverUrl)}"` : ''} autoplay muted loop playsinline webkit-playsinline preload="auto" data-tap-video="${uid}_vid"></video>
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
      <img src="${escapeHtml(coverUrl)}" referrerpolicy="no-referrer" alt="릴스 커버" class="reel-fill">
      ${isVideoStreaming ? `
        <div class="absolute top-10 inset-x-2 z-20 flex justify-center">
          <span class="px-2.5 py-1 rounded-full bg-black/75 text-white text-[10px] font-extrabold border border-white/20 inline-flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-[#60A5FA] animate-ping"></span>드라이브 영상 불러오는 중...
          </span>
        </div>
      ` : (!appState.driveAuthorized || appState.apiUpgradeNeeded) ? `
        <div class="absolute top-10 inset-x-2 z-20 flex justify-center">
          <button type="button" data-open-api-modal="1" class="px-2.5 py-1 rounded-full bg-amber-500/95 text-white text-[10px] font-extrabold shadow cursor-pointer">
            V6 [▷실행] 후 동시 재생
          </button>
        </div>
      ` : ''}
    `;
  } else {
    mediaLayerHtml = `
      <div class="w-full h-full flex flex-col items-center justify-center text-white/75 p-4 text-center text-xs gap-2">
        <i data-lucide="film" class="w-6 h-6 text-white/50"></i>
        <span>${isVideoStreaming ? '드라이브 영상 로딩 중...' : '미디어 대기 중'}</span>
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

      <!-- 커버 이미지 팝업 버튼 + 드라이브 원본 새창 버튼 -->
      <div class="flex items-center justify-center gap-1.5 flex-wrap">
        ${highResCoverUrl ? `
          <button type="button" data-open-reel-cover="${escapeHtml(itemKey)}" data-cover-mode="${escapeHtml(coverMode)}" data-single-src="${escapeHtml(highResCoverUrl)}" class="tactile h-7 px-2.5 rounded-lg bg-white hover:bg-[#F8FAFC] text-[#131924] border border-[#CBD5E1] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shadow-2xs">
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
// 4. 실제 네이버 블로그 모바일(m.blog.naver.com · 스마트에디터 ONE) 1:1 미리보기 뷰어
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
          <span>${isHydrating ? '드라이브 원고 불러오는 중...' : '원고 연결 확인'}</span>
        </div>
        <div class="p-4 space-y-3 text-xs">
          ${isHydrating ? `
            <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#059669] font-bold flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-[#03C75A] animate-ping shrink-0"></span>
              <span>구글 드라이브 스테이징 폴더에서 실제 블로그 원고와 본문 이미지 7장을 불러오는 중입니다...</span>
            </div>
          ` : !appState.bridgeUrl ? `
            <div class="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[11.5px] text-[#1B64DA] space-y-2">
              <div class="font-extrabold">상단 [API 설정]에 Apps Script V6.0을 연결하면 실제 네이버 블로그 화면이 그대로 펼쳐집니다.</div>
              <button type="button" data-open-api-modal="1" class="tactile h-8 px-3 rounded-lg bg-[#1B64DA] text-white font-extrabold cursor-pointer">API 설정 열기</button>
            </div>
          ` : (!appState.driveAuthorized || appState.apiUpgradeNeeded) ? `
            <div class="p-3 rounded-xl bg-[#FFFBEB] border border-amber-300 text-[11.5px] text-[#92400E] space-y-2 leading-relaxed">
              <div class="font-extrabold">뮤즈검수 Apps Script에서 [▷ 실행] 권한 승인이 1회 필요합니다</div>
              <div>V6.0 코드를 붙여넣고 상단 <strong>[▷ 실행]</strong> 클릭 → <strong>[허용]</strong> → <strong>[새 버전 배포]</strong>만 누르면 드라이브의 <code>post_data.json</code>과 본문 이미지 전 장이 실제 네이버 블로그 화면으로 즉시 표시됩니다.</div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <button type="button" data-open-api-modal="1" class="tactile h-8 px-2.5 rounded-lg bg-[#131924] text-white font-extrabold cursor-pointer">V6 코드 복사</button>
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

  const blocksHtml = postData.blocks.map((b, idx) => {
    const type = b.type || 'paragraph';
    if (type === 'image') {
      const imgSrc = resolveBlogImageSrc(b, false);
      const zoomSrc = resolveBlogImageSrc(b, true);
      const isBanner = /banner/i.test(b.file_name || b.src || '') || Boolean(b.link);
      const isRep = Boolean(b.is_representative) || idx === 0;
      const imgTitle = b.caption || b.alt || `본문 이미지 ${idx + 1}`;
      return `
        <figure class="${sidePair ? 'my-3' : 'my-4'}">
          <div class="relative group cursor-pointer overflow-hidden ${isBanner ? 'rounded-xl' : 'rounded-xl'} border border-[#E5E7EB] bg-[#F8FAFC]" data-zoom-blog-img="${escapeHtml(zoomSrc)}" data-zoom-title="${escapeHtml(imgTitle)}">
            <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(b.alt || '')}" loading="lazy" referrerpolicy="no-referrer" class="w-full block">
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
      <!-- 실제 네이버 모바일 블로그 상단 앱바 -->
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

      <!-- 스마트에디터 ONE 문서 제목 & 프로필 헤더 -->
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

      <!-- 스마트에디터 ONE 본문 스크롤 영역 (이미지 클릭 시 고해상도 확대 팝업!) -->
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
      subText: `스마트에디터 실화면 양옆 비교 ${blogItems.filter(x => x.hasRework).length}건 · 승인완료 ${blogItems.filter(x => classifyItemBucket(x) === 'APPROVED').length}건`,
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

      <!-- 상단 4대 요약 숫자 보드 -->
      <div class="rounded-[22px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,25,36,0.025)] space-y-4">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h1 class="text-base sm:text-lg font-extrabold text-[#131924]">Gemini ↔ Muse 교차검수 통합 현황판</h1>
            <p class="text-xs text-[#64748B] mt-0.5">핸드폰 뒤로가기로 직전 화면 복귀가 가능하며, 메일 미감지 시 원클릭으로 직전 신호 메일을 다시 쏠 수 있습니다.</p>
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

      <!-- 4대 채널 바로가기 카드 -->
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
        <!-- 최근 검수 대장 항목 빠른 열기 & 직전 메일 재발송 바 -->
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

      <!-- 하단 폴더 · 시트 빠른 관리 바 -->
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
    reels: ['릴스 검수 · 발행 목록', '최초본과 수정최종본 영상을 양쪽 동시에 재생해 비교하고, 각 커버 이미지를 팝업으로 확대해 볼 수 있습니다.'],
    blog:  ['네이버 블로그 검수 · 발행 목록', '구글 드라이브(03_블로그_원고스테이징) 원본을 실시간으로 읽어 실제 모바일 네이버 블로그 화면 그대로 미리보기를 제공합니다.'],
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
  const modeBadge = it.hasRework
    ? `<span class="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1B64DA] text-[11px] font-extrabold border border-[#BFDBFE]">최초본(${escapeHtml(it.initialVer.score || '-')}점) ↔ 최종본(${escapeHtml(it.finalVer.score || '-')}점) 양옆 비교</span>`
    : `<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">단일 버전 (${it.rev === '0' ? '제작대기' : '1차 통과/원본'})</span>`;

  const btnLabel = it.hasRework ? '최초 ↔ 최종 양옆 비교' : '미리보기 열기';

  return `
    <article class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 shadow-[0_2px_10px_rgba(19,25,36,0.02)] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
      <div class="flex items-start gap-3 min-w-0 flex-1">
        ${it.thumbUrl ? `
          <button type="button" data-open-item="${escapeHtml(key)}" class="w-14 h-20 rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#0F172A] shrink-0 relative cursor-pointer">
            <img src="${escapeHtml(it.thumbUrl)}" referrerpolicy="no-referrer" alt="썸네일" class="w-full h-full object-cover">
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
// 상세 모달 렌더러 (양쪽 릴스 동시 재생 + 커버 팝업 + 실제 네이버 블로그 + 직전 메일 재푸시)
// ============================================================================
function openItemDetailModal(key) {
  const [tabKey, itemId] = String(key || '').split('::');
  const item = appState.items.find(it => it.tabKey === tabKey && it.itemId === itemId);
  if (!item) return;

  appState.selectedItemKey = key;
  appState.blogCompareZoom = 'both';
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

  hydrateItemMediaViaBridge(item);
}

function renderItemDetailBody(item) {
  const bodyEl = document.getElementById('detail-body');
  if (!bodyEl) return;

  const itemKey = `${item.tabKey}::${item.itemId}`;
  let mainCompareOrSingleHtml = '';

  if (item.tabKey === 'reels') {
    if (item.hasRework && item.finalVer) {
      const initPlaySrc = resolveReelPlayableVideoSrc(item.initialVer);
      const finalPlaySrc = resolveReelPlayableVideoSrc(item.finalVer);
      const initVidId = extractDriveId(item.initialVer.driveVideoUrl || '');
      const finalVidId = extractDriveId(item.finalVer.driveVideoUrl || '');
      const isInitStreaming = Boolean(appState.videoLoadingIds[initVidId || `${item.itemId}_최초본`]);
      const isFinalStreaming = Boolean(appState.videoLoadingIds[finalVidId || `${item.itemId}_최종본`]);

      mainCompareOrSingleHtml = `
        <div class="space-y-2.5">
          <!-- 상단 양쪽 동시 재생 컨트롤 & 커버 양옆 팝업 바 -->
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
      const playSrc = resolveReelPlayableVideoSrc(v);
      const vidId = extractDriveId(v.driveVideoUrl || '');
      const isStreaming = Boolean(appState.videoLoadingIds[vidId || `${item.itemId}_최초본`]);
      mainCompareOrSingleHtml = `
        <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div class="md:col-span-5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            ${buildCleanReelsPlayerHtml({
              itemKey,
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
    mainCompareOrSingleHtml = `
      <div class="space-y-3 text-xs">
        <div class="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/50 p-4 space-y-1.5">
          <div class="font-extrabold text-[#1B64DA]">Muse 메타광고 제작 의뢰서 (${escapeHtml(item.adType)})</div>
          <div class="whitespace-pre-line text-[#131924] leading-relaxed">${escapeHtml(item.brief || '-')}</div>
        </div>
        ${item.hasRework && item.finalVer ? `
          <div class="side-by-side-grid">
            <div class="rounded-2xl border border-[#FECDD3] bg-white p-3 space-y-2">
              <div class="font-extrabold text-[#E60012]">최초본 소재 (${escapeHtml(item.initialVer.score || '-')}점)</div>
              ${item.initialVer.coverLink ? `<img src="${escapeHtml(resolveCoverSrc(item.initialVer.coverLink))}" class="w-full rounded-xl border border-[#E2E8F0] cursor-pointer" data-zoom-blog-img="${escapeHtml(resolveCoverSrc(item.initialVer.coverLink, true))}" data-zoom-title="메타광고 최초본 소재">` : ''}
              <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.initialVer.copyText || '-')}</div>
            </div>
            <div class="rounded-2xl border border-emerald-200 bg-white p-3 space-y-2">
              <div class="font-extrabold text-[#059669]">최종본 소재 (${escapeHtml(item.finalVer.score || '-')}점)</div>
              ${item.finalVer.coverLink ? `<img src="${escapeHtml(resolveCoverSrc(item.finalVer.coverLink))}" class="w-full rounded-xl border border-[#E2E8F0] cursor-pointer" data-zoom-blog-img="${escapeHtml(resolveCoverSrc(item.finalVer.coverLink, true))}" data-zoom-title="메타광고 최종본 소재">` : ''}
              <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.finalVer.copyText || '-')}</div>
            </div>
          </div>
        ` : (item.initialVer.copyText || item.initialVer.folderLink ? `
          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
            <div class="font-extrabold text-[#131924]">제작된 메타광고 소재 · 카피</div>
            ${item.initialVer.coverLink ? `<img src="${escapeHtml(resolveCoverSrc(item.initialVer.coverLink))}" class="max-w-xs rounded-xl border border-[#E2E8F0] cursor-pointer" data-zoom-blog-img="${escapeHtml(resolveCoverSrc(item.initialVer.coverLink, true))}" data-zoom-title="메타광고 소재">` : ''}
            <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.initialVer.copyText || '-')}</div>
          </div>
        ` : '')}
      </div>
    `;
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

      <!-- 직전 메일 재발송 전용 원클릭 버튼 -->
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
  // 상단 헤더 뒤로 버튼 또는 모달 내부 이전/목록 버튼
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

  // 릴스 양쪽 0초부터 동시 재생
  if (e.target.closest('[data-sync-both-reels]')) {
    syncPlayAllVisibleReelVideos(true);
    showToast('최초본과 최종본을 0초부터 동시에 재생합니다.');
    return;
  }

  // 릴스 커버 이미지 팝업 열기 (최초본 / 최종본 / 양옆 비교)
  const reelCoverBtn = e.target.closest('[data-open-reel-cover]');
  if (reelCoverBtn) {
    const key = reelCoverBtn.getAttribute('data-open-reel-cover') || '';
    const mode = reelCoverBtn.getAttribute('data-cover-mode') || 'single';
    const [tk, iid] = key.split('::');
    const it = appState.items.find(x => x.tabKey === tk && x.itemId === iid);
    if (it) {
      const initCoverSrc = resolveCoverSrc(it.initialVer && it.initialVer.coverLink, true);
      const finalCoverSrc = resolveCoverSrc(it.finalVer && it.finalVer.coverLink, true);
      openCoverLightbox({
        title: `${it.itemId} 커버 이미지 원본 보기`,
        mode: (initCoverSrc && finalCoverSrc) ? mode : 'single',
        initialSrc: initCoverSrc,
        finalSrc: finalCoverSrc,
        singleSrc: reelCoverBtn.getAttribute('data-single-src') || finalCoverSrc || initCoverSrc,
        initialLabel: `최초본 (v1 · ${it.initialVer.score || '-'}점) 커버`,
        finalLabel: it.finalVer ? `최종본 (v${it.finalVer.rev} · ${it.finalVer.score || '-'}점) 커버` : '커버 이미지'
      });
    }
    return;
  }

  // 커버 팝업 내부 탭 전환 (최초본 / 최종본 / 양옆 비교)
  const lbModeBtn = e.target.closest('[data-lb-mode]');
  if (lbModeBtn && appState.lightboxData) {
    appState.lightboxData.mode = lbModeBtn.getAttribute('data-lb-mode');
    renderCoverLightboxContent();
    return;
  }

  // 네이버 블로그 본문 이미지 클릭 시 고해상도 확대 팝업
  const blogZoomImg = e.target.closest('[data-zoom-blog-img]');
  if (blogZoomImg) {
    openCoverLightbox({
      title: blogZoomImg.getAttribute('data-zoom-title') || '본문 이미지 확대 보기',
      mode: 'single',
      singleSrc: blogZoomImg.getAttribute('data-zoom-blog-img') || ''
    });
    return;
  }

  // 블로그 비교 뷰 확대 토글 (양옆 동시 비교 / 최초본 크게 / 최종본 크게)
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

  // 비디오 개별 탭 또는 재생/일시정지 버튼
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

  // 스마트 음소거 토글: 한쪽 소리를 켜면 다른 쪽 영상은 멈추지 않고 소리만 자동 음소거 (오디오 겹침 방지 + 동시 재생 유지!)
  const muteBtn = e.target.closest('[data-toggle-mute]');
  if (muteBtn) {
    const targetId = muteBtn.getAttribute('data-toggle-mute');
    const vid = document.getElementById(targetId);
    if (vid) {
      const nextMuted = !vid.muted;
      vid.muted = nextMuted;
      if (!nextMuted) {
        // 반대쪽 영상은 멈추지 않고 음소거만 적용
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
    navigator.serviceWorker.register('./sw.js?v=10').catch(() => {});
  }

  loadSavedBridgeConfig();
  renderApp();
  fetchDirectLiveSheets(true);

  document.getElementById('btn-live-refresh').addEventListener('click', () => fetchDirectLiveSheets(false));
  document.getElementById('btn-open-sync').addEventListener('click', () => openOverlayModal('sync-modal'));
  document.getElementById('btn-save-bridge').addEventListener('click', saveBridgeConfigFromInputs);
  document.getElementById('btn-copy-gas-code').addEventListener('click', () => copyTextSafe(GAS_BRIDGE_SOURCE, 'Apps Script V6.0 코드가'));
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
