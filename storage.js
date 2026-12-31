/* PACEBASE V1.2 — Local-First Versioned Storage Repository
 * Schema v2 adds optional shoe/gear tracking while keeping full v1 backup compatibility.
 */
(function (root) {
  const STORAGE_KEY = 'pacebase_state_v1';
  const SCHEMA_VERSION = 2;

  function defaultState() {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    return {
      schemaVersion: SCHEMA_VERSION,
      onboarded: false,
      profile: {
        name: '',
        experience: '',
        goalDistance: '10K',
        goalTarget: 'complete',
        customGoalMinutes: null,
        raceDate: '',
        longestComfortableKm: null,
        recentTime: { distanceKm: null, minutes: null },
        frequencyPerWeek: 3,
        availableDays: ['Tue', 'Thu', 'Sat'],
        preferredTimes: ['flexible'],
        planMode: 'running_only',
        planDuration: '30',
        limitations: '',
        isMinor: false,
        timezone: tz
      },
      plan: null,
      pendingPlanProposal: null,
      runs: [],
      shoes: [], // { id, name, brand, maxKm, initialKm, retired, createdAt }
      exerciseCompletions: [],
      fatigueCheckins: [],
      coachHistory: [],
      settings: {
        units: 'km',
        accentColor: '#c6ff00',
        backendUrl: '',
        aiContextPermissions: {
          shareName: true,
          shareGoalAndPlan: true,
          shareRecentRuns: true,
          sharePersonalRecords: true,
          shareFatigue: false,
          shareLimitations: false
        }
      },
      updatedAt: new Date().toISOString()
    };
  }

  function migrate(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== 'object') return base;

    const merged = {
      ...base,
      ...raw,
      schemaVersion: SCHEMA_VERSION,
      profile: {
        ...base.profile,
        ...(raw.profile || {}),
        recentTime: {
          ...base.profile.recentTime,
          ...((raw.profile && raw.profile.recentTime) || {})
        }
      },
      settings: {
        ...base.settings,
        ...(raw.settings || {}),
        aiContextPermissions: {
          ...base.settings.aiContextPermissions,
          ...((raw.settings && raw.settings.aiContextPermissions) || {})
        }
      },
      runs: Array.isArray(raw.runs) ? raw.runs : [],
      shoes: Array.isArray(raw.shoes)
        ? raw.shoes.filter((s) => s && s.id && typeof s.name === 'string').map((s) => ({
            id: s.id,
            name: s.name,
            brand: s.brand || '',
            maxKm: Number(s.maxKm) > 0 ? Number(s.maxKm) : 650,
            initialKm: Number(s.initialKm) >= 0 ? Number(s.initialKm) : 0,
            retired: Boolean(s.retired),
            createdAt: s.createdAt || new Date().toISOString()
          }))
        : [],
      exerciseCompletions: Array.isArray(raw.exerciseCompletions) ? raw.exerciseCompletions : [],
      fatigueCheckins: Array.isArray(raw.fatigueCheckins) ? raw.fatigueCheckins : [],
      coachHistory: Array.isArray(raw.coachHistory) ? raw.coachHistory : []
    };

    if (!merged.profile.timezone) {
      merged.profile.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    }
    if (merged.settings.units !== 'km' && merged.settings.units !== 'mi') {
      merged.settings.units = 'km';
    }
    if (!merged.settings.accentColor || !/^#[0-9a-f]{6}$/i.test(merged.settings.accentColor)) {
      merged.settings.accentColor = '#c6ff00';
    }
    return merged;
  }

  function load() {
    try {
      const text = localStorage.getItem(STORAGE_KEY);
      if (!text) return defaultState();
      return migrate(JSON.parse(text));
    } catch (_err) {
      return defaultState();
    }
  }

  function save(state) {
    const next = {
      ...state,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return { ok: true, state: next };
    } catch (err) {
      return { ok: false, error: 'Storage quota exceeded or unavailable.', detail: String(err) };
    }
  }

  function exportBackup(state) {
    return JSON.stringify(
      {
        app: 'PACEBASE',
        exportVersion: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        data: state
      },
      null,
      2
    );
  }

  function validateAndParseBackup(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (_e) {
      return { ok: false, error: 'File is not valid JSON.' };
    }
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Backup payload is empty or invalid.' };
    }
    if (parsed.app !== 'PACEBASE' || !parsed.data || typeof parsed.data !== 'object') {
      return { ok: false, error: 'This file is not a recognised PACEBASE backup.' };
    }
    if (!parsed.data.profile || typeof parsed.data.profile !== 'object') {
      return { ok: false, error: 'Backup is missing profile data.' };
    }
    if (parsed.data.runs && !Array.isArray(parsed.data.runs)) {
      return { ok: false, error: 'Backup runs list is corrupted.' };
    }
    const cleanRuns = (parsed.data.runs || []).filter(
      (r) => r && Number.isFinite(r.distanceKm) && r.distanceKm > 0 && Number.isFinite(r.durationSec) && r.durationSec > 0 && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || ''))
    );
    const state = migrate({ ...parsed.data, runs: cleanRuns });
    return {
      ok: true,
      state,
      droppedRuns: (parsed.data.runs || []).length - cleanRuns.length
    };
  }

  function resetAll() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_err) {
      // ignore
    }
    return defaultState();
  }

  root.PaceStorage = {
    STORAGE_KEY,
    SCHEMA_VERSION,
    defaultState,
    load,
    save,
    migrate,
    exportBackup,
    validateAndParseBackup,
    resetAll
  };
})(typeof window !== 'undefined' ? window : globalThis);
