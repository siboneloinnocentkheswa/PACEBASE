/* PACEBASE V1 — Coach Cairo Client (Powered by K-Intelligence)
 * Builds minimal user-authorised context payloads only.
 * Never fabricates live AI responses when backend is disconnected.
 * Includes local urgent medical red-flag safety screening.
 */
(function (root) {
  const RED_FLAG_PATTERNS = [
    /\bsevere\s+swelling\b/i,
    /\bdeformit(y|ies)\b/i,
    /\bcan'?t\s+(bear|put)\s+weight\b/i,
    /\bunable\s+to\s+bear\s+weight\b/i,
    /\blocked\s+knee\b/i,
    /\bchest\s+pain\b/i
  ];

  function detectUrgentRedFlag(text) {
    const s = String(text || '');
    if (RED_FLAG_PATTERNS.some((re) => re.test(s))) return true;
    // Joint redness/heat paired with fever in any word order
    if (/\bfever\b/i.test(s) && /\b(hot|red|warm|swollen)\b/i.test(s) && /\bknee|joint\b/i.test(s)) return true;
    return false;
  }

  function buildAuthorisedContext(state, summary, prs) {
    const perms = (state.settings && state.settings.aiContextPermissions) || {};
    const ctx = {
      timezone: state.profile.timezone || 'UTC',
      isMinor: Boolean(state.profile.isMinor),
      sharedFields: []
    };

    if (perms.shareName && state.profile.name) {
      ctx.name = state.profile.name;
      ctx.sharedFields.push('name');
    }
    if (perms.shareGoalAndPlan) {
      ctx.experience = state.profile.experience || null;
      ctx.goalDistance = state.profile.goalDistance || null;
      ctx.goalTarget = state.profile.goalTarget || null;
      ctx.planMode = state.profile.planMode || null;
      if (state.plan) {
        ctx.activePlan = {
          status: state.plan.status,
          weekNumber: state.plan.weekNumber,
          weeklyTargetKm: state.plan.weeklyTargetKm,
          durationLabel: state.plan.durationLabel,
          recoveryFlags: state.plan.recoveryFlags || []
        };
      }
      ctx.sharedFields.push('goal_and_plan');
    }
    if (perms.shareRecentRuns && summary) {
      ctx.recentSummary = {
        runCount: summary.runCount,
        weeklyKm: summary.weeklyKm,
        monthlyKm: summary.monthlyKm,
        avgPaceSecPerKm: summary.avgPaceSecPerKm
      };
      ctx.recentRuns = (state.runs || []).slice(0, 5).map((r) => ({
        date: r.date,
        distanceKm: r.distanceKm,
        durationSec: r.durationSec,
        runType: r.runType,
        source: 'manual'
      }));
      ctx.sharedFields.push('recent_runs');
    }
    if (perms.sharePersonalRecords && Array.isArray(prs)) {
      ctx.personalRecords = prs
        .filter((p) => p.hasRecord)
        .map((p) => ({ label: p.label, timeSec: p.timeSec, date: p.date, basis: p.basis }));
      ctx.sharedFields.push('personal_records');
    }
    if (perms.shareFatigue && state.fatigueCheckins && state.fatigueCheckins.length > 0) {
      ctx.latestFatigue = state.fatigueCheckins[0];
      ctx.sharedFields.push('fatigue');
    }
    if (perms.shareLimitations && state.profile.limitations) {
      ctx.limitations = state.profile.limitations;
      ctx.sharedFields.push('limitations');
    }
    return ctx;
  }

  async function sendMessage(backendUrl, message, contextPayload, history = []) {
    if (detectUrgentRedFlag(message)) {
      return {
        ok: true,
        localSafetyNotice: true,
        reply: 'Those symptoms can signal something serious that needs urgent medical assessment — please stop running and have a qualified healthcare professional or urgent care service evaluate it promptly. Coach Cairo cannot diagnose injuries or clear you to train through severe pain.',
        proposedPlanChange: null
      };
    }

    const cleanBase = String(backendUrl || '').trim().replace(/\/+$/, '');
    if (!cleanBase) {
      return {
        ok: false,
        code: 'BACKEND_NOT_CONNECTED',
        message: 'Coach Cairo live AI is not connected yet. Add your pacebase-api Cloudflare Worker URL in Profile → Settings to enable live responses. Your authorised context preview is ready below — no mock AI replies are substituted.'
      };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        ok: false,
        code: 'OFFLINE',
        message: 'You are offline. Coach Cairo needs an internet connection to answer live questions. Your training plan, exercise library, and manual run logger continue working offline.'
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const res = await fetch(`${cleanBase}/api/coach`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          context: contextPayload,
          history: history.slice(-8).map((m) => ({ role: m.role, text: m.text }))
        }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (res.status === 429) {
        return { ok: false, code: 'RATE_LIMITED', message: 'Coach Cairo rate limit reached. Please wait a moment and try again.' };
      }
      if (!res.ok) {
        return { ok: false, code: 'API_ERROR', message: `Coach Cairo backend returned HTTP ${res.status}.` };
      }
      const data = await res.json();
      if (!data || typeof data.reply !== 'string') {
        return { ok: false, code: 'INVALID_RESPONSE', message: 'Coach Cairo returned an unexpected payload.' };
      }
      return {
        ok: true,
        reply: data.reply,
        sources: Array.isArray(data.sources) ? data.sources : [],
        proposedPlanChange: data.proposedPlanChange || null
      };
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err && err.name === 'AbortError';
      return {
        ok: false,
        code: isTimeout ? 'TIMEOUT' : 'API_ERROR',
        message: isTimeout
          ? 'Coach Cairo timed out before replying. Please try again.'
          : 'Could not reach your pacebase-api Worker. Verify the URL and CORS settings.'
      };
    }
  }

  root.PaceCoach = {
    detectUrgentRedFlag,
    buildAuthorisedContext,
    sendMessage
  };
})(typeof window !== 'undefined' ? window : globalThis);
