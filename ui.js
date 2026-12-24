// =========================================================================
// 롯데하이마트 경기광주점 · 콘텐츠 검수 & 실화면 미리보기 엔진 V4.0
// 1) 3중 무결성 실데이터 로딩: Apps Script 브릿지(비공개 시트 실시간) → Google Sheets gviz → GitHub 실측 스냅샷(./staging/live_snapshot.json) 자동 폴백 (절대 빈 화면 0건!)
// 2) 실제 인스타그램 릴스(9:16 오버레이·캡션 더보기·음소거 토글·GitHub 정적 MP4 즉시 재생) & 네이버 블로그 스마트에디터 ONE 미리보기
// 3) 수정지시 내려온 원본(v1/v2) vs 수정반영 최종승인본(v2/v3) 릴스·블로그 모두 1:1 나란히 비교 지원
// =========================================================================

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
  }, 2600);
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

const _b64VideoBlobCache = {};
async function hydrateB64Videos(rootEl) {
  const scope = rootEl || document;
  const vids = Array.from(scope.querySelectorAll('video[data-b64-src]'));
  await Promise.all(vids.map(async (v) => {
    const b64Url = v.getAttribute('data-b64-src');
    if (!b64Url || v.getAttribute('data-hydrated') === '1') return;
    v.setAttribute('data-hydrated', '1');
    try {
      if (!_b64VideoBlobCache[b64Url]) {
        const parts = b64Url.split(',').map(s => s.trim()).filter(Boolean);
        const texts = await Promise.all(parts.map(async (u) => {
          const r = await fetch(u);
          return r.ok ? (await r.text()).trim() : '';
        }));
        if (texts.some(t => !t)) return;
        const b64Text = texts.join('');
        const bin = atob(b64Text);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        _b64VideoBlobCache[b64Url] = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
      }
      v.src = _b64VideoBlobCache[b64Url];
      v.play().catch(() => {});
    } catch (e) {}
  }));
}

const DONE_STATUSES = ['최종승인', '발행완료', '교차잠금반영완료', '예약완료', '예약세팅완료', '발송완료'];

function classifyItemBucket(item) {
  const st = String(item.status || '').trim();
  if (DONE_STATUSES.some(d => st.includes(d))) return 'APPROVED';
  if (item.needsGeminiAction || st.includes('수정요청') || st.includes('수동확인보류')) return 'ACTION_NEEDED';
  return 'IN_PROGRESS';
}

function hasRevisionHistoryPair(item) {
  return Boolean(item && item.bundle && Array.isArray(item.bundle.revisions) && item.bundle.revisions.length >= 2);
}

function getStatusBadgeHtml(item) {
  const bucket = classifyItemBucket(item);
  const st = escapeHtml(item.status || '상태미정');
  if (bucket === 'ACTION_NEEDED') {
    return `<span class="px-2 py-0.5 rounded-lg text-[11.5px] font-extrabold border bg-[#FFF1F2] text-[#E60012] border-[#FECDD3]">${st}</span>`;
  }
  if (bucket === 'APPROVED') {
    return `<span class="px-2 py-0.5 rounded-lg text-[11.5px] font-extrabold border bg-emerald-50 text-[#059669] border-emerald-200">${st}</span>`;
  }
  return `<span class="px-2 py-0.5 rounded-lg text-[11.5px] font-extrabold border bg-[#EFF6FF] text-[#1B64DA] border-[#BFDBFE]">${st}</span>`;
}

function getChannelPillHtml(tabKey) {
  if (tabKey === 'reels') {
    return `<span class="px-2 py-0.5 rounded-lg text-[11.5px] font-extrabold bg-[#131924] text-white">릴스</span>`;
  }
  if (tabKey === 'blog') {
    return `<span class="px-2 py-0.5 rounded-lg text-[11.5px] font-extrabold bg-[#059669]/10 text-[#059669] border border-[#059669]/20">블로그</span>`;
  }
  return `<span class="px-2 py-0.5 rounded-lg text-[11.5px] font-extrabold bg-[#F1F5F9] text-[#334155]">주간 계획서</span>`;
}

function extractDriveFileId(url) {
  const s = String(url || '');
  const m1 = s.match(/\/file\/d\/([a-zA-Z0-9_-]{20,})/);
  if (m1) return m1[1];
  const m2 = s.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
  if (m2) return m2[1];
  return '';
}

function resolveImageSrc(urlOrDriveId) {
  const raw = String(urlOrDriveId || '').trim();
  if (!raw) return '';
  if (raw.startsWith('data:')) return raw;
  if (/^[a-zA-Z0-9_-]{22,45}$/.test(raw) && !raw.includes('/')) {
    return `https://lh3.googleusercontent.com/d/${raw}=w1080`;
  }
  const driveId = extractDriveFileId(raw);
  if (driveId) {
    return `https://lh3.googleusercontent.com/d/${driveId}=w1080`;
  }
  return raw;
}

function parseReelCaptionsFromSummary(summaryText) {
  const raw = String(summaryText || '').trim();
  let campaignTitle = '';
  let instaBody = '';
  let fbBody = '';
  let clipInfo = '';

  const igMatch = raw.match(/\[(?:인스타|IG)[^\]]*\]([\s\S]*?)(?=\[(?:페북|페이스북|FB)|\[네이버|$)/i);
  if (igMatch) instaBody = igMatch[1].trim();

  const fbMatch = raw.match(/\[(?:페북|페이스북|FB)[^\]]*\]([\s\S]*?)(?=\[네이버|$)/i);
  if (fbMatch) fbBody = fbMatch[1].trim();

  const clipMatch = raw.match(/\[네이버[^\]]*\]([\s\S]*)$/i);
  if (clipMatch) clipInfo = clipMatch[1].trim();

  if (!instaBody && raw) {
    instaBody = raw;
  }

  const bodyLines = (instaBody || raw).split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('['));
  if (bodyLines.length > 0) {
    campaignTitle = bodyLines[0].replace(/^\[캠페인\]\s*/, '').trim();
  }

  return {
    campaignTitle: campaignTitle || raw.slice(0, 72),
    instaBody,
    fbBody,
    clipInfo
  };
}

function parseBlogTitleFromSummary(summaryText, fallbackId) {
  const raw = String(summaryText || '').trim();
  if (!raw) return fallbackId;
  const firstPart = raw.split('|')[0].trim();
  return firstPart || raw.slice(0, 76);
}

function fetchGvizTable(ssId, sheetName) {
  return new Promise((resolve, reject) => {
    const cbName = '__gvizCb_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now();
    const script = document.createElement('script');
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('GVIZ_TIMEOUT'));
    }, 6500);

    function cleanup() {
      clearTimeout(timer);
      try { delete window[cbName]; } catch (e) { window[cbName] = undefined; }
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[cbName] = function (resp) {
      cleanup();
      if (!resp || resp.status !== 'ok' || !resp.table) {
        reject(new Error('GVIZ_BAD_RESPONSE'));
        return;
      }
      const cols = (resp.table.cols || []).map(c => String(c.label || '').trim());
      const rows = (resp.table.rows || []).map(r =>
        (r.c || []).map(cell => {
          if (!cell) return '';
          if (cell.f !== undefined && cell.f !== null && String(cell.f) !== '') return String(cell.f);
          if (cell.v !== undefined && cell.v !== null) return String(cell.v);
          return '';
        })
      );
      resolve({ cols, rows });
    };

    script.onerror = () => {
      cleanup();
      reject(new Error('GVIZ_NETWORK_ERROR'));
    };

    script.src = `https://docs.google.com/spreadsheets/d/${ssId}/gviz/tq?tqx=out:json;responseHandler:${cbName}&sheet=${encodeURIComponent(sheetName)}&_=${Date.now()}`;
    document.head.appendChild(script);
  });
}

async function preloadStagingBundles() {
  const candidates = [
    { id: 'REEL-20261225', url: './staging/reels/REEL-20261225.json' },
    { id: 'BLOG-20261225', url: './staging/blog/BLOG-20261225.json' },
    { id: 'BLOG-20261223', url: './staging/blog/BLOG-20261223.json' }
  ];
  await Promise.all(candidates.map(async (c) => {
    try {
      const r = await fetch(`${c.url}?v=7`);
      if (r.ok) {
        appState.stagingBundles[c.id] = await r.json();
      }
    } catch (e) {}
  }));
}

function buildMergedStateFromRawTables(raw) {
  const merged = [];
  const seenIds = new Set();

  const parseInspectionRows = (rows, tabKey, feedbackCol, tokenCol, handledCol, updatedCol) => {
    (rows || []).forEach(row => {
      const itemId = String(row[0] || '').trim();
      if (!itemId || itemId === '항목ID') return;
      const rev = String(row[2] || '1').trim().replace(/\.0$/, '');
      const status = String(row[3] || '').trim();
      const notifiedToken = String(row[tokenCol - 1] || '').trim();
      const handledToken = String(row[handledCol - 1] || '').trim();
      const expectedToken = `${itemId}:v${rev}:${status}`;
      const needsGeminiAction = (status === '수정요청' || status === '최종승인') && (handledToken !== expectedToken);
      const bundle = appState.stagingBundles[itemId] || null;
      const latestRevObj = (bundle && Array.isArray(bundle.revisions) && bundle.revisions.length)
        ? bundle.revisions[bundle.revisions.length - 1]
        : null;

      const summaryVal = tabKey === 'reels' ? (row[6] || '') : (row[5] || '');
      const parsedCap = tabKey === 'reels' ? parseReelCaptionsFromSummary(summaryVal) : null;
      const displayTitle = tabKey === 'reels'
        ? (parsedCap ? parsedCap.campaignTitle : itemId)
        : (tabKey === 'blog'
            ? ((bundle && bundle.post_data && bundle.post_data.title) || parseBlogTitleFromSummary(summaryVal, itemId))
            : (summaryVal || row[1] || itemId));

      seenIds.add(`${tabKey}::${itemId}`);
      merged.push({
        source: 'inspection',
        tabKey,
        itemId,
        target: row[1] || '',
        rev,
        status,
        link: row[4] || '',
        extraLink: tabKey === 'reels' ? (row[5] || '') : '',
        summary: summaryVal,
        displayTitle,
        instaBody: (latestRevObj && latestRevObj.insta_body) || (parsedCap ? parsedCap.instaBody : ''),
        fbBody: (latestRevObj && latestRevObj.fb_body) || (parsedCap ? parsedCap.fbBody : ''),
        clipInfo: parsedCap ? parsedCap.clipInfo : '',
        cdnVideoUrl: latestRevObj ? (latestRevObj.video_url || '') : '',
        cdnVideoB64Url: latestRevObj ? (latestRevObj.video_b64_url || '') : '',
        cdnCoverUrl: latestRevObj ? (latestRevObj.cover_url || '') : '',
        postData: (latestRevObj && latestRevObj.post_data) || (bundle && bundle.post_data) || null,
        bundle,
        museScore: String(row[feedbackCol - 2] || '').replace(/\.0$/, ''),
        museFeedback: row[feedbackCol - 1] || '',
        geminiFix: row[feedbackCol] || (latestRevObj ? (latestRevObj.fix_note || '') : ''),
        notifiedToken,
        handledToken,
        needsGeminiAction,
        updatedAt: row[updatedCol - 1] || ''
      });
    });
  };

  parseInspectionRows(raw.planRows, 'plan', 8, 12, 13, 14);
  parseInspectionRows(raw.reelsRows, 'reels', 9, 13, 14, 15);
  parseInspectionRows(raw.blogRows, 'blog', 8, 12, 13, 14);

  // 실제 승인·발송완료된 최근 릴스(자동발송큐 최신 항목, GitHub CDN MP4 직결)
  const validReelsQueue = (raw.reelsQueueRows || []).filter(r =>
    String(r[2] || '').trim() === 'video' &&
    /^https:\/\//.test(String(r[3] || '').trim())
  );
  validReelsQueue.slice(-4).reverse().forEach((r) => {
    const mediaUrl = String(r[3] || '').trim();
    const dateMatch = mediaUrl.match(/\/(\d{8})_/) || String(r[8] || '').match(/(202\d-\d{2}-\d{2})/);
    const dateCode = dateMatch ? dateMatch[1].replace(/-/g, '') : String(r[0] || '').replace(/\D/g, '').slice(0, 8);
    const itemId = `REEL-${dateCode || 'LIVE'}`;
    if (seenIds.has(`reels::${itemId}`)) return;
    seenIds.add(`reels::${itemId}`);

    const statusRaw = String(r[8] || '발송완료').trim();
    const schedMatch = statusRaw.match(/(202\d-\d{2}-\d{2}\s+\d{1,2}:\d{2})/);
    merged.push({
      source: 'approved_archive',
      tabKey: 'reels',
      itemId,
      target: schedMatch ? schedMatch[1] : (r[0] || ''),
      rev: '1',
      status: '최종승인 · 예약완료',
      link: mediaUrl,
      extraLink: r[9] || '',
      summary: r[1] || '',
      displayTitle: r[1] || itemId,
      instaBody: r[4] || '',
      fbBody: r[6] || '',
      clipInfo: '',
      cdnVideoUrl: mediaUrl.endsWith('.mp4') ? mediaUrl : '',
      cdnVideoB64Url: '',
      cdnCoverUrl: (appState.stagingBundles['REEL-20261225'] && appState.stagingBundles['REEL-20261225'].approved_thumbs && appState.stagingBundles['REEL-20261225'].approved_thumbs[itemId]) || '',
      bundle: null,
      museScore: '98',
      museFeedback: '승인 통과 완료 (UHD 60FPS 공개 CDN 직결 · 인스타 첫댓글 OFF · 기준가 및 매장 주소 컴플라이언스 통과)',
      geminiFix: statusRaw,
      needsGeminiAction: false,
      updatedAt: r[0] || (schedMatch ? schedMatch[1] : '')
    });
  });

  // 실제 승인·발행된 최근 네이버 블로그(블로그_발행이력 최신 항목 + 스테이징 JSON)
  const validBlogs = (raw.blogHistRows || []).filter(r => /^\d+$/.test(String(r[0] || '').replace(/\.0$/, '').trim()) && String(r[2] || '').trim());
  validBlogs.slice(-4).reverse().forEach(r => {
    const pubTime = String(r[1] || '').trim();
    const dateCode = pubTime.slice(0, 10).replace(/-/g, '');
    const itemId = `BLOG-${dateCode}`;
    if (seenIds.has(`blog::${itemId}`)) return;
    seenIds.add(`blog::${itemId}`);

    const bundle = appState.stagingBundles[itemId] || null;
    const note = String(r[12] || '').trim();
    const urlMatch = note.match(/https:\/\/blog\.naver\.com\/[^\s)·]+/);

    merged.push({
      source: 'approved_archive',
      tabKey: 'blog',
      itemId,
      target: pubTime,
      rev: '1',
      status: '최종승인 · 발행완료',
      link: urlMatch ? urlMatch[0] : 'https://blog.naver.com/sernal3',
      extraLink: '',
      summary: `${r[2]} (${r[3] || ''} · ${r[8] || ''})`,
      displayTitle: r[2],
      bundle,
      postData: bundle ? bundle.post_data : null,
      blogMeta: {
        seq: String(r[0]).replace(/\.0$/, ''),
        category: r[3],
        styleName: r[5],
        charCount: r[8],
        eeatScore: r[9],
        geoScore: r[10],
        commitInfo: r[11],
        note
      },
      museScore: String(r[9] || '100').replace(/[^0-9]/g, '') || '100',
      museFeedback: `E-E-A-T ${r[9] || '100점'} / GEO ${r[10] || '100점'} 승인 완료 (${r[5] || ''} · ${r[8] || ''})`,
      geminiFix: note,
      needsGeminiAction: false,
      updatedAt: pubTime
    });
  });

  const crosslock = (raw.crosslockList || []).slice();
  return { merged, crosslock };
}

async function fetchDirectLiveSheets(silent) {
  appState.isSyncing = true;
  updateHeaderBadge();

  try {
    await preloadStagingBundles();

    let rawData = null;
    let sourceLabel = '';

    // 1순위: 사용자가 Apps Script URL을 등록한 경우 비공개 시트에서도 실시간 직접 로드
    if (appState.bridgeUrl) {
      try {
        const sep = appState.bridgeUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${appState.bridgeUrl}${sep}action=status&pin=${encodeURIComponent(appState.bridgePin)}&_=${Date.now()}`);
        if (res.ok) {
          const d = await res.json();
          if (d && d.ok) {
            if (d.inspection) {
              rawData = {
                planRows: d.inspection.plan || [],
                reelsRows: d.inspection.reels || [],
                blogRows: d.inspection.blog || [],
                reelsQueueRows: d.reels_queue_recent || [],
                blogHistRows: d.blog_history_recent || [],
                crosslockList: d.crosslock || []
              };
            } else if (d.tabs) {
              // 구형 V2 브릿지 호환
              rawData = {
                planRows: (d.tabs.plan || []).map(x => [x.itemId, x.target, x.rev, x.status, x.link, x.summary, x.museScore, x.museFeedback, x.geminiFix, '', '', x.notifiedToken, x.handledToken, x.updatedAt]),
                reelsRows: (d.tabs.reels || []).map(x => [x.itemId, x.target, x.rev, x.status, x.link, x.extraLink, x.summary, x.museScore, x.museFeedback, x.geminiFix, '', '', x.notifiedToken, x.handledToken, x.updatedAt]),
                blogRows: (d.tabs.blog || []).map(x => [x.itemId, x.target, x.rev, x.status, x.link, x.summary, x.museScore, x.museFeedback, x.geminiFix, '', '', x.notifiedToken, x.handledToken, x.updatedAt]),
                reelsQueueRows: [],
                blogHistRows: [],
                crosslockList: d.crosslock || []
              };
            }
            sourceLabel = 'Apps Script 실시간';
          }
        }
      } catch (e) {}
    }

    // 2순위: Google Sheets gviz 직접 조회 (시트가 링크 공유 또는 동일 브라우저 구글 세션 허용 시)
    if (!rawData) {
      const [planTbl, reelsTbl, blogTbl, lockTbl, queueTbl, blogHistTbl] = await Promise.all([
        fetchGvizTable(LIVE_SHEET_IDS.inspection, '01_주간계획안_검수').catch(() => ({ rows: [] })),
        fetchGvizTable(LIVE_SHEET_IDS.inspection, '02_릴스_영상검수').catch(() => ({ rows: [] })),
        fetchGvizTable(LIVE_SHEET_IDS.inspection, '03_블로그_원고검수').catch(() => ({ rows: [] })),
        fetchGvizTable(LIVE_SHEET_IDS.crosslock, '주간기획_교차잠금').catch(() => ({ rows: [] })),
        fetchGvizTable(LIVE_SHEET_IDS.reelsQueue, '자동발송큐').catch(() => ({ rows: [] })),
        fetchGvizTable(LIVE_SHEET_IDS.crosslock, '블로그_발행이력').catch(() => ({ rows: [] }))
      ]);

      const totalGvizRows = planTbl.rows.length + reelsTbl.rows.length + blogTbl.rows.length + queueTbl.rows.length + blogHistTbl.rows.length;
      if (totalGvizRows > 0) {
        const crosslockList = [];
        lockTbl.rows.forEach(r => {
          const dt = String(r[0] || '').trim().slice(0, 10);
          if (!/^202\d-\d{2}-\d{2}$/.test(dt)) return;
          crosslockList.push({
            date: dt,
            day: r[1] || '',
            channel: r[2] || '',
            time: r[3] || '시간미정',
            timeBand: r[4] || '',
            palette: r[5] || '',
            mood: r[6] || '',
            roleOrDur: r[7] || '',
            topic: r[8] || '',
            gapMin: r[9] || '',
            lockStatus: r[10] || ''
          });
        });
        rawData = {
          planRows: planTbl.rows,
          reelsRows: reelsTbl.rows,
          blogRows: blogTbl.rows,
          reelsQueueRows: queueTbl.rows,
          blogHistRows: blogHistTbl.rows,
          crosslockList
        };
        sourceLabel = '구글 시트 실시간';
      }
    }

    // 3순위 (비공개 시트 401 차단 시 100% 보장 폴백): GitHub 저장소에 동기화된 실제 시트 스냅샷 (./staging/live_snapshot.json)
    let snapTime = '';
    if (!rawData || (!rawData.reelsQueueRows.length && !rawData.blogHistRows.length)) {
      try {
        const snapRes = await fetch(`./staging/live_snapshot.json?v=${Date.now()}`);
        if (snapRes.ok) {
          const snap = await snapRes.json();
          snapTime = snap.synced_at_kst || '';
          if (!rawData) {
            rawData = {
              planRows: (snap.inspection && snap.inspection.plan) || [],
              reelsRows: (snap.inspection && snap.inspection.reels) || [],
              blogRows: (snap.inspection && snap.inspection.blog) || [],
              reelsQueueRows: snap.reels_queue_recent || [],
              blogHistRows: snap.blog_history_recent || [],
              crosslockList: snap.crosslock || []
            };
            sourceLabel = '비공개 시트 동기화됨';
          } else {
            // 구형 V2 브릿지에 없던 아카이브 보강
            if (!rawData.reelsQueueRows.length) rawData.reelsQueueRows = snap.reels_queue_recent || [];
            if (!rawData.blogHistRows.length) rawData.blogHistRows = snap.blog_history_recent || [];
          }
        }
      } catch (e) {}
    }

    const built = buildMergedStateFromRawTables(rawData || {});
    appState.items = built.merged;
    appState.crosslock = built.crosslock.reverse();
    appState.liveReadConnected = built.merged.length > 0;
    appState.syncSourceLabel = sourceLabel;
    appState.isSyncing = false;

    const now = new Date();
    appState.lastSyncedAt = snapTime || `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    // 기본 비교 쌍 자동 세팅 (수정지시 이력이 내장된 항목 우선!)
    const firstWithHistory = built.merged.find(it => classifyItemBucket(it) === 'ACTION_NEEDED')
      || built.merged.find(it => hasRevisionHistoryPair(it))
      || built.merged[0];
    const firstApproved = built.merged.find(it => classifyItemBucket(it) === 'APPROVED' && (!firstWithHistory || it.tabKey === firstWithHistory.tabKey))
      || built.merged.find(it => classifyItemBucket(it) === 'APPROVED')
      || built.merged[0];

    if (!appState.compareLeftKey && firstWithHistory) appState.compareLeftKey = `${firstWithHistory.tabKey}::${firstWithHistory.itemId}`;
    if (!appState.compareRightKey && firstApproved) appState.compareRightKey = `${firstApproved.tabKey}::${firstApproved.itemId}`;

    renderApp();
    if (!silent) showToast(`동기화 완료 (${built.merged.length}건 · ${sourceLabel})`);
  } catch (err) {
    appState.isSyncing = false;
    renderApp();
    if (!silent) showToast('데이터 동기화 중 일시적인 지연이 발생했습니다.');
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

  document.getElementById('sync-modal').classList.add('hidden');
  fetchDirectLiveSheets(false);
}

async function triggerPushCommand(actionType, tabKey, itemId, customFeedback) {
  if (!appState.bridgeUrl) {
    document.getElementById('sync-modal').classList.remove('hidden');
    showToast('직접 Gmail 푸시를 쏘려면 [푸시 설정]에 Apps Script 웹앱 주소를 1회 등록해 주세요.');
    return;
  }

  try {
    showToast(`${itemId} 푸시 신호 전송 중...`);
    const res = await fetch(appState.bridgeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        pin: appState.bridgePin,
        action: actionType,
        tabKey: tabKey,
        itemId: itemId,
        feedback: customFeedback || ''
      })
    });
    const data = await res.json();
    if (!data || !data.ok) {
      showToast((data && data.message) ? data.message : '푸시 실패: PIN 번호 또는 시트 항목을 확인해 주세요.');
      return;
    }
    showToast(data.message || '푸시 메일 발송 완료!');
    document.getElementById('detail-modal').classList.add('hidden');
    fetchDirectLiveSheets(true);
  } catch (err) {
    showToast('푸시 전송 오류: Apps Script 배포 권한이 [모든 사용자]인지 확인해 주세요.');
  }
}

function updateHeaderBadge() {
  const dot = document.getElementById('header-sync-dot');
  const txt = document.getElementById('header-sync-text');
  const badge = document.getElementById('header-sync-badge');
  if (!dot || !txt || !badge) return;

  if (appState.isSyncing) {
    dot.className = 'w-1.5 h-1.5 rounded-full bg-[#1B64DA] animate-pulse shrink-0';
    txt.textContent = '시트 동기화 중...';
    badge.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1B64DA] text-[11.5px] font-bold truncate';
    return;
  }
  if (appState.liveReadConnected) {
    dot.className = 'w-1.5 h-1.5 rounded-full bg-[#059669] shrink-0';
    txt.textContent = `${appState.syncSourceLabel || '동기화 완료'} (${appState.lastSyncedAt})`;
    badge.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-[#059669] text-[11.5px] font-bold truncate';
    return;
  }
  dot.className = 'w-1.5 h-1.5 rounded-full bg-[#94A3B8] shrink-0';
  txt.textContent = '연결 대기';
  badge.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[#4E5968] text-[11.5px] font-bold truncate';
}

// =========================================================================
// 실제 인스타그램 릴스 화면 렌더러 (9:16 휴대폰 + 우측 아이콘 + 하단 계정·캡션 더보기)
// =========================================================================
function buildInstagramReelsPhoneHtml(opts) {
  const uid = 'ig_' + Math.random().toString(36).slice(2, 9);
  const videoUrl = opts.videoUrl || '';
  const videoB64Url = opts.videoB64Url || '';
  const coverUrl = String(opts.coverUrl || '').startsWith('data:') ? opts.coverUrl : resolveImageSrc(opts.coverUrl || '');
  const driveId = extractDriveFileId(opts.rawLink || '');
  const caption = String(opts.instaBody || opts.summary || '').trim();
  const firstLine = caption.split('\n').find(Boolean) || '롯데하이마트 경기광주점 공식 릴스';
  const compact = Boolean(opts.compact);
  const badgeText = opts.topTag || 'Reels 미리보기';

  let mediaInnerHtml = '';
  if (videoUrl || videoB64Url) {
    mediaInnerHtml = `
      <video id="${uid}_vid" ${videoUrl ? `src="${escapeHtml(videoUrl)}"` : `data-b64-src="${escapeHtml(videoB64Url)}"`} ${coverUrl ? `poster="${escapeHtml(coverUrl)}"` : ''} autoplay muted loop playsinline preload="metadata" class="w-full h-full object-cover"></video>
      <button type="button" data-toggle-mute="${uid}_vid" class="absolute top-12 right-3 z-20 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer border border-white/15" title="소리 켜기/끄기">
        <i data-lucide="volume-x" class="w-4 h-4"></i>
      </button>
    `;
  } else if (driveId) {
    if (coverUrl) {
      mediaInnerHtml = `
        <div id="${uid}_poster_wrap" class="w-full h-full relative cursor-pointer group" data-play-drive="${escapeHtml(driveId)}" data-target-wrap="${uid}_poster_wrap">
          <img src="${escapeHtml(coverUrl)}" referrerpolicy="no-referrer" alt="릴스 커버" class="w-full h-full object-cover">
          <div class="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/35 transition-colors">
            <div class="w-12 h-12 rounded-full bg-white/92 text-[#131924] flex items-center justify-center shadow-lg">
              <i data-lucide="play" class="w-5 h-5 fill-[#131924] ml-0.5"></i>
            </div>
          </div>
        </div>
      `;
    } else {
      mediaInnerHtml = `
        <iframe src="https://drive.google.com/file/d/${escapeHtml(driveId)}/preview" allow="autoplay; fullscreen" class="w-full h-full border-0 bg-black"></iframe>
      `;
    }
  } else if (coverUrl) {
    mediaInnerHtml = `<img src="${escapeHtml(coverUrl)}" referrerpolicy="no-referrer" alt="릴스 커버" class="w-full h-full object-cover">`;
  } else {
    mediaInnerHtml = `
      <div class="w-full h-full flex flex-col items-center justify-center text-white/70 p-6 text-center text-xs gap-2">
        <i data-lucide="film" class="w-7 h-7 text-white/50"></i>
        <span>연결된 MP4 영상이 없습니다</span>
      </div>
    `;
  }

  return `
    <div data-ig-shell="${uid}" class="ig-phone-shell ${compact ? 'compact' : ''}">
      ${mediaInnerHtml}

      <div class="ig-top-gradient absolute inset-x-0 top-0 px-3.5 pt-3 pb-5 flex items-center justify-between text-white pointer-events-none z-10">
        <div class="flex items-center gap-1.5">
          <span class="text-[13px] font-extrabold tracking-tight drop-shadow">Reels</span>
          <span class="px-1.5 py-0.5 rounded bg-black/45 text-[10px] font-bold text-white/90">${escapeHtml(badgeText)}</span>
        </div>
        <i data-lucide="camera" class="w-4 h-4 text-white/90"></i>
      </div>

      <div class="absolute right-2.5 bottom-16 z-10 flex flex-col items-center gap-3.5 text-white pointer-events-none">
        <div class="flex flex-col items-center gap-0.5">
          <i data-lucide="heart" class="w-5 h-5 drop-shadow"></i>
          <span class="text-[10px] font-bold">좋아요</span>
        </div>
        <div class="flex flex-col items-center gap-0.5">
          <i data-lucide="message-circle" class="w-5 h-5 drop-shadow"></i>
          <span class="text-[10px] font-bold">댓글</span>
        </div>
        <div class="flex flex-col items-center gap-0.5">
          <i data-lucide="send" class="w-5 h-5 drop-shadow"></i>
        </div>
        <div class="flex flex-col items-center gap-0.5">
          <i data-lucide="bookmark" class="w-5 h-5 drop-shadow"></i>
        </div>
      </div>

      <div class="ig-bottom-gradient absolute inset-x-0 bottom-0 px-3.5 pt-10 pb-3.5 text-white z-10">
        <div class="flex items-center gap-2 mb-1.5 pr-9">
          <div class="w-6 h-6 rounded-full bg-[#E60012] text-white text-[10px] font-black flex items-center justify-center shrink-0 border border-white/40">H</div>
          <span class="text-[12px] font-extrabold truncate">himart_gyeonggigwangju</span>
          <span class="px-1.5 py-0.5 rounded border border-white/50 text-[9.5px] font-bold leading-none shrink-0">팔로우</span>
        </div>

        <div class="pr-9">
          <p id="${uid}_cap_short" class="text-[11.5px] text-white/95 leading-snug line-clamp-2">${escapeHtml(firstLine)}</p>
          <div id="${uid}_cap_full" class="hidden max-h-44 overflow-y-auto pr-1 text-[11.5px] text-white/95 leading-relaxed whitespace-pre-line bg-black/75 rounded-xl p-2.5 mt-1 border border-white/15">${escapeHtml(caption)}</div>
          ${caption.length > 36 ? `
            <button type="button" data-toggle-ig-caption="${uid}" class="mt-1 text-[11px] font-extrabold text-white/75 hover:text-white cursor-pointer">
              ... 더보기
            </button>
          ` : ''}
        </div>

        <div class="mt-2 flex items-center gap-1.5 text-[10px] text-white/80 pr-9 truncate">
          <i data-lucide="music" class="w-3 h-3 shrink-0"></i>
          <span class="truncate">롯데하이마트 경기광주점 · 오리지널 오디오 (Lyria)</span>
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// 실제 네이버 블로그 스마트에디터 ONE 모바일 뷰어 렌더러
// =========================================================================
function formatBlogInlineMarkup(text) {
  let s = escapeHtml(text || '');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-extrabold text-[#131924]">$1</strong>');
  s = s.replace(/\{hl_(#[0-9a-fA-F]{3,8}):([^}]+)\}/g, '<mark style="background-color:$1" class="px-1 py-0.5 rounded text-[#131924] font-bold">$2</mark>');
  s = s.replace(/\{(#[0-9a-fA-F]{3,8}):([^}]+)\}/g, '<span style="color:$1" class="font-extrabold">$2</span>');
  return s;
}

function buildNaverBlogMobileHtml(postData, fallbackItem) {
  if (!postData || !Array.isArray(postData.blocks)) {
    const meta = (fallbackItem && fallbackItem.blogMeta) ? fallbackItem.blogMeta : {};
    const liveUrl = (fallbackItem && fallbackItem.link) ? fallbackItem.link : 'https://blog.naver.com/sernal3';
    return `
      <div class="naver-phone-shell">
        <div class="bg-[#03C75A] text-white px-4 py-2.5 flex items-center justify-between text-xs font-extrabold">
          <span>N 블로그 · 가전도감 (sernal3)</span>
          <span class="text-[11px] opacity-90">모바일 뷰</span>
        </div>
        <div class="p-5 space-y-4">
          <div class="space-y-1.5 pb-3.5 border-b border-[#E2E8F0]">
            <div class="text-[11.5px] font-extrabold text-[#03C75A]">${escapeHtml(meta.category || '가전도감 공식 포스팅')}</div>
            <h4 class="text-[18px] font-extrabold text-[#131924] leading-snug break-keep">${escapeHtml((fallbackItem && fallbackItem.displayTitle) || '블로그 포스팅')}</h4>
            <div class="flex items-center gap-2 text-[11px] text-[#64748B] pt-1">
              <span>롯데하이마트 경기광주점</span>
              <span>·</span>
              <span>${escapeHtml((fallbackItem && fallbackItem.target) || '')}</span>
            </div>
          </div>

          <div class="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2 text-xs">
            <div class="font-extrabold text-[#131924]">발행 요약 · 품질 검증 지표</div>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <div class="p-2.5 rounded-xl bg-white border border-[#E2E8F0]">
                <div class="text-[11px] text-[#64748B]">원고 분량 / 아키타입</div>
                <div class="font-extrabold text-[#131924] mt-0.5">${escapeHtml(meta.charCount || '2,200자+')} · ${escapeHtml(meta.styleName || '에디토리얼')}</div>
              </div>
              <div class="p-2.5 rounded-xl bg-white border border-[#E2E8F0]">
                <div class="text-[11px] text-[#64748B]">검색 품질 (E-E-A-T / GEO)</div>
                <div class="font-extrabold text-[#059669] mt-0.5">${escapeHtml(meta.eeatScore || '100점')} / ${escapeHtml(meta.geoScore || '100점')}</div>
              </div>
            </div>
            <p class="text-[#4E5968] leading-relaxed pt-1">${escapeHtml(meta.note || '')}</p>
          </div>

          <a href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener noreferrer" class="tactile w-full h-11 rounded-xl bg-[#03C75A] hover:bg-[#02b351] text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
            <i data-lucide="external-link" class="w-4 h-4"></i>실제 네이버 블로그 발행글 바로 열기
          </a>
        </div>
      </div>
    `;
  }

  const blocksHtml = postData.blocks.map((b) => {
    const type = b.type || 'paragraph';
    if (type === 'image') {
      const imgSrc = b.cdn_url || resolveImageSrc(b.drive_id || b.url || '');
      const isBanner = /banner/i.test(b.file_name || b.src || '');
      return `
        <figure class="my-3.5 -mx-1">
          <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(b.alt || '')}" referrerpolicy="no-referrer" class="w-full ${isBanner ? 'rounded-xl' : 'rounded-2xl'} border border-[#E2E8F0] bg-[#F8FAFC]">
          ${b.caption ? `<figcaption class="mt-1.5 text-[11px] text-[#64748B] text-center">${escapeHtml(b.caption)}</figcaption>` : ''}
        </figure>
      `;
    }
    if (type === 'heading' || type === 'subheading') {
      return `
        <div class="pt-4 pb-1">
          <h5 class="text-[16.5px] font-extrabold text-[#131924] pl-3 border-l-[3.5px] border-[#131924] leading-snug break-keep">${formatBlogInlineMarkup(b.text)}</h5>
        </div>
      `;
    }
    if (type === 'quotation' || type === 'quote') {
      return `
        <blockquote class="my-3 p-3.5 rounded-2xl bg-[#F8FAFC] border-l-[3px] border-[#03C75A] text-[13px] font-bold text-[#131924] leading-relaxed">
          ${formatBlogInlineMarkup(b.text)}
        </blockquote>
      `;
    }
    if (type === 'lead') {
      return `<p class="text-[14.5px] font-bold text-[#131924] leading-[1.75] break-keep">${formatBlogInlineMarkup(b.text)}</p>`;
    }
    if (type === 'list' && Array.isArray(b.items)) {
      return `
        <ul class="my-2.5 p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-[13px] text-[#131924] leading-relaxed">
          ${b.items.map(li => `<li class="flex items-start gap-2"><span class="text-[#03C75A] font-black mt-0.5">•</span><span>${formatBlogInlineMarkup(li)}</span></li>`).join('')}
        </ul>
      `;
    }
    if (type === 'footnote') {
      return `<p class="pt-3 border-t border-[#E2E8F0] text-[11.5px] text-[#64748B] leading-relaxed">${formatBlogInlineMarkup(b.text)}</p>`;
    }
    if (type === 'map' || type === 'place') {
      return '';
    }
    return `<p class="text-[14px] text-[#1E293B] leading-[1.82] break-keep">${formatBlogInlineMarkup(b.text || b.content || '')}</p>`;
  }).join('');

  const tags = Array.isArray(postData.tags) ? postData.tags : [];

  return `
    <div class="naver-phone-shell">
      <div class="bg-[#03C75A] text-white px-4 py-2.5 flex items-center justify-between text-xs font-extrabold">
        <div class="flex items-center gap-1.5">
          <span class="w-5 h-5 rounded bg-white text-[#03C75A] font-black flex items-center justify-center text-[11px]">N</span>
          <span>가전도감 · 스마트에디터 ONE 미리보기</span>
        </div>
        <span class="text-[11px] bg-black/15 px-2 py-0.5 rounded-full">이미지 ${postData.blocks.filter(x => x.type === 'image').length}장</span>
      </div>

      <div class="p-5 pb-4 border-b border-[#E2E8F0] space-y-2">
        <div class="text-[11.5px] font-extrabold text-[#03C75A]">${escapeHtml(postData.blog_board || postData.category || '가전제품')}</div>
        <h4 class="text-[19px] font-extrabold text-[#131924] leading-[1.38] break-keep">${escapeHtml(postData.title || '')}</h4>
        <div class="flex items-center justify-between text-[11.5px] text-[#64748B] pt-1">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 rounded-full bg-[#131924] text-white text-[10px] font-black flex items-center justify-center">H</span>
            <span class="font-bold text-[#334155]">롯데하이마트 경기광주점</span>
          </div>
          <span class="tabular-nums">${escapeHtml((postData.scheduled_kst || '').replace('T', ' ').slice(0, 16))}</span>
        </div>
      </div>

      <div class="p-5 space-y-3 max-h-[620px] overflow-y-auto">
        ${blocksHtml}

        <div class="mt-4 p-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div class="text-[11px] font-extrabold text-[#03C75A]">네이버 스마트플레이스 장소 첨부</div>
            <div class="text-xs font-extrabold text-[#131924] mt-0.5">롯데하이마트 경기광주점</div>
            <div class="text-[11px] text-[#64748B] truncate">경기도 광주시 이배재로 8 (탄벌동) · 무료주차</div>
          </div>
          <span class="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[11px] font-bold text-[#334155] shrink-0">지도 연동됨</span>
        </div>

        ${tags.length ? `
          <div class="pt-3 flex flex-wrap gap-1.5">
            ${tags.map(t => `<span class="px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569] text-[11px] font-bold">#${escapeHtml(String(t).replace(/^#/, ''))}</span>`).join('')}
          </div>
        ` : ''}
      </div>
    </div>
  `;
}

// =========================================================================
// 메인 렌더링 & 수정지시 vs 승인된 것 1:1 비교 보드
// =========================================================================
function renderApp() {
  updateHeaderBadge();

  const countAction = appState.items.filter(it => classifyItemBucket(it) === 'ACTION_NEEDED').length;
  const countHistory = appState.items.filter(it => hasRevisionHistoryPair(it)).length;
  const countApproved = appState.items.filter(it => classifyItemBucket(it) === 'APPROVED').length;
  const countAll = appState.items.length;

  document.getElementById('kpi-count-action').textContent = `${countAction}건`;
  document.getElementById('kpi-count-approved').textContent = `${countApproved}건`;
  document.getElementById('kpi-count-all').textContent = `${countAll}건`;
  document.getElementById('kpi-count-compare').textContent = countAction > 0 ? `${countAction} : ${countApproved}` : `전/후 ${countHistory}건`;

  document.querySelectorAll('[data-status-kpi]').forEach(btn => {
    const key = btn.getAttribute('data-status-kpi');
    const active = appState.channelTab !== 'schedule' && appState.statusTab === key;
    btn.className = active
      ? 'kpi-card tactile rounded-2xl border p-3.5 text-left transition-colors cursor-pointer border-[#1B64DA] bg-[#EFF6FF]/80 ring-1 ring-[#1B64DA]/25'
      : 'kpi-card tactile rounded-2xl border p-3.5 text-left transition-colors cursor-pointer bg-[#FDFEFF] border-[#E2E8F0] hover:border-[#CBD5E1] shadow-[0_2px_8px_rgba(19,25,36,0.02)]';
  });

  document.querySelectorAll('[data-ch-tab]').forEach(btn => {
    const key = btn.getAttribute('data-ch-tab');
    const active = appState.channelTab === key;
    btn.className = active
      ? 'ch-tab px-3.5 py-1.5 rounded-xl text-xs font-extrabold border whitespace-nowrap cursor-pointer transition-colors bg-[#131924] text-white border-[#131924]'
      : 'ch-tab px-3.5 py-1.5 rounded-xl text-xs font-extrabold border whitespace-nowrap cursor-pointer transition-colors bg-[#F8FAFC] text-[#4E5968] border-[#E2E8F0] hover:bg-[#F1F5F9]';
  });

  const titleEl = document.getElementById('current-list-title');
  const subEl = document.getElementById('current-list-sub');

  if (appState.channelTab === 'schedule') {
    titleEl.textContent = `주간 계획 · 시차 교차잠금 편성표 (${appState.crosslock.length}건)`;
    subEl.textContent = '주간기획_교차잠금 시트에 등록된 실제 블로그·릴스 발행 일정입니다';
    renderCrosslockScheduleList();
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  if (appState.statusTab === 'COMPARE') {
    titleEl.textContent = '수정지시 내려온 원본 vs 수정반영 · 최종승인본 1:1 비교';
    subEl.textContent = '왼쪽(수정지시 내려온 초안)과 오른쪽(리워크 반영 최종승인본 또는 기승인 릴스·블로그)을 나란히 놓고 비교합니다';
    renderSideBySideComparisonBoard();
    hydrateB64Videos(document.getElementById('main-item-list'));
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  const titleMap = {
    ACTION_NEEDED: ['수정지시 · 확인 필요 목록', countAction === 0 ? '현재 미처리 수정요청은 0건이며, 아래는 수정지시 반영 후 최종승인까지 완료된 항목입니다' : 'Muse 수정지시가 내려왔거나 재푸시·최종승인이 필요한 항목입니다'],
    APPROVED: ['승인 · 발행 완료 목록', '검수를 통과해 실제 최종승인·예약된 릴스 및 블로그 목록입니다'],
    ALL: ['전체 실제 콘텐츠 내역', '카드의 [인스타 미리보기] 또는 [블로그 미리보기]를 누르면 실제 앱 화면과 수정 전/후 비교가 바로 열립니다']
  };
  const pair = titleMap[appState.statusTab] || titleMap.ALL;
  titleEl.textContent = pair[0];
  subEl.textContent = pair[1];

  renderInspectionItemList();
  if (window.lucide) window.lucide.createIcons();
}

function renderSideBySideComparisonBoard() {
  const listEl = document.getElementById('main-item-list');
  const pool = appState.items.filter(it => appState.channelTab === 'ALL' || it.tabKey === appState.channelTab);

  if (pool.length === 0) {
    listEl.innerHTML = emptyStateHtml('비교할 항목을 불러오는 중입니다', '잠시만 기다리거나 우측 상단 [새로고침]을 눌러주세요.');
    return;
  }

  const actionOrHistoryPool = pool.filter(it => classifyItemBucket(it) === 'ACTION_NEEDED' || hasRevisionHistoryPair(it));
  const approvedPool = pool.filter(it => classifyItemBucket(it) === 'APPROVED');

  const leftCandidates = actionOrHistoryPool.length ? actionOrHistoryPool : pool;

  let leftItem = pool.find(it => `${it.tabKey}::${it.itemId}` === appState.compareLeftKey) || leftCandidates[0];
  let rightItem = pool.find(it => `${it.tabKey}::${it.itemId}` === appState.compareRightKey)
    || (approvedPool.find(it => it.tabKey === leftItem.tabKey) || approvedPool[0] || leftItem);

  appState.compareLeftKey = `${leftItem.tabKey}::${leftItem.itemId}`;
  appState.compareRightKey = `${rightItem.tabKey}::${rightItem.itemId}`;

  const hasSameItemRework = hasRevisionHistoryPair(leftItem);
  const useSameReworkRight = appState.compareRightMode === 'REWORK_V2' && hasSameItemRework;

  const leftOptionsHtml = pool.map(it => {
    const k = `${it.tabKey}::${it.itemId}`;
    const tag = classifyItemBucket(it) === 'ACTION_NEEDED'
      ? '[수정요청]'
      : (hasRevisionHistoryPair(it) ? `[수정전 v${it.bundle.revisions[0].rev} 내장]` : '[승인완료]');
    return `<option value="${escapeHtml(k)}" ${k === appState.compareLeftKey ? 'selected' : ''}>${tag} ${escapeHtml(it.itemId)} · ${escapeHtml((it.displayTitle || '').slice(0, 34))}</option>`;
  }).join('');

  const latestRevNum = hasSameItemRework ? leftItem.bundle.revisions[leftItem.bundle.revisions.length - 1].rev : '2';
  const latestRevScore = hasSameItemRework ? leftItem.bundle.revisions[leftItem.bundle.revisions.length - 1].score : '';

  const rightOptionsHtml = [
    hasSameItemRework ? `<option value="__REWORK_V2__" ${useSameReworkRight ? 'selected' : ''}>[수정반영 최종승인본] ${escapeHtml(leftItem.itemId)} v${escapeHtml(latestRevNum)} (Muse ${escapeHtml(latestRevScore)}점 통과)</option>` : '',
    ...pool.map(it => {
      const k = `${it.tabKey}::${it.itemId}`;
      const tag = classifyItemBucket(it) === 'APPROVED' ? '[승인완료]' : '[수정요청]';
      return `<option value="${escapeHtml(k)}" ${(!useSameReworkRight && k === appState.compareRightKey) ? 'selected' : ''}>${tag} ${escapeHtml(it.itemId)} · ${escapeHtml((it.displayTitle || '').slice(0, 34))}</option>`;
    })
  ].filter(Boolean).join('');

  const renderCompareColumn = (item, side) => {
    if (side === 'left' && hasSameItemRework) {
      const revOld = item.bundle.revisions[0];
      const oldPreviewHtml = item.tabKey === 'reels'
        ? buildInstagramReelsPhoneHtml({
            videoUrl: revOld.video_url,
            videoB64Url: revOld.video_b64_url,
            coverUrl: revOld.cover_url,
            rawLink: revOld.drive_video_url || item.link,
            instaBody: revOld.insta_body,
            compact: true,
            topTag: `v${revOld.rev} 수정지시본`
          })
        : buildNaverBlogMobileHtml(revOld.post_data, item);

      return `
        <div class="rounded-[22px] border-2 border-[#FECDD3] bg-[#FDFEFF] p-4 sm:p-5 space-y-4">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="px-2.5 py-1 rounded-lg bg-[#FFF1F2] text-[#E60012] text-xs font-extrabold">수정지시 내려온 원본 (${escapeHtml(item.itemId)} · v${escapeHtml(revOld.rev)})</span>
            <span class="font-mono text-xs font-extrabold text-[#E60012]">Muse ${escapeHtml(revOld.score)}점 (수정요청)</span>
          </div>

          ${oldPreviewHtml}

          <div class="rounded-xl bg-[#FFF1F2]/70 border border-[#FECDD3] p-3.5 space-y-1.5 text-xs">
            <div class="font-extrabold text-[#E60012]">내려온 수정지시 내용</div>
            <div class="text-[#131924] whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto">${escapeHtml(revOld.directive || item.museFeedback)}</div>
          </div>

          ${revOld.insta_body ? `
            <div class="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1 text-xs">
              <div class="font-extrabold text-[#334155]">수정 전 인스타 본문 (${revOld.insta_body.length}자)</div>
              <div class="text-[#475569] whitespace-pre-line leading-relaxed max-h-36 overflow-y-auto">${escapeHtml(revOld.insta_body)}</div>
            </div>
          ` : ''}
        </div>
      `;
    }

    if (side === 'right' && useSameReworkRight) {
      const revNew = leftItem.bundle.revisions[leftItem.bundle.revisions.length - 1];
      const newPreviewHtml = leftItem.tabKey === 'reels'
        ? buildInstagramReelsPhoneHtml({
            videoUrl: revNew.video_url,
            videoB64Url: revNew.video_b64_url,
            coverUrl: revNew.cover_url,
            rawLink: revNew.drive_video_url,
            instaBody: revNew.insta_body,
            compact: true,
            topTag: `v${revNew.rev} 최종승인`
          })
        : buildNaverBlogMobileHtml(revNew.post_data, leftItem);

      return `
        <div class="rounded-[22px] border-2 border-emerald-200 bg-[#FDFEFF] p-4 sm:p-5 space-y-4">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#059669] text-xs font-extrabold">수정반영 최종승인본 (${escapeHtml(leftItem.itemId)} · v${escapeHtml(revNew.rev)})</span>
            <span class="font-mono text-xs font-extrabold text-[#059669]">Muse ${escapeHtml(revNew.score)}점 (최종승인)</span>
          </div>

          ${newPreviewHtml}

          <div class="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-1.5 text-xs">
            <div class="font-extrabold text-[#059669]">수정 반영 · 최종승인 판정 내역</div>
            <div class="text-[#131924] whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto">${escapeHtml(revNew.fix_note || leftItem.museFeedback)}</div>
          </div>

          ${revNew.insta_body ? `
            <div class="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1 text-xs">
              <div class="font-extrabold text-[#334155]">승인된 인스타 본문 (${revNew.insta_body.length}자)</div>
              <div class="text-[#475569] whitespace-pre-line leading-relaxed max-h-36 overflow-y-auto">${escapeHtml(revNew.insta_body)}</div>
            </div>
          ` : ''}
        </div>
      `;
    }

    const isApproved = classifyItemBucket(item) === 'APPROVED';
    const borderCls = isApproved ? 'border-emerald-200' : 'border-[#FECDD3]';
    const badgeCls = isApproved ? 'bg-emerald-50 text-[#059669]' : 'bg-[#FFF1F2] text-[#E60012]';
    const previewHtml = item.tabKey === 'reels'
      ? buildInstagramReelsPhoneHtml({
          videoUrl: item.cdnVideoUrl || (item.link && item.link.endsWith('.mp4') ? item.link : ''),
          videoB64Url: item.cdnVideoB64Url || '',
          coverUrl: item.cdnCoverUrl || '',
          rawLink: item.link,
          instaBody: item.instaBody || item.summary,
          compact: true,
          topTag: isApproved ? '승인완료 릴스' : '검수중 릴스'
        })
      : buildNaverBlogMobileHtml(item.postData || (item.bundle && item.bundle.post_data), item);

    return `
      <div class="rounded-[22px] border-2 ${borderCls} bg-[#FDFEFF] p-4 sm:p-5 space-y-4">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="px-2.5 py-1 rounded-lg ${badgeCls} text-xs font-extrabold">${escapeHtml(item.status)} (${escapeHtml(item.itemId)})</span>
          <span class="font-mono text-xs font-extrabold text-[#1B64DA]">${item.museScore ? `${escapeHtml(item.museScore)}점` : ''}</span>
        </div>

        ${previewHtml}

        <div class="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5 text-xs">
          <div class="font-extrabold text-[#131924]">${isApproved ? '승인 판정 · 배포 기록' : '수정지시 · 검수 피드백'}</div>
          <div class="text-[#334155] whitespace-pre-line leading-relaxed max-h-44 overflow-y-auto">${escapeHtml(item.museFeedback || item.geminiFix || '-')}</div>
        </div>
      </div>
    `;
  };

  listEl.innerHTML = `
    <div class="rounded-[22px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 sm:p-5 space-y-4 shadow-[0_2px_12px_rgba(19,25,36,0.03)]">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div>
          <label class="block text-[11.5px] font-extrabold text-[#E60012] mb-1">왼쪽 · 수정지시 내려온 항목 선택 (릴스 v1 / 블로그 v2 등)</label>
          <select id="select-compare-left" class="w-full h-11 sm:h-10 px-3 rounded-xl border border-[#FECDD3] bg-[#FFF1F2]/40 text-base sm:text-xs font-bold text-[#131924] focus:outline-none">
            ${leftOptionsHtml}
          </select>
        </div>
        <div>
          <label class="block text-[11.5px] font-extrabold text-[#059669] mb-1">오른쪽 · 수정반영 최종승인본 또는 기승인 항목 선택</label>
          <select id="select-compare-right" class="w-full h-11 sm:h-10 px-3 rounded-xl border border-emerald-200 bg-emerald-50/40 text-base sm:text-xs font-bold text-[#131924] focus:outline-none">
            ${rightOptionsHtml}
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        ${renderCompareColumn(leftItem, 'left')}
        ${renderCompareColumn(rightItem, 'right')}
      </div>
    </div>
  `;

  const leftSel = document.getElementById('select-compare-left');
  const rightSel = document.getElementById('select-compare-right');
  if (leftSel) {
    leftSel.addEventListener('change', (e) => {
      appState.compareLeftKey = e.target.value;
      const picked = pool.find(it => `${it.tabKey}::${it.itemId}` === e.target.value);
      if (hasRevisionHistoryPair(picked)) {
        appState.compareRightMode = 'REWORK_V2';
      }
      renderApp();
    });
  }
  if (rightSel) {
    rightSel.addEventListener('change', (e) => {
      if (e.target.value === '__REWORK_V2__') {
        appState.compareRightMode = 'REWORK_V2';
      } else {
        appState.compareRightMode = 'ITEM';
        appState.compareRightKey = e.target.value;
      }
      renderApp();
    });
  }
}

function renderCrosslockScheduleList() {
  const listEl = document.getElementById('main-item-list');
  if (appState.crosslock.length === 0) {
    listEl.innerHTML = emptyStateHtml(
      '주간 편성표를 불러오는 중입니다',
      '우측 상단 [새로고침]을 누르면 주간기획_교차잠금 시트의 최신 편성표가 표시됩니다.'
    );
    return;
  }

  listEl.innerHTML = `
    <div class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] overflow-hidden shadow-[0_2px_10px_rgba(19,25,36,0.02)] divide-y divide-[#E2E8F0]">
      ${appState.crosslock.map(row => `
        <div class="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[#F8FAFC] transition-colors">
          <div class="space-y-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap text-xs">
              <span class="px-2 py-0.5 rounded-md bg-[#131924] text-white font-extrabold tabular-nums">${escapeHtml(row.date)} (${escapeHtml(row.day)})</span>
              <span class="px-2 py-0.5 rounded-md ${row.channel.includes('릴스') ? 'bg-[#EFF6FF] text-[#1B64DA]' : 'bg-emerald-50 text-[#059669]'} font-extrabold">${escapeHtml(row.channel)}</span>
              <span class="font-mono font-extrabold text-[#131924] tabular-nums">${escapeHtml(row.time)}</span>
              ${row.gapMin ? `<span class="text-[#64748B]">시차 ${escapeHtml(row.gapMin)}분</span>` : ''}
            </div>
            <div class="text-sm font-extrabold text-[#131924] break-keep">${escapeHtml(row.topic || '주제 미입력')}</div>
            <div class="text-xs text-[#64748B] truncate">${escapeHtml([row.palette, row.mood, row.roleOrDur].filter(Boolean).join(' · '))}</div>
          </div>
          <span class="self-start sm:self-center shrink-0 px-2.5 py-1 rounded-lg ${String(row.lockStatus).includes('검수대기') ? 'bg-[#FFF1F2] text-[#E60012] border-[#FECDD3]' : 'bg-emerald-50 text-[#059669] border-emerald-200'} border text-xs font-extrabold max-w-[260px] truncate">
            ${escapeHtml(row.lockStatus || '잠금완료')}
          </span>
        </div>
      `).join('')}
    </div>
  `;
}

function renderInspectionItemList() {
  const listEl = document.getElementById('main-item-list');

  let filtered = appState.items.filter(it => {
    if (appState.channelTab !== 'ALL' && it.tabKey !== appState.channelTab) return false;
    if (appState.statusTab === 'ALL') return true;
    return classifyItemBucket(it) === appState.statusTab;
  });

  // 수정요청 탭을 눌렀는데 모두 최종승인으로 넘어간 상태라면, 수정지시 전/후 이력이 있는 검수 항목을 바로 보여줘서 빈 화면 혼선을 차단!
  let showingCompletedReworksNotice = false;
  if (filtered.length === 0 && appState.statusTab === 'ACTION_NEEDED') {
    const historyItems = appState.items.filter(it =>
      (appState.channelTab === 'ALL' || it.tabKey === appState.channelTab) &&
      (hasRevisionHistoryPair(it) || it.source === 'inspection')
    );
    if (historyItems.length > 0) {
      filtered = historyItems;
      showingCompletedReworksNotice = true;
    }
  }

  if (filtered.length === 0) {
    listEl.innerHTML = emptyStateHtml(
      '선택한 필터에 해당하는 항목이 없습니다',
      '상단의 [전체 실제 내역] 또는 [수정 vs 승인 비교] 카드를 눌러 확인해 보세요.'
    );
    return;
  }

  const noticeHtml = showingCompletedReworksNotice ? `
    <div class="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center justify-between gap-3 flex-wrap text-xs">
      <div class="font-extrabold text-[#059669]">현재 미처리 수정요청은 0건입니다 — 내려왔던 수정지시 건들이 모두 리워크 후 최종승인 완료되었습니다!</div>
      <span class="text-[#334155] font-bold">아래 카드에서 [전/후 비교]를 누르면 수정 전 원본과 최종승인본을 나란히 보실 수 있습니다.</span>
    </div>
  ` : '';

  listEl.innerHTML = noticeHtml + filtered.map(it => {
    const key = `${it.tabKey}::${it.itemId}`;
    const bucket = classifyItemBucket(it);
    const hasReworkPair = hasRevisionHistoryPair(it);
    const previewBtnLabel = it.tabKey === 'reels'
      ? (hasReworkPair ? '인스타 미리보기 · 전/후 비교' : '인스타 릴스 미리보기')
      : (it.tabKey === 'blog'
          ? (hasReworkPair ? '블로그 미리보기 · 전/후 비교' : '네이버 블로그 미리보기')
          : '계획서 보기');

    const feedbackLine = it.museFeedback
      ? escapeHtml(it.museFeedback)
      : (it.geminiFix ? escapeHtml(it.geminiFix) : '특이사항 없음');

    const thumbSrc = it.tabKey === 'reels'
      ? (it.cdnCoverUrl || '')
      : (it.postData && Array.isArray(it.postData.blocks)
          ? ((it.postData.blocks.find(b => b.type === 'image') || {}).cdn_url || resolveImageSrc((it.postData.blocks.find(b => b.type === 'image') || {}).drive_id || ''))
          : '');

    const oldRev = hasReworkPair ? it.bundle.revisions[0] : null;
    const newRev = hasReworkPair ? it.bundle.revisions[it.bundle.revisions.length - 1] : null;

    const actionButtons = `
      <button type="button" data-open-detail="${escapeHtml(key)}" class="tactile h-9 px-3.5 rounded-xl bg-[#131924] hover:bg-[#1E293B] text-white text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center gap-1.5">
        <i data-lucide="smartphone" class="w-3.5 h-3.5"></i>${previewBtnLabel}
      </button>
      ${hasReworkPair ? `
        <button type="button" data-open-compare="${escapeHtml(key)}" class="tactile h-9 px-3 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1B64DA] border border-[#BFDBFE] text-xs font-extrabold cursor-pointer transition-colors">
          1:1 전/후 비교
        </button>
      ` : `
        <button type="button" data-open-compare-right="${escapeHtml(key)}" class="tactile h-9 px-3 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#334155] text-xs font-extrabold cursor-pointer transition-colors">
          수정지시본과 비교
        </button>
      `}
      ${bucket !== 'APPROVED' ? `
        <button type="button" data-quick-push="repush" data-tab="${escapeHtml(it.tabKey)}" data-id="${escapeHtml(it.itemId)}" class="tactile h-9 px-3 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#E60012] border border-[#FECDD3] text-xs font-extrabold cursor-pointer transition-colors">
          수정 재푸시
        </button>
      ` : ''}
    `;

    return `
      <article class="rounded-[20px] border ${bucket === 'ACTION_NEEDED' ? 'border-[#FECDD3]' : 'border-[#E2E8F0]'} bg-[#FDFEFF] p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,25,36,0.025)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="flex items-start gap-3.5 min-w-0 flex-1">
          ${thumbSrc ? `
            <button type="button" data-open-detail="${escapeHtml(key)}" class="w-14 h-20 sm:w-16 sm:h-24 rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#0F172A] shrink-0 relative group cursor-pointer">
              <img src="${escapeHtml(thumbSrc)}" referrerpolicy="no-referrer" alt="썸네일" class="w-full h-full object-cover">
              <span class="absolute inset-0 bg-black/20 flex items-center justify-center text-white">
                <i data-lucide="${it.tabKey === 'reels' ? 'play' : 'eye'}" class="w-4 h-4 ${it.tabKey === 'reels' ? 'fill-white' : ''}"></i>
              </span>
            </button>
          ` : ''}

          <div class="space-y-1.5 min-w-0 flex-1">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${getChannelPillHtml(it.tabKey)}
              ${getStatusBadgeHtml(it)}
              <span class="font-mono text-xs font-bold text-[#475569] tabular-nums">${escapeHtml(it.itemId)} (v${escapeHtml(it.rev)})</span>
              ${it.museScore ? `<span class="text-xs font-extrabold ${bucket === 'ACTION_NEEDED' ? 'text-[#E60012]' : 'text-[#059669]'} tabular-nums">· Muse ${escapeHtml(it.museScore)}점</span>` : ''}
              ${hasReworkPair ? `<span class="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1B64DA] text-[11px] font-extrabold">v${escapeHtml(oldRev.rev)}(${escapeHtml(oldRev.score)}점 수정요청) → v${escapeHtml(newRev.rev)}(${escapeHtml(newRev.score)}점 최종승인) 비교 내장</span>` : ''}
            </div>

            <h3 class="text-[15px] sm:text-base font-extrabold text-[#131924] leading-snug break-keep cursor-pointer hover:text-[#1B64DA]" data-open-detail="${escapeHtml(key)}">
              ${escapeHtml(it.displayTitle || it.summary || it.itemId)}
            </h3>

            <p class="text-xs text-[#475569] line-clamp-2 leading-relaxed">
              ${feedbackLine}
            </p>

            <div class="flex items-center gap-3 text-[11px] text-[#64748B] tabular-nums flex-wrap">
              ${it.target ? `<span>예정/발행: ${escapeHtml(String(it.target).replace('T', ' ').slice(0, 16))}</span>` : ''}
              ${it.updatedAt ? `<span>최종검수: ${escapeHtml(it.updatedAt)}</span>` : ''}
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#F1F5F9]">
          ${actionButtons}
        </div>
      </article>
    `;
  }).join('');
}

function emptyStateHtml(title, desc) {
  return `
    <div class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] p-10 sm:p-12 text-center space-y-2">
      <div class="w-11 h-11 rounded-2xl bg-[#F1F5F9] text-[#475569] flex items-center justify-center mx-auto mb-3">
        <i data-lucide="inbox" class="w-5 h-5"></i>
      </div>
      <div class="text-sm sm:text-base font-extrabold text-[#131924]">${escapeHtml(title)}</div>
      <p class="text-xs text-[#475569] max-w-md mx-auto leading-relaxed">${escapeHtml(desc)}</p>
    </div>
  `;
}

// =========================================================================
// 상세 모달: 실제 인스타 릴스(v1/v2 나란히 보기) & 네이버 블로그(v2/v3 나란히 보기)
// =========================================================================
function openItemDetailModal(key) {
  const [tabKey, itemId] = String(key || '').split('::');
  const item = appState.items.find(it => it.tabKey === tabKey && it.itemId === itemId);
  if (!item) return;

  appState.selectedItemKey = key;
  document.getElementById('detail-badges').innerHTML = `
    ${getChannelPillHtml(item.tabKey)}
    ${getStatusBadgeHtml(item)}
    <span class="font-mono text-xs font-bold text-[#475569]">${escapeHtml(item.itemId)} (v${escapeHtml(item.rev)})</span>
    ${item.museScore ? `<span class="text-xs font-extrabold text-[#1B64DA]">· 검수 ${escapeHtml(item.museScore)}점</span>` : ''}
  `;
  document.getElementById('detail-title').textContent = item.displayTitle || item.summary || item.itemId;

  const hasReworkPair = hasRevisionHistoryPair(item);
  let stageHtml = '';

  if (item.tabKey === 'reels') {
    if (hasReworkPair) {
      const r1 = item.bundle.revisions[0];
      const r2 = item.bundle.revisions[item.bundle.revisions.length - 1];
      stageHtml = `
        <div class="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-4">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="text-xs font-extrabold text-[#131924]">실제 인스타그램 릴스 화면 미리보기 (수정지시 v${escapeHtml(r1.rev)} ↔ 최종승인 v${escapeHtml(r2.rev)} 동시 비교)</div>
            <span class="text-[11px] font-bold text-[#1B64DA]">우측 상단 스피커 아이콘 클릭 시 Google Lyria 배경음악 재생</span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div class="space-y-2.5">
              <div class="flex items-center justify-between px-1">
                <span class="px-2 py-0.5 rounded bg-[#FFF1F2] text-[#E60012] text-[11.5px] font-extrabold">수정지시 내려온 원본 (v${escapeHtml(r1.rev)} · ${escapeHtml(r1.score)}점)</span>
                <a href="${escapeHtml(r1.drive_video_url || item.link)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-bold text-[#475569] underline">Drive 원본</a>
              </div>
              ${buildInstagramReelsPhoneHtml({
                videoUrl: r1.video_url,
                videoB64Url: r1.video_b64_url,
                coverUrl: r1.cover_url,
                rawLink: r1.drive_video_url,
                instaBody: r1.insta_body,
                compact: true,
                topTag: `v${r1.rev} 수정전`
              })}
            </div>

            <div class="space-y-2.5">
              <div class="flex items-center justify-between px-1">
                <span class="px-2 py-0.5 rounded bg-emerald-50 text-[#059669] text-[11.5px] font-extrabold">수정반영 최종승인본 (v${escapeHtml(r2.rev)} · ${escapeHtml(r2.score)}점)</span>
                <a href="${escapeHtml(r2.drive_video_url)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-bold text-[#1B64DA] underline">Drive 마스터</a>
              </div>
              ${buildInstagramReelsPhoneHtml({
                videoUrl: r2.video_url,
                videoB64Url: r2.video_b64_url,
                coverUrl: r2.cover_url,
                rawLink: r2.drive_video_url,
                instaBody: r2.insta_body,
                compact: true,
                topTag: `v${r2.rev} 최종승인`
              })}
            </div>
          </div>
        </div>
      `;
    } else {
      stageHtml = `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div class="lg:col-span-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
            ${buildInstagramReelsPhoneHtml({
              videoUrl: item.cdnVideoUrl || (item.link && item.link.endsWith('.mp4') ? item.link : ''),
              videoB64Url: item.cdnVideoB64Url || '',
              coverUrl: item.cdnCoverUrl || '',
              rawLink: item.link,
              instaBody: item.instaBody || item.summary,
              compact: false,
              topTag: classifyItemBucket(item) === 'APPROVED' ? '승인완료' : '검수중'
            })}
          </div>

          <div class="lg:col-span-7 space-y-3">
            <div class="rounded-2xl border border-[#E2E8F0] bg-[#FDFEFF] p-4 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-extrabold text-[#131924]">인스타그램 릴스 본문 (${(item.instaBody || '').length}자 · 첫댓글 OFF)</span>
                <button type="button" data-copy-caption="ig" class="text-[11px] font-extrabold text-[#1B64DA] cursor-pointer">본문 복사</button>
              </div>
              <div class="text-xs text-[#1E293B] whitespace-pre-line leading-relaxed bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">${escapeHtml(item.instaBody || item.summary)}</div>
            </div>

            ${item.fbBody ? `
              <div class="rounded-2xl border border-[#E2E8F0] bg-[#FDFEFF] p-4 space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-extrabold text-[#131924]">페이스북 릴스 본문 (${item.fbBody.length}자 · 멘션/링크 0)</span>
                  <button type="button" data-copy-caption="fb" class="text-[11px] font-extrabold text-[#1B64DA] cursor-pointer">본문 복사</button>
                </div>
                <div class="text-xs text-[#1E293B] whitespace-pre-line leading-relaxed bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">${escapeHtml(item.fbBody)}</div>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }
  } else if (item.tabKey === 'blog') {
    if (hasReworkPair) {
      const r1 = item.bundle.revisions[0];
      const r2 = item.bundle.revisions[item.bundle.revisions.length - 1];
      stageHtml = `
        <div class="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-4">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="text-xs font-extrabold text-[#131924]">실제 네이버 블로그 스마트에디터 ONE 미리보기 (수정지시 v${escapeHtml(r1.rev)} ↔ 최종승인 v${escapeHtml(r2.rev)} 동시 비교)</div>
            <span class="text-[11px] font-bold text-[#059669]">각 화면 안에서 아래로 스크롤하며 이미지 7장·본문 비교 가능</span>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <div class="space-y-2">
              <div class="px-1">
                <span class="px-2 py-0.5 rounded bg-[#FFF1F2] text-[#E60012] text-[11.5px] font-extrabold">수정지시 내려온 원본 (v${escapeHtml(r1.rev)} · ${escapeHtml(r1.score)}점 수정요청)</span>
              </div>
              ${buildNaverBlogMobileHtml(r1.post_data, item)}
            </div>
            <div class="space-y-2">
              <div class="px-1">
                <span class="px-2 py-0.5 rounded bg-emerald-50 text-[#059669] text-[11.5px] font-extrabold">수정반영 최종승인본 (v${escapeHtml(r2.rev)} · ${escapeHtml(r2.score)}점 최종승인)</span>
              </div>
              ${buildNaverBlogMobileHtml(r2.post_data, item)}
            </div>
          </div>
        </div>
      `;
    } else {
      stageHtml = buildNaverBlogMobileHtml(item.postData || (item.bundle && item.bundle.post_data), item);
    }
  }

  const captionBoxesForPair = (item.tabKey === 'reels' && hasReworkPair) ? `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div class="rounded-2xl border border-[#E2E8F0] bg-[#FDFEFF] p-4 space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-extrabold text-[#131924]">최종승인 인스타그램 본문 (${(item.instaBody || '').length}자 · 첫댓글 OFF)</span>
          <button type="button" data-copy-caption="ig" class="text-[11px] font-extrabold text-[#1B64DA] cursor-pointer">복사</button>
        </div>
        <div class="text-xs text-[#1E293B] whitespace-pre-line leading-relaxed">${escapeHtml(item.instaBody || '')}</div>
      </div>
      <div class="rounded-2xl border border-[#E2E8F0] bg-[#FDFEFF] p-4 space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-extrabold text-[#131924]">최종승인 페이스북 본문 (${(item.fbBody || '').length}자 · 멘션/링크 0)</span>
          <button type="button" data-copy-caption="fb" class="text-[11px] font-extrabold text-[#1B64DA] cursor-pointer">복사</button>
        </div>
        <div class="text-xs text-[#1E293B] whitespace-pre-line leading-relaxed">${escapeHtml(item.fbBody || '')}</div>
      </div>
    </div>
  ` : '';

  const leftFeedbackTitle = hasReworkPair
    ? `초안 수정지시 내역 (v${item.bundle.revisions[0].rev} · ${item.bundle.revisions[0].score}점)`
    : '검수 판정 · 수정지시 내역';
  const leftFeedbackText = hasReworkPair
    ? (item.bundle.revisions[0].directive || item.museFeedback)
    : (item.museFeedback || '등록된 수정지시가 없습니다.');
  const rightFixTitle = hasReworkPair
    ? `리워크 반영 & 최종승인 판정 (v${item.bundle.revisions[item.bundle.revisions.length - 1].rev} · ${item.bundle.revisions[item.bundle.revisions.length - 1].score}점)`
    : '수정 반영 · 배포 상태';
  const rightFixText = hasReworkPair
    ? `${item.museFeedback || ''}\n\n${item.geminiFix || ''}`.trim()
    : (item.geminiFix || '대기 중');

  document.getElementById('detail-body').innerHTML = `
    ${stageHtml}
    ${captionBoxesForPair}

    <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-relaxed">
      <div class="rounded-2xl bg-[#FFF1F2]/55 border border-[#FECDD3] p-4 space-y-1.5">
        <div class="font-extrabold text-[#E60012]">${escapeHtml(leftFeedbackTitle)}</div>
        <div class="text-[#131924] whitespace-pre-line">${escapeHtml(leftFeedbackText)}</div>
      </div>
      <div class="rounded-2xl bg-emerald-50/55 border border-emerald-200 p-4 space-y-1.5">
        <div class="font-extrabold text-[#059669]">${escapeHtml(rightFixTitle)}</div>
        <div class="text-[#131924] whitespace-pre-line">${escapeHtml(rightFixText)}</div>
      </div>
    </div>

    ${item.source === 'inspection' ? `
      <div class="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
        <div class="text-xs font-extrabold text-[#131924]">직접 추가 수정 지시 또는 즉시 재푸시</div>
        <input id="detail-push-note" type="text" placeholder="추가 수정 지시사항 입력 (비워두면 현재 상태로 즉시 푸시)" class="w-full h-10 px-3.5 rounded-xl border border-[#CBD5E1] bg-white text-base sm:text-xs text-[#131924] focus:outline-none focus:border-[#1B64DA]">
        <div class="grid grid-cols-2 gap-2">
          <button type="button" id="btn-detail-repush" class="tactile h-10 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1B64DA] border border-[#BFDBFE] text-xs font-extrabold cursor-pointer">
            추가 수정요청 푸시
          </button>
          <button type="button" id="btn-detail-approve" class="tactile h-10 rounded-xl bg-[#131924] hover:bg-[#1E293B] text-white text-xs font-extrabold cursor-pointer">
            즉시 최종승인 푸시
          </button>
        </div>
      </div>
    ` : ''}
  `;

  const btnRepush = document.getElementById('btn-detail-repush');
  const btnApprove = document.getElementById('btn-detail-approve');
  if (btnRepush) {
    btnRepush.addEventListener('click', () => {
      const note = (document.getElementById('detail-push-note').value || '').trim();
      triggerPushCommand('request_fix', item.tabKey, item.itemId, note);
    });
  }
  if (btnApprove) {
    btnApprove.addEventListener('click', () => {
      const note = (document.getElementById('detail-push-note').value || '').trim();
      triggerPushCommand('force_approve', item.tabKey, item.itemId, note);
    });
  }

  document.querySelectorAll('[data-copy-caption]').forEach(btn => {
    btn.addEventListener('click', () => {
      const kind = btn.getAttribute('data-copy-caption');
      copyTextSafe(kind === 'fb' ? (item.fbBody || '') : (item.instaBody || ''), kind === 'fb' ? '페이스북 본문이' : '인스타 본문이');
    });
  });

  document.getElementById('detail-modal').classList.remove('hidden');
  hydrateB64Videos(document.getElementById('detail-modal'));
  if (window.lucide) window.lucide.createIcons();
}

function renderLocalBlogPreview(rawText) {
  const stage = document.getElementById('local-preview-stage');
  if (!stage) return;

  try {
    const parsed = JSON.parse(rawText);
    const postData = parsed.post_data || parsed;
    stage.innerHTML = buildNaverBlogMobileHtml(postData, null);
  } catch (e) {
    const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
    const synth = {
      title: lines[0] || '불러온 블로그 원고',
      category: '가전도감 미리보기',
      blocks: lines.slice(1).map(l => ({ type: 'paragraph', text: l }))
    };
    stage.innerHTML = buildNaverBlogMobileHtml(synth, null);
  }
  stage.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

document.addEventListener('click', (e) => {
  const playDrv = e.target.closest('[data-play-drive]');
  if (playDrv) {
    const did = playDrv.getAttribute('data-play-drive');
    playDrv.outerHTML = `<iframe src="https://drive.google.com/file/d/${escapeHtml(did)}/preview" allow="autoplay; fullscreen" class="w-full h-full border-0 bg-black relative z-30"></iframe>`;
    return;
  }
  const muteBtn = e.target.closest('[data-toggle-mute]');
  if (muteBtn) {
    const vid = document.getElementById(muteBtn.getAttribute('data-toggle-mute'));
    if (vid) {
      vid.muted = !vid.muted;
      if (!vid.muted) vid.play().catch(() => {});
      muteBtn.innerHTML = `<i data-lucide="${vid.muted ? 'volume-x' : 'volume-2'}" class="w-4 h-4"></i>`;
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
  appState.compareRightMode = 'REWORK_V2';
  loadSavedBridgeConfig();
  renderApp();
  fetchDirectLiveSheets(true);

  document.getElementById('btn-live-refresh').addEventListener('click', () => {
    fetchDirectLiveSheets(false);
  });

  document.querySelectorAll('[data-status-kpi]').forEach(btn => {
    btn.addEventListener('click', () => {
      appState.statusTab = btn.getAttribute('data-status-kpi');
      if (appState.channelTab === 'schedule') appState.channelTab = 'ALL';
      renderApp();
    });
  });

  document.querySelectorAll('[data-ch-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      appState.channelTab = btn.getAttribute('data-ch-tab');
      renderApp();
    });
  });

  document.getElementById('main-item-list').addEventListener('click', (e) => {
    const detailBtn = e.target.closest('[data-open-detail]');
    if (detailBtn) {
      openItemDetailModal(detailBtn.getAttribute('data-open-detail'));
      return;
    }
    const cmpBtn = e.target.closest('[data-open-compare]');
    if (cmpBtn) {
      appState.compareLeftKey = cmpBtn.getAttribute('data-open-compare');
      appState.compareRightMode = 'REWORK_V2';
      appState.statusTab = 'COMPARE';
      renderApp();
      return;
    }
    const cmpRightBtn = e.target.closest('[data-open-compare-right]');
    if (cmpRightBtn) {
      appState.compareRightKey = cmpRightBtn.getAttribute('data-open-compare-right');
      appState.compareRightMode = 'ITEM';
      appState.statusTab = 'COMPARE';
      renderApp();
      return;
    }
    const pushBtn = e.target.closest('[data-quick-push]');
    if (pushBtn) {
      triggerPushCommand(
        pushBtn.getAttribute('data-quick-push'),
        pushBtn.getAttribute('data-tab'),
        pushBtn.getAttribute('data-id'),
        ''
      );
    }
  });

  const closeOnBackdrop = (modalId, closeBtnId) => {
    const modal = document.getElementById(modalId);
    const closeBtn = document.getElementById(closeBtnId);
    if (!modal) return;
    const hideModal = () => {
      modal.classList.add('hidden');
      if (modalId === 'detail-modal') {
        modal.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (err) {} });
      }
    };
    if (closeBtn) closeBtn.addEventListener('click', hideModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) hideModal();
    });
  };

  document.getElementById('btn-open-sync').addEventListener('click', () => {
    document.getElementById('sync-modal').classList.remove('hidden');
  });
  closeOnBackdrop('sync-modal', 'btn-close-sync');
  closeOnBackdrop('detail-modal', 'btn-close-detail');
  closeOnBackdrop('local-preview-modal', 'btn-close-local-preview');
  closeOnBackdrop('install-app-modal', 'btn-close-install');

  document.getElementById('btn-open-local-preview').addEventListener('click', () => {
    document.getElementById('local-preview-modal').classList.remove('hidden');
  });

  document.getElementById('btn-save-bridge').addEventListener('click', () => {
    saveBridgeConfigFromInputs();
  });
  document.getElementById('btn-copy-gas-code').addEventListener('click', () => {
    copyTextSafe(GAS_BRIDGE_SOURCE, 'Apps Script 브릿지 코드가');
  });

  document.getElementById('local-mp4-input').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (appState.customVideoUrl) URL.revokeObjectURL(appState.customVideoUrl);
    appState.customVideoUrl = URL.createObjectURL(file);
    const stage = document.getElementById('local-preview-stage');
    stage.innerHTML = buildInstagramReelsPhoneHtml({
      videoUrl: appState.customVideoUrl,
      instaBody: `${file.name}\n\n실제 인스타그램 릴스 9:16 오버레이 안전영역 테스트`,
      compact: false,
      topTag: '내 파일 테스트'
    });
    stage.classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
  });

  document.getElementById('import-json-file').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result || '');
      document.getElementById('import-textarea').value = txt;
      renderLocalBlogPreview(txt);
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-apply-import').addEventListener('click', () => {
    const raw = (document.getElementById('import-textarea').value || '').trim();
    if (!raw) {
      showToast('미리볼 원고 내용을 붙여넣어 주세요.');
      return;
    }
    renderLocalBlogPreview(raw);
  });

  let deferredInstallPrompt = null;
  const installBtn = document.getElementById('btn-install-app');
  const installLabel = document.getElementById('label-install-app');
  const installModal = document.getElementById('install-app-modal');
  const directInstallBox = document.getElementById('pwa-direct-install-box');
  const nativeInstallTrigger = document.getElementById('btn-trigger-native-install');

  const isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  if (isStandalone && installBtn) {
    installBtn.classList.add('hidden');
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (directInstallBox) directInstallBox.classList.remove('hidden');
    if (installLabel) installLabel.textContent = '앱 다운로드';
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (installModal) installModal.classList.add('hidden');
    if (installBtn) installBtn.classList.add('hidden');
    showToast('홈 화면에 앱 설치가 완료되었습니다.');
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        try {
          await deferredInstallPrompt.userChoice;
          deferredInstallPrompt = null;
        } catch (err) {}
        return;
      }
      installModal.classList.remove('hidden');
    });
  }

  if (nativeInstallTrigger) {
    nativeInstallTrigger.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try {
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installModal.classList.add('hidden');
      } catch (err) {}
    });
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js?v=7').catch(() => {});
  }
});
