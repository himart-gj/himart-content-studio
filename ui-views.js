// 롯데하이마트 경기광주점 · 콘텐츠 검수 & 실제 게시 검증 통합 스튜디오 V6.4 (Live Sync & Channel Views)
const SNAPSHOT_STORAGE_KEY = 'himart_studio_snapshot_v64';

function saveInstantSnapshot(rawData, meta) {
  if (!rawData) return;
  try {
    const payload = JSON.stringify({
      savedAtMs: Date.now(),
      schemaVersion: meta.schemaVersion || appState.schemaVersion || '',
      driveAuthorized: appState.driveAuthorized,
      sourceLabel: meta.sourceLabel || appState.syncSourceLabel || '',
      lastSyncedAt: meta.lastSyncedAt || appState.lastSyncedAt || '',
      rawData: {
        planRows: (rawData.planRows || []).slice(-12),
        reelsRows: (rawData.reelsRows || []).slice(-16),
        blogRows: (rawData.blogRows || []).slice(-16),
        metaRows: (rawData.metaRows || []).slice(-12),
        reelsQueueRows: (rawData.reelsQueueRows || []).slice(-6),
        blogHistRows: (rawData.blogHistRows || []).slice(-6),
        crosslockList: (rawData.crosslockList || []).slice(-24)
      }
    });
    if (payload.length < 350000) {
      localStorage.setItem(SNAPSHOT_STORAGE_KEY, payload);
    }
  } catch (e) {}
}

function restoreInstantSnapshot() {
  try {
    const rawStr = localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!rawStr) return false;
    const parsed = JSON.parse(rawStr);
    if (!parsed || !parsed.rawData) return false;
    const built = buildMergedStateV5(parsed.rawData);
    appState.items = built.merged;
    appState.crosslock = built.crosslock.slice().sort((a, b) => String(b.date + b.time).localeCompare(String(a.date + a.time)));
    if (parsed.schemaVersion) appState.schemaVersion = parsed.schemaVersion;
    if (typeof parsed.driveAuthorized === 'boolean') appState.driveAuthorized = parsed.driveAuthorized;
    appState.liveReadConnected = true;
    appState.needsApiSetup = !appState.bridgeUrl;
    appState.syncSourceLabel = parsed.sourceLabel || '즉시 복원됨';
    appState.lastSyncedAt = parsed.lastSyncedAt || '방금';
    appState.lastBoardSignature = built.merged.map(x => x.versionSignature).join('||') + '##' + built.crosslock.length;
    return built.merged.length > 0 || built.crosslock.length > 0;
  } catch (e) {
    return false;
  }
}

async function fetchDirectLiveSheets(silent, manualBust) {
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
        const res = await fetch(`${appState.bridgeUrl}${sep}action=status&pin=${encodeURIComponent(appState.bridgePin)}${manualBust ? '&bust_aux=1' : ''}&_=${Date.now()}`);
        if (res.ok) {
          const d = await res.json();
          if (d && d.ok) {
            if (d.inspection) {
              const ver = String(d.schemaVersion || '');
              const verNum = parseFloat(ver) || 0;
              appState.schemaVersion = ver;
              if (verNum < 6.3) {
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
                : (verNum >= 6.4
                    ? `API V${ver} 최신 연결됨`
                    : (verNum >= 6.3
                        ? 'API V6.3 게시검증 연결됨'
                        : (verNum >= 6.2 ? `API V${ver} 연결됨 (V6.4 권장)` : 'API 연결됨 (V6.4 권장)')));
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
              sourceLabel = '구형 API 연결됨 (V6.4 코드 교체 필요)';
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
    const nextBoardSig = built.merged.map(x => x.versionSignature).join('||') + '##' + built.crosslock.length;
    const boardChanged = nextBoardSig !== appState.lastBoardSignature;

    appState.items = built.merged;
    appState.crosslock = built.crosslock.slice().sort((a, b) => String(b.date + b.time).localeCompare(String(a.date + a.time)));
    appState.liveReadConnected = Boolean(rawData);
    appState.syncSourceLabel = sourceLabel || (appState.bridgeUrl ? 'API 응답 확인 필요' : '우측 상단 [API 설정] 필요');
    appState.isSyncing = false;
    appState.lastSyncEpochMs = Date.now();
    appState.lastBoardSignature = nextBoardSig;

    const now = new Date();
    appState.lastSyncedAt = snapTime || `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (rawData) {
      saveInstantSnapshot(rawData, {
        schemaVersion: appState.schemaVersion,
        sourceLabel: appState.syncSourceLabel,
        lastSyncedAt: appState.lastSyncedAt
      });
    }

    // 무음 백그라운드 동기화 시 변경사항이 전혀 없고 모달이 열려 있으면 영상·입력 끊김 방지를 위해 헤더 배지만 조용히 갱신
    if (silent && !boardChanged && appState.overlayStack.length > 0) {
      updateHeaderBadge();
    } else {
      renderApp();
      if (appState.selectedItemKey && (boardChanged || !silent)) {
        const [tk, iid] = appState.selectedItemKey.split('::');
        const openIt = appState.items.find(x => x.tabKey === tk && x.itemId === iid);
        if (openIt) {
          renderItemDetailBody(openIt);
          hydrateItemMediaViaBridge(openIt, false);
        }
      }
    }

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
  fetchDirectLiveSheets(false, true);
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
    const actionLabel = actionType === 'report_unposted' ? '미게시 재발행 신호 발송' : (actionType === 'resend_last_mail' ? '직전 신호 메일 재발송' : '신호 전송');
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
      if (data && data.error === 'INVALID_POST_ACTION' && (actionType === 'resend_last_mail' || actionType === 'report_unposted')) {
        if ((parseFloat(appState.schemaVersion) || 0) < 6.3) {
          appState.apiUpgradeNeeded = true;
        }
        openOverlayModal('sync-modal');
        showToast('원클릭 미게시 수동 발송까지 쓰시려면 [API 설정]의 V6.4 경량 통합 코드로 1회 덮어써 주세요.');
        return;
      }
      showToast((data && data.message) ? data.message : '전송 실패: PIN 또는 시트 항목을 확인해 주세요.');
      return;
    }
    showToast(data.message || '신호 메일 발송 완료!');
    if (!keepModalOpen && appState.overlayStack.includes('detail-modal')) {
      closeOverlayModal('detail-modal');
    }
    fetchDirectLiveSheets(true, false);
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
    fetchDirectLiveSheets(true, false);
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
    txt.textContent = appState.items.length > 0 ? `${appState.syncSourceLabel || '동기화 중'} · 갱신중` : '동기화 중...';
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
          <p class="text-[#475569]">[API 설정]에서 Apps Script V6.4 코드를 붙여넣고 웹앱 주소를 저장하면 드라이브 원본 영상과 네이버 블로그 미리보기가 즉시 연동됩니다.</p>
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
          <button type="button" data-open-api-modal="1" class="tactile h-9 px-3 rounded-xl bg-[#131924] text-white font-extrabold cursor-pointer">V6.4 코드 보기</button>
          <a href="${OFFICIAL_LINKS.museAppsScriptEditor}" target="_blank" rel="noopener noreferrer" class="tactile h-9 px-3 rounded-xl bg-[#D97706] text-white font-extrabold inline-flex items-center gap-1">
            편집기 열기 <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
          </a>
        </div>
      </div>
    `;
  }
  const curVerNum = parseFloat(appState.schemaVersion) || 0;
  if (appState.apiUpgradeNeeded || (curVerNum > 0 && curVerNum < 6.3)) {
    return `
      <div class="rounded-[20px] border border-amber-200 bg-amber-50/85 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div class="space-y-0.5">
          <div class="font-extrabold text-[#131924]">Apps Script V6.4 최신 통합 업데이트 안내 (발행 검증 루프 + 무승인 자동 격리 + 5배 고속 로딩)</div>
          <p class="text-[#475569]">[API 설정]에서 V6.4 경량 통합 코드를 복사해 뮤즈검수에 붙여넣고 새 버전으로 배포해 주세요.</p>
        </div>
        <button type="button" data-open-api-modal="1" class="tactile h-8 px-3 rounded-xl bg-[#131924] text-white font-extrabold shrink-0 cursor-pointer">V6.4 코드 복사</button>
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
            드라이브 권한 [▷실행] 후 동시 재생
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
              <div class="font-extrabold">상단 [API 설정]에 Apps Script V6.4를 연결하면 실제 네이버 블로그 화면이 그대로 펼쳐집니다.</div>
              <button type="button" data-open-api-modal="1" class="tactile h-8 px-3 rounded-lg bg-[#1B64DA] text-white font-extrabold cursor-pointer">API 설정 열기</button>
            </div>
          ` : (!appState.driveAuthorized || appState.apiUpgradeNeeded) ? `
            <div class="p-3 rounded-xl bg-[#FFFBEB] border border-amber-300 text-[11.5px] text-[#92400E] space-y-2 leading-relaxed">
              <div class="font-extrabold">뮤즈검수 Apps Script에서 [▷ 실행] 권한 승인이 1회 필요합니다</div>
              <div>V6.4 코드를 붙여넣고 상단 <strong>[▷ 실행]</strong> 클릭 → <strong>[허용]</strong> → <strong>[새 버전 배포]</strong>만 누르면 드라이브의 <code>post_data.json</code>과 본문 이미지 전 장이 실제 네이버 블로그 화면으로 즉시 표시됩니다.</div>
              <div class="flex items-center gap-1.5 flex-wrap">
                <button type="button" data-open-api-modal="1" class="tactile h-8 px-2.5 rounded-lg bg-[#131924] text-white font-extrabold cursor-pointer">V6.4 코드 복사</button>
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
  const unpostedItems = appState.items.filter(x => x.pubVerifyStatus === '미게시감지');
  const waitingVerifyCount = appState.items.filter(x => x.pubVerifyStatus === '대기' || String(x.status || '').includes('발행예정')).length;
  const verifiedPostCount = appState.items.filter(x => x.pubVerifyStatus === '게시확인').length;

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

        ${unpostedItems.length > 0 ? `
          <div class="rounded-2xl border-2 border-[#E60012] bg-[#FFF1F2] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div class="space-y-0.5">
              <div class="text-xs font-extrabold text-[#E60012]">미게시감지 긴급 알림 (${unpostedItems.length}건) — 예정 시각 이후 실제 채널 미노출</div>
              <div class="text-[11.5px] text-[#131924] font-bold">${unpostedItems.map(u => `${escapeHtml(u.itemId)} (${escapeHtml(u.pubScheduledAt || u.scheduledRaw)} 예정)`).join(' · ')}</div>
            </div>
            <button type="button" data-open-item="${escapeHtml(unpostedItems[0].tabKey + '::' + unpostedItems[0].itemId)}" class="tactile h-8 px-3 rounded-xl bg-[#E60012] text-white text-xs font-extrabold shrink-0 cursor-pointer">
              즉시 확인 · 재발행 신호
            </button>
          </div>
        ` : ''}

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div class="rounded-2xl border border-[#FECDD3] bg-[#FFF1F2]/55 p-3.5">
            <div class="text-[11px] font-extrabold text-[#E60012]">조치 · 미게시감지</div>
            <div class="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#E60012]">${actionCount}건</div>
            <div class="text-[10.5px] text-[#64748B] mt-0.5">미게시 ${unpostedItems.length}건 · 의뢰/수정</div>
          </div>
          <div class="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5">
            <div class="text-[11px] font-extrabold text-indigo-700">발행예정 · 게시확인 대기</div>
            <div class="mt-1 text-2xl font-extrabold font-mono tabular-nums text-indigo-700">${waitingVerifyCount}건</div>
            <div class="text-[10.5px] text-[#64748B] mt-0.5">예정시각 +15분 후 자동검증</div>
          </div>
          <div class="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div class="text-[11px] font-extrabold text-[#059669]">실제 게시확인 · 발행완료</div>
            <div class="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#059669]">${approvedCount}건</div>
            <div class="text-[10.5px] text-[#64748B] mt-0.5">채널 실노출 확인 ${verifiedPostCount}건</div>
          </div>
          <div class="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3.5">
            <div class="text-[11px] font-extrabold text-[#1B64DA]">검수 · 발행대기 진행중</div>
            <div class="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#1B64DA]">${inProgCount}건</div>
            <div class="text-[10.5px] text-[#64748B] mt-0.5">검수대기 / 재검수 / 발행예정</div>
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
            ${getPubVerifyBadgeHtml(it)}
            <span class="font-mono text-xs font-bold text-[#475569] tabular-nums">${escapeHtml(it.itemId)}</span>
            ${modeBadge}
          </div>

          <h3 class="text-sm sm:text-[15px] font-extrabold text-[#131924] leading-snug break-keep cursor-pointer hover:text-[#1B64DA]" data-open-item="${escapeHtml(key)}">
            ${escapeHtml(it.displayTitle)}
          </h3>

          <div class="flex items-center gap-3 text-[11px] text-[#64748B] tabular-nums flex-wrap">
            <span>발행예정: <strong class="text-[#334155]">${escapeHtml(it.pubScheduledAt || String(it.scheduledRaw || it.scheduledDate).replace('T', ' ').slice(0, 16))}</strong></span>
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
