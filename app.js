/* PACEBASE V1.4 — Main Application Controller
 * K-Apps Studio | Coach Cairo powered by K-Intelligence
 * V1.4 replaces flat SVG exercise demos with a reusable pre-rendered 3D
 * video player & asset management architecture (no Three.js).
 */
(function () {
  let state = PaceStorage.load();
  let currentView = 'home';
  let onbStep = 1;
  let lastRaceResult = null;
  let lastRaceQuery = '';
  let lastRaceFilters = { location: '', country: 'ZA', distance: 'all', dateFrom: '', dateTo: '' };
  let exerciseCategoryFilter = 'all';
  let selectedPeriod = 'month'; // 'week' | 'month' | 'year'
  let quickCoachOpen = false;

  // Exercise player state
  let activeExerciseId = null;
  let restRemaining = 0;
  let restInterval = null;

  const VIEW_TITLES = {
    home: 'Home',
    training: 'Training & Routines',
    races: 'Explore Races',
    activity: 'My Runs & Analytics',
    coach: 'Coach Cairo',
    settings: 'Profile & Settings'
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function applyAccent(color) {
    if (color && /^#[0-9a-f]{6}$/i.test(color)) {
      document.documentElement.style.setProperty('--accent', color);
    }
  }

  function persist() {
    const res = PaceStorage.save(state);
    if (!res.ok) showToast(res.error);
    updateStatusPills();
  }

  function updateStatusPills() {
    const backendPill = document.getElementById('backendStatusPill');
    const netPill = document.getElementById('networkStatusPill');
    const hasBackend = Boolean((state.settings.backendUrl || '').trim());
    backendPill.textContent = hasBackend ? 'API Set' : 'Local Mode';
    backendPill.className = 'status-pill ' + (hasBackend ? 'connected' : '');
    const online = navigator.onLine !== false;
    netPill.textContent = online ? 'Online' : 'Offline';
    netPill.className = 'status-pill ' + (online ? 'connected' : 'offline');
  }

  function navigate(view) {
    if (!VIEW_TITLES[view]) return;
    currentView = view;
    document.getElementById('topbarTitle').textContent = VIEW_TITLES[view];
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.getElementById(`view-${view}`).classList.add('active');
    document.querySelectorAll('[data-nav]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-nav') === view);
    });
    renderCurrentView();
    updateQuickCoachFabVisibility();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function stopExerciseTimers() {
    if (restInterval) { clearInterval(restInterval); restInterval = null; }
    if (typeof PaceExercisePlayer !== 'undefined') PaceExercisePlayer.destroyActive();
  }

  function openModal(html) {
    document.getElementById('modalContent').innerHTML = html;
    document.getElementById('modalBackdrop').classList.add('active');
  }

  function closeModal() {
    stopExerciseTimers();
    document.getElementById('modalBackdrop').classList.remove('active');
    document.getElementById('modalContent').innerHTML = '';
  }

  function renderCurrentView() {
    if (currentView === 'home') renderHome();
    if (currentView === 'training') renderTraining();
    if (currentView === 'races') renderRaces();
    if (currentView === 'activity') renderActivity();
    if (currentView === 'coach') renderCoach();
    if (currentView === 'settings') renderSettings();
  }

  function renderPeriodSwitcherHtml(idPrefix) {
    const opts = [
      { k: 'week', l: 'Week' },
      { k: 'month', l: 'Month' },
      { k: 'year', l: 'Year' }
    ];
    return `<div class="seg-control" role="tablist" aria-label="Running summary period" id="${esc(idPrefix)}-seg">${opts
      .map((o) => `<button type="button" role="tab" aria-selected="${selectedPeriod === o.k}" class="${selectedPeriod === o.k ? 'active' : ''}" data-period="${o.k}">${o.l}</button>`)
      .join('')}</div>`;
  }

  function bindPeriodSwitcher(container, onChange) {
    container.querySelectorAll('[data-period]').forEach((btn) => {
      btn.onclick = () => {
        const next = btn.getAttribute('data-period');
        if (next && next !== selectedPeriod) {
          selectedPeriod = next;
          onChange();
        }
      };
    });
  }

  function renderHeatmapHtml(runs, unit) {
    const cells = PaceAnalytics.computeHeatmap(runs, 12, new Date(), state.profile.timezone);
    const cols = [];
    for (let w = 0; w < 12; w++) {
      const slice = cells.slice(w * 7, w * 7 + 7);
      cols.push(
        `<div class="hm-col">${slice.map((c) => {
          const title = c.km > 0 ? `${c.date}: ${PaceAnalytics.formatDistance(c.km, unit)} (manual)` : `${c.date}: No run logged`;
          return `<div class="hm-cell ${c.level > 0 ? 'l' + c.level : ''}" title="${esc(title)}"></div>`;
        }).join('')}</div>`
      );
    }
    return `<div class="heatmap-grid" aria-label="12-week running consistency heatmap">${cols.join('')}</div>`;
  }

  // ---------------- ONBOARDING ----------------
  function showOnboarding() {
    document.getElementById('onboardingOverlay').classList.add('active');
    closeQuickCoach();
    updateQuickCoachFabVisibility();
    renderOnboarding();
  }

  function showOnboardingHook() { updateQuickCoachFabVisibility(); }
  function hideOnboarding() {
    document.getElementById('onboardingOverlay').classList.remove('active');
    updateQuickCoachFabVisibility();
  }

  function renderOnboarding() {
    const body = document.getElementById('onboardingBody');
    const p = state.profile;
    if (onbStep === 1) {
      body.innerHTML = `
        <h2 id="onbTitle" style="margin:0 0 6px;font-size:20px;">Welcome to PACEBASE</h2>
        <p class="muted small" style="margin:0 0 14px;">A coach, not a commander. Only your name is required — everything else is optional.</p>
        <div class="stack">
          <div class="field">
            <label for="onbName">Your name *</label>
            <input id="onbName" type="text" placeholder="Enter your first name" value="${esc(p.name)}" autocomplete="given-name" />
          </div>
          <div class="notice small">Greetings adapt automatically to your local time of day.</div>
          <button class="btn btn-primary btn-block" id="onbNext1">Continue</button>
          <button class="btn btn-block" id="onbQuickStart">Skip optional questions &amp; start</button>
        </div>
      `;
      document.getElementById('onbNext1').onclick = () => {
        const name = document.getElementById('onbName').value.trim();
        if (!name) return showToast('Please enter your name so Coach Cairo can greet you.');
        state.profile.name = name;
        onbStep = 2;
        renderOnboarding();
      };
      document.getElementById('onbQuickStart').onclick = () => {
        const name = document.getElementById('onbName').value.trim();
        if (!name) return showToast('Please enter your name first.');
        state.profile.name = name;
        finishOnboarding();
      };
    } else {
      const days = PaceTraining.DAYS_ORDER;
      const times = [
        { k: 'morning', l: 'Morning' },
        { k: 'afternoon', l: 'Afternoon' },
        { k: 'evening', l: 'Evening' },
        { k: 'night', l: 'Night' },
        { k: 'flexible', l: 'Flexible' }
      ];
      body.innerHTML = `
        <h2 id="onbTitle" style="margin:0 0 4px;font-size:19px;">Optional preferences</h2>
        <p class="muted small" style="margin:0 0 12px;">Skip anything you're unsure about — adjust anytime.</p>
        <div class="stack">
          <div class="field">
            <label for="onbExp">Running experience</label>
            <select id="onbExp">
              <option value="" ${!p.experience ? 'selected' : ''}>Skip for now</option>
              <option value="beginner" ${p.experience === 'beginner' ? 'selected' : ''}>Beginner</option>
              <option value="casual" ${p.experience === 'casual' ? 'selected' : ''}>Casual</option>
              <option value="regular" ${p.experience === 'regular' ? 'selected' : ''}>Regular</option>
              <option value="experienced" ${p.experience === 'experienced' ? 'selected' : ''}>Experienced / competitive</option>
            </select>
          </div>
          <div class="field">
            <label for="onbMode">Training focus</label>
            <select id="onbMode">
              <option value="running_only" ${p.planMode === 'running_only' ? 'selected' : ''}>Running only</option>
              <option value="running_plus_strength" ${p.planMode === 'running_plus_strength' ? 'selected' : ''}>Running + optional strength &amp; mobility</option>
              <option value="exercise_only" ${p.planMode === 'exercise_only' ? 'selected' : ''}>Exercise &amp; mobility only</option>
            </select>
          </div>
          <div class="form-grid">
            <div class="field">
              <label for="onbDist">Goal distance</label>
              <select id="onbDist">
                ${Object.keys(PaceTraining.DISTANCES).map((d) => `<option value="${d}" ${p.goalDistance === d ? 'selected' : ''}>${PaceTraining.DISTANCES[d].label}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="onbDuration">Plan duration</label>
              <select id="onbDuration">
                <option value="7" ${p.planDuration === '7' ? 'selected' : ''}>7 days</option>
                <option value="30" ${p.planDuration === '30' ? 'selected' : ''}>30 days</option>
                <option value="60" ${p.planDuration === '60' ? 'selected' : ''}>60 days</option>
                <option value="90" ${p.planDuration === '90' ? 'selected' : ''}>90 days</option>
                <option value="ongoing" ${p.planDuration === 'ongoing' ? 'selected' : ''}>Ongoing until cancelled</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label>Available days (optional)</label>
            <div class="chip-group">
              ${days.map((d) => `<button type="button" class="chip ${p.availableDays.includes(d) ? 'active' : ''}" data-day="${d}">${d}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label>Preferred training times</label>
            <div class="chip-group">
              ${times.map((t) => `<button type="button" class="chip ${p.preferredTimes.includes(t.k) ? 'active' : ''}" data-time="${t.k}">${t.l}</button>`).join('')}
            </div>
          </div>
          <div class="row-between" style="margin-top:4px;">
            <button class="btn" id="onbBack">Back</button>
            <button class="btn btn-primary" id="onbFinish">Create dashboard</button>
          </div>
        </div>
      `;
      body.querySelectorAll('[data-day]').forEach((btn) => {
        btn.onclick = () => {
          btn.classList.toggle('active');
          state.profile.availableDays = [...body.querySelectorAll('[data-day].active')].map((b) => b.getAttribute('data-day'));
        };
      });
      body.querySelectorAll('[data-time]').forEach((btn) => {
        btn.onclick = () => {
          btn.classList.toggle('active');
          const active = [...body.querySelectorAll('[data-time].active')].map((b) => b.getAttribute('data-time'));
          state.profile.preferredTimes = active.length ? active : ['flexible'];
        };
      });
      document.getElementById('onbBack').onclick = () => { onbStep = 1; renderOnboarding(); };
      document.getElementById('onbFinish').onclick = () => {
        state.profile.experience = document.getElementById('onbExp').value;
        state.profile.planMode = document.getElementById('onbMode').value;
        state.profile.goalDistance = document.getElementById('onbDist').value;
        state.profile.planDuration = document.getElementById('onbDuration').value;
        finishOnboarding();
      };
    }
  }

  function finishOnboarding() {
    state.onboarded = true;
    state.plan = PaceTraining.generatePlan(state.profile);
    persist();
    hideOnboarding();
    navigate('home');
    showToast(`Welcome to PACEBASE, ${state.profile.name}.`);
  }

  // ---------------- HOME ----------------
  function renderHome() {
    const el = document.getElementById('view-home');
    const unit = state.settings.units || 'km';
    const now = new Date();
    const tz = state.profile.timezone;
    const summary = PaceAnalytics.computeSummary(state.runs, now, tz);
    const periods = PaceAnalytics.computePeriodSummaries(state.runs, now, tz);
    const activePeriod = periods[selectedPeriod] || periods.month;
    const periodSentence = PaceAnalytics.formatPeriodSummarySentence(activePeriod, unit);
    const periodComparison = PaceAnalytics.formatComparisonText(activePeriod, unit);
    const prs = PaceAnalytics.computePersonalRecords(state.runs);
    const greeting = PaceTraining.buildGreeting(state.profile.name, tz, now.getDate());
    const plan = state.plan;
    const nextSession = plan && plan.status === 'active'
      ? plan.sessions.find((s) => !s.completed && s.type !== 'rest')
      : null;

    const targetKm = plan ? plan.weeklyTargetKm : 0;
    const pct = targetKm > 0 ? Math.min(100, Math.round((summary.weeklyKm / targetKm) * 100)) : 0;
    const prCount = prs.filter((p) => p.hasRecord).length;
    const latestRun = state.runs[0] || null;
    const hasBackend = Boolean((state.settings.backendUrl || '').trim());

    const r = 24;
    const circ = 2 * Math.PI * r;
    const dashOffset = circ * (1 - pct / 100);

    el.innerHTML = `
      <div class="grid">
        <div class="card card-accent home-hero">
          <div style="min-width:0;">
            <p class="card-label">${esc(greeting.period)} check-in</p>
            <h2 class="hero-greeting">${esc(greeting.text)}</h2>
            <div class="row" style="gap:5px;">
              <span class="badge accent">${esc(state.profile.goalDistance && state.profile.goalDistance !== 'none' ? `${state.profile.goalDistance} • ${PaceTraining.formatGoalLabel(state.profile.goalTarget, state.profile.customGoalMinutes, state.profile.goalDistance)}` : `Just running • ${state.profile.planDuration === 'ongoing' ? 'Ongoing' : `${state.profile.planDuration} days`}`)}</span>
              ${plan ? `<span class="badge ${plan.status === 'active' ? 'ok' : 'warn'}">${esc(plan.status)}</span>` : ''}
            </div>
          </div>
          <div class="ring-wrap" title="Weekly distance progress">
            <svg viewBox="0 0 60 60">
              <circle cx="30" cy="30" r="${r}" fill="none" stroke="#252c35" stroke-width="5.5"/>
              <circle cx="30" cy="30" r="${r}" fill="none" stroke="var(--accent)" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${dashOffset}"/>
            </svg>
            <span class="ring-center">${pct}%</span>
          </div>
        </div>

        ${plan && plan.recoveryFlags && plan.recoveryFlags.length > 0 ? `
          <div class="notice warn small">
            <strong>Recovery note:</strong> ${esc(plan.recoveryFlags[0].reason)}
          </div>
        ` : ''}

        <div class="card card-compact" id="homePeriodCard">
          <div class="row-between" style="gap:8px;">
            <p class="card-label" style="margin:0;">Running Summary</p>
            ${renderPeriodSwitcherHtml('home')}
          </div>
          <p class="period-sentence">${esc(periodSentence)}</p>
          <div class="small dim">${esc(periodComparison)}</div>
          <div class="period-metrics">
            <div class="period-stat">
              <div class="ps-lbl">Distance</div>
              <div class="ps-val">${esc(PaceAnalytics.formatDistance(activePeriod.totalKm, unit))}</div>
            </div>
            <div class="period-stat">
              <div class="ps-lbl">Recorded Time</div>
              <div class="ps-val">${esc(PaceTraining.formatDuration(activePeriod.totalDurationSec))}</div>
            </div>
            <div class="period-stat">
              <div class="ps-lbl">Avg Pace</div>
              <div class="ps-val">${esc(PaceTraining.formatPaceSecPerKm(activePeriod.avgPaceSecPerKm, unit))}</div>
            </div>
            <div class="period-stat">
              <div class="ps-lbl">Longest Run</div>
              <div class="ps-val">${activePeriod.longestRunKm > 0 ? esc(PaceAnalytics.formatDistance(activePeriod.longestRunKm, unit)) : '—'}</div>
            </div>
          </div>
        </div>

        <div class="bento-2">
          <div class="card card-compact">
            <p class="card-label">Weekly Volume</p>
            <div class="kpi">${esc(PaceAnalytics.formatDistance(summary.weeklyKm, unit))}</div>
            <div class="kpi-sub">${targetKm > 0 ? `of ${esc(PaceAnalytics.formatDistance(targetKm, unit))}` : 'No target'}</div>
            <div class="progress" style="margin-top:8px;"><span style="width:${pct}%"></span></div>
          </div>
          <div class="card card-compact">
            <p class="card-label">Runs &amp; PRs</p>
            <div class="kpi">${summary.runCount} <span style="font-size:12px;font-weight:600;color:var(--text-muted);">runs</span></div>
            <div class="kpi-sub">${prCount} PR${prCount === 1 ? '' : 's'} • Avg ${esc(PaceTraining.formatPaceSecPerKm(summary.avgPaceSecPerKm, unit))}</div>
            <div class="small dim" style="margin-top:6px;">${esc(state.profile.planMode.replace(/_/g, ' '))}</div>
          </div>
        </div>

        <div class="card card-compact">
          <div class="row-between">
            <div>
              <p class="card-label">Next Suggested Session</p>
              ${nextSession ? `
                <div style="font-size:15.5px;font-weight:700;">${esc(nextSession.title)}</div>
                <div class="small muted">${esc(nextSession.day)} • ${nextSession.distanceKm > 0 ? esc(PaceAnalytics.formatDistance(nextSession.distanceKm, unit)) : `${nextSession.durationMin} min`} • ${esc(nextSession.timeSlot)}</div>
              ` : `
                <div class="small muted">${plan && plan.status === 'paused' ? 'Plan paused — resume anytime.' : 'No pending active session this week.'}</div>
              `}
            </div>
            ${nextSession ? `<span class="badge ${nextSession.intensity === 'hard' ? 'warn' : 'accent'}">${esc(nextSession.intensity)}</span>` : ''}
          </div>
          <div class="action-pair">
            <button class="btn btn-primary btn-sm" id="homeGoPlan">${nextSession ? 'Open Plan' : 'Manage Plan'}</button>
            <button class="btn btn-sm" id="homeLogRun">+ Log Run</button>
          </div>
        </div>

        <div class="bento-2">
          <div class="card card-compact" style="cursor:pointer;" id="homeAllRuns">
            <p class="card-label">Latest Run</p>
            ${latestRun ? `
              <div style="font-size:15px;font-weight:800;" class="tabular">${esc(PaceAnalytics.formatDistance(latestRun.distanceKm, unit))}</div>
              <div class="small muted">${esc(latestRun.date)} • ${esc(PaceTraining.formatDuration(latestRun.durationSec))}</div>
            ` : `
              <div class="small muted" style="margin-bottom:6px;">Quick-fill your first log:</div>
              <div class="row" style="gap:4px;">
                <button class="chip" data-qf="5k">5K</button>
                <button class="chip" data-qf="10k">10K</button>
                <button class="chip" data-qf="easy30">30m</button>
              </div>
            `}
          </div>

          <div class="card card-compact" style="cursor:pointer;" id="homeOpenCoach">
            <div class="row-between" style="margin-bottom:2px;">
              <p class="card-label" style="margin:0;">Coach Cairo</p>
              <span class="badge ${hasBackend ? 'ok' : 'warn'}" style="font-size:9.5px;padding:1.5px 6px;">${hasBackend ? 'Ready' : 'Local'}</span>
            </div>
            <div class="small muted">${hasBackend ? 'Ask about your plan or recovery.' : 'Connect API in Settings.'}</div>
            <div class="small" style="color:var(--accent);font-weight:700;margin-top:6px;" id="homeFatigueBtn">Fatigue check-in →</div>
          </div>
        </div>
      </div>
    `;

    bindPeriodSwitcher(document.getElementById('homePeriodCard'), renderHome);
    document.getElementById('homeGoPlan').onclick = () => navigate('training');
    document.getElementById('homeLogRun').onclick = () => openRunModal();
    document.getElementById('homeAllRuns').onclick = (e) => {
      const qf = e.target.getAttribute('data-qf');
      if (qf) {
        e.stopPropagation();
        openQuickFillRun(qf);
      } else {
        navigate('activity');
      }
    };
    document.getElementById('homeOpenCoach').onclick = (e) => {
      if (e.target.id === 'homeFatigueBtn') {
        e.stopPropagation();
        openFatigueModal();
      } else {
        navigate('coach');
      }
    };
  }

  function openQuickFillRun(kind) {
    if (kind === '5k') return openRunModal(null, { distanceKm: 5, runType: 'Easy run' });
    if (kind === '10k') return openRunModal(null, { distanceKm: 10, runType: 'Long run' });
    if (kind === 'easy30') return openRunModal(null, { durationMin: 30, durationSec: 0, runType: 'Easy run' });
    openRunModal();
  }

  // ---------------- TRAINING ----------------
  function renderTraining() {
    const el = document.getElementById('view-training');
    const unit = state.settings.units || 'km';
    const plan = state.plan;
    const exercises = PaceExercises.listByCategory(exerciseCategoryFilter);

    el.innerHTML = `
      ${state.pendingPlanProposal ? `
        <div class="notice info" style="margin-bottom:10px;">
          <strong>Proposed Plan Adjustment (Approval Required):</strong><br />
          ${esc(state.pendingPlanProposal.summary)}
          <div class="row" style="margin-top:8px;">
            <button class="btn btn-sm btn-primary" id="approveProposal">Approve &amp; Apply</button>
            <button class="btn btn-sm" id="rejectProposal">Keep Current</button>
          </div>
        </div>
      ` : ''}

      <div class="card" style="margin-bottom:10px;">
        <div class="card-head">
          <div>
            <p class="card-label">Deterministic Training Engine</p>
            <h2 class="card-title">${plan ? `${esc(!plan.goalDistance || plan.goalDistance === 'none' ? 'General Running' : plan.goalDistance)} Plan — Week ${plan.weekNumber}` : 'No Active Plan'}</h2>
            <div class="small muted">${plan ? `${esc(plan.durationLabel)} • ${esc(plan.planMode.replace(/_/g, ' '))} • ${esc(PaceAnalytics.formatDistance(plan.weeklyTargetKm, unit))}/wk` : 'Create a flexible schedule tailored to your preferences.'}</div>
          </div>
          ${plan ? `<span class="badge ${plan.status === 'active' ? 'ok' : 'warn'}">${esc(plan.status)}</span>` : ''}
        </div>

        <div class="row" style="margin-bottom:10px;">
          <button class="btn btn-sm btn-primary" id="btnModifyPlan">Adjust Plan</button>
          ${plan && plan.status === 'active' ? `<button class="btn btn-sm" id="btnPausePlan">Pause</button>` : ''}
          ${plan && plan.status === 'paused' ? `<button class="btn btn-sm btn-primary" id="btnResumePlan">Resume</button>` : ''}
          ${plan ? `<button class="btn btn-sm" id="btnRestartPlan">Restart</button>` : ''}
          ${plan && plan.status !== 'stopped' ? `<button class="btn btn-sm btn-danger" id="btnStopPlan">Stop</button>` : ''}
        </div>

        ${plan && plan.missingInputs && plan.missingInputs.length > 0 ? `
          <div class="notice info small" style="margin-bottom:8px;">
            Add your ${esc(plan.missingInputs.join(', '))} in <em>Adjust Plan</em> whenever you're ready.
          </div>
        ` : ''}

        ${plan && plan.readinessWarnings && plan.readinessWarnings.length > 0 ? `
          <div class="notice warn small" style="margin-bottom:8px;">
            ${plan.readinessWarnings.map((w) => `<div>• ${esc(w)}</div>`).join('')}
          </div>
        ` : ''}

        ${plan && plan.recoveryFlags && plan.recoveryFlags.length > 0 ? `
          <div class="notice warn small" style="margin-bottom:8px;">
            <strong>Recovery notes:</strong>
            ${plan.recoveryFlags.map((f) => `<div>• ${esc(f.reason)}</div>`).join('')}
          </div>
        ` : ''}

        ${plan ? `
          <div class="stack">
            ${plan.sessions.map((s) => `
              <div class="list-item ${s.completed ? 'completed' : ''} ${s.type === 'rest' ? 'rest' : ''}">
                <div style="min-width:0;">
                  <div class="row" style="gap:5px;">
                    <span class="badge ${s.type === 'rest' ? '' : s.intensity === 'hard' ? 'warn' : 'accent'}">${esc(s.day)}</span>
                    <strong class="small" style="font-size:13.5px;">${esc(s.title)}</strong>
                  </div>
                  <div class="small muted" style="margin-top:3px;">
                    ${s.distanceKm > 0 ? `${esc(PaceAnalytics.formatDistance(s.distanceKm, unit))} • ` : ''}
                    ${s.durationMin ? `~${s.durationMin} min • ` : ''}
                    ${esc(s.timeSlot)} • ${esc(s.intensity)}
                  </div>
                  <div class="small dim" style="margin-top:2px;">${esc(s.explanation)}</div>
                </div>
                ${s.type !== 'rest' ? `
                  <button class="btn btn-sm ${s.completed ? '' : 'btn-primary'}" data-toggle-session="${esc(s.id)}">
                    ${s.completed ? 'Done ✓' : 'Done'}
                  </button>
                ` : ''}
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <h3 class="section-title">Optional Strength &amp; Mobility Library</h3>
      <div class="chip-group" style="margin-bottom:10px;">
        <button class="chip ${exerciseCategoryFilter === 'all' ? 'active' : ''}" data-ex-cat="all">All</button>
        <button class="chip ${exerciseCategoryFilter === 'strength' ? 'active' : ''}" data-ex-cat="strength">Strength</button>
        <button class="chip ${exerciseCategoryFilter === 'mobility' ? 'active' : ''}" data-ex-cat="mobility">Mobility</button>
      </div>
      <div class="grid grid-2">
        ${exercises.map((ex) => {
          const doneCount = state.exerciseCompletions.filter((c) => c.exerciseId === ex.id).length;
          const assetBadge = PaceExercises.getAssetBadge(ex);
          const isReady = assetBadge.cls === 'ok';
          return `
            <div class="card card-compact">
              <div class="row-between" style="gap:6px;">
                <strong>${esc(ex.name)}</strong>
                <span class="badge">${esc(ex.difficulty)}</span>
              </div>
              <div class="row" style="gap:5px;margin-top:5px;">
                <span class="badge ${esc(assetBadge.cls)}">${esc(assetBadge.label)}</span>
              </div>
              <div class="small muted" style="margin:5px 0 3px;">Muscles: ${esc(ex.primaryMuscles.join(', '))}</div>
              <div class="small dim">${ex.suggestedSets} sets • ${esc(ex.suggestedReps)} • Rest ${ex.suggestedRestSec}s</div>
              <div class="row-between" style="margin-top:10px;">
                <span class="small dim">${doneCount} done</span>
                <button class="btn btn-sm btn-primary" data-open-ex="${esc(ex.id)}">${isReady ? 'Play 3D Demo' : 'Open Guide'}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    const approveBtn = document.getElementById('approveProposal');
    if (approveBtn) approveBtn.onclick = () => {
      state.plan = state.pendingPlanProposal.proposedPlan;
      state.pendingPlanProposal = null;
      persist();
      renderTraining();
      showToast('Plan updated.');
    };
    const rejectBtn = document.getElementById('rejectProposal');
    if (rejectBtn) rejectBtn.onclick = () => {
      state.pendingPlanProposal = null;
      persist();
      renderTraining();
      showToast('Kept your current plan.');
    };

    document.getElementById('btnModifyPlan').onclick = () => openPlanEditorModal();
    const pBtn = document.getElementById('btnPausePlan');
    if (pBtn) pBtn.onclick = () => { state.plan.status = 'paused'; persist(); renderTraining(); showToast('Plan paused.'); };
    const rBtn = document.getElementById('btnResumePlan');
    if (rBtn) rBtn.onclick = () => { state.plan.status = 'active'; persist(); renderTraining(); showToast('Plan resumed.'); };
    const rsBtn = document.getElementById('btnRestartPlan');
    if (rsBtn) rsBtn.onclick = () => { state.plan = PaceTraining.generatePlan(state.profile); persist(); renderTraining(); showToast('Plan restarted at Week 1.'); };
    const stBtn = document.getElementById('btnStopPlan');
    if (stBtn) stBtn.onclick = () => {
      if (confirm('Stop your current plan? Your logged runs will remain safe.')) {
        state.plan.status = 'stopped'; persist(); renderTraining(); showToast('Plan stopped.');
      }
    };

    el.querySelectorAll('[data-toggle-session]').forEach((btn) => {
      btn.onclick = () => {
        const sess = state.plan.sessions.find((s) => s.id === btn.getAttribute('data-toggle-session'));
        if (sess) { sess.completed = !sess.completed; persist(); renderTraining(); }
      };
    });

    el.querySelectorAll('[data-ex-cat]').forEach((btn) => {
      btn.onclick = () => { exerciseCategoryFilter = btn.getAttribute('data-ex-cat'); renderTraining(); };
    });

    el.querySelectorAll('[data-open-ex]').forEach((btn) => {
      btn.onclick = () => openExercisePlayer(btn.getAttribute('data-open-ex'));
    });
  }

  function openPlanEditorModal() {
    const p = state.profile;
    const days = PaceTraining.DAYS_ORDER;
    const times = ['morning', 'afternoon', 'evening', 'night', 'flexible'];
    openModal(`
      <h2 style="margin:0 0 10px;font-size:18px;">Adjust Training Plan</h2>
      <div class="stack">
        <div class="form-grid">
          <div class="field">
            <label for="peExp">Experience</label>
            <select id="peExp">
              <option value="" ${!p.experience ? 'selected' : ''}>Not set</option>
              <option value="beginner" ${p.experience === 'beginner' ? 'selected' : ''}>Beginner</option>
              <option value="casual" ${p.experience === 'casual' ? 'selected' : ''}>Casual</option>
              <option value="regular" ${p.experience === 'regular' ? 'selected' : ''}>Regular</option>
              <option value="experienced" ${p.experience === 'experienced' ? 'selected' : ''}>Experienced</option>
            </select>
          </div>
          <div class="field">
            <label for="peMode">Focus</label>
            <select id="peMode">
              <option value="running_only" ${p.planMode === 'running_only' ? 'selected' : ''}>Running only</option>
              <option value="running_plus_strength" ${p.planMode === 'running_plus_strength' ? 'selected' : ''}>Running + optional strength</option>
              <option value="exercise_only" ${p.planMode === 'exercise_only' ? 'selected' : ''}>Exercise &amp; mobility only</option>
            </select>
          </div>
          <div class="field">
            <label for="peDist">Goal / Distance (optional)</label>
            <select id="peDist">
              ${Object.keys(PaceTraining.DISTANCES).map((d) => `<option value="${d}" ${(p.goalDistance || 'none') === d ? 'selected' : ''}>${PaceTraining.DISTANCES[d].label}</option>`).join('')}
            </select>
          </div>
          <div class="field" id="peGoalField" style="${!p.goalDistance || p.goalDistance === 'none' ? 'display:none;' : ''}">
            <label for="peGoal">Goal Target</label>
            <input id="peGoal" type="text" value="${esc(p.goalTarget)}" placeholder="complete, sub-60, sub-50, custom" />
          </div>
          <div class="field" id="peRaceDateField" style="${!p.goalDistance || p.goalDistance === 'none' ? 'display:none;' : ''}">
            <label for="peRaceDate">Race Date (optional)</label>
            <input id="peRaceDate" type="date" value="${esc(p.raceDate)}" />
          </div>
          <div class="field">
            <label for="peDuration">Duration</label>
            <select id="peDuration">
              <option value="7" ${p.planDuration === '7' ? 'selected' : ''}>7 days</option>
              <option value="30" ${p.planDuration === '30' ? 'selected' : ''}>30 days</option>
              <option value="60" ${p.planDuration === '60' ? 'selected' : ''}>60 days</option>
              <option value="90" ${p.planDuration === '90' ? 'selected' : ''}>90 days</option>
              <option value="ongoing" ${p.planDuration === 'ongoing' ? 'selected' : ''}>Ongoing</option>
            </select>
          </div>
          <div class="field">
            <label for="peLongest">Longest comfortable run (km)</label>
            <input id="peLongest" type="number" step="0.5" min="0" value="${p.longestComfortableKm ?? ''}" placeholder="Optional" />
          </div>
          <div class="field">
            <label for="peFreq">Runs per week</label>
            <input id="peFreq" type="number" min="1" max="7" value="${p.frequencyPerWeek || 3}" />
          </div>
          <div class="field">
            <label for="peRtDist">Recent test distance (km)</label>
            <input id="peRtDist" type="number" step="0.1" min="0" value="${p.recentTime?.distanceKm ?? ''}" placeholder="e.g. 5 or 10" />
          </div>
          <div class="field">
            <label for="peRtMin">Recent test time (minutes)</label>
            <input id="peRtMin" type="number" step="0.5" min="0" value="${p.recentTime?.minutes ?? ''}" placeholder="e.g. 28" />
          </div>
        </div>
        <div class="field">
          <label>Available days</label>
          <div class="chip-group">
            ${days.map((d) => `<button type="button" class="chip ${p.availableDays.includes(d) ? 'active' : ''}" data-pe-day="${d}">${d}</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <label>Preferred times</label>
          <div class="chip-group">
            ${times.map((t) => `<button type="button" class="chip ${p.preferredTimes.includes(t) ? 'active' : ''}" data-pe-time="${t}">${t}</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <label for="peLimit">Physical limitations (optional, voluntary)</label>
          <input id="peLimit" type="text" value="${esc(p.limitations)}" placeholder="e.g. sensitive left knee" />
        </div>
        <div class="row-between">
          <button class="btn" id="peCancel">Cancel</button>
          <button class="btn btn-primary" id="pePropose">Preview Plan</button>
        </div>
      </div>
    `);

    const m = document.getElementById('modalContent');
    m.querySelectorAll('[data-pe-day]').forEach((b) => (b.onclick = () => b.classList.toggle('active')));
    m.querySelectorAll('[data-pe-time]').forEach((b) => (b.onclick = () => b.classList.toggle('active')));
    const peDistEl = document.getElementById('peDist');
    const toggleRaceFields = () => {
      const show = peDistEl.value !== 'none';
      document.getElementById('peGoalField').style.display = show ? '' : 'none';
      document.getElementById('peRaceDateField').style.display = show ? '' : 'none';
    };
    peDistEl.onchange = toggleRaceFields;
    document.getElementById('peCancel').onclick = closeModal;
    document.getElementById('pePropose').onclick = () => {
      const updated = {
        ...state.profile,
        experience: document.getElementById('peExp').value,
        planMode: document.getElementById('peMode').value,
        goalDistance: peDistEl.value,
        goalTarget: peDistEl.value === 'none' ? '' : (document.getElementById('peGoal').value.trim() || 'complete'),
        raceDate: peDistEl.value === 'none' ? '' : document.getElementById('peRaceDate').value,
        planDuration: document.getElementById('peDuration').value,
        longestComfortableKm: parseFloat(document.getElementById('peLongest').value) || null,
        frequencyPerWeek: Math.max(1, Math.min(7, parseInt(document.getElementById('peFreq').value, 10) || 3)),
        recentTime: {
          distanceKm: parseFloat(document.getElementById('peRtDist').value) || null,
          minutes: parseFloat(document.getElementById('peRtMin').value) || null
        },
        availableDays: [...m.querySelectorAll('[data-pe-day].active')].map((b) => b.getAttribute('data-pe-day')),
        preferredTimes: [...m.querySelectorAll('[data-pe-time].active')].map((b) => b.getAttribute('data-pe-time')),
        limitations: document.getElementById('peLimit').value.trim()
      };
      if (!updated.preferredTimes.length) updated.preferredTimes = ['flexible'];
      state.profile = updated;
      state.pendingPlanProposal = PaceTraining.proposePlanAdjustment(state.plan, updated);
      persist();
      closeModal();
      renderTraining();
      showToast('Review and approve your proposed plan.');
    };
  }

  // ---------------- REUSABLE 3D EXERCISE PLAYER ----------------
  function openExercisePlayer(exId) {
    stopExerciseTimers();
    activeExerciseId = exId;
    restRemaining = 0;
    renderExerciseModal();
  }

  function updateRestBanner() {
    const box = document.getElementById('exRestBanner');
    if (!box) return;
    if (restRemaining <= 0) { box.innerHTML = ''; return; }
    box.innerHTML = `
      <div class="notice ok" style="margin-top:8px;">
        <div class="row-between">
          <span>Suggested rest: <strong class="tabular">${restRemaining}s</strong> (optional)</span>
          <div class="row">
            <button class="btn btn-sm" id="exExtendRest">+15s</button>
            <button class="btn btn-sm" id="exSkipRest">Skip</button>
          </div>
        </div>
      </div>
    `;
    const extBtn = document.getElementById('exExtendRest');
    if (extBtn) extBtn.onclick = () => { restRemaining += 15; updateRestBanner(); };
    const skipBtn = document.getElementById('exSkipRest');
    if (skipBtn) skipBtn.onclick = () => { if (restInterval) clearInterval(restInterval); restInterval = null; restRemaining = 0; updateRestBanner(); };
  }

  function renderExerciseModal() {
    const ex = PaceExercises.getById(activeExerciseId);
    if (!ex) return;
    const all = PaceExercises.EXERCISES;
    const idx = all.findIndex((e) => e.id === ex.id);
    const nextEx = all[(idx + 1) % all.length];
    const assetBadge = PaceExercises.getAssetBadge(ex);

    openModal(`
      <div class="row-between" style="margin-bottom:8px;gap:8px;">
        <div>
          <span class="badge ${esc(assetBadge.cls)}">${esc(assetBadge.label)}</span>
          <h2 style="margin:5px 0 0;font-size:18px;">${esc(ex.name)}</h2>
        </div>
        <button class="btn btn-sm" id="exClose">Close</button>
      </div>

      <div id="exPlayerMount"></div>

      <div class="row-between" style="margin-top:10px;gap:8px;">
        <div class="small muted">Muscles: <strong style="color:var(--accent);">${esc(ex.primaryMuscles.join(', '))}</strong></div>
        <button class="btn btn-sm btn-primary" id="exComplete">Complete Set</button>
      </div>

      <div id="exRestBanner"></div>

      <div class="stack" style="margin-top:10px;">
        ${ex.description ? `<p class="small muted" style="margin:0;">${esc(ex.description)}</p>` : ''}
        <div class="small"><strong>Suggested:</strong> ${ex.suggestedSets} sets • ${esc(ex.suggestedReps)} • Rest ~${ex.suggestedRestSec}s (user controlled)</div>
        <div class="small"><strong>Movement phases:</strong>${ex.phases.map((ph) => `<div>${esc(ph)}</div>`).join('')}</div>
        <div class="small"><strong>Coaching cues:</strong>${ex.cues.map((c) => `<div>• ${esc(c)}</div>`).join('')}</div>
        <div class="small"><strong>Common mistakes:</strong>${ex.commonMistakes.map((m) => `<div>• ${esc(m)}</div>`).join('')}</div>
        ${Array.isArray(ex.modifications) && ex.modifications.length ? `<div class="small"><strong>Modifications:</strong>${ex.modifications.map((m) => `<div>• ${esc(m)}</div>`).join('')}</div>` : `<div class="small"><strong>Easier option:</strong> ${esc(ex.easierAlternative)}</div>`}
        <div class="notice small">${esc(ex.safetyNotes)}<br /><span class="dim">Review status: ${ex.media && ex.media.professionalReviewStatus === 'reviewed' ? 'Reviewed' : 'Not yet medically or professionally reviewed'}.</span></div>
        <button class="btn btn-block" id="exNext">Next: ${esc(nextEx.name)} →</button>
      </div>
    `);

    PaceExercisePlayer.mount(document.getElementById('exPlayerMount'), ex);
    updateRestBanner();

    document.getElementById('exClose').onclick = closeModal;
    document.getElementById('exComplete').onclick = () => {
      state.exerciseCompletions.unshift({
        id: `ex-${Date.now()}`,
        exerciseId: ex.id,
        date: PaceAnalytics.getLocalTodayYmd(new Date(), state.profile.timezone),
        sets: ex.suggestedSets
      });
      persist();
      showToast(`Completed ${ex.name}.`);
      restRemaining = ex.suggestedRestSec;
      if (restInterval) clearInterval(restInterval);
      restInterval = setInterval(() => {
        restRemaining = Math.max(0, restRemaining - 1);
        if (restRemaining === 0 && restInterval) { clearInterval(restInterval); restInterval = null; }
        updateRestBanner();
      }, 1000);
      updateRestBanner();
    };
    document.getElementById('exNext').onclick = () => openExercisePlayer(nextEx.id);
  }

  // ---------------- RACES ----------------
  function renderRaces() {
    const el = document.getElementById('view-races');
    const hasBackend = Boolean((state.settings.backendUrl || '').trim());
    const previewIntents = PaceRaces.splitSearchIntents(lastRaceQuery, lastRaceFilters);

    el.innerHTML = `
      <div class="card" style="margin-bottom:10px;">
        <p class="card-label">Verified Multi-Source Race Discovery</p>
        <h2 class="card-title" style="margin-bottom:6px;">Find Upcoming Events</h2>
        <div class="notice ${hasBackend ? 'info' : 'warn'} small" style="margin-bottom:10px;">
          ${hasBackend
            ? 'Connected to your pacebase-api Worker. Multi-distance requests run separately.'
            : 'Local Mode: Connect your pacebase-api Worker in Settings for live verified races. No fake race cards are displayed.'}
        </div>
        <form id="raceForm" class="stack">
          <div class="field">
            <label for="raceQuery">Search query</label>
            <input id="raceQuery" type="text" value="${esc(lastRaceQuery)}" placeholder="e.g. 5K and marathon next month" />
          </div>
          <div class="form-grid">
            <div class="field">
              <label for="raceLoc">City / Area</label>
              <input id="raceLoc" type="text" value="${esc(lastRaceFilters.location)}" placeholder="e.g. Johannesburg" />
            </div>
            <div class="field">
              <label for="raceCountry">Country (ISO)</label>
              <input id="raceCountry" type="text" value="${esc(lastRaceFilters.country)}" placeholder="ZA, US, GB..." maxlength="2" />
            </div>
            <div class="field">
              <label for="raceDist">Distance</label>
              <select id="raceDist">
                <option value="all" ${lastRaceFilters.distance === 'all' ? 'selected' : ''}>All distances</option>
                <option value="5K" ${lastRaceFilters.distance === '5K' ? 'selected' : ''}>5K</option>
                <option value="10K" ${lastRaceFilters.distance === '10K' ? 'selected' : ''}>10K</option>
                <option value="15K" ${lastRaceFilters.distance === '15K' ? 'selected' : ''}>15K</option>
                <option value="21.1K" ${lastRaceFilters.distance === '21.1K' ? 'selected' : ''}>21.1K Half Marathon</option>
                <option value="42.2K" ${lastRaceFilters.distance === '42.2K' ? 'selected' : ''}>42.2K Marathon</option>
                <option value="50K" ${lastRaceFilters.distance === '50K' ? 'selected' : ''}>50K Ultra</option>
              </select>
            </div>
            <div class="field">
              <label for="raceFrom">From date</label>
              <input id="raceFrom" type="date" value="${esc(lastRaceFilters.dateFrom)}" />
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Search Verified Races</button>
        </form>
      </div>

      <div class="card card-compact" style="margin-bottom:10px;">
        <p class="card-label">Separated Search Intents</p>
        <div class="row">
          ${previewIntents.map((it, i) => `<span class="badge info">Intent ${i + 1}: ${esc(it.distance)}${it.location ? ` • ${esc(it.location)}` : ''}${it.country ? ` (${esc(it.country)})` : ''}</span>`).join('')}
        </div>
      </div>
      <div id="raceResults">${lastRaceResult ? renderRaceResultsHtml(lastRaceResult) : ''}</div>
    `;

    document.getElementById('raceForm').onsubmit = async (e) => {
      e.preventDefault();
      lastRaceQuery = document.getElementById('raceQuery').value.trim();
      lastRaceFilters = {
        location: document.getElementById('raceLoc').value.trim(),
        country: document.getElementById('raceCountry').value.trim().toUpperCase(),
        distance: document.getElementById('raceDist').value,
        dateFrom: document.getElementById('raceFrom').value,
        dateTo: ''
      };
      document.getElementById('raceResults').innerHTML = `<div class="notice info small">Checking separated race search intents...</div>`;
      lastRaceResult = await PaceRaces.searchRaces(state.settings.backendUrl, lastRaceQuery, lastRaceFilters);
      renderRaces();
    };
  }

  function renderRaceResultsHtml(res) {
    if (!res.ok) return `<div class="notice warn small"><strong>${esc(res.code)}:</strong> ${esc(res.message)}</div>`;
    return res.groups.map((g) => `
      <div class="card" style="margin-bottom:10px;">
        <div class="card-head">
          <h3 class="card-title">${esc(g.distance || 'Search Group')} Results</h3>
          <span class="badge">${(g.events || []).length} verified</span>
        </div>
        ${(g.events || []).length === 0 ? `<p class="muted small">No verified events found for this distance and filter.</p>` : `
          <div class="stack">
            ${g.events.map((ev) => `
              <div class="list-item">
                <div>
                  <strong>${esc(ev.name)}</strong>
                  <div class="small muted">${esc(ev.date || 'Date unverified')} • ${esc(ev.location || 'Location unverified')} • ${esc(ev.distance || g.distance)}</div>
                  <div class="small dim">Source: ${esc(ev.sourceType || 'unknown')} • Verified: ${esc(ev.verifiedAt || 'unverified')}</div>
                  ${ev.conflict ? `<div class="badge warn" style="margin-top:4px;">Conflict: ${esc(ev.conflict)}</div>` : ''}
                </div>
                <div>${ev.registrationUrl && /^https?:\/\//i.test(String(ev.registrationUrl)) ? `<a class="btn btn-sm btn-primary" href="${esc(ev.registrationUrl)}" target="_blank" rel="noopener noreferrer">Official Link</a>` : `<span class="badge">No verified link</span>`}</div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `).join('');
  }

  // ---------------- ACTIVITY, ANALYTICS, HEATMAP, BREAKDOWN & SHOES ----------------
  function renderActivity() {
    const el = document.getElementById('view-activity');
    const unit = state.settings.units || 'km';
    const now = new Date();
    const tz = state.profile.timezone;
    const summary = PaceAnalytics.computeSummary(state.runs, now, tz);
    const periods = PaceAnalytics.computePeriodSummaries(state.runs, now, tz);
    const activePeriod = periods[selectedPeriod] || periods.month;
    const periodSentence = PaceAnalytics.formatPeriodSummarySentence(activePeriod, unit);
    const periodComparison = PaceAnalytics.formatComparisonText(activePeriod, unit);
    const prs = PaceAnalytics.computePersonalRecords(state.runs);
    const breakdown = PaceAnalytics.computeRunTypeBreakdown(state.runs);
    const shoes = PaceAnalytics.computeShoeMileage(state.shoes, state.runs);

    el.innerHTML = `
      <div class="row-between" style="margin-bottom:10px;">
        <div>
          <p class="card-label" style="margin:0;">Manual Run Logging (V1)</p>
          <h2 class="card-title">Performance &amp; History</h2>
        </div>
        <button class="btn btn-primary btn-sm" id="btnAddRun">+ Log Run</button>
      </div>

      <div class="card card-compact" id="activityPeriodCard" style="margin-bottom:10px;">
        <div class="row-between" style="gap:8px;flex-wrap:wrap;">
          <div>
            <p class="card-label" style="margin:0;">${esc(activePeriod.label)} Breakdown</p>
            <div class="small dim">${esc(activePeriod.startDate)} → ${esc(activePeriod.asOfDate)}${activePeriod.isPartial ? ' (so far)' : ''}</div>
          </div>
          ${renderPeriodSwitcherHtml('activity')}
        </div>
        <p class="period-sentence">${esc(periodSentence)}</p>
        <div class="small dim">${esc(periodComparison)}</div>
        <div class="period-metrics cols-5">
          <div class="period-stat">
            <div class="ps-lbl">Total Distance</div>
            <div class="ps-val">${esc(PaceAnalytics.formatDistance(activePeriod.totalKm, unit))}</div>
          </div>
          <div class="period-stat">
            <div class="ps-lbl">Recorded Time</div>
            <div class="ps-val">${esc(PaceTraining.formatDuration(activePeriod.totalDurationSec))}</div>
          </div>
          <div class="period-stat">
            <div class="ps-lbl">Runs</div>
            <div class="ps-val">${activePeriod.runCount}</div>
          </div>
          <div class="period-stat">
            <div class="ps-lbl">Avg Pace</div>
            <div class="ps-val">${esc(PaceTraining.formatPaceSecPerKm(activePeriod.avgPaceSecPerKm, unit))}</div>
          </div>
          <div class="period-stat">
            <div class="ps-lbl">Longest Run</div>
            <div class="ps-val">${activePeriod.longestRunKm > 0 ? esc(PaceAnalytics.formatDistance(activePeriod.longestRunKm, unit)) : '—'}</div>
          </div>
        </div>
      </div>

      <!-- 12-Week Consistency Heatmap -->
      <div class="card card-compact" style="margin-bottom:10px;">
        <div class="row-between">
          <p class="card-label" style="margin:0;">12-Week Consistency Heatmap</p>
          <span class="small dim">Manual logs only</span>
        </div>
        ${renderHeatmapHtml(state.runs, unit)}
      </div>

      <!-- Run-Type Breakdown -->
      <div class="card card-compact" style="margin-bottom:10px;">
        <p class="card-label">Run-Type Intensity Mix</p>
        ${breakdown.totalKm === 0 ? `
          <div class="small muted">Log runs to see your Easy vs. Long vs. Tempo balance.</div>
        ` : `
          <div class="dist-bar">
            ${breakdown.items.filter((i) => i.pct > 0).map((i) => `<span style="width:${i.pct}%;background:${i.color};" title="${esc(i.label)}: ${i.pct}%"></span>`).join('')}
          </div>
          <div class="row" style="gap:8px;margin-top:4px;">
            ${breakdown.items.filter((i) => i.count > 0).map((i) => `<span class="small muted"><span style="color:${i.color};">●</span> ${esc(i.label)}: ${i.pct}%</span>`).join('')}
          </div>
          ${breakdown.coachingNote ? `<div class="notice warn small" style="margin-top:8px;">${esc(breakdown.coachingNote)}</div>` : ''}
        `}
      </div>

      <div class="card card-compact" style="margin-bottom:10px;">
        <p class="card-label">6-Week Distance Trend</p>
        ${renderTrendSvg(summary.weeklyTrend, unit)}
      </div>

      <!-- Shoe & Gear Mileage Tracker -->
      <div class="card card-compact" style="margin-bottom:10px;">
        <div class="row-between" style="margin-bottom:6px;">
          <p class="card-label" style="margin:0;">Shoes &amp; Gear Mileage</p>
          <button class="btn btn-sm" id="btnAddShoe">+ Add Shoe</button>
        </div>
        ${shoes.length === 0 ? `
          <div class="small muted">No shoes added yet. Add a pair to track cumulative km toward your replacement target.</div>
        ` : `
          <div class="stack">
            ${shoes.map((sh) => `
              <div class="list-item">
                <div style="flex:1;min-width:0;">
                  <div class="row-between">
                    <strong>${esc(sh.name)} ${sh.retired ? '<span class="badge">Retired</span>' : ''}</strong>
                    <span class="small tabular ${sh.nearLimit ? 'badge warn' : 'muted'}">${esc(PaceAnalytics.formatDistance(sh.totalKm, unit))} / ${esc(PaceAnalytics.formatDistance(sh.maxKm, unit))}</span>
                  </div>
                  <div class="progress" style="margin-top:6px;"><span style="width:${sh.pct}%;background:${sh.nearLimit ? 'var(--warn)' : 'var(--accent)'};"></span></div>
                  <div class="small dim" style="margin-top:3px;">${sh.brand ? `${esc(sh.brand)} • ` : ''}${sh.nearLimit ? 'Approaching replacement threshold — check cushioning.' : `${sh.pct}% of target`}</div>
                </div>
                <button class="btn btn-sm btn-danger" data-del-shoe="${esc(sh.id)}">Del</button>
              </div>
            `).join('')}
          </div>
        `}
      </div>

      <div class="card card-compact" style="margin-bottom:10px;">
        <p class="card-label">Personal Records (manual runs only)</p>
        <div class="grid grid-3">
          ${prs.map((p) => `
            <div class="list-item">
              <div>
                <strong>${esc(p.label)}</strong>
                <div class="small dim">${p.hasRecord ? `${esc(p.date)} • ${p.basis === 'manual_entry' ? 'Exact manual' : 'Scaled manual'}` : 'Not enough data'}</div>
              </div>
              <div class="tabular" style="font-weight:800;">${p.hasRecord ? esc(PaceTraining.formatDuration(p.timeSec)) : '—'}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card card-compact">
        <p class="card-label">Run History</p>
        ${state.runs.length === 0 ? `
          <p class="muted small" style="margin:0 0 8px;">No runs logged yet. Quick-fill a manual run (you enter your actual time):</p>
          <div class="row">
            <button class="chip" data-qf="5k">5K Easy</button>
            <button class="chip" data-qf="10k">10K Long</button>
            <button class="chip" data-qf="easy30">Easy 30m</button>
          </div>
        ` : `
          <div class="stack">
            ${state.runs.map((r) => {
              const shoe = state.shoes.find((sh) => sh.id === r.shoeId);
              return `
                <div class="list-item">
                  <div style="min-width:0;">
                    <strong>${esc(PaceAnalytics.formatDistance(r.distanceKm, unit))}</strong> • <span class="muted small">${esc(r.runType)}</span>
                    <div class="small muted">${esc(r.date)} • ${esc(PaceTraining.formatDuration(r.durationSec))} • ${esc(PaceTraining.formatPaceSecPerKm(PaceAnalytics.computePaceSecPerKm(r), unit))}${r.effort ? ` • Effort ${r.effort}/10` : ''}</div>
                    ${shoe ? `<div class="small dim">Shoe: ${esc(shoe.name)}</div>` : ''}
                    ${r.notes ? `<div class="small dim" style="margin-top:2px;">${esc(r.notes)}</div>` : ''}
                  </div>
                  <div class="row" style="gap:4px;">
                    <button class="btn btn-sm" data-share-run="${esc(r.id)}">Card</button>
                    <button class="btn btn-sm" data-edit-run="${esc(r.id)}">Edit</button>
                    <button class="btn btn-sm btn-danger" data-del-run="${esc(r.id)}">Del</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;

    bindPeriodSwitcher(document.getElementById('activityPeriodCard'), renderActivity);
    document.getElementById('btnAddRun').onclick = () => openRunModal();
    document.getElementById('btnAddShoe').onclick = () => openAddShoeModal();
    el.querySelectorAll('[data-qf]').forEach((b) => (b.onclick = () => openQuickFillRun(b.getAttribute('data-qf'))));
    el.querySelectorAll('[data-edit-run]').forEach((b) => (b.onclick = () => openRunModal(b.getAttribute('data-edit-run'))));
    el.querySelectorAll('[data-share-run]').forEach((b) => (b.onclick = () => openShareCardModal(b.getAttribute('data-share-run'))));
    el.querySelectorAll('[data-del-run]').forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute('data-del-run');
        if (confirm('Delete this logged run? Period summaries, PRs, heatmap, and shoe mileage will recalculate.')) {
          state.runs = state.runs.filter((r) => r.id !== id);
          persist(); renderActivity(); showToast('Run deleted.');
        }
      };
    });
    el.querySelectorAll('[data-del-shoe]').forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute('data-del-shoe');
        if (confirm('Remove this shoe? Runs remain saved.')) {
          state.shoes = state.shoes.filter((sh) => sh.id !== id);
          state.runs = state.runs.map((r) => (r.shoeId === id ? { ...r, shoeId: '' } : r));
          persist(); renderActivity(); showToast('Shoe removed.');
        }
      };
    });
  }

  function openAddShoeModal() {
    openModal(`
      <h2 style="margin:0 0 10px;font-size:18px;">Add Running Shoe</h2>
      <form id="shoeForm" class="stack">
        <div class="field">
          <label for="shName">Model / nickname *</label>
          <input id="shName" type="text" placeholder="e.g. Daily Trainer" required />
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="shBrand">Brand (optional)</label>
            <input id="shBrand" type="text" placeholder="e.g. ASICS, Nike, Brooks" />
          </div>
          <div class="field">
            <label for="shMax">Target lifespan (km)</label>
            <input id="shMax" type="number" min="100" max="2000" value="650" />
          </div>
          <div class="field">
            <label for="shInit">Starting km already on shoe</label>
            <input id="shInit" type="number" min="0" step="0.5" value="0" />
          </div>
        </div>
        <div class="row-between">
          <button type="button" class="btn" id="shCancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Save Shoe</button>
        </div>
      </form>
    `);
    document.getElementById('shCancel').onclick = closeModal;
    document.getElementById('shoeForm').onsubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('shName').value.trim();
      if (!name) return showToast('Enter a shoe name.');
      state.shoes.push({
        id: `shoe-${Date.now()}`,
        name,
        brand: document.getElementById('shBrand').value.trim(),
        maxKm: Math.max(100, parseFloat(document.getElementById('shMax').value) || 650),
        initialKm: Math.max(0, parseFloat(document.getElementById('shInit').value) || 0),
        retired: false,
        createdAt: new Date().toISOString()
      });
      persist(); closeModal(); renderActivity(); showToast('Shoe added.');
    };
  }

  function openShareCardModal(runId) {
    const run = state.runs.find((r) => r.id === runId);
    if (!run) return;
    const unit = state.settings.units || 'km';
    const prs = PaceAnalytics.computePersonalRecords(state.runs);
    const pr = prs.find((p) => p.hasRecord && p.sourceRunId === run.id);
    const shoe = state.shoes.find((sh) => sh.id === run.shoeId);

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');

    // Background
    ctx.fillStyle = '#0c0e10';
    ctx.fillRect(0, 0, 1080, 1080);
    const grad = ctx.createRadialGradient(220, 180, 40, 220, 180, 760);
    grad.addColorStop(0, 'rgba(198, 255, 0, 0.16)');
    grad.addColorStop(1, 'rgba(12, 14, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    // Card frame
    ctx.strokeStyle = '#2a3038';
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 56, 968, 968);

    // Brand
    ctx.fillStyle = '#c6ff00';
    ctx.font = '800 40px system-ui, -apple-system, sans-serif';
    ctx.fillText('PACEBASE', 110, 150);
    ctx.fillStyle = '#9aa4b2';
    ctx.font = '600 26px system-ui, -apple-system, sans-serif';
    ctx.fillText('MANUAL ENTRY • VERIFIED USER LOG', 110, 198);

    if (pr) {
      ctx.fillStyle = '#c6ff00';
      ctx.fillRect(110, 240, 310, 56);
      ctx.fillStyle = '#0c0e10';
      ctx.font = '800 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(`★ ${pr.label} PR`, 136, 278);
    }

    // Distance hero
    ctx.fillStyle = '#f3f5f7';
    ctx.font = '800 180px system-ui, -apple-system, sans-serif';
    ctx.fillText(PaceAnalytics.formatDistance(run.distanceKm, unit), 104, 520);

    // Stats row
    ctx.fillStyle = '#9aa4b2';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillText('DURATION', 110, 650);
    ctx.fillText('AVG PACE', 540, 650);

    ctx.fillStyle = '#f3f5f7';
    ctx.font = '800 72px system-ui, -apple-system, sans-serif';
    ctx.fillText(PaceTraining.formatDuration(run.durationSec), 110, 730);
    ctx.fillText(PaceTraining.formatPaceSecPerKm(PaceAnalytics.computePaceSecPerKm(run), unit), 540, 730);

    // Meta footer
    ctx.fillStyle = '#9aa4b2';
    ctx.font = '600 32px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${run.date}  •  ${run.runType}`, 110, 860);
    if (shoe) {
      ctx.fillStyle = '#6e7886';
      ctx.font = '500 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(`Gear: ${shoe.name}`, 110, 910);
    }

    ctx.fillStyle = '#6e7886';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('Your run. Your pace. Your journey.  •  K-Apps Studio', 110, 980);

    const dataUrl = canvas.toDataURL('image/png');
    openModal(`
      <div class="row-between" style="margin-bottom:8px;">
        <h2 style="margin:0;font-size:18px;">Shareable Run Card</h2>
        <button class="btn btn-sm" id="scClose">Close</button>
      </div>
      <img src="${dataUrl}" alt="PACEBASE Run Summary Card" class="share-preview-img" />
      <p class="small dim" style="margin:8px 0;">Long-press image on mobile or tap Download to save &amp; share.</p>
      <a class="btn btn-primary btn-block" href="${dataUrl}" download="pacebase-run-${esc(run.date)}.png">Download PNG Card</a>
    `);
    document.getElementById('scClose').onclick = closeModal;
  }

  function renderTrendSvg(trend, unit) {
    const maxKm = Math.max(5, ...trend.map((t) => t.km));
    const w = 360;
    const h = 108;
    const barW = 36;
    const gap = 20;
    const bars = trend.map((t, i) => {
      const x = 18 + i * (barW + gap);
      const bh = Math.max(3, Math.round((t.km / maxKm) * 64));
      const y = 80 - bh;
      const valLabel = unit === 'mi' ? (t.km * 0.621371).toFixed(1) : t.km.toFixed(1);
      return `
        <rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="6" fill="${t.km > 0 ? '#c6ff00' : '#262c34'}" />
        <text x="${x + barW / 2}" y="${y - 4}" text-anchor="middle" fill="#9aa4b2" font-size="9">${t.km > 0 ? valLabel : ''}</text>
        <text x="${x + barW / 2}" y="98" text-anchor="middle" fill="#6e7886" font-size="9.5">${esc(t.label)}</text>
      `;
    }).join('');
    return `<div class="chart-wrap"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="6-week distance trend">${bars}</svg></div>`;
  }

  function openRunModal(editId = null, prefill = null) {
    const existing = editId ? state.runs.find((r) => r.id === editId) : null;
    const today = PaceAnalytics.getLocalTodayYmd(new Date(), state.profile.timezone);
    const dMin = existing ? Math.floor(existing.durationSec / 60) : (prefill && prefill.durationMin != null ? prefill.durationMin : '');
    const dSec = existing ? existing.durationSec % 60 : (prefill && prefill.durationSec != null ? prefill.durationSec : 0);
    const distVal = existing ? existing.distanceKm : (prefill && prefill.distanceKm != null ? prefill.distanceKm : '');
    const typeVal = existing ? existing.runType : (prefill && prefill.runType ? prefill.runType : 'Easy run');
    const shoeVal = existing ? (existing.shoeId || '') : '';

    openModal(`
      <h2 style="margin:0 0 10px;font-size:18px;">${existing ? 'Edit Manual Run' : 'Log Manual Run'}</h2>
      <form id="runForm" class="stack">
        <div class="form-grid">
          <div class="field">
            <label for="rfDate">Date</label>
            <input id="rfDate" type="date" value="${esc(existing ? existing.date : today)}" required />
          </div>
          <div class="field">
            <label for="rfType">Run type</label>
            <select id="rfType">
              ${['Easy run', 'Long run', 'Tempo / progression', 'Race / time trial', 'Recovery jog', 'Treadmill'].map((t) => `<option value="${t}" ${typeVal === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="rfDist">Distance (km)</label>
            <input id="rfDist" type="number" step="0.01" min="0.1" max="250" value="${distVal}" required />
          </div>
          <div class="field">
            <label for="rfEffort">Effort 1–10 (optional)</label>
            <input id="rfEffort" type="number" min="1" max="10" value="${existing && existing.effort ? existing.effort : ''}" />
          </div>
          <div class="field">
            <label for="rfMin">Minutes</label>
            <input id="rfMin" type="number" min="0" max="2000" value="${dMin}" required />
          </div>
          <div class="field">
            <label for="rfSec">Seconds</label>
            <input id="rfSec" type="number" min="0" max="59" value="${dSec}" required />
          </div>
        </div>
        ${state.shoes.length > 0 ? `
          <div class="field">
            <label for="rfShoe">Shoe / Gear (optional)</label>
            <select id="rfShoe">
              <option value="">None selected</option>
              ${state.shoes.map((sh) => `<option value="${esc(sh.id)}" ${shoeVal === sh.id ? 'selected' : ''}>${esc(sh.name)}</option>`).join('')}
            </select>
          </div>
        ` : ''}
        <div class="field">
          <label for="rfNotes">Notes (optional)</label>
          <textarea id="rfNotes" placeholder="How did it feel?">${esc(existing ? existing.notes : '')}</textarea>
        </div>
        <div class="row-between">
          <button type="button" class="btn" id="rfCancel">Cancel</button>
          <button type="submit" class="btn btn-primary">${existing ? 'Save Changes' : 'Save Run'}</button>
        </div>
      </form>
    `);

    document.getElementById('rfCancel').onclick = closeModal;
    document.getElementById('runForm').onsubmit = (e) => {
      e.preventDefault();
      const distanceKm = parseFloat(document.getElementById('rfDist').value);
      const mins = parseInt(document.getElementById('rfMin').value, 10) || 0;
      const secs = parseInt(document.getElementById('rfSec').value, 10) || 0;
      const durationSec = mins * 60 + secs;
      const effortVal = document.getElementById('rfEffort').value;
      const shoeEl = document.getElementById('rfShoe');
      if (!(distanceKm > 0) || distanceKm > 250) return showToast('Enter a valid distance between 0.1 and 250 km.');
      if (!(durationSec > 0)) return showToast('Enter a valid duration greater than 0 seconds.');

      const record = {
        id: existing ? existing.id : `run-${Date.now()}`,
        source: 'manual',
        date: document.getElementById('rfDate').value || today,
        runType: document.getElementById('rfType').value,
        distanceKm: Math.round(distanceKm * 100) / 100,
        durationSec,
        effort: effortVal ? Math.max(1, Math.min(10, parseInt(effortVal, 10))) : null,
        shoeId: shoeEl ? shoeEl.value : '',
        notes: document.getElementById('rfNotes').value.trim()
      };

      if (existing) {
        state.runs = state.runs.map((r) => (r.id === existing.id ? record : r));
      } else {
        state.runs.unshift(record);
      }
      state.runs.sort((a, b) => (a.date < b.date ? 1 : -1));
      persist();
      closeModal();
      if (currentView === 'home') renderHome(); else renderActivity();
      showToast(existing ? 'Run updated.' : 'Manual run saved.');
    };
  }

  function openFatigueModal() {
    openModal(`
      <h2 style="margin:0 0 6px;font-size:18px;">Recovery &amp; Fatigue Check-in</h2>
      <p class="muted small" style="margin:0 0 10px;">Saved locally. Only shared with Coach Cairo if enabled in Settings.</p>
      <form id="fatForm" class="stack">
        <div class="field">
          <label for="fatLevel">How fatigued do you feel today?</label>
          <select id="fatLevel">
            <option value="1">1 — Fresh &amp; rested</option>
            <option value="2">2 — Good</option>
            <option value="3" selected>3 — Moderate</option>
            <option value="4">4 — Tired / heavy legs</option>
            <option value="5">5 — Very fatigued / need rest</option>
          </select>
        </div>
        <div class="field">
          <label for="fatNotes">Notes (optional)</label>
          <input id="fatNotes" type="text" placeholder="e.g. poor sleep or late workout last night" />
        </div>
        <div class="row-between">
          <button type="button" class="btn" id="fatCancel">Cancel</button>
          <button type="submit" class="btn btn-primary">Save</button>
        </div>
      </form>
    `);
    document.getElementById('fatCancel').onclick = closeModal;
    document.getElementById('fatForm').onsubmit = (e) => {
      e.preventDefault();
      state.fatigueCheckins.unshift({
        id: `fat-${Date.now()}`,
        date: PaceAnalytics.getLocalTodayYmd(new Date(), state.profile.timezone),
        level: parseInt(document.getElementById('fatLevel').value, 10),
        notes: document.getElementById('fatNotes').value.trim()
      });
      persist(); closeModal(); showToast('Fatigue check-in saved.');
    };
  }

  // ---------------- QUICK COACH + COACH CAIRO ----------------
  function getCurrentPageContext() {
    const ex = activeExerciseId && document.getElementById('modalBackdrop').classList.contains('active')
      ? PaceExercises.getById(activeExerciseId)
      : null;
    return {
      currentView,
      viewLabel: VIEW_TITLES[currentView] || currentView,
      selectedPeriod: (currentView === 'home' || currentView === 'activity') ? selectedPeriod : null,
      activeExerciseName: ex ? ex.name : null
    };
  }

  function buildLiveCoachContext() {
    const now = new Date();
    const tz = state.profile.timezone;
    const summary = PaceAnalytics.computeSummary(state.runs, now, tz);
    const periods = PaceAnalytics.computePeriodSummaries(state.runs, now, tz);
    const prs = PaceAnalytics.computePersonalRecords(state.runs);
    return PaceCoach.buildAuthorisedContext(state, summary, prs, periods, getCurrentPageContext());
  }

  function getQuickCoachSuggestions() {
    if (currentView === 'home' || currentView === 'activity') {
      return [
        `How is my running volume this ${selectedPeriod}?`,
        'Am I pacing consistently across my runs?',
        'Should I run easy or rest next?'
      ];
    }
    if (currentView === 'training') {
      return [
        'Explain my next suggested session',
        'How should I adjust this week if legs feel heavy?'
      ];
    }
    if (currentView === 'races') {
      return [
        'Help me pick a realistic target race distance',
        'How many weeks do I need to build safely?'
      ];
    }
    return ['How is my training balance looking?', 'Give me a simple recovery check-in tip'];
  }

  function updateQuickCoachFabVisibility() {
    const fab = document.getElementById('quickCoachFab');
    if (!fab) return;
    const onbActive = document.getElementById('onboardingOverlay').classList.contains('active');
    const hide = onbActive || currentView === 'coach' || quickCoachOpen || !state.onboarded;
    fab.classList.toggle('hidden', hide);
  }

  async function submitCoachMessage(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    const ctx = buildLiveCoachContext();
    state.coachHistory.push({ role: 'user', text: clean, ts: new Date().toISOString() });
    persist();
    if (currentView === 'coach') renderCoach();
    if (quickCoachOpen) renderQuickCoach();
    const res = await PaceCoach.sendMessage(state.settings.backendUrl, clean, ctx, state.coachHistory);
    if (res.ok) {
      state.coachHistory.push({ role: 'coach', text: res.reply, ts: new Date().toISOString() });
      if (res.proposedPlanChange) state.pendingPlanProposal = res.proposedPlanChange;
    } else {
      state.coachHistory.push({ role: 'system', text: `${res.code}: ${res.message}`, ts: new Date().toISOString() });
    }
    persist();
    if (currentView === 'coach') renderCoach();
    if (quickCoachOpen) renderQuickCoach();
  }

  function openQuickCoach() {
    if (currentView === 'coach') return;
    quickCoachOpen = true;
    document.getElementById('quickCoachOverlay').classList.add('active');
    updateQuickCoachFabVisibility();
    renderQuickCoach();
    const inp = document.getElementById('qcInput');
    if (inp) inp.focus();
  }

  function closeQuickCoach() {
    quickCoachOpen = false;
    const ov = document.getElementById('quickCoachOverlay');
    if (ov) ov.classList.remove('active');
    updateQuickCoachFabVisibility();
  }

  function renderQuickCoach() {
    const drawer = document.getElementById('quickCoachDrawer');
    if (!drawer) return;
    const ctx = buildLiveCoachContext();
    const hasBackend = Boolean((state.settings.backendUrl || '').trim());
    const pc = ctx.pageContext || { viewLabel: 'Home' };
    const contextLabel = pc.viewLabel + (pc.selectedPeriod ? ` • ${pc.selectedPeriod}` : '') + (pc.activeExerciseName ? ` • ${pc.activeExerciseName}` : '');
    const suggestions = getQuickCoachSuggestions();

    drawer.innerHTML = `
      <div class="qc-head">
        <div>
          <p class="card-label" style="margin:0;">Quick Coach • K-Intelligence</p>
          <h2 id="qcTitle" style="margin:2px 0 0;font-size:17px;">Coach Cairo</h2>
        </div>
        <div class="row" style="gap:6px;">
          <button type="button" class="btn btn-sm" id="qcExpand">Full View</button>
          <button type="button" class="btn btn-sm" id="qcClose" aria-label="Close Quick Coach">Close</button>
        </div>
      </div>
      <div class="row-between" style="gap:6px;flex-wrap:wrap;">
        <span class="badge info">Viewing: ${esc(contextLabel)}</span>
        <span class="badge ${hasBackend ? 'ok' : 'warn'}">${hasBackend ? 'API Ready' : 'Local Mode'}</span>
      </div>
      <div class="small dim">${ctx.runHistoryAccess === 'disabled_by_user'
        ? 'Privacy active: Run history &amp; Week/Month/Year totals are NOT shared.'
        : 'Authorised context includes your active screen &amp; Week/Month/Year totals.'}</div>
      <div class="qc-chips">
        ${suggestions.map((q) => `<button type="button" class="chip" data-qc-prompt="${esc(q)}">${esc(q)}</button>`).join('')}
      </div>
      <div class="chat-log qc-chat" id="qcChatLog">
        ${state.coachHistory.length === 0
          ? `<div class="bubble system">Ask Coach Cairo without leaving ${esc(pc.viewLabel)}. ${hasBackend ? '' : '(Live AI requires connecting pacebase-api in Settings.)'}</div>`
          : state.coachHistory.slice(-10).map((m) => `<div class="bubble ${esc(m.role)}">${esc(m.text)}</div>`).join('')}
      </div>
      <form id="qcForm" class="row" style="flex-wrap:nowrap;gap:6px;">
        <input id="qcInput" type="text" placeholder="Ask about this page or your training..." autocomplete="off" />
        <button type="submit" class="btn btn-primary" style="flex-shrink:0;">Send</button>
      </form>
    `;

    const log = document.getElementById('qcChatLog');
    if (log) log.scrollTop = log.scrollHeight;
    document.getElementById('qcClose').onclick = closeQuickCoach;
    document.getElementById('qcExpand').onclick = () => { closeQuickCoach(); navigate('coach'); };
    drawer.querySelectorAll('[data-qc-prompt]').forEach((b) => {
      b.onclick = () => submitCoachMessage(b.getAttribute('data-qc-prompt'));
    });
    document.getElementById('qcForm').onsubmit = (e) => {
      e.preventDefault();
      const input = document.getElementById('qcInput');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      submitCoachMessage(text);
    };
  }

  function renderCoach() {
    const el = document.getElementById('view-coach');
    const ctx = buildLiveCoachContext();
    const hasBackend = Boolean((state.settings.backendUrl || '').trim());

    el.innerHTML = `
      <div class="card card-compact" style="margin-bottom:10px;">
        <div class="row-between">
          <div>
            <p class="card-label">Powered by K-Intelligence</p>
            <h2 class="card-title">Coach Cairo</h2>
          </div>
          <span class="badge ${hasBackend ? 'ok' : 'warn'}">${hasBackend ? 'Backend Set' : 'Not Connected'}</span>
        </div>
        <div class="small muted" style="margin-top:4px;">Authorised fields: <strong>${ctx.sharedFields.length ? esc(ctx.sharedFields.join(', ')) : 'none'}</strong></div>
        <div class="small dim" style="margin-top:3px;">${ctx.runHistoryAccess === 'disabled_by_user'
          ? 'Privacy active: Run history &amp; Week/Month/Year totals are NOT shared with Coach Cairo.'
          : 'Includes compact Week / Month / Year totals (manual logs only).'}</div>
        <div class="notice small" style="margin-top:8px;">
          Not a medical professional. Severe swelling, deformity, inability to bear weight, a locked knee, or a hot/red knee with fever require urgent medical assessment.
        </div>
      </div>

      <div class="card card-compact">
        <div class="chat-log" id="chatLog">
          ${state.coachHistory.length === 0 ? `<div class="bubble system">Ask about your plan, recent runs, pacing, or recovery. ${hasBackend ? '' : '(Live AI requires connecting pacebase-api in Settings.)'}</div>` : state.coachHistory.map((m) => `<div class="bubble ${esc(m.role)}">${esc(m.text)}</div>`).join('')}
        </div>
        <form id="coachForm" class="row" style="margin-top:10px;flex-wrap:nowrap;">
          <input id="coachInput" type="text" placeholder="Ask Coach Cairo..." autocomplete="off" />
          <button type="submit" class="btn btn-primary" style="flex-shrink:0;">Send</button>
        </form>
      </div>
    `;

    const log = document.getElementById('chatLog');
    log.scrollTop = log.scrollHeight;
    document.getElementById('coachForm').onsubmit = (e) => {
      e.preventDefault();
      const input = document.getElementById('coachInput');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      submitCoachMessage(text);
    };
  }

  // ---------------- SETTINGS ----------------
  function renderSettings() {
    const el = document.getElementById('view-settings');
    const s = state.settings;
    const perms = s.aiContextPermissions;

    el.innerHTML = `
      <div class="stack">
        <div class="card card-compact">
          <p class="card-label">Profile &amp; Display</p>
          <div class="form-grid">
            <div class="field">
              <label for="stName">Name</label>
              <input id="stName" type="text" value="${esc(state.profile.name)}" />
            </div>
            <div class="field">
              <label for="stUnits">Units</label>
              <select id="stUnits">
                <option value="km" ${s.units === 'km' ? 'selected' : ''}>Kilometres (km)</option>
                <option value="mi" ${s.units === 'mi' ? 'selected' : ''}>Miles (mi)</option>
              </select>
            </div>
            <div class="field">
              <label for="stTz">Timezone</label>
              <input id="stTz" type="text" value="${esc(state.profile.timezone)}" />
            </div>
            <div class="field">
              <label for="stAccent">Accent Colour</label>
              <input id="stAccent" type="text" value="${esc(s.accentColor)}" placeholder="#c6ff00" />
            </div>
          </div>
          <div class="toggle-row" style="margin-top:6px;">
            <span class="small">Age-appropriate conservative mode (under 18)</span>
            <input type="checkbox" id="stMinor" ${state.profile.isMinor ? 'checked' : ''} />
          </div>
          <button class="btn btn-primary btn-sm" style="margin-top:8px;" id="stSaveProfile">Save Profile</button>
        </div>

        <div class="card card-compact">
          <p class="card-label">Backend Connection (pacebase-api)</p>
          <div class="field">
            <label for="stBackend">Cloudflare Worker URL (never paste API keys here)</label>
            <input id="stBackend" type="url" value="${esc(s.backendUrl)}" placeholder="https://pacebase-api.your-subdomain.workers.dev" />
          </div>
          <button class="btn btn-sm btn-primary" style="margin-top:8px;" id="stSaveBackend">Save URL</button>
        </div>

        <div class="card card-compact">
          <p class="card-label">Coach Cairo Privacy &amp; Context</p>
          <div class="toggle-row"><span class="small">Share name</span><input type="checkbox" data-perm="shareName" ${perms.shareName ? 'checked' : ''} /></div>
          <div class="toggle-row"><span class="small">Share goal &amp; active plan</span><input type="checkbox" data-perm="shareGoalAndPlan" ${perms.shareGoalAndPlan ? 'checked' : ''} /></div>
          <div class="toggle-row"><span class="small">Share manual runs &amp; Week/Month/Year summaries</span><input type="checkbox" data-perm="shareRecentRuns" ${perms.shareRecentRuns ? 'checked' : ''} /></div>
          <div class="toggle-row"><span class="small">Share personal records</span><input type="checkbox" data-perm="sharePersonalRecords" ${perms.sharePersonalRecords ? 'checked' : ''} /></div>
          <div class="toggle-row"><span class="small">Share fatigue check-ins</span><input type="checkbox" data-perm="shareFatigue" ${perms.shareFatigue ? 'checked' : ''} /></div>
          <div class="toggle-row"><span class="small">Share physical limitations</span><input type="checkbox" data-perm="shareLimitations" ${perms.shareLimitations ? 'checked' : ''} /></div>
        </div>

        <div class="card card-compact">
          <p class="card-label">Local Backup &amp; Restore</p>
          <div class="row" style="margin-top:6px;">
            <button class="btn btn-sm btn-primary" id="btnExport">Export JSON</button>
            <label class="btn btn-sm" style="cursor:pointer;">
              Import Backup
              <input type="file" id="importFile" accept="application/json,.json" hidden />
            </label>
            <button class="btn btn-sm btn-danger" id="btnResetAll">Reset</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('stSaveProfile').onclick = () => {
      const name = document.getElementById('stName').value.trim();
      if (!name) return showToast('Name cannot be empty.');
      state.profile.name = name;
      state.profile.timezone = document.getElementById('stTz').value.trim() || state.profile.timezone;
      state.profile.isMinor = document.getElementById('stMinor').checked;
      state.settings.units = document.getElementById('stUnits').value;
      const acc = document.getElementById('stAccent').value.trim();
      if (/^#[0-9a-f]{6}$/i.test(acc)) { state.settings.accentColor = acc; applyAccent(acc); }
      persist(); showToast('Profile saved.');
    };

    document.getElementById('stSaveBackend').onclick = () => {
      const raw = document.getElementById('stBackend').value.trim();
      if (raw && !/^https:\/\//i.test(raw) && !/^http:\/\/localhost/i.test(raw)) return showToast('Use an https:// URL for your Cloudflare Worker.');
      state.settings.backendUrl = raw; persist(); renderSettings(); showToast(raw ? 'Worker URL saved.' : 'Switched to Local Mode.');
    };

    el.querySelectorAll('[data-perm]').forEach((cb) => {
      cb.onchange = () => { state.settings.aiContextPermissions[cb.getAttribute('data-perm')] = cb.checked; persist(); };
    });

    document.getElementById('btnExport').onclick = () => {
      const blob = new Blob([PaceStorage.exportBackup(state)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pacebase-backup-${PaceAnalytics.getLocalTodayYmd(new Date(), state.profile.timezone)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup exported.');
    };

    document.getElementById('importFile').onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = PaceStorage.validateAndParseBackup(reader.result);
        if (!res.ok) return showToast(res.error);
        if (!confirm('Replace current local data with this backup?')) return;
        state = res.state; applyAccent(state.settings.accentColor); persist(); renderSettings();
        showToast(res.droppedRuns ? `Restored (${res.droppedRuns} invalid runs skipped).` : 'Backup restored.');
      };
      reader.readAsText(file);
    };

    document.getElementById('btnResetAll').onclick = () => {
      if (!confirm('Delete all local PACEBASE data on this device?')) return;
      state = PaceStorage.resetAll(); onbStep = 1; updateStatusPills(); showOnboarding(); showToast('All local data cleared.');
    };
  }

  function init() {
    applyAccent(state.settings.accentColor);
    updateStatusPills();
    document.querySelectorAll('[data-nav]').forEach((btn) => { btn.onclick = () => navigate(btn.getAttribute('data-nav')); });
    document.getElementById('modalBackdrop').onclick = (e) => { if (e.target.id === 'modalBackdrop') closeModal(); };
    document.getElementById('quickCoachFab').onclick = openQuickCoach;
    document.getElementById('quickCoachOverlay').onclick = (e) => { if (e.target.id === 'quickCoachOverlay') closeQuickCoach(); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && quickCoachOpen) closeQuickCoach(); });
    window.addEventListener('online', updateStatusPills);
    window.addEventListener('offline', updateStatusPills);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    if (!state.onboarded || !state.profile.name) showOnboarding(); else { renderHome(); updateQuickCoachFabVisibility(); }
  }

  init();
})();
