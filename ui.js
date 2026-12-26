// 롯데하이마트 경기광주점 · 콘텐츠 검수 & 실제 게시 검증 통합 스튜디오 V6.4 (Meta Multi-Creative & Detail Controller)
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

          <div class="px-2.5 py-2 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            ${slides.map((sl, sIdx) => `
              <button type="button" data-meta-carousel-goto="${sIdx}" data-meta-cr-key="${escapeHtml(stateKey)}" class="relative w-11 h-14 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${sIdx === curSlideIdx ? 'border-[#E60012] ring-2 ring-[#E60012]/25 scale-[1.03]' : 'border-[#CBD5E1] opacity-70 hover:opacity-100'}">
                <img src="${escapeHtml(resolveCoverSrc(sl.id, false))}" onerror="window.handleDriveImgFallback(this,'${escapeHtml(sl.id)}')" referrerpolicy="no-referrer" alt="카드 ${sIdx + 1}" class="w-full h-full object-cover">
                <span class="absolute bottom-0 inset-x-0 bg-black/70 text-white text-[9px] font-extrabold text-center leading-tight py-0.5">${sIdx + 1}</span>
              </button>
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

        ${buildMetaAdCopyBoxHtml(primaryText, headline, description, cta)}
      </div>
    `;
  }

  // (C) 단일/비율별 피드 이미지 세트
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
        <div><strong>캐러셀 카드뉴스 전체 장수 &amp; 멀티세트 미리보기 안내:</strong> [API 설정]에서 <strong>V6.4 코드</strong>로 업데이트하시면 폴더 내 캐러셀 5장과 4:5·1:1 이미지 세트가 모두 자동으로 펼쳐집니다.</div>
        <button type="button" data-open-api-modal="1" class="tactile h-8 px-3 rounded-xl bg-[#131924] text-white font-extrabold shrink-0 cursor-pointer">V6.4 코드 복사</button>
      </div>
    `;
  }

  let selectorTabsHtml = '';
  if (maxLen > 1) {
    const curSel = appState.metaCreativeIdx || 0;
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
// 상세 모달 렌더러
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
    ${getPubVerifyBadgeHtml(item)}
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

  const pubVerifyPanelHtml = (item.source === 'inspection' && (item.tabKey === 'reels' || item.tabKey === 'blog')) ? `
    <div class="rounded-2xl border ${item.pubVerifyStatus === '미게시감지' ? 'border-[#E60012] bg-[#FFF1F2]/75' : (item.pubVerifyStatus === '게시확인' ? 'border-emerald-300 bg-emerald-50/55' : 'border-indigo-200 bg-indigo-50/45')} p-3.5 space-y-2 text-xs">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="font-extrabold text-[#131924] flex items-center gap-1.5">
          <span>실제 채널 게시 검증 현황 (예정시각 +15분 후 자동 확인)</span>
          ${getPubVerifyBadgeHtml(item)}
        </div>
        ${(item.pubVerifyStatus === '미게시감지' || item.pubVerifyStatus === '대기' || String(item.status || '').includes('발행예정')) ? `
          <button type="button" id="btn-detail-report-unposted" class="tactile h-8 px-3 rounded-xl bg-[#E60012] hover:bg-[#BE123C] text-white text-[11.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
            <i data-lucide="alert-triangle" class="w-3.5 h-3.5"></i>[미게시감지] 즉시 재발행 신호 발송
          </button>
        ` : ''}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11.5px] text-[#334155]">
        <div><strong>발행예정시각:</strong> ${escapeHtml(item.pubScheduledAt || String(item.scheduledRaw || '-').replace('T', ' ').slice(0, 16))}</div>
        <div><strong>Muse 확인시각:</strong> ${escapeHtml(item.pubVerifiedAt || '확인 대기 중')}</div>
        <div><strong>실제 게시물 링크:</strong> ${item.pubActualUrl ? `<a href="${escapeHtml(item.pubActualUrl)}" target="_blank" rel="noopener noreferrer" class="text-[#059669] font-extrabold underline">실제 게시물 열기 ↗</a>` : '게시 확인 전'}</div>
      </div>
    </div>
  ` : '';

  const pushControlHtml = item.source === 'inspection' ? `
    ${pubVerifyPanelHtml}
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

  const btnReportUnposted = document.getElementById('btn-detail-report-unposted');
  if (btnReportUnposted) {
    btnReportUnposted.addEventListener('click', () => {
      const note = (document.getElementById('detail-push-note').value || '').trim();
      triggerPushCommand('report_unposted', item.tabKey, item.itemId, note, true);
    });
  }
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
    navigator.serviceWorker.register('./sw.js?v=15').catch(() => {});
  }

  loadSavedBridgeConfig();
  restoreInstantSnapshot();
  renderApp();
  fetchDirectLiveSheets(true, false);

  document.getElementById('btn-live-refresh').addEventListener('click', () => fetchDirectLiveSheets(false, true));
  document.getElementById('btn-open-sync').addEventListener('click', () => openOverlayModal('sync-modal'));
  document.getElementById('btn-save-bridge').addEventListener('click', saveBridgeConfigFromInputs);
  document.getElementById('btn-copy-gas-code').addEventListener('click', () => copyTextSafe(GAS_BRIDGE_SOURCE, 'Apps Script V6.4 경량 통합 코드가'));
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

// 앱 화면으로 다시 돌아왔을 때(카톡·메일·제미나이 확인 후 복귀) 수동 새로고침 없이 0.3초 만에 새 상태 자동 인식!
function triggerAutoRecognitionIfStale() {
  if (document.visibilityState && document.visibilityState !== 'visible') return;
  if (appState.isSyncing) return;
  if (appState.overlayStack.includes('meta-brief-modal') || appState.overlayStack.includes('sync-modal')) return;
  if (Date.now() - (appState.lastSyncEpochMs || 0) < 8000) return;
  fetchDirectLiveSheets(true, false);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    triggerAutoRecognitionIfStale();
  }
});
window.addEventListener('focus', triggerAutoRecognitionIfStale);
if (typeof setInterval === 'function') setInterval(() => {
  if ((!document.visibilityState || document.visibilityState === 'visible') && !appState.isSyncing) {
    if (!appState.overlayStack.includes('meta-brief-modal') && !appState.overlayStack.includes('sync-modal')) {
      fetchDirectLiveSheets(true, false);
    }
  }
}, 45000);
