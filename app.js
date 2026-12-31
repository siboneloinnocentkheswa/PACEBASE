/* PACEBASE V1 — Main Application Controller
 * K-Apps Studio | Coach Cairo powered by K-Intelligence
 */
(function () {
  let state = PaceStorage.load();
  let currentView = 'home';
  let onbStep = 1;
  let lastRaceResult = null;
  let lastRaceQuery = '';
  let lastRaceFilters = { location: '', country: 'ZA', distance: 'all', dateFrom: '', dateTo: '' };
  let exerciseCategoryFilter = 'all';

  // Exercise player state
  let activeExerciseId = null;
  let playerPlaying = true;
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

    backendPill.textContent = hasBackend ? 'API Configured' : 'Local Mode';
    backendPill.className = 'status-pill ' + (hasBackend ? 'connected' : '');

    const online = navigator.onLine !== false;
    netPill.textContent = online ? 'Online' : 'Offline';
    netPill.className = 'status-pill ' + (online ? '' : 'offline');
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
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openModal(html) {
    document.getElementById('modalContent').innerHTML = html;
    document.getElementById('modalBackdrop').classList.add('active');
  }

  function closeModal() {
    stopRestTimer();
    document.getElementById('modalBackdrop').classList.remove('active');
    document.getElementById('modalContent').innerHTML = '';
  }

  function stopRestTimer() {
    if (restInterval) {
      clearInterval(restInterval);
      restInterval = null;
    }
  }

  function renderCurrentView() {
    if (currentView === 'home') renderHome();
    if (currentView === 'training') renderTraining();
    if (currentView === 'races') renderRaces();
    if (currentView === 'activity') renderActivity();
    if (currentView === 'coach') renderCoach();
    if (currentView === 'settings') renderSettings();
  }

  // ---------------- ONBOARDING ----------------
  function showOnboarding() {
    document.getElementById('onboardingOverlay').classList.add('active');
    renderOnboarding();
  }

  function hideOnboarding() {
    document.getElementById('onboardingOverlay').classList.remove('active');
  }

  function renderOnboarding() {
    const body = document.getElementById('onboardingBody');
    const p = state.profile;
    if (onbStep === 1) {
      body.innerHTML = `
        <h2 id="onbTitle" style="margin:0 0 8px;font-size:21px;">Welcome to PACEBASE</h2>
        <p class="muted small" style="margin:0 0 18px;">A coach, not a commander. Only your name is required to get started — everything else is optional and can be added later.</p>
        <div class="stack">
          <div class="field">
            <label for="onbName">Your name *</label>
            <input id="onbName" type="text" placeholder="e.g. John" value="${esc(p.name)}" autocomplete="given-name" />
          </div>
          <div class="field">
            <label>Local timezone (detected automatically)</label>
            <div class="notice small">${esc(p.timezone)} — greetings adapt to your local time of day.</div>
          </div>
          <button class="btn btn-primary btn-block" id="onbNext1">Continue</button>
          <button class="btn btn-block" id="onbQuickStart">Skip optional questions & start</button>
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
        <h2 id="onbTitle" style="margin:0 0 6px;font-size:20px;">Optional preferences</h2>
        <p class="muted small" style="margin:0 0 14px;">Skip anything you're unsure about — you can adjust every setting anytime.</p>
        <div class="stack">
          <div class="field">
            <label for="onbExp">Running experience</label>
            <select id="onbExp">
              <option value="" ${!p.experience ? 'selected' : ''}>Skip for now</option>
              <option value="beginner" ${p.experience === 'beginner' ? 'selected' : ''}>Beginner (new to running)</option>
              <option value="casual" ${p.experience === 'casual' ? 'selected' : ''}>Casual (run occasionally)</option>
              <option value="regular" ${p.experience === 'regular' ? 'selected' : ''}>Regular (consistent weekly runs)</option>
              <option value="experienced" ${p.experience === 'experienced' ? 'selected' : ''}>Experienced / competitive</option>
            </select>
          </div>
          <div class="field">
            <label for="onbMode">Training focus</label>
            <select id="onbMode">
              <option value="running_only" ${p.planMode === 'running_only' ? 'selected' : ''}>Running only</option>
              <option value="running_plus_strength" ${p.planMode === 'running_plus_strength' ? 'selected' : ''}>Running + optional strength & mobility</option>
              <option value="exercise_only" ${p.planMode === 'exercise_only' ? 'selected' : ''}>Exercise & mobility only</option>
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
            <div class="chip-group" id="onbDays">
              ${days.map((d) => `<button type="button" class="chip ${p.availableDays.includes(d) ? 'active' : ''}" data-day="${d}">${d}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label>Preferred training times</label>
            <div class="chip-group" id="onbTimes">
              ${times.map((t) => `<button type="button" class="chip ${p.preferredTimes.includes(t.k) ? 'active' : ''}" data-time="${t.k}">${t.l}</button>`).join('')}
            </div>
          </div>
          <div class="row-between" style="margin-top:6px;">
            <button class="btn" id="onbBack">Back</button>
            <button class="btn btn-primary" id="onbFinish">Create my dashboard</button>
          </div>
        </div>
      `;
      body.querySelectorAll('[data-day]').forEach((btn) => {
        btn.onclick = () => {
          btn.classList.toggle('active');
          const active = [...body.querySelectorAll('[data-day].active')].map((b) => b.getAttribute('data-day'));
          state.profile.availableDays = active;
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
    const summary = PaceAnalytics.computeSummary(state.runs);
    const prs = PaceAnalytics.computePersonalRecords(state.runs);
    const greeting = PaceTraining.buildGreeting(state.profile.name, state.profile.timezone, new Date().getDate());
    const plan = state.plan;
    const nextSession = plan && plan.status === 'active'
      ? plan.sessions.find((s) => !s.completed && s.type !== 'rest')
      : null;

    const targetKm = plan ? plan.weeklyTargetKm : 0;
    const pct = targetKm > 0 ? Math.min(100, Math.round((summary.weeklyKm / targetKm) * 100)) : 0;
    const prCount = prs.filter((p) => p.hasRecord).length;
    const latestRun = state.runs[0] || null;
    const hasBackend = Boolean((state.settings.backendUrl || '').trim());

    el.innerHTML = `
      <div class="card card-accent" style="margin-bottom:12px;">
        <p class="card-label">${esc(greeting.period)} check-in • ${esc(state.profile.timezone)}</p>
        <h2 class="hero-greeting">${esc(greeting.text)}</h2>
        <div class="row" style="margin-top:10px;">
          <span class="badge accent">Goal: ${esc(state.profile.goalDistance)} (${esc(PaceTraining.formatGoalLabel(state.profile.goalTarget, state.profile.customGoalMinutes))})</span>
          <span class="badge">${esc(state.profile.planMode.replace(/_/g, ' '))}</span>
          ${plan ? `<span class="badge ${plan.status === 'active' ? 'ok' : 'warn'}">Plan ${esc(plan.status)}</span>` : ''}
        </div>
      </div>

      ${plan && plan.recoveryFlags && plan.recoveryFlags.length > 0 ? `
        <div class="notice warn" style="margin-bottom:12px;">
          <strong>Recovery awareness:</strong> ${esc(plan.recoveryFlags[0].reason)}
        </div>
      ` : ''}

      <div class="grid grid-3" style="margin-bottom:12px;">
        <div class="card">
          <p class="card-label">Weekly Distance</p>
          <div class="kpi">${esc(PaceAnalytics.formatDistance(summary.weeklyKm, unit))}</div>
          <div class="kpi-sub">${targetKm > 0 ? `of ${esc(PaceAnalytics.formatDistance(targetKm, unit))} planned (${pct}%)` : 'No distance target set'}</div>
          ${targetKm > 0 ? `<div class="progress" style="margin-top:10px;"><span style="width:${pct}%"></span></div>` : ''}
        </div>

        <div class="card">
          <p class="card-label">Next Suggested Session</p>
          ${nextSession ? `
            <div style="font-size:16px;font-weight:700;">${esc(nextSession.title)}</div>
            <div class="kpi-sub">${esc(nextSession.day)} • ${nextSession.distanceKm > 0 ? esc(PaceAnalytics.formatDistance(nextSession.distanceKm, unit)) : `${nextSession.durationMin} min`} • ${esc(nextSession.timeSlot)}</div>
            <button class="btn btn-sm btn-primary" style="margin-top:10px;" id="homeGoPlan">Open Plan</button>
          ` : `
            <div class="kpi-sub">${plan && plan.status === 'paused' ? 'Your plan is paused. Resume anytime.' : 'No pending active session this week.'}</div>
            <button class="btn btn-sm" style="margin-top:10px;" id="homeGoPlan">Manage Plan</button>
          `}
        </div>

        <div class="card">
          <p class="card-label">Personal Records & Runs</p>
          <div class="kpi">${summary.runCount} <span style="font-size:14px;font-weight:600;color:var(--text-muted);">runs</span></div>
          <div class="kpi-sub">${prCount} PR${prCount === 1 ? '' : 's'} from manual logs • Avg ${esc(PaceTraining.formatPaceSecPerKm(summary.avgPaceSecPerKm, unit))}</div>
          <button class="btn btn-sm" style="margin-top:10px;" id="homeLogRun">+ Log a run</button>
        </div>
      </div>

      <div class="grid grid-2">
        <div class="card">
          <div class="card-head">
            <div>
              <p class="card-label">Recent Activity</p>
              <h3 class="card-title">Latest Manual Run</h3>
            </div>
            <button class="btn btn-sm" id="homeAllRuns">View all</button>
          </div>
          ${latestRun ? `
            <div class="list-item">
              <div>
                <strong>${esc(PaceAnalytics.formatDistance(latestRun.distanceKm, unit))}</strong>
                <div class="small muted">${esc(latestRun.date)} • ${esc(latestRun.runType)} • Manual entry</div>
                ${latestRun.notes ? `<div class="small dim" style="margin-top:4px;">${esc(latestRun.notes)}</div>` : ''}
              </div>
              <div style="text-align:right;" class="tabular">
                <strong>${esc(PaceTraining.formatDuration(latestRun.durationSec))}</strong>
                <div class="small muted">${esc(PaceTraining.formatPaceSecPerKm(PaceAnalytics.computePaceSecPerKm(latestRun), unit))}</div>
              </div>
            </div>
          ` : `
            <p class="muted small" style="margin:0;">No runs logged yet. PACEBASE V1 uses manual run logging (no GPS required).</p>
          `}
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <p class="card-label">Coach Cairo • K-Intelligence</p>
              <h3 class="card-title">Running Companion</h3>
            </div>
            <span class="badge ${hasBackend ? 'ok' : 'warn'}">${hasBackend ? 'Ready' : 'Offline/Local'}</span>
          </div>
          <p class="muted small" style="margin:0 0 12px;">
            ${hasBackend
              ? 'Ask Coach Cairo why a session is scheduled, review trends, or discuss recovery using only your authorised context.'
              : 'Connect your pacebase-api Worker in Settings to enable live AI replies. Your local plan, analytics, and exercise library work right now.'}
          </p>
          <div class="row">
            <button class="btn btn-sm btn-primary" id="homeOpenCoach">Open Coach Cairo</button>
            <button class="btn btn-sm" id="homeFatigueBtn">Log Fatigue Check-in</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('homeGoPlan').onclick = () => navigate('training');
    document.getElementById('homeLogRun').onclick = () => openRunModal();
    document.getElementById('homeAllRuns').onclick = () => navigate('activity');
    document.getElementById('homeOpenCoach').onclick = () => navigate('coach');
    document.getElementById('homeFatigueBtn').onclick = () => openFatigueModal();
  }

  // ---------------- TRAINING ----------------
  function renderTraining() {
    const el = document.getElementById('view-training');
    const unit = state.settings.units || 'km';
    const plan = state.plan;
    const exercises = PaceExercises.listByCategory(exerciseCategoryFilter);

    el.innerHTML = `
      ${state.pendingPlanProposal ? `
        <div class="notice info" style="margin-bottom:12px;">
          <strong>Proposed Plan Adjustment (Approval Required):</strong><br />
          ${esc(state.pendingPlanProposal.summary)}
          <div class="row" style="margin-top:10px;">
            <button class="btn btn-sm btn-primary" id="approveProposal">Approve & Apply</button>
            <button class="btn btn-sm" id="rejectProposal">Keep Current Plan</button>
          </div>
        </div>
      ` : ''}

      <div class="card" style="margin-bottom:12px;">
        <div class="card-head">
          <div>
            <p class="card-label">Deterministic Training Engine</p>
            <h2 class="card-title">${plan ? `${esc(plan.goalDistance)} Plan — Week ${plan.weekNumber}` : 'No Active Plan'}</h2>
            <div class="small muted">${plan ? `${esc(plan.durationLabel)} • ${esc(plan.planMode.replace(/_/g, ' '))} • ${esc(PaceAnalytics.formatDistance(plan.weeklyTargetKm, unit))}/wk` : 'Create a flexible schedule tailored to your preferences.'}</div>
          </div>
          ${plan ? `<span class="badge ${plan.status === 'active' ? 'ok' : 'warn'}">${esc(plan.status)}</span>` : ''}
        </div>

        <div class="row" style="margin-bottom:12px;">
          <button class="btn btn-sm btn-primary" id="btnModifyPlan">Adjust Plan / Preferences</button>
          ${plan && plan.status === 'active' ? `<button class="btn btn-sm" id="btnPausePlan">Pause</button>` : ''}
          ${plan && plan.status === 'paused' ? `<button class="btn btn-sm btn-primary" id="btnResumePlan">Resume</button>` : ''}
          ${plan ? `<button class="btn btn-sm" id="btnRestartPlan">Restart</button>` : ''}
          ${plan && plan.status !== 'stopped' ? `<button class="btn btn-sm btn-danger" id="btnStopPlan">Stop Plan</button>` : ''}
        </div>

        ${plan && plan.missingInputs && plan.missingInputs.length > 0 ? `
          <div class="notice info" style="margin-bottom:10px;">
            <strong>More detail helps personalise safely:</strong> Add your ${esc(plan.missingInputs.join(', '))} in <em>Adjust Plan</em> whenever you're ready.
          </div>
        ` : ''}

        ${plan && plan.readinessWarnings && plan.readinessWarnings.length > 0 ? `
          <div class="notice warn" style="margin-bottom:10px;">
            ${plan.readinessWarnings.map((w) => `<div>• ${esc(w)}</div>`).join('')}
          </div>
        ` : ''}

        ${plan && plan.recoveryFlags && plan.recoveryFlags.length > 0 ? `
          <div class="notice warn" style="margin-bottom:10px;">
            <strong>Back-to-back recovery notes:</strong>
            ${plan.recoveryFlags.map((f) => `<div>• ${esc(f.reason)}</div>`).join('')}
          </div>
        ` : ''}

        ${plan ? `
          <div class="stack">
            ${plan.sessions.map((s) => `
              <div class="list-item ${s.completed ? 'completed' : ''} ${s.type === 'rest' ? 'rest' : ''}">
                <div style="min-width:0;">
                  <div class="row" style="gap:6px;">
                    <span class="badge ${s.type === 'rest' ? '' : s.intensity === 'hard' ? 'warn' : 'accent'}">${esc(s.day)}</span>
                    <strong>${esc(s.title)}</strong>
                  </div>
                  <div class="small muted" style="margin-top:4px;">
                    ${s.distanceKm > 0 ? `${esc(PaceAnalytics.formatDistance(s.distanceKm, unit))} • ` : ''}
                    ${s.durationMin ? `~${s.durationMin} min • ` : ''}
                    ${esc(s.timeSlot)} • ${esc(s.intensity)}
                  </div>
                  <div class="small dim" style="margin-top:4px;">${esc(s.explanation)}</div>
                </div>
                ${s.type !== 'rest' ? `
                  <button class="btn btn-sm ${s.completed ? '' : 'btn-primary'}" data-toggle-session="${esc(s.id)}">
                    ${s.completed ? 'Done ✓' : 'Complete'}
                  </button>
                ` : ''}
              </div>
            `).join('')}
          </div>
          <p class="small dim" style="margin:12px 0 0;">${esc(plan.engineNote)}</p>
        ` : ''}
      </div>

      <h3 class="section-title">Optional Strength & Mobility Library</h3>
      <div class="notice small" style="margin-bottom:10px;">
        Optional for runners. Visual schematics below are <strong>clearly labelled placeholders</strong> awaiting licensed, professionally reviewed human-figure animations. Animations loop at your own pace with no forced countdown.
      </div>
      <div class="chip-group" style="margin-bottom:12px;">
        <button class="chip ${exerciseCategoryFilter === 'all' ? 'active' : ''}" data-ex-cat="all">All</button>
        <button class="chip ${exerciseCategoryFilter === 'strength' ? 'active' : ''}" data-ex-cat="strength">Strength</button>
        <button class="chip ${exerciseCategoryFilter === 'mobility' ? 'active' : ''}" data-ex-cat="mobility">Mobility</button>
      </div>
      <div class="grid grid-2">
        ${exercises.map((ex) => {
          const doneCount = state.exerciseCompletions.filter((c) => c.exerciseId === ex.id).length;
          return `
            <div class="card">
              <div class="row-between">
                <strong>${esc(ex.name)}</strong>
                <span class="badge">${esc(ex.difficulty)}</span>
              </div>
              <div class="small muted" style="margin:6px 0;">Muscles: ${esc(ex.primaryMuscles.join(', '))}</div>
              <div class="small dim">${ex.suggestedSets} sets • ${esc(ex.suggestedReps)} • Suggested rest ${ex.suggestedRestSec}s</div>
              <div class="row-between" style="margin-top:12px;">
                <span class="small dim">${doneCount} completed</span>
                <button class="btn btn-sm btn-primary" data-open-ex="${esc(ex.id)}">Open Demo Player</button>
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
    if (rsBtn) rsBtn.onclick = () => {
      state.plan = PaceTraining.generatePlan(state.profile);
      persist();
      renderTraining();
      showToast('Plan restarted at Week 1.');
    };
    const stBtn = document.getElementById('btnStopPlan');
    if (stBtn) stBtn.onclick = () => {
      if (confirm('Stop your current plan? Your logged runs will remain safe.')) {
        state.plan.status = 'stopped';
        persist();
        renderTraining();
        showToast('Plan stopped.');
      }
    };

    el.querySelectorAll('[data-toggle-session]').forEach((btn) => {
      btn.onclick = () => {
        const sid = btn.getAttribute('data-toggle-session');
        const sess = state.plan.sessions.find((s) => s.id === sid);
        if (sess) {
          sess.completed = !sess.completed;
          persist();
          renderTraining();
        }
      };
    });

    el.querySelectorAll('[data-ex-cat]').forEach((btn) => {
      btn.onclick = () => {
        exerciseCategoryFilter = btn.getAttribute('data-ex-cat');
        renderTraining();
      };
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
      <h2 style="margin:0 0 12px;">Adjust Training Plan</h2>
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
              <option value="exercise_only" ${p.planMode === 'exercise_only' ? 'selected' : ''}>Exercise & mobility only</option>
            </select>
          </div>
          <div class="field">
            <label for="peDist">Goal Distance</label>
            <select id="peDist">
              ${Object.keys(PaceTraining.DISTANCES).map((d) => `<option value="${d}" ${p.goalDistance === d ? 'selected' : ''}>${PaceTraining.DISTANCES[d].label}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="peGoal">Goal Target</label>
            <input id="peGoal" type="text" value="${esc(p.goalTarget)}" placeholder="complete, sub-60, sub-50, custom" />
          </div>
          <div class="field">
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
          <div class="chip-group" id="peDays">
            ${days.map((d) => `<button type="button" class="chip ${p.availableDays.includes(d) ? 'active' : ''}" data-pe-day="${d}">${d}</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <label>Preferred times</label>
          <div class="chip-group" id="peTimes">
            ${times.map((t) => `<button type="button" class="chip ${p.preferredTimes.includes(t) ? 'active' : ''}" data-pe-time="${t}">${t}</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <label for="peLimit">Physical limitations (optional, voluntary)</label>
          <input id="peLimit" type="text" value="${esc(p.limitations)}" placeholder="e.g. sensitive left knee" />
        </div>
        <div class="row-between" style="margin-top:6px;">
          <button class="btn" id="peCancel">Cancel</button>
          <button class="btn btn-primary" id="pePropose">Preview Proposed Plan</button>
        </div>
      </div>
    `);

    const m = document.getElementById('modalContent');
    m.querySelectorAll('[data-pe-day]').forEach((b) => (b.onclick = () => b.classList.toggle('active')));
    m.querySelectorAll('[data-pe-time]').forEach((b) => (b.onclick = () => b.classList.toggle('active')));
    document.getElementById('peCancel').onclick = closeModal;
    document.getElementById('pePropose').onclick = () => {
      const updated = {
        ...state.profile,
        experience: document.getElementById('peExp').value,
        planMode: document.getElementById('peMode').value,
        goalDistance: document.getElementById('peDist').value,
        goalTarget: document.getElementById('peGoal').value.trim() || 'complete',
        raceDate: document.getElementById('peRaceDate').value,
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

  // ---------------- EXERCISE PLAYER ----------------
  function openExercisePlayer(exId) {
    stopRestTimer();
    activeExerciseId = exId;
    playerPlaying = true;
    restRemaining = 0;
    renderExerciseModal();
  }

  function renderExerciseModal() {
    const ex = PaceExercises.getById(activeExerciseId);
    if (!ex) return;
    const all = PaceExercises.EXERCISES;
    const idx = all.findIndex((e) => e.id === ex.id);
    const nextEx = all[(idx + 1) % all.length];

    openModal(`
      <div class="row-between" style="margin-bottom:10px;">
        <div>
          <span class="badge warn">Placeholder Schematic</span>
          <h2 style="margin:6px 0 0;">${esc(ex.name)}</h2>
        </div>
        <button class="btn btn-sm" id="exClose">Close</button>
      </div>

      <div class="demo-stage ${playerPlaying ? 'anim-running' : 'anim-paused'}" id="demoStage">
        ${PaceExercises.renderPlaceholderSvg(ex)}
        <div class="small muted">Primary muscles: <strong style="color:var(--accent);">${esc(ex.primaryMuscles.join(', '))}</strong></div>
        <div class="row">
          <button class="btn btn-sm" id="exPlayPause">${playerPlaying ? 'Pause loop' : 'Resume loop'}</button>
          <button class="btn btn-sm btn-primary" id="exComplete">Complete exercise</button>
        </div>
      </div>

      ${restRemaining > 0 ? `
        <div class="notice ok" style="margin-top:10px;">
          <div class="row-between">
            <span>Suggested rest: <strong class="tabular">${restRemaining}s</strong> (optional)</span>
            <div class="row">
              <button class="btn btn-sm" id="exExtendRest">+15s</button>
              <button class="btn btn-sm" id="exSkipRest">Skip rest</button>
            </div>
          </div>
        </div>
      ` : ''}

      <div class="stack" style="margin-top:12px;">
        <div class="small"><strong>Suggested:</strong> ${ex.suggestedSets} sets • ${esc(ex.suggestedReps)} • Rest ~${ex.suggestedRestSec}s (user controlled)</div>
        <div class="small"><strong>Movement phases:</strong>${ex.phases.map((ph) => `<div>${esc(ph)}</div>`).join('')}</div>
        <div class="small"><strong>Technique cues:</strong>${ex.cues.map((c) => `<div>• ${esc(c)}</div>`).join('')}</div>
        <div class="small"><strong>Common mistakes:</strong>${ex.commonMistakes.map((m) => `<div>• ${esc(m)}</div>`).join('')}</div>
        <div class="small"><strong>Easier alternative:</strong> ${esc(ex.easierAlternative)}</div>
        <div class="notice small">${esc(ex.safetyNotes)}</div>
        <button class="btn btn-block" id="exNext">Next exercise: ${esc(nextEx.name)} →</button>
      </div>
    `);

    document.getElementById('exClose').onclick = closeModal;
    document.getElementById('exPlayPause').onclick = () => {
      playerPlaying = !playerPlaying;
      renderExerciseModal();
    };
    document.getElementById('exComplete').onclick = () => {
      state.exerciseCompletions.unshift({
        id: `ex-${Date.now()}`,
        exerciseId: ex.id,
        date: PaceAnalytics.toIsoDate(new Date()),
        sets: ex.suggestedSets
      });
      persist();
      showToast(`Completed ${ex.name}.`);
      restRemaining = ex.suggestedRestSec;
      stopRestTimer();
      restInterval = setInterval(() => {
        restRemaining = Math.max(0, restRemaining - 1);
        if (restRemaining === 0) stopRestTimer();
        if (document.getElementById('modalBackdrop').classList.contains('active')) {
          renderExerciseModal();
        }
      }, 1000);
      renderExerciseModal();
    };
    const extBtn = document.getElementById('exExtendRest');
    if (extBtn) extBtn.onclick = () => { restRemaining += 15; renderExerciseModal(); };
    const skipBtn = document.getElementById('exSkipRest');
    if (skipBtn) skipBtn.onclick = () => { stopRestTimer(); restRemaining = 0; renderExerciseModal(); };
    document.getElementById('exNext').onclick = () => openExercisePlayer(nextEx.id);
  }

  // ---------------- RACES ----------------
  function renderRaces() {
    const el = document.getElementById('view-races');
    const hasBackend = Boolean((state.settings.backendUrl || '').trim());
    const previewIntents = PaceRaces.splitSearchIntents(lastRaceQuery, lastRaceFilters);

    el.innerHTML = `
      <div class="card" style="margin-bottom:12px;">
        <p class="card-label">Verified Multi-Source Race Discovery</p>
        <h2 class="card-title" style="margin-bottom:8px;">Find Upcoming Events</h2>
        <div class="notice ${hasBackend ? 'info' : 'warn'}" style="margin-bottom:12px;">
          ${hasBackend
            ? 'Connected to your pacebase-api Worker. Multi-distance requests are split into separate searches so results never mix.'
            : 'Backend not connected yet (Local Mode). No fake race cards are shown as real events. You can preview how multi-distance queries split into separate intents below.'}
        </div>

        <form id="raceForm" class="stack">
          <div class="field">
            <label for="raceQuery">Search query (try a compound query like "Find a 5K race and a marathon in Johannesburg next month")</label>
            <input id="raceQuery" type="text" value="${esc(lastRaceQuery)}" placeholder="e.g. 5K and marathon in Johannesburg next month" />
          </div>
          <div class="form-grid">
            <div class="field">
              <label for="raceLoc">City / Area</label>
              <input id="raceLoc" type="text" value="${esc(lastRaceFilters.location)}" placeholder="e.g. Johannesburg" />
            </div>
            <div class="field">
              <label for="raceCountry">Country (ISO code)</label>
              <input id="raceCountry" type="text" value="${esc(lastRaceFilters.country)}" placeholder="ZA, US, GB..." maxlength="2" />
            </div>
            <div class="field">
              <label for="raceDist">Distance filter</label>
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

      <div class="card" style="margin-bottom:12px;">
        <p class="card-label">Separated Search Intents Preview</p>
        <div class="row">
          ${previewIntents.map((it, i) => `<span class="badge info">Intent ${i + 1}: ${esc(it.distance)}${it.location ? ` • ${esc(it.location)}` : ''}${it.country ? ` (${esc(it.country)})` : ''}</span>`).join('')}
        </div>
      </div>

      <div id="raceResults">
        ${lastRaceResult ? renderRaceResultsHtml(lastRaceResult) : ''}
      </div>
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
      document.getElementById('raceResults').innerHTML = `<div class="notice info">Checking separated race search intents...</div>`;
      lastRaceResult = await PaceRaces.searchRaces(state.settings.backendUrl, lastRaceQuery, lastRaceFilters);
      renderRaces();
    };
  }

  function renderRaceResultsHtml(res) {
    if (!res.ok) {
      return `<div class="notice warn"><strong>${esc(res.code)}:</strong> ${esc(res.message)}</div>`;
    }
    return res.groups.map((g) => `
      <div class="card" style="margin-bottom:12px;">
        <div class="card-head">
          <h3 class="card-title">${esc(g.distance || 'Search Group')} Results</h3>
          <span class="badge">${(g.events || []).length} verified</span>
        </div>
        ${(g.events || []).length === 0 ? `<p class="muted small">No verified events found for this specific distance and filter.</p>` : `
          <div class="stack">
            ${g.events.map((ev) => `
              <div class="list-item">
                <div>
                  <strong>${esc(ev.name)}</strong>
                  <div class="small muted">${esc(ev.date || 'Date unverified')} • ${esc(ev.location || 'Location unverified')} • ${esc(ev.distance || g.distance)}</div>
                  <div class="small dim">Source: ${esc(ev.sourceType || 'unknown')} • Verified: ${esc(ev.verifiedAt || 'unverified')}</div>
                  ${ev.conflict ? `<div class="badge warn" style="margin-top:4px;">Conflict: ${esc(ev.conflict)}</div>` : ''}
                </div>
                <div>
                  ${ev.registrationUrl ? `<a class="btn btn-sm btn-primary" href="${esc(ev.registrationUrl)}" target="_blank" rel="noopener noreferrer">Official Link</a>` : `<span class="badge">No verified link</span>`}
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `).join('');
  }

  // ---------------- ACTIVITY & ANALYTICS ----------------
  function renderActivity() {
    const el = document.getElementById('view-activity');
    const unit = state.settings.units || 'km';
    const summary = PaceAnalytics.computeSummary(state.runs);
    const prs = PaceAnalytics.computePersonalRecords(state.runs);

    el.innerHTML = `
      <div class="row-between" style="margin-bottom:12px;">
        <div>
          <p class="card-label" style="margin:0;">Manual Run Logging (V1)</p>
          <h2 class="card-title">Performance & History</h2>
        </div>
        <button class="btn btn-primary btn-sm" id="btnAddRun">+ Log Run</button>
      </div>

      <div class="grid grid-3" style="margin-bottom:12px;">
        <div class="card">
          <p class="card-label">Total Distance</p>
          <div class="kpi">${esc(PaceAnalytics.formatDistance(summary.totalKm, unit))}</div>
          <div class="kpi-sub">${summary.runCount} manual run${summary.runCount === 1 ? '' : 's'}</div>
        </div>
        <div class="card">
          <p class="card-label">Monthly / Weekly</p>
          <div class="kpi">${esc(PaceAnalytics.formatDistance(summary.monthlyKm, unit))}</div>
          <div class="kpi-sub">This week: ${esc(PaceAnalytics.formatDistance(summary.weeklyKm, unit))} • ${summary.activeWeeksInLast6}/6 active weeks</div>
        </div>
        <div class="card">
          <p class="card-label">Average Pace</p>
          <div class="kpi" style="font-size:24px;">${esc(PaceTraining.formatPaceSecPerKm(summary.avgPaceSecPerKm, unit))}</div>
          <div class="kpi-sub">Best logged pace: ${esc(PaceTraining.formatPaceSecPerKm(summary.bestPaceSecPerKm, unit))}</div>
        </div>
      </div>

      <div class="card" style="margin-bottom:12px;">
        <p class="card-label">6-Week Distance Trend</p>
        ${renderTrendSvg(summary.weeklyTrend, unit)}
      </div>

      <div class="card" style="margin-bottom:12px;">
        <p class="card-label">Personal Records (from verified manual runs only)</p>
        <div class="grid grid-3">
          ${prs.map((p) => `
            <div class="list-item">
              <div>
                <strong>${esc(p.label)}</strong>
                <div class="small dim">${p.hasRecord ? `${esc(p.date)} • ${p.basis === 'manual_entry' ? 'Exact manual run' : 'Scaled from manual'}` : 'Not enough data'}</div>
              </div>
              <div class="tabular" style="font-weight:800;">${p.hasRecord ? esc(PaceTraining.formatDuration(p.timeSec)) : '—'}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <p class="card-label">Run History</p>
        ${state.runs.length === 0 ? `
          <p class="muted small" style="margin:0;">No runs logged yet. Tap <strong>+ Log Run</strong> to record your first manual entry.</p>
        ` : `
          <div class="stack">
            ${state.runs.map((r) => `
              <div class="list-item">
                <div>
                  <strong>${esc(PaceAnalytics.formatDistance(r.distanceKm, unit))}</strong> • <span class="muted small">${esc(r.runType)}</span>
                  <div class="small muted">${esc(r.date)} • ${esc(PaceTraining.formatDuration(r.durationSec))} • ${esc(PaceTraining.formatPaceSecPerKm(PaceAnalytics.computePaceSecPerKm(r), unit))}${r.effort ? ` • Effort ${r.effort}/10` : ''}</div>
                  ${r.notes ? `<div class="small dim" style="margin-top:3px;">${esc(r.notes)}</div>` : ''}
                </div>
                <div class="row" style="gap:6px;">
                  <button class="btn btn-sm" data-edit-run="${esc(r.id)}">Edit</button>
                  <button class="btn btn-sm btn-danger" data-del-run="${esc(r.id)}">Delete</button>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;

    document.getElementById('btnAddRun').onclick = () => openRunModal();
    el.querySelectorAll('[data-edit-run]').forEach((b) => {
      b.onclick = () => openRunModal(b.getAttribute('data-edit-run'));
    });
    el.querySelectorAll('[data-del-run]').forEach((b) => {
      b.onclick = () => {
        const id = b.getAttribute('data-del-run');
        if (confirm('Delete this logged run? Personal records and analytics will recalculate.')) {
          state.runs = state.runs.filter((r) => r.id !== id);
          persist();
          renderActivity();
          showToast('Run deleted.');
        }
      };
    });
  }

  function renderTrendSvg(trend, unit) {
    const maxKm = Math.max(5, ...trend.map((t) => t.km));
    const w = 360;
    const h = 120;
    const barW = 36;
    const gap = 20;
    const bars = trend.map((t, i) => {
      const x = 18 + i * (barW + gap);
      const bh = Math.max(3, Math.round((t.km / maxKm) * 74));
      const y = 92 - bh;
      const valLabel = unit === 'mi' ? (t.km * 0.621371).toFixed(1) : t.km.toFixed(1);
      return `
        <rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="6" fill="${t.km > 0 ? '#c6ff00' : '#262c34'}" />
        <text x="${x + barW / 2}" y="${y - 5}" text-anchor="middle" fill="#9aa4b2" font-size="9">${t.km > 0 ? valLabel : ''}</text>
        <text x="${x + barW / 2}" y="110" text-anchor="middle" fill="#6e7886" font-size="9.5">${esc(t.label)}</text>
      `;
    }).join('');
    return `<div class="chart-wrap"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="6-week distance trend">${bars}</svg></div>`;
  }

  function openRunModal(editId = null) {
    const existing = editId ? state.runs.find((r) => r.id === editId) : null;
    const today = PaceAnalytics.toIsoDate(new Date());
    const dMin = existing ? Math.floor(existing.durationSec / 60) : '';
    const dSec = existing ? existing.durationSec % 60 : '';

    openModal(`
      <h2 style="margin:0 0 12px;">${existing ? 'Edit Manual Run' : 'Log Manual Run'}</h2>
      <form id="runForm" class="stack">
        <div class="form-grid">
          <div class="field">
            <label for="rfDate">Date</label>
            <input id="rfDate" type="date" value="${esc(existing ? existing.date : today)}" required />
          </div>
          <div class="field">
            <label for="rfType">Run type</label>
            <select id="rfType">
              ${['Easy run', 'Long run', 'Tempo / progression', 'Race / time trial', 'Recovery jog', 'Treadmill'].map((t) => `<option value="${t}" ${existing && existing.runType === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="rfDist">Distance (km)</label>
            <input id="rfDist" type="number" step="0.01" min="0.1" max="250" value="${existing ? existing.distanceKm : ''}" required />
          </div>
          <div class="field">
            <label for="rfEffort">Perceived effort 1–10 (optional)</label>
            <input id="rfEffort" type="number" min="1" max="10" value="${existing && existing.effort ? existing.effort : ''}" />
          </div>
          <div class="field">
            <label for="rfMin">Duration — Minutes</label>
            <input id="rfMin" type="number" min="0" max="2000" value="${dMin}" required />
          </div>
          <div class="field">
            <label for="rfSec">Duration — Seconds</label>
            <input id="rfSec" type="number" min="0" max="59" value="${dSec !== '' ? dSec : 0}" required />
          </div>
        </div>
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
      renderActivity();
      showToast(existing ? 'Run updated.' : 'Manual run saved.');
    };
  }

  function openFatigueModal() {
    openModal(`
      <h2 style="margin:0 0 8px;">Recovery & Fatigue Check-in</h2>
      <p class="muted small" style="margin:0 0 12px;">Optional check-in saved locally on your device. Only shared with Coach Cairo if you enable it in Settings.</p>
      <form id="fatForm" class="stack">
        <div class="field">
          <label for="fatLevel">How fatigued do you feel today? (1 = fresh, 5 = very tired)</label>
          <select id="fatLevel">
            <option value="1">1 — Fresh & rested</option>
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
          <button type="submit" class="btn btn-primary">Save Check-in</button>
        </div>
      </form>
    `);
    document.getElementById('fatCancel').onclick = closeModal;
    document.getElementById('fatForm').onsubmit = (e) => {
      e.preventDefault();
      state.fatigueCheckins.unshift({
        id: `fat-${Date.now()}`,
        date: PaceAnalytics.toIsoDate(new Date()),
        level: parseInt(document.getElementById('fatLevel').value, 10),
        notes: document.getElementById('fatNotes').value.trim()
      });
      persist();
      closeModal();
      showToast('Fatigue check-in saved.');
    };
  }

  // ---------------- COACH CAIRO ----------------
  function renderCoach() {
    const el = document.getElementById('view-coach');
    const summary = PaceAnalytics.computeSummary(state.runs);
    const prs = PaceAnalytics.computePersonalRecords(state.runs);
    const ctx = PaceCoach.buildAuthorisedContext(state, summary, prs);
    const hasBackend = Boolean((state.settings.backendUrl || '').trim());

    el.innerHTML = `
      <div class="card" style="margin-bottom:12px;">
        <div class="row-between">
          <div>
            <p class="card-label">Powered by K-Intelligence</p>
            <h2 class="card-title">Coach Cairo</h2>
          </div>
          <span class="badge ${hasBackend ? 'ok' : 'warn'}">${hasBackend ? 'Backend Set' : 'Not Connected'}</span>
        </div>
        <div class="small muted" style="margin-top:6px;">
          Authorised fields sent: <strong>${ctx.sharedFields.length ? esc(ctx.sharedFields.join(', ')) : 'none'}</strong>. Control sharing in Settings.
        </div>
        <div class="notice small" style="margin-top:10px;">
          Coach Cairo cannot diagnose medical conditions. Severe swelling, deformity, inability to bear weight, a locked knee, or a hot/red knee with fever require urgent medical assessment.
        </div>
      </div>

      <div class="card">
        <div class="chat-log" id="chatLog">
          ${state.coachHistory.length === 0 ? `
            <div class="bubble system">Ask about your current plan, recent runs, pacing, or recovery. ${hasBackend ? '' : '(Live AI requires connecting pacebase-api in Settings — no mock replies are shown.)'}</div>
          ` : state.coachHistory.map((m) => `
            <div class="bubble ${esc(m.role)}">${esc(m.text)}</div>
          `).join('')}
        </div>

        <form id="coachForm" class="row" style="margin-top:12px;flex-wrap:nowrap;">
          <input id="coachInput" type="text" placeholder="Ask Coach Cairo..." autocomplete="off" />
          <button type="submit" class="btn btn-primary" style="flex-shrink:0;">Send</button>
        </form>
      </div>
    `;

    const log = document.getElementById('chatLog');
    log.scrollTop = log.scrollHeight;

    document.getElementById('coachForm').onsubmit = async (e) => {
      e.preventDefault();
      const input = document.getElementById('coachInput');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      state.coachHistory.push({ role: 'user', text, ts: new Date().toISOString() });
      persist();
      renderCoach();

      const res = await PaceCoach.sendMessage(state.settings.backendUrl, text, ctx, state.coachHistory);
      if (res.ok) {
        state.coachHistory.push({ role: 'coach', text: res.reply, ts: new Date().toISOString() });
        if (res.proposedPlanChange) {
          state.pendingPlanProposal = res.proposedPlanChange;
        }
      } else {
        state.coachHistory.push({ role: 'system', text: `${res.code}: ${res.message}`, ts: new Date().toISOString() });
      }
      persist();
      renderCoach();
    };
  }

  // ---------------- SETTINGS ----------------
  function renderSettings() {
    const el = document.getElementById('view-settings');
    const s = state.settings;
    const perms = s.aiContextPermissions;

    el.innerHTML = `
      <div class="stack">
        <div class="card">
          <p class="card-label">Profile & Display</p>
          <div class="form-grid">
            <div class="field">
              <label for="stName">Name</label>
              <input id="stName" type="text" value="${esc(state.profile.name)}" />
            </div>
            <div class="field">
              <label for="stUnits">Distance Units</label>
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
          <div class="toggle-row" style="margin-top:8px;">
            <span class="small">Age-appropriate conservative mode (under 18)</span>
            <input type="checkbox" id="stMinor" ${state.profile.isMinor ? 'checked' : ''} />
          </div>
          <button class="btn btn-primary btn-sm" style="margin-top:10px;" id="stSaveProfile">Save Profile</button>
        </div>

        <div class="card">
          <p class="card-label">Backend Connection (Separate Worker)</p>
          <p class="muted small" style="margin:0 0 8px;">Leave blank for offline/local-only mode. Point to your dedicated <code>pacebase-api</code> Cloudflare Worker URL once deployed. Never paste API keys here.</p>
          <div class="field">
            <label for="stBackend">pacebase-api URL</label>
            <input id="stBackend" type="url" value="${esc(s.backendUrl)}" placeholder="https://pacebase-api.your-subdomain.workers.dev" />
          </div>
          <button class="btn btn-sm btn-primary" style="margin-top:10px;" id="stSaveBackend">Save Worker URL</button>
        </div>

        <div class="card">
          <p class="card-label">Coach Cairo Privacy & Context Permissions</p>
          <div class="toggle-row"><span class="small">Share name</span><input type="checkbox" data-perm="shareName" ${perms.shareName ? 'checked' : ''} /></div>
          <div class="toggle-row"><span class="small">Share goal & active plan</span><input type="checkbox" data-perm="shareGoalAndPlan" ${perms.shareGoalAndPlan ? 'checked' : ''} /></div>
          <div class="toggle-row"><span class="small">Share recent manual runs (last 5 + summary)</span><input type="checkbox" data-perm="shareRecentRuns" ${perms.shareRecentRuns ? 'checked' : ''} /></div>
          <div class="toggle-row"><span class="small">Share personal records</span><input type="checkbox" data-perm="sharePersonalRecords" ${perms.sharePersonalRecords ? 'checked' : ''} /></div>
          <div class="toggle-row"><span class="small">Share fatigue check-ins</span><input type="checkbox" data-perm="shareFatigue" ${perms.shareFatigue ? 'checked' : ''} /></div>
          <div class="toggle-row"><span class="small">Share disclosed physical limitations</span><input type="checkbox" data-perm="shareLimitations" ${perms.shareLimitations ? 'checked' : ''} /></div>
        </div>

        <div class="card">
          <p class="card-label">Local Data, Backup & Restore</p>
          <p class="muted small" style="margin:0 0 10px;">Data is stored locally on this device (schema v${PaceStorage.SCHEMA_VERSION}). No cloud sync is active in V1.</p>
          <div class="row">
            <button class="btn btn-sm btn-primary" id="btnExport">Export JSON Backup</button>
            <label class="btn btn-sm" style="cursor:pointer;">
              Import Backup
              <input type="file" id="importFile" accept="application/json,.json" hidden />
            </label>
            <button class="btn btn-sm btn-danger" id="btnResetAll">Reset All Data</button>
          </div>
        </div>

        <div class="small dim" style="text-align:center;padding:8px 0;">
          PACEBASE V1 • Your run. Your pace. Your journey.<br />
          Meet Coach Cairo — Powered by K-Intelligence • A K-Apps Studio product.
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
      if (/^#[0-9a-f]{6}$/i.test(acc)) {
        state.settings.accentColor = acc;
        applyAccent(acc);
      }
      persist();
      showToast('Profile saved.');
    };

    document.getElementById('stSaveBackend').onclick = () => {
      const raw = document.getElementById('stBackend').value.trim();
      if (raw && !/^https:\/\//i.test(raw) && !/^http:\/\/localhost/i.test(raw)) {
        return showToast('Use an https:// URL for your Cloudflare Worker.');
      }
      state.settings.backendUrl = raw;
      persist();
      renderSettings();
      showToast(raw ? 'Worker URL saved.' : 'Switched to Local Mode.');
    };

    el.querySelectorAll('[data-perm]').forEach((cb) => {
      cb.onchange = () => {
        state.settings.aiContextPermissions[cb.getAttribute('data-perm')] = cb.checked;
        persist();
      };
    });

    document.getElementById('btnExport').onclick = () => {
      const blob = new Blob([PaceStorage.exportBackup(state)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pacebase-backup-${PaceAnalytics.toIsoDate(new Date())}.json`;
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
        state = res.state;
        applyAccent(state.settings.accentColor);
        persist();
        renderSettings();
        showToast(res.droppedRuns ? `Restored (${res.droppedRuns} invalid runs skipped).` : 'Backup restored.');
      };
      reader.readAsText(file);
    };

    document.getElementById('btnResetAll').onclick = () => {
      if (!confirm('Delete all local PACEBASE data on this device? Export a backup first if you want to keep it.')) return;
      state = PaceStorage.resetAll();
      onbStep = 1;
      updateStatusPills();
      showOnboarding();
      showToast('All local data cleared.');
    };
  }

  // ---------------- BOOT ----------------
  function init() {
    applyAccent(state.settings.accentColor);
    updateStatusPills();

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.onclick = () => navigate(btn.getAttribute('data-nav'));
    });
    document.getElementById('modalBackdrop').onclick = (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    };
    window.addEventListener('online', updateStatusPills);
    window.addEventListener('offline', updateStatusPills);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    }

    if (!state.onboarded || !state.profile.name) {
      showOnboarding();
    } else {
      renderHome();
    }
  }

  init();
})();
