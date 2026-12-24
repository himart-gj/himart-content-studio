// ============================================================================
// 롯데하이마트 경기광주점 · 콘텐츠 검수 & 메타광고 스튜디오 V5.0
// 1) 첫 화면: 깔끔한 [현황판] 전용 대시보드 + 상단 5대 메뉴 (현황판 / 주간계획 / 릴스 / 블로그 / 메타광고)
// 2) 시트 V5.0 (최초본 vs 수정·최종본 컬럼 완전 분리):
//    - 1차 바로 통과 시(수정최종본 비어 있음) → 단일 버전만 즉시 표시
//    - 수정 발생 시(수정최종본 채워짐) → 모바일/태블릿에서도 반드시 양옆(좌: 최초본 | 우: 최종본) 나란히 비교!
// 3) 릴스 플레이어 수정: <iframe Drive> 왼쪽 검은 띠 & 화면 중앙 거대 플레이 버튼 가림 원천 제거 (controls 없는 풀블리드 <video> + 탭 토글)
// 4) 네이버 블로그 이미지: 내장 WebP 팩 + Apps Script V5.0 API(batch_media_b64 / post_json) 직결로 깨짐 0%
// 5) 각 메뉴 날짜별 그룹화 정렬: [업로드 예정일 기준] ↔ [작업/의뢰일 기준] 원클릭 전환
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
  if (/^[a-zA-Z0-9_-]{22,45}$/.test(s) && !s.includes('/')) return s;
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

function resolveBlogImageSrc(block) {
  if (!block) return '';
  if (block.inline_src && block.inline_src.startsWith('data:')) return block.inline_src;
  if (block.thumb_key && appState.thumbRegistry[block.thumb_key]) {
    return appState.thumbRegistry[block.thumb_key];
  }
  const did = extractDriveId(block.drive_id || block.url || block.view_url || '');
  if (did && appState.driveProxyCache[did]) {
    return appState.driveProxyCache[did];
  }
  if (block.cdn_url && block.cdn_url.startsWith('data:')) return block.cdn_url;
  if (did) return `https://drive.google.com/thumbnail?id=${did}&sz=w1000`;
  return block.url || '';
}

function resolveCoverSrc(coverOrLink) {
  const s = String(coverOrLink || '').trim();
  if (!s) return '';
  if (s.startsWith('data:')) return s;
  const did = extractDriveId(s);
  if (did && appState.driveProxyCache[did]) return appState.driveProxyCache[did];
  if (did) return `https://drive.google.com/thumbnail?id=${did}&sz=w1000`;
  return s;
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
  return raw.split('|')[0].trim() || raw.slice(0, 74);
}

// ============================================================================
// 정적 번들 + 내장 블로그 이미지 팩 로드 & Apps Script V5.0 프록시 자동 보강
// ============================================================================
async function preloadStaticAssets() {
  const bundleFiles = [
    { id: 'REEL-20261225', url: './staging/reels/REEL-20261225.json' },
    { id: 'BLOG-20261225', url: './staging/blog/BLOG-20261225.json' },
    { id: 'BLOG-20261223', url: './staging/blog/BLOG-20261223.json' }
  ];
  const imgPackFiles = [
    './staging/blog/BLOG-20261223.imgs.json',
    './staging/blog/BLOG-20261225.v1.imgs.json',
    './staging/blog/BLOG-20261225.v3.imgs.json'
  ];

  await Promise.all([
    ...bundleFiles.map(async (c) => {
      try {
        const r = await fetch(`${c.url}?v=8`);
        if (r.ok) appState.stagingBundles[c.id] = await r.json();
      } catch (e) {}
    }),
    ...imgPackFiles.map(async (u) => {
      try {
        const r = await fetch(`${u}?v=8`);
        if (r.ok) {
          const map = await r.json();
          Object.assign(appState.thumbRegistry, map || {});
        }
      } catch (e) {}
    })
  ]);
}

// Apps Script V5.0 연결 시: 시트에 새로 올라온 블로그 post_data.json 및 Drive 이미지 Base64 자동 하이드레이션
async function hydrateItemMediaViaBridge(item) {
  if (!appState.bridgeUrl || !item) return;
  const sep = appState.bridgeUrl.includes('?') ? '&' : '?';
  let changed = false;

  if (item.tabKey === 'blog') {
    const fetchPostIfMissing = async (verObj) => {
      if (!verObj || verObj.post_data) return;
      const targetId = extractDriveId(verObj.jsonLink || verObj.folderLink || '');
      if (!targetId) return;
      try {
        const r = await fetch(`${appState.bridgeUrl}${sep}action=post_json&pin=${encodeURIComponent(appState.bridgePin)}&id=${encodeURIComponent(targetId)}`);
        if (r.ok) {
          const d = await r.json();
          if (d && d.ok && d.post_data) {
            verObj.post_data = d.post_data;
            changed = true;
          }
        }
      } catch (e) {}
    };
    await Promise.all([
      fetchPostIfMissing(item.initialVer),
      item.hasRework ? fetchPostIfMissing(item.finalVer) : Promise.resolve()
    ]);

    const driveIdsToLoad = [];
    [item.initialVer, item.finalVer].forEach(vo => {
      if (!vo || !vo.post_data || !Array.isArray(vo.post_data.blocks)) return;
      vo.post_data.blocks.forEach(b => {
        if (b.type !== 'image') return;
        if (b.thumb_key && appState.thumbRegistry[b.thumb_key]) return;
        if (b.inline_src) return;
        const did = extractDriveId(b.drive_id || b.url || '');
        if (did && !appState.driveProxyCache[did] && !driveIdsToLoad.includes(did)) {
          driveIdsToLoad.push(did);
        }
      });
    });

    if (driveIdsToLoad.length > 0) {
      for (let i = 0; i < driveIdsToLoad.length; i += 7) {
        const chunk = driveIdsToLoad.slice(i, i + 7);
        try {
          const r = await fetch(`${appState.bridgeUrl}${sep}action=batch_media_b64&pin=${encodeURIComponent(appState.bridgePin)}&w=880&ids=${encodeURIComponent(chunk.join(','))}`);
          if (r.ok) {
            const d = await r.json();
            if (d && d.ok && d.images) {
              Object.assign(appState.driveProxyCache, d.images);
              changed = true;
            }
          }
        } catch (e) {}
      }
    }
  } else if (item.tabKey === 'reels' || item.tabKey === 'meta') {
    const coverIds = [
      extractDriveId(item.initialVer && item.initialVer.coverLink),
      extractDriveId(item.finalVer && item.finalVer.coverLink)
    ].filter(id => id && !appState.driveProxyCache[id]);

    if (coverIds.length > 0) {
      try {
        const r = await fetch(`${appState.bridgeUrl}${sep}action=batch_media_b64&pin=${encodeURIComponent(appState.bridgePin)}&w=720&ids=${encodeURIComponent(coverIds.join(','))}`);
        if (r.ok) {
          const d = await r.json();
          if (d && d.ok && d.images) {
            Object.assign(appState.driveProxyCache, d.images);
            changed = true;
          }
        }
      } catch (e) {}
    }
  }

  if (changed && appState.selectedItemKey === `${item.tabKey}::${item.itemId}`) {
    renderItemDetailBody(item);
  }
}

// ============================================================================
// V5.0 시트 스키마 파서 (최초본 vs 수정·최종본 명확 분리 & 구형 V4 스키마 하위 호환)
// ============================================================================
function buildMergedStateV5(raw) {
  const merged = [];
  const seenIds = new Set();

  // 1) 01_주간계획안_검수 (V5.0: 17열 A~Q)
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
      hasRework,
      displayTitle: (finalSum || initSum || scheduledRaw || itemId).split('\n')[0].slice(0, 78),
      activeScore: finalScore || initScore,
      initialVer: { rev: '1', link: initLink, summary: initSum, score: initScore, directive: initFeedback },
      finalVer: hasRework ? { rev, link: finalLink || initLink, summary: finalSum || initSum, score: finalScore || initScore, fixNote: geminiNote } : null,
      geminiNote,
      updatedAt
    });
  });

  // 2) 02_릴스_영상검수 (V5.0: 21열 A~U)
  (raw.reelsRows || []).forEach(row => {
    const itemId = String(row[0] || '').trim();
    if (!itemId || itemId === '항목ID') return;
    const bundle = appState.stagingBundles[itemId] || null;
    const bInit = bundle && (bundle.initial_version || (bundle.revisions && bundle.revisions[0])) || null;
    const bFinal = bundle && (bundle.final_version || (bundle.revisions && bundle.revisions[bundle.revisions.length - 1])) || null;

    const isV5 = row.length >= 18;
    const workDate = isV5 ? normalizeDateOnly(row[1], itemId) : normalizeDateOnly((bundle && bundle.work_date) || '2026-12-24', itemId);
    const scheduledRaw = isV5 ? String(row[2] || '').trim() : String(row[1] || '').trim();
    const rev = String(isV5 ? (row[3] || '1') : (row[2] || '1')).replace(/\.0$/, '');
    const status = String(isV5 ? (row[4] || '') : (row[3] || '')).trim();

    const initMp4 = isV5 ? String(row[5] || '').trim() : ((bInit && bInit.drive_video_url) || String(row[4] || '').trim());
    const initCover = isV5 ? String(row[6] || '').trim() : ((bInit && bInit.cover_url) || String(row[5] || '').trim());
    const initSum = isV5 ? String(row[7] || '').trim() : ((bInit && bInit.insta_body) || String(row[6] || '').trim());
    const initScore = String(isV5 ? (row[8] || '') : ((bInit && bInit.score) || row[7] || '')).replace(/\.0$/, '');
    const initDirective = isV5 ? String(row[9] || '').trim() : ((bInit && bInit.directive) || String(row[8] || '').trim());

    const finalMp4 = isV5 ? String(row[10] || '').trim() : (Number(rev) > 1 ? String(row[4] || '').trim() : '');
    const finalCover = isV5 ? String(row[11] || '').trim() : (Number(rev) > 1 ? String(row[5] || '').trim() : '');
    const finalCdnMp4 = isV5 ? String(row[12] || '').trim() : ((bFinal && (bFinal.video_url || bFinal.public_cdn_mp4)) || '');
    const finalSum = isV5 ? String(row[13] || '').trim() : (Number(rev) > 1 ? String(row[6] || '').trim() : '');
    const finalScore = String(isV5 ? (row[14] || '') : (Number(rev) > 1 ? (row[7] || '') : '')).replace(/\.0$/, '');
    const finalJudgeMemo = isV5 ? String(row[15] || '').trim() : (Number(rev) > 1 ? String(row[8] || '').trim() : '');
    const geminiNote = isV5 ? String(row[16] || '').trim() : String(row[9] || '').trim();
    const updatedAt = isV5 ? String(row[20] || '').trim() : String(row[14] || '').trim();

    // 핵심 원칙: 수정최종본 칸이 채워져 있거나 버전 > 1일 때만 최초본 vs 최종본 2열 비교! (1차 바로 통과면 단일 표시)
    const hasRework = Boolean(finalMp4 || finalCdnMp4 || finalSum || Number(rev) > 1);
    const parsedInit = parseReelCaptions(initSum);
    const parsedFinal = parseReelCaptions(finalSum || initSum);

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
      hasRework,
      displayTitle: (hasRework ? parsedFinal.title : parsedInit.title) || itemId,
      activeScore: (hasRework ? finalScore : initScore) || finalScore || initScore,
      thumbUrl: (hasRework && bFinal && bFinal.cover_url) || (bInit && bInit.cover_url) || resolveCoverSrc(finalCover || initCover),
      initialVer: {
        rev: '1',
        videoUrl: (bInit && bInit.video_url) || (initMp4.endsWith('.mp4') ? initMp4 : ''),
        driveVideoUrl: initMp4,
        coverLink: (bInit && bInit.cover_url) || initCover,
        storyboardFrames: (bInit && bInit.storyboard_frames) || [],
        instaBody: (bInit && bInit.insta_body) || parsedInit.instaBody,
        fbBody: (bInit && bInit.fb_body) || parsedInit.fbBody,
        score: initScore,
        directive: initDirective
      },
      finalVer: hasRework ? {
        rev,
        videoUrl: finalCdnMp4 || (bFinal && (bFinal.video_url || bFinal.public_cdn_mp4)) || (finalMp4.endsWith('.mp4') ? finalMp4 : ''),
        driveVideoUrl: finalMp4 || (bFinal && bFinal.drive_video_url) || '',
        coverLink: (bFinal && bFinal.cover_url) || finalCover || initCover,
        instaBody: (bFinal && bFinal.insta_body) || parsedFinal.instaBody,
        fbBody: (bFinal && bFinal.fb_body) || parsedFinal.fbBody,
        score: finalScore || initScore,
        judgeMemo: finalJudgeMemo,
        fixNote: (bFinal && bFinal.fix_note) || geminiNote
      } : null,
      geminiNote,
      updatedAt
    });
  });

  // 3) 03_블로그_원고검수 (V5.0: 19열 A~S)
  (raw.blogRows || []).forEach(row => {
    const itemId = String(row[0] || '').trim();
    if (!itemId || itemId === '항목ID') return;
    const bundle = appState.stagingBundles[itemId] || null;
    const bInit = bundle && (bundle.initial_version || (bundle.revisions && bundle.revisions[0])) || null;
    const bFinal = bundle && (bundle.final_version || (bundle.revisions && bundle.revisions[bundle.revisions.length - 1])) || null;

    const isV5 = row.length >= 17;
    const workDate = isV5 ? normalizeDateOnly(row[1], itemId) : normalizeDateOnly((bundle && bundle.work_date) || '2026-12-24', itemId);
    const scheduledRaw = isV5 ? String(row[2] || '').trim() : String(row[1] || '').trim();
    const rev = String(isV5 ? (row[3] || '1') : (row[2] || '1')).replace(/\.0$/, '');
    const status = String(isV5 ? (row[4] || '') : (row[3] || '')).trim();

    const initFolder = isV5 ? String(row[5] || '').trim() : String(row[4] || '').trim();
    const initJson = isV5 ? String(row[6] || '').trim() : '';
    const initSum = isV5 ? String(row[7] || '').trim() : String(row[5] || '').trim();
    const initScore = String(isV5 ? (row[8] || '') : ((bInit && bInit.score) || row[6] || '')).replace(/\.0$/, '');
    const initDirective = isV5 ? String(row[9] || '').trim() : ((bInit && bInit.directive) || String(row[7] || '').trim());

    const finalFolder = isV5 ? String(row[10] || '').trim() : (Number(rev) > 1 ? String(row[4] || '').trim() : '');
    const finalJson = isV5 ? String(row[11] || '').trim() : '';
    const finalSum = isV5 ? String(row[12] || '').trim() : (Number(rev) > 1 ? String(row[5] || '').trim() : '');
    const finalScore = String(isV5 ? (row[13] || '') : (Number(rev) > 1 ? (row[6] || '') : '')).replace(/\.0$/, '');
    const geminiNote = isV5 ? String(row[14] || '').trim() : String(row[8] || '').trim();
    const updatedAt = isV5 ? String(row[18] || '').trim() : String(row[13] || '').trim();

    const hasRework = Boolean(finalFolder || finalJson || finalSum || Number(rev) > 1);
    const initPost = (bInit && bInit.post_data) || (!hasRework && bundle && bundle.post_data) || null;
    const finalPost = hasRework ? ((bFinal && bFinal.post_data) || (bundle && bundle.post_data) || null) : null;
    const activePost = finalPost || initPost;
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
        post_data: initPost
      },
      finalVer: hasRework ? {
        rev,
        folderLink: finalFolder,
        jsonLink: finalJson,
        summary: finalSum,
        score: finalScore || initScore,
        fixNote: (bFinal && bFinal.fix_note) || geminiNote,
        post_data: finalPost
      } : null,
      geminiNote,
      updatedAt
    });
  });

  // 4) 04_메타광고_검수 (V5.0 신규: 21열 A~U)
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

  // 5) 기승인·발송완료 최근 릴스 아카이브 (단일 버전 — 1차 바로 승인/기발행 항목으로 깔끔히 표시)
  const validRq = (raw.reelsQueueRows || []).filter(r =>
    String(r[2] || '').trim() === 'video' && /^https:\/\//.test(String(r[3] || '').trim())
  );
  const reelThumbs = (appState.stagingBundles['REEL-20261225'] && appState.stagingBundles['REEL-20261225'].approved_thumbs) || {};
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
      hasRework: false, // 수정 없이 통과/발행된 단일 마스터!
      displayTitle: r[1] || itemId,
      activeScore: '98',
      thumbUrl: reelThumbs[itemId] || '',
      initialVer: {
        rev: '1',
        videoUrl: mediaUrl.endsWith('.mp4') ? mediaUrl : '',
        driveVideoUrl: r[9] || mediaUrl,
        coverLink: reelThumbs[itemId] || '',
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

  // 6) 기승인·발행완료 최근 네이버 블로그 아카이브 (단일 버전 표시)
  const validBh = (raw.blogHistRows || []).filter(r => /^\d+$/.test(String(r[0] || '').replace(/\.0$/, '').trim()) && String(r[2] || '').trim());
  validBh.slice(-5).reverse().forEach(r => {
    const pubTime = String(r[1] || '').trim();
    const dateCode = pubTime.slice(0, 10).replace(/-/g, '');
    const itemId = `BLOG-${dateCode}`;
    if (seenIds.has(`blog::${itemId}`)) return;
    seenIds.add(`blog::${itemId}`);

    const bundle = appState.stagingBundles[itemId] || null;
    const postData = bundle ? bundle.post_data : null;
    const firstImg = postData && Array.isArray(postData.blocks) ? postData.blocks.find(b => b.type === 'image') : null;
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
        post_data: postData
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
// 실시간 시트 동기화 (1순위: 내 Apps Script API -> 2순위: 정적 V5.0 스냅샷 미러)
// ============================================================================
async function fetchDirectLiveSheets(silent) {
  appState.isSyncing = true;
  updateHeaderBadge();

  try {
    await preloadStaticAssets();

    let rawData = null;
    let sourceLabel = '';
    let snapTime = '';

    if (appState.bridgeUrl) {
      try {
        const sep = appState.bridgeUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${appState.bridgeUrl}${sep}action=status&pin=${encodeURIComponent(appState.bridgePin)}&_=${Date.now()}`);
        if (res.ok) {
          const d = await res.json();
          if (d && d.ok && d.inspection) {
            rawData = {
              planRows: d.inspection.plan || [],
              reelsRows: d.inspection.reels || [],
              blogRows: d.inspection.blog || [],
              metaRows: d.inspection.meta || [],
              reelsQueueRows: d.reels_queue_recent || [],
              blogHistRows: d.blog_history_recent || [],
              crosslockList: d.crosslock || []
            };
            sourceLabel = '내 API 실시간 연결됨';
            snapTime = (d.fetchedAt || '').slice(11, 16);
          }
        }
      } catch (e) {}
    }

    if (!rawData || (!rawData.reelsQueueRows.length && !rawData.blogHistRows.length)) {
      try {
        const snapRes = await fetch(`./staging/live_snapshot.json?v=${Date.now()}`);
        if (snapRes.ok) {
          const snap = await snapRes.json();
          snapTime = snapTime || (snap.synced_at_kst || '').replace('2026-', '');
          if (!rawData) {
            rawData = {
              planRows: (snap.inspection && snap.inspection.plan) || [],
              reelsRows: (snap.inspection && snap.inspection.reels) || [],
              blogRows: (snap.inspection && snap.inspection.blog) || [],
              metaRows: (snap.inspection && snap.inspection.meta) || [],
              reelsQueueRows: snap.reels_queue_recent || [],
              blogHistRows: snap.blog_history_recent || [],
              crosslockList: snap.crosslock || []
            };
            sourceLabel = '시트 V5.0 동기화됨';
          } else {
            if (!rawData.reelsQueueRows.length) rawData.reelsQueueRows = snap.reels_queue_recent || [];
            if (!rawData.blogHistRows.length) rawData.blogHistRows = snap.blog_history_recent || [];
          }
        }
      } catch (e) {}
    }

    const built = buildMergedStateV5(rawData || {});
    appState.items = built.merged;
    appState.crosslock = built.crosslock.slice().sort((a, b) => String(b.date + b.time).localeCompare(String(a.date + a.time)));
    appState.liveReadConnected = true;
    appState.syncSourceLabel = sourceLabel || '동기화 완료';
    appState.isSyncing = false;

    const now = new Date();
    appState.lastSyncedAt = snapTime || `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    renderApp();
    if (!silent) showToast(`시트 V5.0 동기화 완료 (${built.merged.length}건)`);
  } catch (err) {
    appState.isSyncing = false;
    renderApp();
    if (!silent) showToast('동기화 중 일시적인 지연이 발생했습니다.');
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
    showToast('실시간 신호 발송을 위해 상단 [API 설정]에 Apps Script 웹앱 주소를 1회 연결해 주세요.');
    return;
  }
  try {
    showToast(`${itemId} 신호 전송 중...`);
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
      showToast((data && data.message) ? data.message : '전송 실패: PIN 또는 시트 항목을 확인해 주세요.');
      return;
    }
    showToast(data.message || '신호 발송 완료!');
    document.getElementById('detail-modal').classList.add('hidden');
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
    document.getElementById('meta-brief-modal').classList.add('hidden');
    document.getElementById('sync-modal').classList.remove('hidden');
    showToast('메타광고 의뢰 신호를 보내려면 먼저 [API 설정]에 Apps Script 웹앱 URL을 연결해 주세요.');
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
    document.getElementById('meta-brief-modal').classList.add('hidden');
    showToast(data.message || '메타광고 제작 의뢰가 발송되었습니다!');
    appState.navView = 'meta';
    fetchDirectLiveSheets(true);
  } catch (err) {
    showToast('API 통신 오류: Apps Script V5.0 재배포 여부를 확인해 주세요.');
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
    badge.className = 'inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#EFF6FF] text-[#1B64DA] text-[11px] font-bold truncate max-w-[165px] sm:max-w-none';
    return;
  }
  if (appState.liveReadConnected) {
    dot.className = 'w-1.5 h-1.5 rounded-full bg-[#059669] shrink-0';
    txt.textContent = `${appState.syncSourceLabel} (${appState.lastSyncedAt})`;
    badge.className = 'inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-50 text-[#059669] text-[11px] font-bold truncate max-w-[165px] sm:max-w-none';
    return;
  }
  dot.className = 'w-1.5 h-1.5 rounded-full bg-[#94A3B8] shrink-0';
  txt.textContent = '연결 대기';
}

// ============================================================================
// 릴스 9:16 클린 플레이어 (왼쪽 검은 여백 & 가운데 거대 재생 버튼 가림 100% 제거!)
// ============================================================================
function buildCleanReelsPlayerHtml(opts) {
  const uid = 'ig_' + Math.random().toString(36).slice(2, 9);
  const videoUrl = String(opts.videoUrl || '').trim();
  const coverUrl = resolveCoverSrc(opts.coverUrl || '');
  const storyboardFrames = Array.isArray(opts.storyboardFrames) ? opts.storyboardFrames : [];
  const driveVideoUrl = String(opts.driveVideoUrl || '').trim();
  const caption = String(opts.instaBody || '').trim();
  const firstLine = caption.split('\n').find(Boolean) || '롯데하이마트 경기광주점 공식 릴스';
  const sidePair = Boolean(opts.sidePair);
  const topTag = opts.topTag || '9:16 Reels';

  let mediaLayerHtml = '';
  if (videoUrl) {
    // 네이티브 controls 속성을 제거해 화면 중앙 플레이/10초 버튼이 영상을 절대 가리지 않게 하고, 화면 탭으로 재생/일시정지 토글!
    mediaLayerHtml = `
      <video id="${uid}_vid" src="${escapeHtml(videoUrl)}" ${coverUrl ? `poster="${escapeHtml(coverUrl)}"` : ''} autoplay muted loop playsinline preload="metadata" data-tap-video="${uid}_vid"></video>
      <div class="absolute top-10 right-2.5 z-20 flex flex-col gap-1.5">
        <button type="button" data-toggle-mute="${uid}_vid" class="w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer border border-white/20" title="소리 켜기/끄기">
          <i data-lucide="volume-x" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" data-toggle-play="${uid}_vid" class="w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer border border-white/20" title="재생/일시정지">
          <i data-lucide="pause" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `;
  } else if (storyboardFrames.length > 0) {
    // Drive iframe의 검은 여백·거대 컨트롤 바 대신 최초본 4대 핵심 장면을 가림 없이 꽉 찬 9:16으로 즉시 전환 확인!
    const allSlides = coverUrl ? [{ label: '00_커버', src: coverUrl }, ...storyboardFrames] : storyboardFrames;
    const slidesJson = escapeHtml(JSON.stringify(allSlides));
    mediaLayerHtml = `
      <img id="${uid}_slide_img" src="${escapeHtml(allSlides[0].src)}" alt="릴스 장면" class="reel-fill" data-slides="${slidesJson}" data-slide-idx="0">
      <div class="absolute top-10 inset-x-2 z-20 flex items-center justify-between gap-1">
        <button type="button" data-step-slide="${uid}_slide_img" data-dir="-1" class="px-2 py-1 rounded-lg bg-black/60 text-white text-[10px] font-extrabold border border-white/20 cursor-pointer">◀ 이전컷</button>
        <span id="${uid}_slide_lbl" class="px-2 py-0.5 rounded bg-black/65 text-white text-[10px] font-bold truncate">${escapeHtml(allSlides[0].label)} (1/${allSlides.length})</span>
        <button type="button" data-step-slide="${uid}_slide_img" data-dir="1" class="px-2 py-1 rounded-lg bg-black/60 text-white text-[10px] font-extrabold border border-white/20 cursor-pointer">다음컷 ▶</button>
      </div>
    `;
  } else if (coverUrl) {
    mediaLayerHtml = `<img src="${escapeHtml(coverUrl)}" referrerpolicy="no-referrer" alt="릴스 커버" class="reel-fill">`;
  } else {
    mediaLayerHtml = `
      <div class="w-full h-full flex flex-col items-center justify-center text-white/75 p-4 text-center text-xs gap-2">
        <i data-lucide="film" class="w-6 h-6 text-white/50"></i>
        <span>미디어 대기 중</span>
      </div>
    `;
  }

  return `
    <div class="space-y-1.5">
      <div class="ig-phone-shell ${sidePair ? 'side-pair' : ''}">
        ${mediaLayerHtml}

        <div class="ig-top-gradient absolute inset-x-0 top-0 px-3 pt-2.5 pb-4 flex items-center justify-between text-white pointer-events-none z-10">
          <div class="flex items-center gap-1">
            <span class="text-[11.5px] font-extrabold tracking-tight drop-shadow">Reels</span>
            <span class="px-1.5 py-0.5 rounded bg-black/50 text-[9.5px] font-bold text-white/95">${escapeHtml(topTag)}</span>
          </div>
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
      ${driveVideoUrl ? `
        <div class="text-center">
          <a href="${escapeHtml(driveVideoUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-[11px] font-bold text-[#475569] hover:text-[#1B64DA] underline">
            <i data-lucide="external-link" class="w-3 h-3"></i>드라이브 원본 영상 새창 열기
          </a>
        </div>
      ` : ''}
    </div>
  `;
}

// ============================================================================
// 네이버 블로그 스마트에디터 ONE 모바일 뷰어 (인라인 WebP + API 프록시로 이미지 100% 표시)
// ============================================================================
function formatBlogInlineMarkup(text) {
  let s = escapeHtml(text || '');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-extrabold text-[#131924]">$1</strong>');
  s = s.replace(/\{hl_(#[0-9a-fA-F]{3,8}):([^}]+)\}/g, '<mark style="background-color:$1" class="px-1 py-0.5 rounded text-[#131924] font-bold">$2</mark>');
  s = s.replace(/\{(#[0-9a-fA-F]{3,8}):([^}]+)\}/g, '<span style="color:$1" class="font-extrabold">$2</span>');
  return s;
}

function buildNaverBlogMobileHtml(postData, fallbackItem, sidePair) {
  if (!postData || !Array.isArray(postData.blocks)) {
    const meta = (fallbackItem && fallbackItem.blogMeta) || {};
    const liveUrl = (fallbackItem && fallbackItem.liveBlogUrl) || 'https://blog.naver.com/sernal3';
    return `
      <div class="naver-phone-shell ${sidePair ? 'side-pair' : ''}">
        <div class="bg-[#03C75A] text-white px-3.5 py-2 flex items-center justify-between text-[11.5px] font-extrabold">
          <span>N 블로그 · 가전도감</span>
          <span>발행 요약</span>
        </div>
        <div class="p-4 space-y-3 text-xs">
          <div class="text-[11px] font-extrabold text-[#03C75A]">${escapeHtml(meta.category || '공식 포스팅')}</div>
          <h4 class="text-sm sm:text-base font-extrabold text-[#131924] leading-snug break-keep">${escapeHtml((fallbackItem && fallbackItem.displayTitle) || '블로그 원고')}</h4>
          <p class="text-[#475569] leading-relaxed">${escapeHtml(meta.note || (fallbackItem && fallbackItem.geminiNote) || '')}</p>
          <a href="${escapeHtml(liveUrl)}" target="_blank" rel="noopener noreferrer" class="tactile w-full h-10 rounded-xl bg-[#03C75A] text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
            <i data-lucide="external-link" class="w-3.5 h-3.5"></i>네이버 블로그 발행글 열기
          </a>
        </div>
      </div>
    `;
  }

  const textSizeCls = sidePair ? 'text-[12px]' : 'text-[13.5px]';
  const blocksHtml = postData.blocks.map((b) => {
    const type = b.type || 'paragraph';
    if (type === 'image') {
      const imgSrc = resolveBlogImageSrc(b);
      const isBanner = /banner/i.test(b.file_name || b.src || '');
      return `
        <figure class="my-2.5">
          <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(b.alt || '')}" loading="lazy" referrerpolicy="no-referrer" class="w-full ${isBanner ? 'rounded-lg' : 'rounded-xl'} border border-[#E2E8F0] bg-[#F8FAFC] block">
          ${b.caption ? `<figcaption class="mt-1 text-[10px] text-[#64748B] text-center leading-tight">${escapeHtml(b.caption)}</figcaption>` : ''}
        </figure>
      `;
    }
    if (type === 'heading' || type === 'subheading') {
      return `
        <div class="pt-3 pb-0.5">
          <h5 class="${sidePair ? 'text-[13px]' : 'text-[15.5px]'} font-extrabold text-[#131924] pl-2.5 border-l-[3px] border-[#131924] leading-snug break-keep">${formatBlogInlineMarkup(b.text)}</h5>
        </div>
      `;
    }
    if (type === 'quotation' || type === 'quote') {
      return `
        <blockquote class="my-2 p-2.5 rounded-xl bg-[#F8FAFC] border-l-[3px] border-[#03C75A] ${sidePair ? 'text-[11.5px]' : 'text-[12.5px]'} font-bold text-[#131924] leading-relaxed">
          ${formatBlogInlineMarkup(b.text)}
        </blockquote>
      `;
    }
    if (type === 'lead') {
      return `<p class="${sidePair ? 'text-[12.5px]' : 'text-[14px]'} font-bold text-[#131924] leading-[1.7] break-keep">${formatBlogInlineMarkup(b.text)}</p>`;
    }
    if (type === 'list' && Array.isArray(b.items)) {
      return `
        <ul class="my-2 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5 ${sidePair ? 'text-[11px]' : 'text-[12.5px]'} text-[#131924] leading-relaxed">
          ${b.items.map(li => `<li class="flex items-start gap-1.5"><span class="text-[#03C75A] font-black">•</span><span>${formatBlogInlineMarkup(li)}</span></li>`).join('')}
        </ul>
      `;
    }
    if (type === 'footnote') {
      return `<p class="pt-2 border-t border-[#E2E8F0] text-[10.5px] text-[#64748B] leading-relaxed">${formatBlogInlineMarkup(b.text)}</p>`;
    }
    if (type === 'map' || type === 'place' || type === 'place_map') {
      return '';
    }
    return `<p class="${textSizeCls} text-[#1E293B] leading-[1.75] break-keep">${formatBlogInlineMarkup(b.text || b.content || '')}</p>`;
  }).join('');

  const imgCount = postData.blocks.filter(x => x.type === 'image').length;

  return `
    <div class="naver-phone-shell ${sidePair ? 'side-pair' : ''}">
      <div class="bg-[#03C75A] text-white px-3 py-2 flex items-center justify-between text-[11px] font-extrabold">
        <div class="flex items-center gap-1.5 truncate">
          <span class="w-4 h-4 rounded bg-white text-[#03C75A] font-black flex items-center justify-center text-[10px] shrink-0">N</span>
          <span class="truncate">가전도감 미리보기</span>
        </div>
        <span class="bg-black/15 px-1.5 py-0.5 rounded-full text-[10px] shrink-0">이미지 ${imgCount}장</span>
      </div>

      <div class="${sidePair ? 'p-3' : 'p-4'} pb-3 border-b border-[#E2E8F0] space-y-1.5">
        <div class="text-[10.5px] font-extrabold text-[#03C75A]">${escapeHtml(postData.blog_board || postData.category || '가전제품')}</div>
        <h4 class="${sidePair ? 'text-[14px]' : 'text-[17.5px]'} font-extrabold text-[#131924] leading-[1.36] break-keep">${escapeHtml(postData.title || '')}</h4>
        <div class="text-[10.5px] text-[#64748B] tabular-nums">${escapeHtml((postData.scheduled_kst || '').replace('T', ' ').slice(0, 16))}</div>
      </div>

      <div class="${sidePair ? 'p-3 max-h-[520px]' : 'p-4 max-h-[640px]'} space-y-2.5 overflow-y-auto">
        ${blocksHtml}
        <div class="mt-3 p-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[10.5px]">
          <div class="font-extrabold text-[#03C75A]">네이버 스마트플레이스 지도 연동</div>
          <div class="font-bold text-[#131924] mt-0.5">롯데하이마트 경기광주점 (이배재로 8)</div>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// 메인 화면 라우터: 1) 첫 화면은 오직 [현황판]만! 2) 메뉴 선택 시 날짜별 채널 뷰
// ============================================================================
function renderApp() {
  updateHeaderBadge();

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

// 1) 첫 화면: 군더더기 없는 깔끔한 [현황판] 단독 화면
function buildDashboardOnlyViewHtml() {
  const planItems = appState.items.filter(x => x.tabKey === 'plan');
  const reelsItems = appState.items.filter(x => x.tabKey === 'reels');
  const blogItems = appState.items.filter(x => x.tabKey === 'blog');
  const metaItems = appState.items.filter(x => x.tabKey === 'meta');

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
      subText: `최초본↔최종본 양옆 비교 ${reelsItems.filter(x => x.hasRework).length}건 · 승인완료 ${reelsItems.filter(x => classifyItemBucket(x) === 'APPROVED').length}건`,
      latest: reelsItems[0] ? `${reelsItems[0].scheduledDate} · ${reelsItems[0].displayTitle}` : '최근 릴스 없음'
    },
    {
      key: 'blog',
      icon: 'book-open-check',
      title: '네이버 블로그 (가전도감)',
      accent: 'text-[#059669] bg-emerald-50',
      mainStat: `${blogItems.length}건`,
      subText: `최초본↔최종본 양옆 비교 ${blogItems.filter(x => x.hasRework).length}건 · 승인완료 ${blogItems.filter(x => classifyItemBucket(x) === 'APPROVED').length}건`,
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
      <!-- 상단 4대 요약 숫자 보드 -->
      <div class="rounded-[22px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 sm:p-5 shadow-[0_2px_10px_rgba(19,25,36,0.025)] space-y-4">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h1 class="text-base sm:text-lg font-extrabold text-[#131924]">Gemini ↔ Muse 교차검수 통합 현황판</h1>
            <p class="text-xs text-[#64748B] mt-0.5">원하는 채널 카드를 누르면 날짜별로 정리된 릴스·블로그·주간계획·메타광고 화면으로 이동합니다.</p>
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
            <div class="text-[10.5px] text-[#64748B] mt-0.5">양옆 1:1 비교 가능</div>
          </div>
        </div>
      </div>

      <!-- 4대 채널 바로가기 카드 (주간계획 / 릴스 / 블로그 / 메타광고) -->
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

      <!-- 하단 폴더 · 시트 V5.0 빠른 관리 바 -->
      <div class="rounded-[20px] border border-[#E2E8F0] bg-[#FDFEFF] p-4 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div class="flex items-center gap-2 text-[#475569] font-bold">
          <i data-lucide="folder-check" class="w-4 h-4 text-[#059669] shrink-0"></i>
          <span>폴더 구조: <strong class="text-[#131924]">05_Muse_교차검수센터 / 각 플랫폼 / 날짜 / 최초본 · 최종본</strong> (중간 수정본은 자동 격리)</span>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <a href="${OFFICIAL_LINKS.inspectionDriveFolder}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] font-extrabold text-[#131924] inline-flex items-center gap-1">
            교차검수센터 폴더 <i data-lucide="external-link" class="w-3 h-3 text-[#1B64DA]"></i>
          </a>
          <a href="${OFFICIAL_LINKS.reworkTrashFolder}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-[#FFF1F2]/70 hover:bg-[#FFF1F2] border border-[#FECDD3] font-extrabold text-[#E60012] inline-flex items-center gap-1">
            99_수정본_삭제대기 비우기 <i data-lucide="trash-2" class="w-3 h-3"></i>
          </a>
          <a href="${OFFICIAL_LINKS.masterInspectionSheet}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] font-extrabold text-[#059669] inline-flex items-center gap-1">
            통합 검수 시트 V5.0 <i data-lucide="file-spreadsheet" class="w-3 h-3"></i>
          </a>
        </div>
      </div>
    </section>
  `;
}

// 2) 주간계획 메뉴 화면 (주간기획안 검수 항목 + 날짜별 교차잠금 편성표)
function buildWeeklyPlanViewHtml() {
  const planItems = appState.items.filter(x => x.tabKey === 'plan');

  // 날짜별로 교차잠금 편성표 묶기
  const groupedDates = {};
  appState.crosslock.forEach(row => {
    const d = row.date || '날짜미정';
    if (!groupedDates[d]) groupedDates[d] = [];
    groupedDates[d].push(row);
  });
  const sortedDates = Object.keys(groupedDates).sort((a, b) => b.localeCompare(a));

  return `
    <section class="space-y-4">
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

// 3) 릴스 / 블로그 / 메타광고 채널별 + 날짜별(업로드일 vs 작업일 토글) 뷰
function buildChannelDateGroupedViewHtml(tabKey) {
  const titleMap = {
    reels: ['릴스 검수 · 발행 목록', '1차 통과본은 단일 화면으로, 수정이 발생한 항목은 양옆(최초본 ↔ 최종본)으로 나란히 비교합니다.'],
    blog:  ['네이버 블로그 검수 · 발행 목록', '본문 이미지 전 장이 깨짐 없이 표시되며, 수정이 발생한 글은 양옆(최초본 ↔ 최종본)으로 비교합니다.'],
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
      <!-- 채널 상단 컨트롤 바: 날짜 기준 스위치 (업로드 날짜 기준 vs 작업/의뢰 날짜 기준) + 상태 필터 -->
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
          <!-- 날짜 정리 기준 토글 -->
          <div class="inline-flex items-center rounded-xl bg-[#F1F5F9] p-1 gap-1">
            <button type="button" data-date-basis="scheduled" class="px-2.5 py-1 rounded-lg text-[11.5px] font-extrabold cursor-pointer transition-colors ${appState.dateSortBasis === 'scheduled' ? 'bg-white text-[#131924] shadow-xs' : 'text-[#64748B]'}">
              업로드 예정일 기준
            </button>
            <button type="button" data-date-basis="work" class="px-2.5 py-1 rounded-lg text-[11.5px] font-extrabold cursor-pointer transition-colors ${appState.dateSortBasis === 'work' ? 'bg-white text-[#131924] shadow-xs' : 'text-[#64748B]'}">
              작업 · 의뢰일 기준
            </button>
          </div>

          <!-- 상태 필터 -->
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

  const btnLabel = it.hasRework ? '최초 ↔ 최종 양옆 비교 열기' : '미리보기 열기';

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

      <div class="flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F1F5F9]">
        <button type="button" data-open-item="${escapeHtml(key)}" class="tactile h-9 px-3.5 rounded-xl bg-[#131924] hover:bg-[#1E293B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="${it.hasRework ? 'columns-2' : 'smartphone'}" class="w-3.5 h-3.5"></i>${btnLabel}
        </button>
      </div>
    </article>
  `;
}

// ============================================================================
// 상세 모달 렌더러:
// - 수정 없는 1차 통과본(hasRework === false) → 그 최종본 하나만 깔끔하게 표시!
// - 수정이 발생한 항목(hasRework === true) → 내 폰(모바일)에서도 무조건 grid-cols-2 양옆(최초본 | 최종본) 비교!
// ============================================================================
function openItemDetailModal(key) {
  const [tabKey, itemId] = String(key || '').split('::');
  const item = appState.items.find(it => it.tabKey === tabKey && it.itemId === itemId);
  if (!item) return;

  appState.selectedItemKey = key;
  document.getElementById('detail-badges').innerHTML = `
    ${getChannelPillHtml(item.tabKey)}
    ${getStatusBadgeHtml(item.status)}
    <span class="font-mono text-xs font-bold text-[#475569]">${escapeHtml(item.itemId)} (v${escapeHtml(item.rev)})</span>
    <span class="text-[11px] font-bold text-[#64748B]">업로드: ${escapeHtml(String(item.scheduledRaw || item.scheduledDate).replace('T', ' ').slice(0, 16))} · 작업: ${escapeHtml(item.workDate)}</span>
  `;
  document.getElementById('detail-title').textContent = item.displayTitle;

  renderItemDetailBody(item);
  document.getElementById('detail-modal').classList.remove('hidden');

  // Apps Script V5.0 연결 시 비공개 Drive 이미지/post_data 실시간 보강
  hydrateItemMediaViaBridge(item);
}

function renderItemDetailBody(item) {
  const bodyEl = document.getElementById('detail-body');
  if (!bodyEl) return;

  let mainCompareOrSingleHtml = '';

  if (item.tabKey === 'reels') {
    if (item.hasRework && item.finalVer) {
      // 모바일에서도 무조건 grid-cols-2 좌우 나란히(양옆) 배치!
      mainCompareOrSingleHtml = `
        <div class="space-y-2">
          <div class="flex items-center justify-between text-[11.5px] font-extrabold text-[#475569] px-1">
            <span>좌측: 최초본 (v1) vs 우측: 수정 최종본 (v${escapeHtml(item.finalVer.rev)})</span>
            <span class="text-[#1B64DA]">스피커 버튼으로 음악 ON/OFF</span>
          </div>
          <div class="side-by-side-grid">
            <div class="rounded-2xl border-2 border-[#FECDD3] bg-[#FFF1F2]/25 p-2 sm:p-3.5 space-y-2">
              <div class="flex items-center justify-between gap-1 flex-wrap">
                <span class="px-1.5 py-0.5 rounded bg-[#FFF1F2] text-[#E60012] text-[10.5px] sm:text-xs font-extrabold">최초본 (v1)</span>
                <span class="font-mono text-[10.5px] sm:text-xs font-extrabold text-[#E60012]">${escapeHtml(item.initialVer.score || '-')}점</span>
              </div>
              ${buildCleanReelsPlayerHtml({
                videoUrl: item.initialVer.videoUrl,
                coverUrl: item.initialVer.coverLink,
                storyboardFrames: item.initialVer.storyboardFrames,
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
                videoUrl: item.finalVer.videoUrl,
                coverUrl: item.finalVer.coverLink,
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
      // 1차 바로 통과 → 단일 최종본만 깔끔하게 표시!
      const v = item.initialVer;
      mainCompareOrSingleHtml = `
        <div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div class="md:col-span-5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            ${buildCleanReelsPlayerHtml({
              videoUrl: v.videoUrl,
              coverUrl: v.coverLink,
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
      // 네이버 블로그도 모바일에서 grid-cols-2 좌우 양옆 동시 스크롤 비교!
      mainCompareOrSingleHtml = `
        <div class="space-y-2">
          <div class="flex items-center justify-between text-[11.5px] font-extrabold text-[#475569] px-1">
            <span>좌측: 최초본 (v1) vs 우측: 최종본 (v${escapeHtml(item.finalVer.rev)})</span>
            <span class="text-[#059669]">각 창을 위아래로 스크롤해 비교하세요</span>
          </div>
          <div class="side-by-side-grid">
            <div class="rounded-2xl border-2 border-[#FECDD3] bg-[#FFF1F2]/20 p-1.5 sm:p-3 space-y-1.5 min-w-0">
              <div class="flex items-center justify-between px-1">
                <span class="px-1.5 py-0.5 rounded bg-[#FFF1F2] text-[#E60012] text-[10.5px] sm:text-xs font-extrabold">최초본 (v1)</span>
                <span class="font-mono text-[10.5px] sm:text-xs font-extrabold text-[#E60012]">${escapeHtml(item.initialVer.score || '-')}점</span>
              </div>
              ${buildNaverBlogMobileHtml(item.initialVer.post_data, item, true)}
            </div>

            <div class="rounded-2xl border-2 border-emerald-200 bg-emerald-50/20 p-1.5 sm:p-3 space-y-1.5 min-w-0">
              <div class="flex items-center justify-between px-1">
                <span class="px-1.5 py-0.5 rounded bg-emerald-50 text-[#059669] text-[10.5px] sm:text-xs font-extrabold">최종본 (v${escapeHtml(item.finalVer.rev)})</span>
                <span class="font-mono text-[10.5px] sm:text-xs font-extrabold text-[#059669]">${escapeHtml(item.finalVer.score || '-')}점</span>
              </div>
              ${buildNaverBlogMobileHtml(item.finalVer.post_data, item, true)}
            </div>
          </div>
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
              ${item.initialVer.coverLink ? `<img src="${escapeHtml(resolveCoverSrc(item.initialVer.coverLink))}" class="w-full rounded-xl border border-[#E2E8F0]">` : ''}
              <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.initialVer.copyText || '-')}</div>
            </div>
            <div class="rounded-2xl border border-emerald-200 bg-white p-3 space-y-2">
              <div class="font-extrabold text-[#059669]">최종본 소재 (${escapeHtml(item.finalVer.score || '-')}점)</div>
              ${item.finalVer.coverLink ? `<img src="${escapeHtml(resolveCoverSrc(item.finalVer.coverLink))}" class="w-full rounded-xl border border-[#E2E8F0]">` : ''}
              <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.finalVer.copyText || '-')}</div>
            </div>
          </div>
        ` : (item.initialVer.copyText || item.initialVer.folderLink ? `
          <div class="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-2">
            <div class="font-extrabold text-[#131924]">제작된 메타광고 소재 · 카피</div>
            ${item.initialVer.coverLink ? `<img src="${escapeHtml(resolveCoverSrc(item.initialVer.coverLink))}" class="max-w-xs rounded-xl border border-[#E2E8F0]">` : ''}
            <div class="whitespace-pre-line text-[#334155]">${escapeHtml(item.initialVer.copyText || '-')}</div>
          </div>
        ` : '')}
      </div>
    `;
  } else {
    // 주간계획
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

  // 검수 지시 vs 반영 요약 (양옆 2열)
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
      <div class="text-xs font-extrabold text-[#131924]">직접 수정 지시 또는 최종승인 신호 발송 (Apps Script API)</div>
      <input id="detail-push-note" type="text" placeholder="추가 수정 지시사항 입력 (최종승인 시 비워두셔도 됩니다)" class="w-full h-10 px-3 rounded-xl border border-[#CBD5E1] bg-white text-xs text-[#131924] focus:outline-none focus:border-[#1B64DA]">
      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="btn-detail-repush" class="tactile h-10 rounded-xl bg-[#FFF1F2] hover:bg-[#FFE4E6] text-[#E60012] border border-[#FECDD3] text-xs font-extrabold cursor-pointer">
          수정요청 신호 보내기
        </button>
        <button type="button" id="btn-detail-approve" class="tactile h-10 rounded-xl bg-[#131924] hover:bg-[#1E293B] text-white text-xs font-extrabold cursor-pointer">
          최종승인 신호 보내기
        </button>
      </div>
    </div>
  ` : '';

  bodyEl.innerHTML = `
    ${mainCompareOrSingleHtml}
    ${feedbackCompareHtml}
    ${pushControlHtml}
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

  if (window.lucide) window.lucide.createIcons();
}

// ============================================================================
// 글로벌 클릭 이벤트 위임
// ============================================================================
document.addEventListener('click', (e) => {
  const navBtn = e.target.closest('[data-nav-view]');
  if (navBtn) {
    appState.navView = navBtn.getAttribute('data-nav-view');
    appState.statusFilter = 'ALL';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderApp();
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

  const openItemBtn = e.target.closest('[data-open-item]');
  if (openItemBtn) {
    openItemDetailModal(openItemBtn.getAttribute('data-open-item'));
    return;
  }

  if (e.target.closest('#btn-open-meta-brief') || e.target.closest('#btn-dash-new-meta')) {
    const dateInput = document.getElementById('meta-target-date');
    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().slice(0, 10);
    }
    document.getElementById('meta-brief-modal').classList.remove('hidden');
    return;
  }

  const copyBtn = e.target.closest('[data-copy-text]');
  if (copyBtn) {
    copyTextSafe(copyBtn.getAttribute('data-copy-text') || '', '본문이');
    return;
  }

  // 비디오 탭 또는 우측 상단 미니 버튼으로 재생/일시정지 (화면 중앙 거대 버튼 가림 없음!)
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
    const vid = document.getElementById(muteBtn.getAttribute('data-toggle-mute'));
    if (vid) {
      vid.muted = !vid.muted;
      if (!vid.muted) vid.play().catch(() => {});
      muteBtn.innerHTML = `<i data-lucide="${vid.muted ? 'volume-x' : 'volume-2'}" class="w-3.5 h-3.5"></i>`;
      if (window.lucide) window.lucide.createIcons();
    }
    return;
  }

  const slideStepBtn = e.target.closest('[data-step-slide]');
  if (slideStepBtn) {
    const imgId = slideStepBtn.getAttribute('data-step-slide');
    const dir = Number(slideStepBtn.getAttribute('data-dir') || '1');
    const imgEl = document.getElementById(imgId);
    if (imgEl) {
      try {
        const slides = JSON.parse(imgEl.getAttribute('data-slides') || '[]');
        if (slides.length > 0) {
          const nextIdx = (Number(imgEl.getAttribute('data-slide-idx') || '0') + dir + slides.length) % slides.length;
          imgEl.setAttribute('data-slide-idx', String(nextIdx));
          imgEl.src = slides[nextIdx].src;
          const lbl = document.getElementById(imgId.replace('_slide_img', '_slide_lbl'));
          if (lbl) lbl.textContent = `${slides[nextIdx].label} (${nextIdx + 1}/${slides.length})`;
        }
      } catch (err) {}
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
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js?v=8').catch(() => {});
  }

  loadSavedBridgeConfig();
  renderApp();
  fetchDirectLiveSheets(true);

  document.getElementById('btn-live-refresh').addEventListener('click', () => fetchDirectLiveSheets(false));
  document.getElementById('btn-open-sync').addEventListener('click', () => document.getElementById('sync-modal').classList.remove('hidden'));
  document.getElementById('btn-save-bridge').addEventListener('click', saveBridgeConfigFromInputs);
  document.getElementById('btn-copy-gas-code').addEventListener('click', () => copyTextSafe(GAS_BRIDGE_SOURCE, 'Apps Script V5.0 코드가'));
  document.getElementById('btn-submit-meta-brief').addEventListener('click', submitMetaAdBrief);

  const closeOnBackdrop = (modalId, closeBtnId) => {
    const modal = document.getElementById(modalId);
    const closeBtn = document.getElementById(closeBtnId);
    if (!modal) return;
    const hide = () => {
      modal.classList.add('hidden');
      if (modalId === 'detail-modal') {
        modal.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (e) {} });
      }
    };
    if (closeBtn) closeBtn.addEventListener('click', hide);
    modal.addEventListener('click', (e) => { if (e.target === modal) hide(); });
  };

  closeOnBackdrop('detail-modal', 'btn-close-detail');
  closeOnBackdrop('meta-brief-modal', 'btn-close-meta-brief');
  closeOnBackdrop('sync-modal', 'btn-close-sync');
  closeOnBackdrop('install-app-modal', 'btn-close-install');

  let deferredInstallPrompt = null;
  const installBtn = document.getElementById('btn-install-app');
  const installModal = document.getElementById('install-app-modal');
  const directInstallBox = document.getElementById('pwa-direct-install-box');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (directInstallBox) directInstallBox.classList.remove('hidden');
  });
  if (installBtn) {
    installBtn.addEventListener('click', () => installModal.classList.remove('hidden'));
  }
  const nativeBtn = document.getElementById('btn-trigger-native-install');
  if (nativeBtn) {
    nativeBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installModal.classList.add('hidden');
    });
  }
});
