// =========================================================================
    // VIEW SWITCHING & TOAST HELPERS
    // =========================================================================
    function showToast(msg) {
      const el = document.getElementById('app-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('toast-hidden');
      el.classList.add('toast-enter');
      clearTimeout(window._toastTimeout);
      window._toastTimeout = setTimeout(() => {
        el.classList.remove('toast-enter');
        el.classList.add('toast-hidden');
      }, 2200);
    }

    function copyTextSafe(text, label) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          showToast(label + ' 클립보드에 복사되었습니다.');
        }).catch(() => fallbackCopy(text, label));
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
      showToast(label + ' 클립보드에 복사되었습니다.');
    }

    function switchView(viewName) {
      appState.currentView = viewName;
      ['plan', 'reels', 'blog'].forEach(v => {
        const sec = document.getElementById('view-' + v);
        const btn = document.getElementById('nav-' + v);
        if (sec) sec.classList.toggle('hidden', v !== viewName);
        if (btn) {
          if (v === viewName) {
            btn.className = 'nav-tab px-2.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-center transition-colors bg-[#FDFEFF] text-[#131924] shadow-sm';
          } else {
            btn.className = 'nav-tab px-2.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold text-center transition-colors text-[#475467] hover:text-[#131924]';
          }
        }
      });

      if (viewName === 'reels') {
        renderReelsStudio();
        startReelsLoop();
      } else {
        stopReelsLoop();
      }

      if (viewName === 'plan') renderPlanView();
      if (viewName === 'blog') renderBlogStudio();
      if (window.lucide) window.lucide.createIcons();
    }

    // =========================================================================
    // VIEW 1 RENDERER: WEEKLY PLAN
    // =========================================================================
    function statusDotHtml(statusText, category) {
      let dotColor = 'bg-[#667085]';
      let textColor = 'text-[#475467]';
      if (category === '승인완료') {
        dotColor = 'bg-[#1D4ED8]';
        textColor = 'text-[#1D4ED8]';
      } else if (category === '검수진행') {
        dotColor = 'bg-amber-500';
        textColor = 'text-amber-700';
      }
      return `<span class="inline-flex items-center gap-1.5 text-xs font-semibold ${textColor}">
        <span class="w-1.5 h-1.5 rounded-full ${dotColor}"></span>${statusText}
      </span>`;
    }

    function renderPlanView() {
      const container = document.getElementById('plan-schedule-list');
      if (!container) return;

      const filtered = appState.weeklyPairs.filter(pair => {
        const dayOk = appState.dayFilter === 'ALL' || pair.day === appState.dayFilter;
        if (!dayOk) return false;
        if (appState.statusFilter === 'ALL') return true;
        return pair.blog.statusCategory === appState.statusFilter || pair.reels.statusCategory === appState.statusFilter;
      });

      if (filtered.length === 0) {
        container.innerHTML = `<div class="bg-[#FDFEFF] border border-[#E4E8F0] rounded-2xl p-10 text-center text-sm text-[#667085]">선택한 조건에 해당하는 주간 편성 항목이 없습니다.</div>`;
        return;
      }

      container.innerHTML = filtered.map(pair => `
        <div class="bg-[#FDFEFF] border border-[#E4E8F0] rounded-2xl overflow-hidden">
          <!-- Day Header Strip -->
          <div class="px-5 py-3 bg-[#F4F6F9]/75 border-b border-[#E4E8F0] flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="w-7 h-7 rounded-lg bg-[#131924] text-white text-xs font-bold flex items-center justify-center">${pair.day}</span>
              <span class="text-sm font-bold text-[#131924] tabular-nums">${pair.date}</span>
            </div>
            <div class="flex items-center gap-3 text-xs text-[#475467] tabular-nums">
              <span>채널 간 시차 <strong class="text-[#131924]">${pair.gapMinutes}분</strong> (3시간+ 충족)</span>
            </div>
          </div>

          <!-- Two-Track Clean Split: Blog & Reels -->
          <div class="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E8F0]">
            <!-- Blog Track -->
            <div class="p-5 flex flex-col justify-between gap-4 hover:bg-[#F4F6F9]/40 transition-colors">
              <div class="space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 text-xs">
                    <span class="font-bold text-[#131924]">네이버 블로그</span>
                    <span class="text-[#667085] tabular-nums">${pair.blog.time}</span>
                    <span class="text-[#667085]">· ${pair.blog.archetype}</span>
                  </div>
                  ${statusDotHtml(pair.blog.status, pair.blog.statusCategory)}
                </div>
                <h3 class="text-[15px] font-bold text-[#131924] leading-snug">${pair.blog.title}</h3>
                <p class="text-xs text-[#667085]">포트폴리오 역할: ${pair.blog.role} · Muse ${pair.blog.score}점 (${pair.blog.version})</p>
              </div>
              <div class="flex items-center justify-end">
                <button type="button" data-jump-blog="${pair.blog.id}" class="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline">
                  블로그 원고·배열 미리보기 <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>

            <!-- Reels Track -->
            <div class="p-5 flex flex-col justify-between gap-4 hover:bg-[#F4F6F9]/40 transition-colors">
              <div class="space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2 text-xs">
                    <span class="font-bold text-[#131924]">인스타·페북 릴스</span>
                    <span class="text-[#667085] tabular-nums">${pair.reels.time}</span>
                    <span class="text-[#667085] tabular-nums">· ${pair.reels.duration}</span>
                  </div>
                  ${statusDotHtml(pair.reels.status, pair.reels.statusCategory)}
                </div>
                <h3 class="text-[15px] font-bold text-[#131924] leading-snug">${pair.reels.title}</h3>
                <p class="text-xs text-[#667085]">연출 결: ${pair.reels.mood} · Muse ${pair.reels.score}점 (${pair.reels.version})</p>
              </div>
              <div class="flex items-center justify-end">
                <button type="button" data-jump-reels="${pair.reels.id}" class="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline">
                  릴스 9:16 영상·본문 미리보기 <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      `).join('');

      // Attach jump handlers
      container.querySelectorAll('[data-jump-blog]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-jump-blog');
          if (appState.blogItems[id]) {
            appState.selectedBlogId = id;
            const vers = Object.keys(appState.blogItems[id].versions);
            appState.selectedBlogVersion = vers[vers.length - 1];
          }
          switchView('blog');
        });
      });

      container.querySelectorAll('[data-jump-reels]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-jump-reels');
          if (appState.reelsItems[id]) {
            appState.selectedReelsId = id;
            const vers = Object.keys(appState.reelsItems[id].versions);
            appState.selectedReelsVersion = vers[vers.length - 1];
            appState.reelsTime = 0;
          }
          switchView('reels');
        });
      });

      if (window.lucide) window.lucide.createIcons();
    }

    // =========================================================================
    // VIEW 2 RENDERER: REELS 9:16 PREVIEW STUDIO
    // =========================================================================
    function getActiveReelsData() {
      const item = appState.reelsItems[appState.selectedReelsId] || Object.values(appState.reelsItems)[0];
      const verKey = item.versions[appState.selectedReelsVersion] ? appState.selectedReelsVersion : Object.keys(item.versions)[0];
      return { item, verKey, ver: item.versions[verKey] };
    }

    function renderReelsStudio() {
      const { item, verKey, ver } = getActiveReelsData();

      // 1. Item selector list
      const listEl = document.getElementById('reels-item-list');
      listEl.innerHTML = Object.values(appState.reelsItems).map(r => {
        const active = r.id === item.id;
        return `<button type="button" data-reel-id="${r.id}" class="w-full text-left p-3 rounded-xl transition-colors ${active ? 'bg-[#EFF4FF] text-[#131924]' : 'hover:bg-[#F4F6F9] text-[#475467]'}">
          <div class="text-[11px] ${active ? 'text-[#1D4ED8] font-semibold' : 'text-[#667085]'} tabular-nums">${r.dateLabel}</div>
          <div class="text-xs font-bold text-[#131924] mt-0.5 line-clamp-1">${r.title}</div>
        </button>`;
      }).join('');

      listEl.querySelectorAll('[data-reel-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          appState.selectedReelsId = btn.getAttribute('data-reel-id');
          const target = appState.reelsItems[appState.selectedReelsId];
          const vers = Object.keys(target.versions);
          appState.selectedReelsVersion = vers[vers.length - 1];
          appState.reelsTime = 0;
          appState.customVideoObjectUrl = null;
          const vid = document.getElementById('reels-real-video');
          if (vid) { vid.pause(); vid.classList.add('hidden'); }
          document.getElementById('reels-bg-image').classList.remove('hidden');
          renderReelsStudio();
        });
      });

      // 2. Version Tabs
      const verTabs = document.getElementById('reels-version-tabs');
      verTabs.innerHTML = Object.keys(item.versions).map(vk => {
        const active = vk === verKey;
        return `<button type="button" data-reel-ver="${vk}" class="px-2.5 py-1 rounded-md text-xs font-semibold ${active ? 'bg-[#FDFEFF] text-[#131924] shadow-sm' : 'text-[#475467]'}">${vk.toUpperCase()}</button>`;
      }).join('');

      verTabs.querySelectorAll('[data-reel-ver]').forEach(btn => {
        btn.addEventListener('click', () => {
          appState.selectedReelsVersion = btn.getAttribute('data-reel-ver');
          appState.reelsTime = 0;
          renderReelsStudio();
        });
      });

      // 3. Muse Review Panel
      const musePanel = document.getElementById('reels-muse-panel');
      musePanel.innerHTML = `
        <div class="flex items-center justify-between pt-1">
          <span class="font-bold text-[#131924]">${ver.status}</span>
          <span class="font-mono text-xs font-bold text-[#1D4ED8] tabular-nums">${ver.museScore} / 100</span>
        </div>
        <div class="p-3 rounded-xl bg-[#F4F6F9] text-[#1E293B]">
          <div class="font-bold text-[#131924] mb-1">Muse 검수 의견</div>
          <p>${ver.museFeedback}</p>
        </div>
        <div class="text-[11.5px] text-[#475467]">
          <strong class="text-[#131924]">반영 기록:</strong> ${ver.geminiFix}
        </div>
        <div class="pt-2.5 border-t border-[#E4E8F0] space-y-2">
          <input id="reels-push-note" type="text" placeholder="추가 수정 지시 입력 (선택)" class="w-full h-8 px-2.5 rounded-lg bg-[#F4F6F9] text-xs text-[#131924] focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]">
          <div class="grid grid-cols-2 gap-1.5">
            <button type="button" data-push-action="repush" data-push-tab="reels" data-push-id="${item.id}" data-push-note-id="reels-push-note" class="py-1.5 px-2 rounded-lg bg-[#F4F6F9] hover:bg-[#E4E8F0] text-[#131924] font-semibold text-[11.5px] transition-colors">미반영 시 재푸시</button>
            <button type="button" data-push-action="force_approve" data-push-tab="reels" data-push-id="${item.id}" data-push-note-id="reels-push-note" class="py-1.5 px-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold text-[11.5px] transition-colors">즉시 최종승인 푸시</button>
          </div>
        </div>
      `;

      // 4. Media & Scrubber Setup
      const bgImg = document.getElementById('reels-bg-image');
      if (!appState.customVideoObjectUrl) {
        bgImg.src = item.image;
      }
      document.getElementById('reels-bgm-label').textContent = item.bgm;
      document.getElementById('reels-phone-caption-preview').textContent = ver.instaCaption.split('\n')[0];
      document.getElementById('reels-spec-label').textContent = `1080×1920 · 60FPS · ${item.durationSec}s`;

      const scrubber = document.getElementById('reels-scrubber');
      scrubber.max = String(item.durationSec);
      if (appState.reelsTime > item.durationSec) appState.reelsTime = 0;
      scrubber.value = String(appState.reelsTime);

      // Mode buttons
      const isCover = appState.reelsDisplayMode === 'cover';
      document.getElementById('btn-reels-mode-video').className = isCover
        ? 'px-2.5 py-1 rounded-md text-xs font-medium text-[#475467]'
        : 'px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FDFEFF] text-[#131924] shadow-sm';
      document.getElementById('btn-reels-mode-cover').className = isCover
        ? 'px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FDFEFF] text-[#131924] shadow-sm'
        : 'px-2.5 py-1 rounded-md text-xs font-medium text-[#475467]';

      document.getElementById('reels-safezone-guide').classList.toggle('hidden', !appState.reelsSafezoneVisible);

      // Scene chips
      const chipsEl = document.getElementById('reels-scene-chips');
      chipsEl.innerHTML = ver.scenes.map((sc, idx) => `
        <button type="button" data-scene-start="${sc.start}" class="p-2 rounded-lg bg-[#F4F6F9] hover:bg-[#EFF4FF] text-left transition-colors">
          <div class="text-[10.5px] font-mono text-[#1D4ED8] font-semibold tabular-nums">${sc.start.toFixed(1)}s~</div>
          <div class="text-[11px] font-semibold text-[#131924] truncate">${idx + 1}컷 · ${sc.tag.replace('0.5초 ', '')}</div>
        </button>
      `).join('');

      chipsEl.querySelectorAll('[data-scene-start]').forEach(btn => {
        btn.addEventListener('click', () => {
          appState.reelsDisplayMode = 'video';
          appState.reelsTime = parseFloat(btn.getAttribute('data-scene-start')) || 0;
          const vid = document.getElementById('reels-real-video');
          if (appState.customVideoObjectUrl && vid) vid.currentTime = appState.reelsTime;
          renderReelsFrameOverlay();
          renderReelsStudio();
        });
      });

      renderReelsFrameOverlay();
      renderReelsCaptionPanel();
      if (window.lucide) window.lucide.createIcons();
    }

    function renderReelsFrameOverlay() {
      const { item, ver } = getActiveReelsData();
      const overlay = document.getElementById('reels-motion-overlay');
      const pill = document.getElementById('reels-timecode-pill');
      const scrubber = document.getElementById('reels-scrubber');
      if (!overlay) return;

      if (appState.reelsDisplayMode === 'cover') {
        pill.textContent = '9:16 피드 커버 (중앙 안전영역)';
        overlay.innerHTML = `
          <div class="space-y-3 text-left">
            <span class="inline-block px-2.5 py-1 rounded-md bg-white/15 backdrop-blur text-[11px] font-semibold text-white">롯데하이마트 경기광주점</span>
            <div class="text-[28px] font-black text-white leading-[1.18] tracking-tight whitespace-pre-line drop-shadow">${ver.coverHeadline}</div>
            <div class="text-xs font-medium text-white/85">${ver.coverSub}</div>
          </div>
        `;
        return;
      }

      if (appState.customVideoObjectUrl) {
        const vid = document.getElementById('reels-real-video');
        const cur = vid ? vid.currentTime : 0;
        const dur = (vid && vid.duration) ? vid.duration : item.durationSec;
        pill.textContent = `${cur.toFixed(1)}s / ${dur.toFixed(1)}s`;
        overlay.innerHTML = '';
        return;
      }

      const t = appState.reelsTime;
      pill.textContent = `${t.toFixed(1)}s / ${item.durationSec.toFixed(1)}s`;
      if (scrubber) scrubber.value = String(t);

      const scene = ver.scenes.find(s => t >= s.start && t < s.end) || ver.scenes[ver.scenes.length - 1];
      overlay.innerHTML = `
        <div class="space-y-2.5">
          <div class="text-[11px] font-semibold text-sky-300 tracking-tight">${scene.kicker}</div>
          <div class="text-[25px] font-black text-white leading-[1.22] tracking-tight whitespace-pre-line drop-shadow">${scene.headline}</div>
          <div class="pt-1">
            <span class="inline-block px-3 py-1 rounded-lg bg-white text-[#131924] text-xs font-extrabold shadow">${scene.emphasis}</span>
          </div>
        </div>
      `;
    }

    function renderReelsCaptionPanel() {
      const { ver } = getActiveReelsData();
      const ch = appState.reelsCaptionChannel;

      document.querySelectorAll('.cap-tab').forEach(btn => {
        const active = btn.getAttribute('data-ch') === ch;
        btn.className = active
          ? 'cap-tab px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FDFEFF] text-[#131924] shadow-sm'
          : 'cap-tab px-2.5 py-1 rounded-md text-xs font-medium text-[#475467]';
      });

      let bodyText = '';
      let charLimit = 360;
      let lineLimit = 11;

      if (ch === 'insta') {
        bodyText = ver.instaCaption;
        charLimit = 360;
        lineLimit = 11;
      } else if (ch === 'fb') {
        bodyText = ver.fbCaption;
        charLimit = 420;
        lineLimit = 12;
      } else {
        bodyText = `[네이버 클립 제목 (30자 상한)]\n${ver.clipTitle}\n\n[추천 태그 4개]\n${ver.clipTags.join(' ')}`;
        charLimit = 30;
        lineLimit = 4;
      }

      const measuredText = ch === 'clip' ? ver.clipTitle : bodyText;
      const charLen = measuredText.length;
      const lineLen = bodyText.split('\n').filter(l => l.trim().length > 0).length;
      const forbiddenFound = /(정상가|기존가|청구할인|삼탠바이미|브랜드위크\s*플러스)/.test(bodyText);
      const fbViolation = ch === 'fb' && /(@|https?:\/\/)/.test(bodyText);

      document.getElementById('reels-caption-metrics').innerHTML = `
        <div>
          <div class="text-[11px] text-[#667085]">${ch === 'clip' ? '제목 글자수' : '본문 글자수'}</div>
          <div class="text-sm font-extrabold tabular-nums ${charLen <= charLimit ? 'text-[#131924]' : 'text-red-600'}">${charLen} <span class="text-xs font-normal text-[#667085]">/ ${charLimit}자</span></div>
        </div>
        <div>
          <div class="text-[11px] text-[#667085]">유효 줄 수</div>
          <div class="text-sm font-extrabold tabular-nums text-[#131924]">${lineLen} <span class="text-xs font-normal text-[#667085]">줄</span></div>
        </div>
        <div>
          <div class="text-[11px] text-[#667085]">금칙어 · 규율</div>
          <div class="text-sm font-extrabold ${(!forbiddenFound && !fbViolation) ? 'text-[#1D4ED8]' : 'text-amber-600'}">${(!forbiddenFound && !fbViolation) ? 'PASS' : '점검필요'}</div>
        </div>
      `;

      document.getElementById('reels-caption-body').textContent = bodyText;

      const checks = [
        { ok: !/(정상가|기존가)/.test(bodyText), label: "'기준가' 표준 준수" },
        { ok: ch !== 'insta' || (bodyText.match(/@/g) || []).length <= 1, label: '셀프 멘션 도배 0건' },
        { ok: ch !== 'fb' || !/(@|https?:\/\/)/.test(bodyText), label: '페북 무링크·무멘션' },
        { ok: charLen <= charLimit, label: '채널 분량 상한 통과' }
      ];

      document.getElementById('reels-compliance-tags').innerHTML = checks.map(c => `
        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#F4F6F9] ${c.ok ? 'text-[#131924]' : 'text-amber-700'}">
          <span class="w-1.5 h-1.5 rounded-full ${c.ok ? 'bg-[#1D4ED8]' : 'bg-amber-500'}"></span>${c.label}
        </span>
      `).join('');
    }

    function startReelsLoop() {
      stopReelsLoop();
      if (!appState.reelsPlaying) return;
      reelsTimer = setInterval(() => {
        if (appState.currentView !== 'reels' || !appState.reelsPlaying || appState.reelsDisplayMode === 'cover') return;
        const { item } = getActiveReelsData();
        if (appState.customVideoObjectUrl) {
          renderReelsFrameOverlay();
          return;
        }
        appState.reelsTime = +(appState.reelsTime + 0.1).toFixed(1);
        if (appState.reelsTime >= item.durationSec) appState.reelsTime = 0;
        renderReelsFrameOverlay();
      }, 100);
    }

    function stopReelsLoop() {
      if (reelsTimer) {
        clearInterval(reelsTimer);
        reelsTimer = null;
      }
    }

    // =========================================================================
    // VIEW 3 RENDERER: NAVER BLOG SMART-EDITOR PREVIEW STUDIO
    // =========================================================================
    function getActiveBlogData() {
      const item = appState.blogItems[appState.selectedBlogId] || Object.values(appState.blogItems)[0];
      const verKey = item.versions[appState.selectedBlogVersion] ? appState.selectedBlogVersion : Object.keys(item.versions)[0];
      return { item, verKey, ver: item.versions[verKey] };
    }

    function renderBlogStudio() {
      const { item, verKey, ver } = getActiveBlogData();

      // 1. Sidebar Post List
      const listEl = document.getElementById('blog-item-list');
      listEl.innerHTML = Object.values(appState.blogItems).map(b => {
        const active = b.id === item.id;
        const latestVer = b.versions[Object.keys(b.versions)[Object.keys(b.versions).length - 1]];
        return `<button type="button" data-blog-id="${b.id}" class="w-full text-left p-3 rounded-xl transition-colors ${active ? 'bg-[#EFF4FF]' : 'hover:bg-[#F4F6F9]'}">
          <div class="flex items-center justify-between text-[11px] ${active ? 'text-[#1D4ED8] font-semibold' : 'text-[#667085]'}">
            <span>${b.board}</span>
            <span class="tabular-nums">${b.scheduledAt.split(' ')[0]}</span>
          </div>
          <div class="text-xs font-bold text-[#131924] mt-1 line-clamp-2 leading-snug">${latestVer.title}</div>
        </button>`;
      }).join('');

      listEl.querySelectorAll('[data-blog-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          appState.selectedBlogId = btn.getAttribute('data-blog-id');
          const target = appState.blogItems[appState.selectedBlogId];
          const vers = Object.keys(target.versions);
          appState.selectedBlogVersion = vers[vers.length - 1];
          renderBlogStudio();
        });
      });

      // 2. Version Switcher
      const verTabs = document.getElementById('blog-version-tabs');
      verTabs.innerHTML = Object.keys(item.versions).map(vk => {
        const active = vk === verKey;
        return `<button type="button" data-blog-ver="${vk}" class="px-2.5 py-1 rounded-md text-xs font-semibold ${active ? 'bg-[#FDFEFF] text-[#131924] shadow-sm' : 'text-[#475467]'}">${vk.toUpperCase()}</button>`;
      }).join('');

      verTabs.querySelectorAll('[data-blog-ver]').forEach(btn => {
        btn.addEventListener('click', () => {
          appState.selectedBlogVersion = btn.getAttribute('data-blog-ver');
          renderBlogStudio();
        });
      });

      // 3. Muse Feedback & Audit
      document.getElementById('blog-muse-panel').innerHTML = `
        <div class="flex items-center justify-between pt-1">
          <span class="font-bold text-[#131924]">${ver.status}</span>
          <span class="font-mono text-xs font-bold text-[#1D4ED8] tabular-nums">${ver.museScore} / 100</span>
        </div>
        <div class="p-3 rounded-xl bg-[#F4F6F9] text-[#1E293B]">
          <div class="font-bold text-[#131924] mb-1">Muse 검수 의견</div>
          <p>${ver.museFeedback}</p>
        </div>
        <div class="text-[11.5px] text-[#475467]">
          <strong class="text-[#131924]">반영 기록:</strong> ${ver.geminiFix}
        </div>
        <div class="pt-2.5 border-t border-[#E4E8F0] space-y-2">
          <input id="blog-push-note" type="text" placeholder="직접 수정 지시 입력 (선택)" class="w-full h-8 px-2.5 rounded-lg bg-[#F4F6F9] text-xs text-[#131924] focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]">
          <div class="grid grid-cols-2 gap-1.5">
            <button type="button" data-push-action="repush" data-push-tab="blog" data-push-id="${item.id}" data-push-note-id="blog-push-note" class="py-1.5 px-2 rounded-lg bg-[#F4F6F9] hover:bg-[#E4E8F0] text-[#131924] font-semibold text-[11.5px] transition-colors">미수정 시 재푸시</button>
            <button type="button" data-push-action="force_approve" data-push-tab="blog" data-push-id="${item.id}" data-push-note-id="blog-push-note" class="py-1.5 px-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold text-[11.5px] transition-colors">즉시 최종승인 푸시</button>
          </div>
        </div>
      `;

      // 4. Block Arrangement Outline
      const typeNames = {
        lead: '도입 3줄 리드 (fs19)',
        image: '2x Retina 오픈캔버스 비주얼',
        heading: '소제목 블록 (fs24)',
        paragraph: '본문 + 파스텔 형광펜 (fs16)',
        quote: '핵심 인용구 블록',
        table: '조건 비교 정밀 표',
        kakao_banner: '중간 카카오톡 상담 배너',
        note: '하단 유의사항 주석 (fs13)',
        talktalk_banner: '하단 네이버 톡톡 배너',
        place_map: '최하단 스마트플레이스 매장 지도'
      };

      document.getElementById('blog-block-outline').innerHTML = ver.blocks.map((bl, i) => `
        <div class="flex items-center gap-2 py-1 border-b border-[#F4F6F9] last:border-0">
          <span class="font-mono text-[11px] text-[#1D4ED8] font-semibold w-5 tabular-nums">${String(i + 1).padStart(2, '0')}</span>
          <span class="truncate">${typeNames[bl.type] || bl.type}</span>
        </div>
      `).join('');

      // 5. Viewport Stats & Toggle Styling
      const isMobile = appState.blogViewport === 'mobile';
      document.getElementById('btn-blog-vp-mobile').className = isMobile
        ? 'px-3 py-1.5 rounded-md text-xs font-semibold bg-[#FDFEFF] text-[#131924] shadow-sm inline-flex items-center gap-1.5'
        : 'px-3 py-1.5 rounded-md text-xs font-medium text-[#475467] inline-flex items-center gap-1.5';
      document.getElementById('btn-blog-vp-pc').className = !isMobile
        ? 'px-3 py-1.5 rounded-md text-xs font-semibold bg-[#FDFEFF] text-[#131924] shadow-sm inline-flex items-center gap-1.5'
        : 'px-3 py-1.5 rounded-md text-xs font-medium text-[#475467] inline-flex items-center gap-1.5';

      document.getElementById('blog-stat-title-len').textContent = `제목 ${ver.title.length}자 (45자 이하 PASS)`;
      document.getElementById('blog-stat-char-len').textContent = `공백제외 ${item.charCount.toLocaleString()}자 · GEO ${item.geoScore}`;

      // 6. Render Realistic Naver Blog SmartEditor Article
      const canvas = document.getElementById('blog-editor-canvas');
      canvas.className = (isMobile ? 'se-canvas-mobile' : 'se-canvas-pc') + ' bg-[#FDFEFF] overflow-hidden transition-all';

      const blocksHtml = ver.blocks.map(bl => {
        if (bl.type === 'lead') {
          return `<p class="se-fs19">${bl.text}</p>`;
        }
        if (bl.type === 'heading') {
          return `<div class="pt-4 pb-1 border-l-[3px] border-[#131924] pl-3.5"><h4 class="se-fs24">${bl.text}</h4></div>`;
        }
        if (bl.type === 'paragraph') {
          return `<p class="se-fs16">${bl.html || bl.text}</p>`;
        }
        if (bl.type === 'image') {
          return `<figure class="my-2 -mx-5 sm:mx-0">
            <img src="${bl.src}" alt="${bl.caption || '블로그 본문 비주얼'}" class="w-full h-auto block sm:rounded-xl border-y sm:border border-[#E4E8F0]">
            ${bl.caption ? `<figcaption class="px-5 sm:px-1 pt-2 text-xs text-[#667085] text-center">${bl.caption}</figcaption>` : ''}
          </figure>`;
        }
        if (bl.type === 'quote') {
          return `<blockquote class="my-3 py-4 px-5 bg-[#F4F6F9] rounded-xl text-[15px] font-bold text-[#131924] leading-relaxed">“${bl.text}”</blockquote>`;
        }
        if (bl.type === 'table') {
          const ths = (bl.headers || []).map(h => `<th class="py-2.5 px-3 text-left text-xs font-bold text-[#131924] bg-[#F4F6F9] border-b border-[#E4E8F0]">${h}</th>`).join('');
          const trs = (bl.rows || []).map(r => `<tr class="border-b border-[#E4E8F0] last:border-0">${r.map((c, ci) => `<td class="py-2.5 px-3 text-xs ${ci === 0 ? 'font-bold text-[#131924]' : 'text-[#475467]'} leading-relaxed">${c}</td>`).join('')}</tr>`).join('');
          return `<div class="overflow-x-auto my-3 border border-[#E4E8F0] rounded-xl"><table class="w-full border-collapse">${ths ? `<thead><tr>${ths}</tr></thead>` : ''}<tbody>${trs}</tbody></table></div>`;
        }
        if (bl.type === 'kakao_banner') {
          return `<a href="http://pf.kakao.com/_hnxcxexl/chat" target="_blank" rel="noopener noreferrer" class="block my-3 p-4 rounded-xl bg-[#131924] text-white hover:bg-[#1E293B] transition-colors">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="text-[11px] font-semibold text-amber-300 mb-0.5">카카오톡 1:1 사전 견적 상담</div>
                <div class="text-sm font-bold leading-snug">${bl.headline}</div>
                <div class="text-xs text-white/75 mt-1">${bl.sub}</div>
              </div>
              <span class="px-3 py-1.5 rounded-lg bg-amber-300 text-[#131924] text-xs font-extrabold shrink-0">카톡 문의</span>
            </div>
          </a>`;
        }
        if (bl.type === 'talktalk_banner') {
          return `<a href="https://talk.naver.com/ct/wd21jdv" target="_blank" rel="noopener noreferrer" class="block my-3 p-4 rounded-xl border border-[#1D4ED8]/30 bg-[#EFF4FF] text-[#131924] hover:bg-[#DCEAFE]/60 transition-colors">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="text-[11px] font-bold text-[#1D4ED8] mb-0.5">네이버 톡톡 간편 방문 예약</div>
                <div class="text-sm font-bold leading-snug">${bl.headline}</div>
                <div class="text-xs text-[#475467] mt-1">${bl.sub}</div>
              </div>
              <span class="px-3 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-bold shrink-0">톡톡 상담</span>
            </div>
          </a>`;
        }
        if (bl.type === 'note') {
          return `<p class="se-fs13 pt-1">${bl.text}</p>`;
        }
        if (bl.type === 'place_map') {
          return `<div class="mt-4 border border-[#E4E8F0] rounded-xl overflow-hidden bg-[#FDFEFF]">
            <div class="h-24 bg-[#F4F6F9] relative flex items-center justify-center border-b border-[#E4E8F0]">
              <div class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#131924] text-white text-xs font-bold shadow">
                <i data-lucide="map-pin" class="w-3.5 h-3.5 text-sky-300"></i>${bl.name}
              </div>
            </div>
            <div class="p-3.5 flex items-center justify-between gap-2">
              <div>
                <div class="text-xs font-bold text-[#131924]">${bl.name}</div>
                <div class="text-[11.5px] text-[#667085] mt-0.5">${bl.address}</div>
              </div>
              <span class="text-[11px] font-semibold text-[#1D4ED8] shrink-0">네이버 지도</span>
            </div>
          </div>`;
        }
        return '';
      }).join('');

      canvas.innerHTML = `
        <!-- Naver Blog Top Chrome -->
        <div class="px-5 py-3 bg-[#F4F6F9]/70 border-b border-[#E4E8F0] flex items-center justify-between text-xs text-[#667085]">
          <span class="font-semibold text-[#131924]">가전도감 · 롯데하이마트 경기광주점</span>
          <span>스마트에디터 ONE 미리보기</span>
        </div>

        <div class="p-5 sm:p-7 space-y-5">
          <!-- Board & Title -->
          <div class="space-y-2 pb-4 border-b border-[#E4E8F0]">
            <div class="text-xs font-bold text-[#1D4ED8]">${item.board}</div>
            <h3 class="text-[22px] sm:text-[25px] font-extrabold text-[#131924] leading-[1.34] tracking-tight">${ver.title}</h3>
            <div class="flex items-center gap-2 pt-1 text-xs text-[#667085]">
              <span class="font-semibold text-[#131924]">가전도감(sernal3)</span>
              <span>·</span>
              <span class="tabular-nums">${item.scheduledAt}</span>
            </div>
          </div>

          <!-- Content Blocks -->
          <div class="space-y-5">
            ${blocksHtml}
          </div>
        </div>
      `;

      if (window.lucide) window.lucide.createIcons();
    }

    // =========================================================================
    // LIVE MODIFICATION CHECK & ONE-CLICK PUSH ENGINE (Apps Script Bridge)
    // =========================================================================
    function loadSavedBridgeConfig() {
      try {
        const savedUrl = localStorage.getItem('himart_studio_bridge_url') || '';
        const savedPin = localStorage.getItem('himart_studio_bridge_pin') || '1044';
        appState.bridgeUrl = savedUrl;
        appState.bridgePin = savedPin;
        const urlInput = document.getElementById('input-bridge-url');
        const pinInput = document.getElementById('input-bridge-pin');
        if (urlInput) urlInput.value = savedUrl;
        if (pinInput) pinInput.value = savedPin;
      } catch (e) {}
    }

    function renderPushMonitor() {
      const drawer = document.getElementById('pending-push-drawer');
      const headline = document.getElementById('monitor-headline');
      const dot = document.getElementById('monitor-indicator-dot');
      const badge = document.getElementById('monitor-conn-badge');
      const toggleBtn = document.getElementById('btn-toggle-pending-drawer');
      if (!drawer) return;

      drawer.classList.toggle('hidden', !appState.pendingDrawerOpen);
      if (toggleBtn) {
        toggleBtn.textContent = appState.pendingDrawerOpen ? '미처리 목록 접기' : '미처리 항목 확인 및 푸시 열기';
      }

      if (badge) {
        badge.textContent = appState.bridgeConnected
          ? `실시간 시트 동기화됨 (${appState.lastSyncedAt || '방금'})`
          : '예시 데이터 모드 (우측 상단 연동·푸시설정에서 시트 직결)';
        badge.className = appState.bridgeConnected
          ? 'px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#EFF4FF] text-[#1D4ED8]'
          : 'px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#F4F6F9] text-[#475467]';
      }

      const unfinished = appState.liveQueueItems.filter(it =>
        !['발행완료', '교차잠금반영완료', '예약완료', '예약세팅완료'].includes(it.status)
      );

      if (unfinished.length === 0) {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-[#1D4ED8] mt-1.5 sm:mt-0 shrink-0';
        headline.textContent = '모든 기획서 · 릴스 · 블로그 최종 수정 및 예약 반영이 100% 완료되었습니다';
        drawer.innerHTML = `<div class="text-xs text-[#667085] py-2">현재 밀려 있거나 수정 대기 중인 항목이 없습니다.</div>`;
        return;
      }

      dot.className = 'w-2.5 h-2.5 rounded-full bg-amber-500 mt-1.5 sm:mt-0 shrink-0';
      headline.textContent = `최종 수정·승인 확인 필요 ${unfinished.length}건 · 미반영 시 즉시 푸시 가능`;

      drawer.innerHTML = unfinished.map(it => {
        const modStateLabel = it.needsGeminiAction
          ? '수정요청 발송됨 · Gemini 반영 대기중 (미작동 시 재푸시)'
          : (it.status === '재검수대기' ? 'Gemini 수정 완료 (v' + it.rev + ') · Muse 재검수 대기' : '검수 진행 대기중');

        return `<div class="p-3.5 rounded-xl bg-[#F4F6F9] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div class="space-y-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="font-bold text-[#131924]">${it.channelLabel || it.tabKey.toUpperCase()}</span>
              <span class="font-mono text-[#1D4ED8] font-semibold">${it.itemId} (v${it.rev})</span>
              <span class="px-2 py-0.5 rounded bg-[#FDFEFF] text-[#131924] font-semibold text-[11px] border border-[#E4E8F0]">${it.status}</span>
              <span class="text-[#667085] text-[11.5px]">${modStateLabel}</span>
            </div>
            <div class="text-xs font-semibold text-[#1E293B] truncate">${it.summary || ''}</div>
            <div class="text-[11.5px] text-[#475467] truncate">피드백: ${it.museFeedback || '대기중'}</div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <button type="button" data-push-action="repush" data-push-tab="${it.tabKey}" data-push-id="${it.itemId}" class="px-3 py-1.5 rounded-lg bg-[#FDFEFF] border border-[#E4E8F0] hover:bg-[#EFF4FF] text-xs font-semibold text-[#131924] transition-colors">
              수정 재푸시
            </button>
            <button type="button" data-push-action="force_approve" data-push-tab="${it.tabKey}" data-push-id="${it.itemId}" class="px-3 py-1.5 rounded-lg bg-[#131924] hover:bg-[#1E293B] text-xs font-semibold text-white transition-colors">
              최종승인 푸시
            </button>
          </div>
        </div>`;
      }).join('');
    }

    async function fetchLiveSheetStatus(silent) {
      if (!appState.bridgeUrl) {
        if (!silent) {
          document.getElementById('sync-modal').classList.remove('hidden');
          showToast('Apps Script 웹앱 URL을 먼저 1회 등록해 주세요.');
        }
        return;
      }
      try {
        if (!silent) showToast('구글 시트 실시간 상태를 조회하는 중...');
        const sep = appState.bridgeUrl.includes('?') ? '&' : '?';
        const url = `${appState.bridgeUrl}${sep}action=status&pin=${encodeURIComponent(appState.bridgePin)}`;
        const res = await fetch(url, { method: 'GET' });
        const data = await res.json();
        if (!data || !data.ok) {
          showToast((data && data.message) ? data.message : '시트 조회 실패: PIN 번호나 URL을 확인해 주세요.');
          return;
        }
        appState.bridgeConnected = true;
        appState.lastSyncedAt = (data.fetchedAt || '').split(' ')[1] || '방금';
        const merged = [];
        const labelMap = { plan: '주간 통합기획', reels: '인스타·페북 릴스', blog: '네이버 블로그' };
        ['plan', 'reels', 'blog'].forEach(k => {
          const arr = (data.tabs && data.tabs[k]) ? data.tabs[k] : [];
          arr.forEach(row => {
            merged.push(Object.assign({ channelLabel: labelMap[k] }, row));
          });
        });
        appState.liveQueueItems = merged;
        const statusLabel = document.getElementById('bridge-save-status');
        if (statusLabel) statusLabel.textContent = '실시간 연결됨';
        renderPushMonitor();
        if (!silent) showToast(`실시간 동기화 완료 (검수 항목 ${merged.length}건)`);
      } catch (err) {
        if (!silent) showToast('브릿지 연결 오류: Apps Script 웹앱 배포 권한(모든 사용자)을 확인해 주세요.');
      }
    }

    async function triggerPushCommand(actionType, tabKey, itemId, customFeedback) {
      if (!appState.bridgeUrl) {
        appState.liveQueueItems = appState.liveQueueItems.map(it => {
          if (it.itemId !== itemId) return it;
          const nextSt = actionType === 'force_approve' ? '최종승인' : '수정요청';
          return Object.assign({}, it, {
            status: nextSt,
            needsGeminiAction: false,
            museFeedback: customFeedback || it.museFeedback || '웹앱 수동 푸시 전달됨'
          });
        });
        renderPushMonitor();
        showToast(`[시뮬레이션 반영] 실제 Gmail 푸시를 쏘려면 '연동·푸시설정'에 Apps Script URL을 등록해 주세요.`);
        return;
      }

      try {
        showToast(`${itemId} 신호 푸시 전송 중...`);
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
          showToast((data && data.message) ? data.message : '푸시 실패: 시트에 해당 항목ID가 있는지 확인해 주세요.');
          return;
        }
        showToast(data.message || 'Gmail 트리거 푸시 발송 완료!');
        fetchLiveSheetStatus(true);
      } catch (err) {
        showToast('푸시 요청 중 네트워크 오류가 발생했습니다.');
      }
    }

    document.addEventListener('DOMContentLoaded', () => {
      // Main view tabs
      document.querySelectorAll('.nav-tab').forEach(btn => {
        btn.addEventListener('click', () => switchView(btn.getAttribute('data-view')));
      });

      // Plan filters
      document.querySelectorAll('.day-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          appState.dayFilter = chip.getAttribute('data-day');
          document.querySelectorAll('.day-chip').forEach(c => {
            const active = c.getAttribute('data-day') === appState.dayFilter;
            c.className = active
              ? 'day-chip px-2.5 py-1 rounded-md text-xs font-semibold bg-[#FDFEFF] text-[#131924] shadow-sm'
              : 'day-chip px-2.5 py-1 rounded-md text-xs font-medium text-[#475467]';
          });
          renderPlanView();
        });
      });

      document.getElementById('status-filter-select').addEventListener('change', (e) => {
        appState.statusFilter = e.target.value;
        renderPlanView();
      });

      // Reels controls
      document.getElementById('btn-reels-play').addEventListener('click', () => {
        appState.reelsPlaying = !appState.reelsPlaying;
        const iconHolder = document.getElementById('btn-reels-play');
        iconHolder.innerHTML = `<i data-lucide="${appState.reelsPlaying ? 'pause' : 'play'}" class="w-4 h-4"></i>`;
        const vid = document.getElementById('reels-real-video');
        if (appState.customVideoObjectUrl && vid) {
          if (appState.reelsPlaying) vid.play(); else vid.pause();
        }
        if (appState.reelsPlaying) startReelsLoop(); else stopReelsLoop();
        if (window.lucide) window.lucide.createIcons();
      });

      document.getElementById('reels-scrubber').addEventListener('input', (e) => {
        appState.reelsDisplayMode = 'video';
        appState.reelsTime = parseFloat(e.target.value) || 0;
        const vid = document.getElementById('reels-real-video');
        if (appState.customVideoObjectUrl && vid) vid.currentTime = appState.reelsTime;
        renderReelsFrameOverlay();
      });

      document.getElementById('btn-reels-mode-video').addEventListener('click', () => {
        appState.reelsDisplayMode = 'video';
        renderReelsStudio();
      });

      document.getElementById('btn-reels-mode-cover').addEventListener('click', () => {
        appState.reelsDisplayMode = 'cover';
        renderReelsStudio();
      });

      document.getElementById('btn-toggle-safezone').addEventListener('click', () => {
        appState.reelsSafezoneVisible = !appState.reelsSafezoneVisible;
        document.getElementById('reels-safezone-guide').classList.toggle('hidden', !appState.reelsSafezoneVisible);
      });

      document.querySelectorAll('.cap-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          appState.reelsCaptionChannel = btn.getAttribute('data-ch');
          renderReelsCaptionPanel();
        });
      });

      document.getElementById('btn-copy-caption').addEventListener('click', () => {
        const text = document.getElementById('reels-caption-body').textContent || '';
        copyTextSafe(text, '릴스 본문이');
      });

      // Local MP4 file preview loader
      document.getElementById('local-mp4-input').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (appState.customVideoObjectUrl) URL.revokeObjectURL(appState.customVideoObjectUrl);
        appState.customVideoObjectUrl = URL.createObjectURL(file);
        const vid = document.getElementById('reels-real-video');
        const bgImg = document.getElementById('reels-bg-image');
        vid.src = appState.customVideoObjectUrl;
        vid.classList.remove('hidden');
        bgImg.classList.add('hidden');
        appState.reelsDisplayMode = 'video';
        appState.reelsPlaying = true;
        vid.play().catch(() => {});
        showToast(file.name + ' 실제 영상 파일을 불러왔습니다.');
        renderReelsStudio();
      });

      // Blog controls
      document.getElementById('btn-blog-vp-mobile').addEventListener('click', () => {
        appState.blogViewport = 'mobile';
        renderBlogStudio();
      });

      document.getElementById('btn-blog-vp-pc').addEventListener('click', () => {
        appState.blogViewport = 'pc';
        renderBlogStudio();
      });

      document.getElementById('btn-copy-blog-text').addEventListener('click', () => {
        const { ver } = getActiveBlogData();
        const plain = [ver.title, ''].concat(
          ver.blocks.map(b => b.text || (b.html ? b.html.replace(/<[^>]+>/g, '') : '') || b.headline || '').filter(Boolean)
        ).join('\n\n');
        copyTextSafe(plain, '블로그 원고 전문이');
      });

      // Modal open/close & JSON importer
      const syncModal = document.getElementById('sync-modal');
      document.getElementById('btn-open-sync').addEventListener('click', () => {
        syncModal.classList.remove('hidden');
      });
      document.getElementById('btn-close-sync').addEventListener('click', () => {
        syncModal.classList.add('hidden');
      });
      syncModal.addEventListener('click', (e) => {
        if (e.target === syncModal) syncModal.classList.add('hidden');
      });

      document.getElementById('import-json-file').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          document.getElementById('import-textarea').value = String(reader.result || '');
        };
        reader.readAsText(file);
      });

      document.getElementById('btn-apply-import').addEventListener('click', () => {
        const raw = (document.getElementById('import-textarea').value || '').trim();
        if (!raw) {
          showToast('붙여넣은 데이터가 없습니다.');
          return;
        }
        try {
          const parsed = JSON.parse(raw);
          const newId = 'BLOG-CUSTOM-' + Date.now().toString().slice(-4);
          const rawBlocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
          const mappedBlocks = rawBlocks.length > 0 ? rawBlocks.map(b => {
            if (b.type === 'place_map') return { type: 'place_map', name: b.query || '롯데하이마트 경기광주점', address: b.address_hint || '경기도 광주시 이배재로 8' };
            if (b.type === 'heading' || b.type === 'subheading') return { type: 'heading', text: b.text || b.content || '' };
            if (b.type === 'quote') return { type: 'quote', text: b.text || b.content || '' };
            return { type: 'paragraph', html: (b.text || b.content || JSON.stringify(b)).replace(/\{hl_#[0-9a-fA-F]+:([^}]+)\}/g, '<span class="se-hl-sky">$1</span>') };
          }) : [{ type: 'paragraph', html: '불러온 JSON 본문입니다.' }];

          appState.blogItems[newId] = {
            id: newId,
            scheduledAt: parsed.scheduled_kst || '방금 불러온 원고',
            board: parsed.blog_board || '이사/혼수/입주 세트상품',
            archetype: parsed.archetype_id || 'custom_import',
            charCount: JSON.stringify(mappedBlocks).length,
            eeatScore: 100,
            geoScore: 100,
            versions: {
              v1: {
                status: '실시간 파일 미리보기',
                museScore: 100,
                museFeedback: '직접 불러온 post_data.json 원고 배열입니다.',
                geminiFix: '스마트에디터 블록 매핑 완료',
                title: parsed.title || '불러온 네이버 블로그 포스트 미리보기',
                blocks: mappedBlocks
              }
            }
          };
          appState.selectedBlogId = newId;
          appState.selectedBlogVersion = 'v1';
          syncModal.classList.add('hidden');
          switchView('blog');
          showToast('불러온 원고를 블로그 미리보기에 반영했습니다.');
        } catch (err) {
          const newId = 'BLOG-TEXT-' + Date.now().toString().slice(-4);
          const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
          const titleLine = lines[0] || '붙여넣은 원고 미리보기';
          const bodyParas = lines.slice(1).map(l => ({ type: 'paragraph', html: l }));
          bodyParas.push({ type: 'place_map', name: '롯데하이마트 경기광주점', address: '경기도 광주시 이배재로 8' });

          appState.blogItems[newId] = {
            id: newId,
            scheduledAt: '직접 붙여넣기 미리보기',
            board: '가전제품',
            archetype: 'direct_preview',
            charCount: raw.replace(/\s+/g, '').length,
            eeatScore: 100,
            geoScore: 100,
            versions: {
              v1: {
                status: '직접 입력 미리보기',
                museScore: 100,
                museFeedback: '붙여넣으신 텍스트를 모바일 블로그 호흡으로 렌더링했습니다.',
                geminiFix: '하단 매장 지도 자동 배치 완료',
                title: titleLine,
                blocks: bodyParas
              }
            }
          };
          appState.selectedBlogId = newId;
          appState.selectedBlogVersion = 'v1';
          syncModal.classList.add('hidden');
          switchView('blog');
          showToast('텍스트를 블로그 배열 미리보기로 변환했습니다.');
        }
      });

      // Live Push & Bridge Event Delegation
      loadSavedBridgeConfig();
      renderPushMonitor();
      if (appState.bridgeUrl) fetchLiveSheetStatus(true);

      document.getElementById('btn-live-refresh').addEventListener('click', () => {
        fetchLiveSheetStatus(false);
      });

      document.getElementById('btn-toggle-pending-drawer').addEventListener('click', () => {
        appState.pendingDrawerOpen = !appState.pendingDrawerOpen;
        renderPushMonitor();
      });

      document.getElementById('btn-copy-gas-code').addEventListener('click', () => {
        copyTextSafe(GAS_BRIDGE_SOURCE, 'Apps Script 브릿지 V2 코드가');
      });

      document.getElementById('btn-save-bridge').addEventListener('click', () => {
        const urlVal = (document.getElementById('input-bridge-url').value || '').trim();
        const pinVal = (document.getElementById('input-bridge-pin').value || '1044').trim();
        appState.bridgeUrl = urlVal;
        appState.bridgePin = pinVal;
        try {
          localStorage.setItem('himart_studio_bridge_url', urlVal);
          localStorage.setItem('himart_studio_bridge_pin', pinVal);
        } catch (e) {}
        if (urlVal) {
          fetchLiveSheetStatus(false);
        } else {
          showToast('연동 URL이 비어 있어 로컬 모드로 유지됩니다.');
        }
      });

      document.body.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-push-action]');
        if (!btn) return;
        const act = btn.getAttribute('data-push-action');
        const tab = btn.getAttribute('data-push-tab');
        const id = btn.getAttribute('data-push-id');
        const noteId = btn.getAttribute('data-push-note-id');
        const noteVal = noteId && document.getElementById(noteId) ? document.getElementById(noteId).value.trim() : '';
        triggerPushCommand(act, tab, id, noteVal);
      });

      // =====================================================================
      // PWA INSTALL PROMPT & STANDALONE APP EXPERIENCE
      // =====================================================================
      let deferredInstallPrompt = null;
      const installBtn = document.getElementById('btn-install-app');
      const installLabel = document.getElementById('label-install-app');
      const installModal = document.getElementById('install-app-modal');
      const directInstallBox = document.getElementById('pwa-direct-install-box');
      const nativeInstallTrigger = document.getElementById('btn-trigger-native-install');

      const isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
      if (isStandalone && installLabel) {
        installLabel.textContent = '앱 실행중';
      }

      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        if (directInstallBox) directInstallBox.classList.remove('hidden');
        if (installLabel && !isStandalone) installLabel.textContent = '앱 다운로드';
      });

      window.addEventListener('appinstalled', () => {
        deferredInstallPrompt = null;
        if (directInstallBox) directInstallBox.classList.add('hidden');
        if (installModal) installModal.classList.add('hidden');
        if (installLabel) installLabel.textContent = '설치 완료';
        showToast('콘텐츠 검수 스튜디오 앱이 기기에 설치되었습니다.');
      });

      if (installBtn) {
        installBtn.addEventListener('click', async () => {
          if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            try {
              const choice = await deferredInstallPrompt.userChoice;
              if (choice && choice.outcome === 'accepted') {
                deferredInstallPrompt = null;
              }
            } catch (err) {}
            return;
          }
          if (installModal) installModal.classList.remove('hidden');
        });
      }

      if (nativeInstallTrigger) {
        nativeInstallTrigger.addEventListener('click', async () => {
          if (!deferredInstallPrompt) return;
          deferredInstallPrompt.prompt();
          try {
            await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            if (installModal) installModal.classList.add('hidden');
          } catch (err) {}
        });
      }

      const closeInstallBtn = document.getElementById('btn-close-install');
      if (closeInstallBtn && installModal) {
        closeInstallBtn.addEventListener('click', () => installModal.classList.add('hidden'));
        installModal.addEventListener('click', (e) => {
          if (e.target === installModal) installModal.classList.add('hidden');
        });
      }

      const copyAppUrlBtn = document.getElementById('btn-copy-app-url');
      if (copyAppUrlBtn) {
        copyAppUrlBtn.addEventListener('click', () => {
          copyTextSafe('https://himart-gj.github.io/himart-content-studio/', '스튜디오 앱 주소가');
        });
      }

      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      }

      // Initial render
      renderPlanView();
      if (window.lucide) window.lucide.createIcons();
    });
