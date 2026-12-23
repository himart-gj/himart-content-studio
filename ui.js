// =========================================================================
// 롯데하이마트 경기광주점 · 콘텐츠 검수 관리 UI 엔진 (실데이터 100% · 통합앱 스타일)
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
  }, 2300);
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

const DONE_STATUSES = ['최종승인', '발행완료', '교차잠금반영완료', '예약완료', '예약세팅완료'];

function classifyItemBucket(item) {
  const st = String(item.status || '').trim();
  if (DONE_STATUSES.includes(st)) return 'APPROVED';
  if (item.needsGeminiAction || st === '수정요청' || st === '수동확인보류') return 'ACTION_NEEDED';
  return 'IN_PROGRESS';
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

function getChannelName(tabKey) {
  if (tabKey === 'plan') return '주간 계획서';
  if (tabKey === 'reels') return '인스타·페북 릴스';
  if (tabKey === 'blog') return '네이버 블로그';
  return '콘텐츠';
}

function getChannelPillHtml(tabKey) {
  const label = getChannelName(tabKey);
  return `<span class="px-2 py-0.5 rounded-lg text-[11.5px] font-bold bg-[#F2F4F6] text-[#191F28]">${label}</span>`;
}

function loadSavedBridgeConfig() {
  try {
    const savedUrl = localStorage.getItem('himart_studio_bridge_url') || '';
    const savedPin = localStorage.getItem('himart_studio_bridge_pin') || '1044';
    appState.bridgeUrl = savedUrl;
    appState.bridgePin = savedPin;

    ['input-bridge-url', 'inline-bridge-url'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = savedUrl;
    });
    ['input-bridge-pin', 'inline-bridge-pin'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = savedPin;
    });
  } catch (e) {}
}

function saveBridgeConfigFromInputs(urlId, pinId) {
  const urlEl = document.getElementById(urlId);
  const pinEl = document.getElementById(pinId);
  const urlVal = (urlEl ? urlEl.value : '').trim();
  const pinVal = (pinEl ? pinEl.value : '1044').trim() || '1044';

  appState.bridgeUrl = urlVal;
  appState.bridgePin = pinVal;

  try {
    localStorage.setItem('himart_studio_bridge_url', urlVal);
    localStorage.setItem('himart_studio_bridge_pin', pinVal);
  } catch (e) {}

  loadSavedBridgeConfig();
  if (!urlVal) {
    appState.bridgeConnected = false;
    appState.items = [];
    appState.crosslock = [];
    renderApp();
    showToast('시트 연결 주소가 비워졌습니다.');
    return;
  }

  document.getElementById('sync-modal').classList.add('hidden');
  fetchLiveSheetStatus(false);
}

async function fetchLiveSheetStatus(silent) {
  if (!appState.bridgeUrl) {
    renderApp();
    if (!silent) {
      document.getElementById('sync-modal').classList.remove('hidden');
      showToast('Apps Script 웹앱 URL을 먼저 입력해 주세요.');
    }
    return;
  }

  appState.isSyncing = true;
  updateHeaderBadge();

  try {
    if (!silent) showToast('시트 데이터를 불러오는 중...');
    const sep = appState.bridgeUrl.includes('?') ? '&' : '?';
    const url = `${appState.bridgeUrl}${sep}action=status&pin=${encodeURIComponent(appState.bridgePin)}&_t=${Date.now()}`;
    const res = await fetch(url, { method: 'GET' });
    const data = await res.json();

    if (!data || !data.ok) {
      appState.isSyncing = false;
      appState.bridgeConnected = false;
      renderApp();
      showToast((data && data.message) ? data.message : '연결 실패: PIN 번호 또는 웹앱 URL을 확인해 주세요.');
      return;
    }

    const merged = [];
    ['plan', 'reels', 'blog'].forEach(k => {
      const rows = (data.tabs && Array.isArray(data.tabs[k])) ? data.tabs[k] : [];
      rows.forEach(r => merged.push(Object.assign({}, r, { tabKey: k })));
    });

    merged.reverse();

    appState.items = merged;
    appState.crosslock = Array.isArray(data.crosslock) ? data.crosslock : [];
    appState.bridgeConnected = true;
    appState.isSyncing = false;
    appState.lastSyncedAt = (data.fetchedAt || '').split(' ')[1] || '방금';

    const actionCount = merged.filter(it => classifyItemBucket(it) === 'ACTION_NEEDED').length;
    if (actionCount === 0 && merged.length > 0 && appState.statusTab === 'ACTION_NEEDED') {
      appState.statusTab = 'ALL';
    }

    renderApp();
    if (!silent) showToast(`동기화 완료 · 총 ${merged.length}건`);
  } catch (err) {
    appState.isSyncing = false;
    renderApp();
    if (!silent) showToast('연결 오류: Apps Script 배포 권한이 [모든 사용자]인지 확인해 주세요.');
  }
}

async function triggerPushCommand(actionType, tabKey, itemId, customFeedback) {
  if (!appState.bridgeUrl) {
    document.getElementById('sync-modal').classList.remove('hidden');
    showToast('먼저 Apps Script 웹앱 URL을 연결해 주세요.');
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
      showToast((data && data.message) ? data.message : '푸시 실패: 시트 항목을 확인해 주세요.');
      return;
    }
    showToast(data.message || '푸시 메일 발송 완료!');
    document.getElementById('detail-modal').classList.add('hidden');
    fetchLiveSheetStatus(true);
  } catch (err) {
    showToast('푸시 전송 중 네트워크 오류가 발생했습니다.');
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
    badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1B64DA] text-[11.5px] font-bold truncate';
    return;
  }
  if (appState.bridgeConnected) {
    dot.className = 'w-1.5 h-1.5 rounded-full bg-[#059669] shrink-0';
    txt.textContent = `실시간 연결됨 (${appState.lastSyncedAt})`;
    badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-[#059669] text-[11.5px] font-bold truncate';
    return;
  }
  dot.className = 'w-1.5 h-1.5 rounded-full bg-[#8B95A1] shrink-0';
  txt.textContent = appState.bridgeUrl ? '연결 확인 필요' : '시트 미연결';
  badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F2F4F6] text-[#4E5968] text-[11.5px] font-bold truncate';
}

function renderApp() {
  updateHeaderBadge();

  const onboarding = document.getElementById('onboarding-connect-card');
  if (onboarding) {
    onboarding.classList.toggle('hidden', Boolean(appState.bridgeUrl));
  }

  const countAction = appState.items.filter(it => classifyItemBucket(it) === 'ACTION_NEEDED').length;
  const countProgress = appState.items.filter(it => classifyItemBucket(it) === 'IN_PROGRESS').length;
  const countApproved = appState.items.filter(it => classifyItemBucket(it) === 'APPROVED').length;
  const countAll = appState.items.length;

  document.getElementById('kpi-count-action').textContent = `${countAction}건`;
  document.getElementById('kpi-count-progress').textContent = `${countProgress}건`;
  document.getElementById('kpi-count-approved').textContent = `${countApproved}건`;
  document.getElementById('kpi-count-all').textContent = `${countAll}건`;

  document.querySelectorAll('[data-status-kpi]').forEach(btn => {
    const key = btn.getAttribute('data-status-kpi');
    const active = appState.channelTab !== 'schedule' && appState.statusTab === key;
    btn.className = active
      ? 'kpi-card tactile rounded-2xl border p-3.5 text-left transition cursor-pointer border-[#1B64DA] bg-[#EFF6FF]/70 ring-1 ring-[#1B64DA]/20'
      : 'kpi-card tactile rounded-2xl border p-3.5 text-left transition cursor-pointer bg-white border-[#E5E8EB] hover:border-[#D1D6DB] shadow-[0_2px_8px_rgba(25,31,40,0.02)]';
  });

  document.querySelectorAll('[data-ch-tab]').forEach(btn => {
    const key = btn.getAttribute('data-ch-tab');
    const active = appState.channelTab === key;
    btn.className = active
      ? 'ch-tab px-3 py-1.5 rounded-xl text-xs font-extrabold border whitespace-nowrap cursor-pointer transition bg-[#191F28] text-white border-[#191F28]'
      : 'ch-tab px-3 py-1.5 rounded-xl text-xs font-extrabold border whitespace-nowrap cursor-pointer transition bg-[#F8FAFC] text-[#4E5968] border-[#E5E8EB] hover:bg-[#F2F4F6]';
  });

  const titleMap = {
    ACTION_NEEDED: ['확인 · 푸시 필요 목록', '수정이 멈췄거나 재푸시·최종승인이 필요한 항목입니다'],
    IN_PROGRESS: ['검수 · 수정 진행중 목록', '현재 자동 검수 또는 재검수가 진행 중인 항목입니다'],
    APPROVED: ['승인 · 예약 완료 목록', '최종승인 및 배포 예약이 끝난 항목입니다'],
    ALL: ['전체 검수 내역', '시트에 기록된 실제 기획서 · 릴스 · 블로그 전체 목록입니다']
  };
  const titleEl = document.getElementById('current-list-title');
  const subEl = document.getElementById('current-list-sub');

  if (appState.channelTab === 'schedule') {
    titleEl.textContent = `주간 편성 · 시차 잠금 현황 (${appState.crosslock.length}건)`;
    subEl.textContent = '주간기획_교차잠금 시트에 확정된 실제 발행 일정입니다';
    renderCrosslockScheduleList();
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  const pair = titleMap[appState.statusTab] || titleMap.ALL;
  titleEl.textContent = pair[0];
  subEl.textContent = pair[1];

  renderInspectionItemList();
  if (window.lucide) window.lucide.createIcons();
}

function renderCrosslockScheduleList() {
  const listEl = document.getElementById('main-item-list');
  if (!appState.bridgeUrl) {
    listEl.innerHTML = emptyStateHtml(
      '시트를 연결하면 주간 편성표가 표시됩니다',
      '상단의 연결 입력창에 Apps Script 웹앱 URL을 넣고 [연결하기]를 눌러주세요.'
    );
    return;
  }
  if (appState.crosslock.length === 0) {
    listEl.innerHTML = emptyStateHtml(
      '아직 등록된 주간 편성 내역이 없습니다',
      '일요일 저녁 주간 통합 기획서가 승인되어 교차잠금 시트에 기록되면 여기에 자동으로 나타납니다.'
    );
    return;
  }

  listEl.innerHTML = `
    <div class="rounded-[20px] border border-[#E5E8EB] bg-white overflow-hidden shadow-[0_2px_10px_rgba(25,31,40,0.03)] divide-y divide-[#E5E8EB]">
      ${appState.crosslock.map(row => `
        <div class="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[#F8FAFC] transition">
          <div class="space-y-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap text-xs">
              <span class="px-2 py-0.5 rounded-md bg-[#191F28] text-white font-extrabold tabular-nums">${escapeHtml(row.date)} (${escapeHtml(row.day)})</span>
              <span class="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1B64DA] font-extrabold">${escapeHtml(row.channel)}</span>
              <span class="font-mono font-extrabold text-[#191F28] tabular-nums">${escapeHtml(row.time)}</span>
              ${row.gapMin ? `<span class="text-[#4E5968]">시차 ${escapeHtml(row.gapMin)}분</span>` : ''}
            </div>
            <div class="text-sm font-extrabold text-[#191F28] truncate">${escapeHtml(row.topic || '주제 미입력')}</div>
            <div class="text-xs text-[#4E5968] truncate">${escapeHtml([row.mood, row.roleOrDur].filter(Boolean).join(' · '))}</div>
          </div>
          <span class="self-start sm:self-center shrink-0 px-2.5 py-1 rounded-lg bg-emerald-50 text-[#059669] border border-emerald-200 text-xs font-extrabold">
            ${escapeHtml(row.lockStatus || '잠금완료')}
          </span>
        </div>
      `).join('')}
    </div>
  `;
}

function renderInspectionItemList() {
  const listEl = document.getElementById('main-item-list');

  if (!appState.bridgeUrl) {
    listEl.innerHTML = emptyStateHtml(
      '아직 연결된 시트 데이터가 없습니다',
      '위의 [처음 1회 시트 연결] 칸에 Apps Script 웹앱 주소를 붙여넣으면 실제 검수 목록이 나타납니다.'
    );
    return;
  }

  const filtered = appState.items.filter(it => {
    if (appState.channelTab !== 'ALL' && it.tabKey !== appState.channelTab) return false;
    if (appState.statusTab === 'ALL') return true;
    return classifyItemBucket(it) === appState.statusTab;
  });

  if (filtered.length === 0) {
    if (appState.items.length === 0) {
      listEl.innerHTML = emptyStateHtml(
        '현재 검수 대장 시트가 비어 있습니다',
        '새벽 자동화 작업이나 주간 기획안이 생성되어 검수 시트에 첫 행이 올라오면 여기에 바로 표시됩니다.'
      );
      return;
    }
    listEl.innerHTML = emptyStateHtml(
      '이 상태에 해당하는 항목이 없습니다',
      '상단의 숫자 카드를 눌러 [전체 검수 건수]나 다른 상태 목록을 확인해 보세요.'
    );
    return;
  }

  listEl.innerHTML = filtered.map(it => {
    const key = `${it.tabKey}::${it.itemId}`;
    const bucket = classifyItemBucket(it);
    const scoreText = it.museScore ? `Muse ${escapeHtml(it.museScore)}점` : '';
    const feedbackLine = it.museFeedback
      ? escapeHtml(it.museFeedback)
      : (it.geminiFix ? `반영: ${escapeHtml(it.geminiFix)}` : '특이사항 피드백 없음');

    const actionButtons = bucket !== 'APPROVED'
      ? `
        <button type="button" data-open-detail="${escapeHtml(key)}" class="tactile h-9 px-3.5 rounded-xl bg-[#F2F4F6] hover:bg-[#E5E8EB] text-[#191F28] text-xs font-extrabold cursor-pointer transition">
          내용 보기
        </button>
        <button type="button" data-quick-push="repush" data-tab="${escapeHtml(it.tabKey)}" data-id="${escapeHtml(it.itemId)}" class="tactile h-9 px-3.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1B64DA] border border-[#BFDBFE] text-xs font-extrabold cursor-pointer transition">
          수정 재푸시
        </button>
        <button type="button" data-quick-push="force_approve" data-tab="${escapeHtml(it.tabKey)}" data-id="${escapeHtml(it.itemId)}" class="tactile h-9 px-3.5 rounded-xl bg-[#191F28] hover:bg-[#262F3D] text-white text-xs font-extrabold cursor-pointer transition">
          최종승인
        </button>
      `
      : `
        <button type="button" data-open-detail="${escapeHtml(key)}" class="tactile h-9 px-3.5 rounded-xl bg-[#F2F4F6] hover:bg-[#E5E8EB] text-[#191F28] text-xs font-extrabold cursor-pointer transition">
          내용 · 결과물 보기
        </button>
      `;

    return `
      <article class="rounded-[20px] border border-[#E5E8EB] bg-white p-4 sm:p-5 shadow-[0_2px_10px_rgba(25,31,40,0.03)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="space-y-1.5 min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${getChannelPillHtml(it.tabKey)}
            ${getStatusBadgeHtml(it)}
            <span class="font-mono text-xs font-bold text-[#4E5968] tabular-nums">${escapeHtml(it.itemId)} · v${escapeHtml(it.rev || '1')}</span>
            ${scoreText ? `<span class="text-xs font-extrabold text-[#1B64DA] tabular-nums">· ${scoreText}</span>` : ''}
          </div>

          <h3 class="text-[15px] sm:text-base font-extrabold text-[#191F28] leading-snug break-keep">
            ${escapeHtml(it.summary || it.target || it.itemId)}
          </h3>

          <p class="text-xs text-[#4E5968] line-clamp-2 leading-relaxed">
            ${feedbackLine}
          </p>

          ${it.updatedAt ? `<div class="text-[11px] text-[#8B95A1] tabular-nums">최근 업데이트: ${escapeHtml(it.updatedAt)}</div>` : ''}
        </div>

        <div class="flex items-center gap-2 flex-wrap shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#F2F4F6]">
          ${actionButtons}
        </div>
      </article>
    `;
  }).join('');
}

function emptyStateHtml(title, desc) {
  return `
    <div class="rounded-[20px] border border-[#E5E8EB] bg-white p-10 sm:p-12 text-center space-y-2 shadow-[0_2px_10px_rgba(25,31,40,0.02)]">
      <div class="w-11 h-11 rounded-2xl bg-[#F2F4F6] text-[#4E5968] flex items-center justify-center mx-auto mb-3">
        <i data-lucide="inbox" class="w-5 h-5"></i>
      </div>
      <div class="text-sm sm:text-base font-extrabold text-[#191F28]">${escapeHtml(title)}</div>
      <p class="text-xs text-[#4E5968] max-w-md mx-auto leading-relaxed">${escapeHtml(desc)}</p>
    </div>
  `;
}

function openItemDetailModal(key) {
  const [tabKey, itemId] = String(key || '').split('::');
  const item = appState.items.find(it => it.tabKey === tabKey && it.itemId === itemId);
  if (!item) return;

  appState.selectedItemKey = key;
  document.getElementById('detail-badges').innerHTML = `
    ${getChannelPillHtml(item.tabKey)}
    ${getStatusBadgeHtml(item)}
    <span class="font-mono text-xs font-bold text-[#4E5968]">${escapeHtml(item.itemId)} (v${escapeHtml(item.rev || '1')})</span>
  `;
  document.getElementById('detail-title').textContent = item.summary || item.target || item.itemId;

  const isVideoUrl = item.link && /\.(mp4|webm|mov)(\?|$)/i.test(item.link);
  let mediaStageHtml = '';

  if (isVideoUrl) {
    mediaStageHtml = `
      <div class="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E5E8EB]">
        <div class="phone-preview-box">
          <video src="${escapeHtml(item.link)}" controls playsinline class="w-full h-full object-cover"></video>
        </div>
      </div>
    `;
  }

  const linksHtml = [
    item.link ? `<a href="${escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer" class="tactile h-9 px-3.5 rounded-xl bg-[#EFF6FF] text-[#1B64DA] border border-[#BFDBFE] text-xs font-extrabold inline-flex items-center gap-1.5"><i data-lucide="external-link" class="w-3.5 h-3.5"></i>원본 파일 · 스테이징 열기</a>` : '',
    item.extraLink ? `<a href="${escapeHtml(item.extraLink)}" target="_blank" rel="noopener noreferrer" class="tactile h-9 px-3.5 rounded-xl bg-[#F2F4F6] text-[#191F28] text-xs font-extrabold inline-flex items-center gap-1.5"><i data-lucide="image" class="w-3.5 h-3.5"></i>보조 링크(커버/폴더) 열기</a>` : ''
  ].filter(Boolean).join('');

  document.getElementById('detail-body').innerHTML = `
    ${mediaStageHtml}
    ${linksHtml ? `<div class="flex flex-wrap gap-2">${linksHtml}</div>` : ''}

    <div class="rounded-2xl bg-[#F8FAFC] border border-[#E5E8EB] p-4 space-y-2.5 text-xs leading-relaxed">
      <div class="flex items-center justify-between">
        <span class="font-extrabold text-[#191F28]">대상 · 예약 정보</span>
        <span class="font-mono font-bold text-[#1B64DA]">${item.museScore ? `Muse ${escapeHtml(item.museScore)} / 100점` : '점수 기록 전'}</span>
      </div>
      <div class="text-[#4E5968]">${escapeHtml(item.target || '-')}</div>

      <div class="pt-2 border-t border-[#E5E8EB]">
        <div class="font-extrabold text-[#191F28] mb-1">검수 피드백</div>
        <div class="text-[#191F28] whitespace-pre-line">${escapeHtml(item.museFeedback || '등록된 피드백이 없습니다.')}</div>
      </div>

      ${item.geminiFix ? `
        <div class="pt-2 border-t border-[#E5E8EB]">
          <div class="font-extrabold text-[#191F28] mb-1">Gemini 수정 반영 내역</div>
          <div class="text-[#4E5968] whitespace-pre-line">${escapeHtml(item.geminiFix)}</div>
        </div>
      ` : ''}
    </div>

    <div class="rounded-2xl border border-[#E5E8EB] p-4 space-y-3">
      <div class="text-xs font-extrabold text-[#191F28]">직접 지시 후 푸시하기 (미반영 시 강제 재실행)</div>
      <input id="detail-push-note" type="text" placeholder="추가로 수정할 내용을 적으세요 (비워두면 기존 피드백으로 푸시)" class="w-full h-10 px-3.5 rounded-xl border border-[#D1D6DB] bg-[#F8FAFC] text-xs text-[#191F28] focus:outline-none focus:border-[#1B64DA] focus:bg-white">
      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="btn-detail-repush" class="tactile h-10 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1B64DA] border border-[#BFDBFE] text-xs font-extrabold cursor-pointer">
          수정 재푸시
        </button>
        <button type="button" id="btn-detail-approve" class="tactile h-10 rounded-xl bg-[#191F28] hover:bg-[#262F3D] text-white text-xs font-extrabold cursor-pointer">
          즉시 최종승인 푸시
        </button>
      </div>
    </div>
  `;

  document.getElementById('btn-detail-repush').addEventListener('click', () => {
    const note = (document.getElementById('detail-push-note').value || '').trim();
    triggerPushCommand('repush', item.tabKey, item.itemId, note);
  });
  document.getElementById('btn-detail-approve').addEventListener('click', () => {
    const note = (document.getElementById('detail-push-note').value || '').trim();
    triggerPushCommand('force_approve', item.tabKey, item.itemId, note);
  });

  document.getElementById('detail-modal').classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

function renderLocalBlogPreview(rawText) {
  const stage = document.getElementById('local-preview-stage');
  if (!stage) return;

  let title = '불러온 블로그 원고';
  let board = '가전도감 미리보기';
  let blocksHtml = '';

  try {
    const parsed = JSON.parse(rawText);
    title = parsed.title || title;
    board = parsed.blog_board || board;
    const blocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
    blocksHtml = blocks.map(b => {
      const txt = escapeHtml(b.text || b.content || '');
      if (b.type === 'heading' || b.type === 'subheading') {
        return `<h4 class="text-lg font-extrabold text-[#191F28] pt-3 border-l-[3px] border-[#191F28] pl-3">${txt}</h4>`;
      }
      if (b.type === 'quote') {
        return `<blockquote class="p-3.5 rounded-xl bg-[#F8FAFC] font-bold text-xs text-[#191F28]">“${txt}”</blockquote>`;
      }
      return `<p class="text-[14.5px] leading-[1.8] text-[#191F28]">${txt.replace(/\{hl_#[0-9a-fA-F]+:([^}]+)\}/g, '<mark class="bg-[#DBEAFE] px-1 rounded">$1</mark>')}</p>`;
    }).join('');
  } catch (e) {
    const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
    title = lines[0] || title;
    blocksHtml = lines.slice(1).map(l => `<p class="text-[14.5px] leading-[1.8] text-[#191F28]">${escapeHtml(l)}</p>`).join('');
  }

  stage.innerHTML = `
    <div class="max-w-[412px] mx-auto rounded-2xl border border-[#E5E8EB] bg-white p-5 space-y-4 shadow-sm">
      <div class="pb-3 border-b border-[#E5E8EB]">
        <div class="text-[11.5px] font-extrabold text-[#1B64DA]">${escapeHtml(board)}</div>
        <h4 class="text-lg font-extrabold text-[#191F28] mt-1 leading-snug">${escapeHtml(title)}</h4>
      </div>
      <div class="space-y-3.5">${blocksHtml || '<p class="text-xs text-[#8B95A1]">본문 블록이 없습니다.</p>'}</div>
    </div>
  `;
  stage.classList.remove('hidden');
}

document.addEventListener('DOMContentLoaded', () => {
  loadSavedBridgeConfig();
  renderApp();
  if (appState.bridgeUrl) {
    fetchLiveSheetStatus(true);
  }

  document.getElementById('btn-live-refresh').addEventListener('click', () => {
    fetchLiveSheetStatus(false);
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
    if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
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
    saveBridgeConfigFromInputs('input-bridge-url', 'input-bridge-pin');
  });
  document.getElementById('btn-save-bridge-inline').addEventListener('click', () => {
    saveBridgeConfigFromInputs('inline-bridge-url', 'inline-bridge-pin');
  });
  document.getElementById('btn-copy-gas-code').addEventListener('click', () => {
    copyTextSafe(GAS_BRIDGE_SOURCE, 'Apps Script 브릿지 코드가');
  });
  document.getElementById('btn-copy-gas-inline').addEventListener('click', () => {
    copyTextSafe(GAS_BRIDGE_SOURCE, 'Apps Script 브릿지 코드가');
  });

  document.getElementById('local-mp4-input').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (appState.customVideoUrl) URL.revokeObjectURL(appState.customVideoUrl);
    appState.customVideoUrl = URL.createObjectURL(file);
    const stage = document.getElementById('local-preview-stage');
    stage.innerHTML = `
      <div class="space-y-2 text-center">
        <div class="text-xs font-extrabold text-[#191F28]">${escapeHtml(file.name)} (9:16 실화면 비율)</div>
        <div class="phone-preview-box">
          <video src="${appState.customVideoUrl}" controls autoplay loop playsinline class="w-full h-full object-cover"></video>
        </div>
      </div>
    `;
    stage.classList.remove('hidden');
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
    navigator.serviceWorker.register('./sw.js?v=4').catch(() => {});
  }
});
