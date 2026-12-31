/* PACEBASE V1 — Deterministic Running & Fitness Training Engine
 * Zero LLM involvement. All calculations are pure, predictable, and testable.
 *
 * Scientific humility note:
 * Weekly progression caps (~10%) and minimum preparation windows are widely used
 * coaching heuristics, NOT medically validated guarantees. Individual recovery
 * varies and users remain in full control of pausing, adjusting, or stopping.
 */
(function (root) {
  const DAYS_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const DISTANCES = {
    'none': { km: null, label: 'No specific goal (just run)', category: 'general', minSafeWeeks: 0, goals: [] },
    '5K': { km: 5, label: '5K', category: 'road', minSafeWeeks: 4, goals: ['complete', 'sub-35', 'sub-30', 'sub-25', 'sub-22', 'sub-20', 'custom'] },
    '10K': { km: 10, label: '10K', category: 'road', minSafeWeeks: 6, goals: ['complete', 'sub-60', 'sub-55', 'sub-50', 'sub-45', 'sub-40', 'custom'] },
    '15K': { km: 15, label: '15K', category: 'road', minSafeWeeks: 8, goals: ['complete', 'sub-95', 'sub-85', 'sub-75', 'sub-68', 'custom'] },
    '21.1K': { km: 21.1, label: '21.1K Half Marathon', category: 'road', minSafeWeeks: 10, goals: ['complete', 'sub-135', 'sub-120', 'sub-110', 'sub-100', 'sub-90', 'custom'] },
    '42.2K': { km: 42.2, label: '42.2K Marathon', category: 'road', minSafeWeeks: 16, goals: ['complete', 'sub-270', 'sub-240', 'sub-225', 'sub-210', 'sub-195', 'custom'] },
    '50K': { km: 50, label: '50K Ultra', category: 'ultra', minSafeWeeks: 20, goals: ['complete', 'sub-360', 'sub-330', 'sub-300', 'custom'] }
  };

  function getTimePeriod(dateObj, timeZone) {
    let hour = dateObj.getHours();
    if (timeZone) {
      try {
        const parts = new Intl.DateTimeFormat('en-GB', {
          hour: '2-digit',
          hour12: false,
          timeZone
        }).formatToParts(dateObj);
        const hPart = parts.find((p) => p.type === 'hour');
        if (hPart) hour = Number(hPart.value) % 24;
      } catch (_e) {
        // fallback to device local getHours()
      }
    }
    if (hour >= 5 && hour < 12) return 'morning';
    if (hour >= 12 && hour < 17) return 'afternoon';
    if (hour >= 17 && hour < 21) return 'evening';
    return 'night';
  }

  function buildGreeting(name, timeZone, seed = 0) {
    const cleanName = (name || 'Runner').trim();
    const period = getTimePeriod(new Date(), timeZone);
    const sets = {
      morning: [
        `Good morning, ${cleanName}. Ready for your next run?`,
        `Hey ${cleanName}! How are you feeling this morning?`,
        `Morning, ${cleanName}. Here's what's lined up today.`
      ],
      afternoon: [
        `Good afternoon, ${cleanName}. How's your day going?`,
        `Hey ${cleanName}! Taking a look at today's training?`,
        `Afternoon, ${cleanName}. Your plan is ready whenever you are.`
      ],
      evening: [
        `Good evening, ${cleanName}. How did today's session go?`,
        `Hey ${cleanName}! Winding down or heading out for an evening run?`,
        `Evening, ${cleanName}. Let's check your progress.`
      ],
      night: [
        `Good evening, ${cleanName}. Quiet night for a check-in.`,
        `Hey ${cleanName}! Late session or planning tomorrow?`,
        `Night check-in, ${cleanName}. Remember to factor in recovery if you run tomorrow morning.`
      ]
    };
    const pool = sets[period];
    const idx = Math.abs(Math.floor(seed)) % pool.length;
    return { text: pool[idx], period };
  }

  function formatPaceSecPerKm(secPerKm, unit = 'km') {
    if (!Number.isFinite(secPerKm) || secPerKm <= 0) return '—';
    const val = unit === 'mi' ? secPerKm * 1.60934 : secPerKm;
    const rounded = Math.round(val);
    const m = Math.floor(rounded / 60);
    const s = rounded % 60;
    return `${m}:${String(s).padStart(2, '0')} /${unit}`;
  }

  function formatDuration(totalSec) {
    if (!Number.isFinite(totalSec) || totalSec <= 0) return '—';
    const sec = Math.round(totalSec);
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function formatGoalLabel(goalTarget, customMinutes, goalDistance) {
    if (!goalDistance || goalDistance === 'none') return 'Just running';
    if (!goalTarget || goalTarget === 'complete') return 'Complete comfortably';
    if (goalTarget === 'custom') {
      return customMinutes ? `Target ${customMinutes} min` : 'Custom goal';
    }
    if (goalTarget.startsWith('sub-')) return `Sub-${goalTarget.slice(4)} min`;
    return goalTarget;
  }

  function assessPlanReadiness(profile) {
    const warnings = [];
    const missing = [];
    const hasRaceGoal = Boolean(profile.goalDistance && profile.goalDistance !== 'none' && DISTANCES[profile.goalDistance]);
    const distInfo = hasRaceGoal ? DISTANCES[profile.goalDistance] : DISTANCES['none'];

    if (profile.planMode !== 'exercise_only') {
      if (!profile.experience) missing.push('running experience');
      if (profile.goalDistance === '42.2K' || profile.goalDistance === '50K' || profile.goalDistance === '21.1K') {
        if (!profile.longestComfortableKm) {
          missing.push('longest comfortable distance');
        }
      }
      if (!profile.availableDays || profile.availableDays.length === 0) {
        missing.push('available training days');
      }
    }

    if (hasRaceGoal && profile.raceDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const race = new Date(profile.raceDate + 'T00:00:00');
      if (!Number.isNaN(race.getTime())) {
        const diffWeeks = (race - today) / (1000 * 60 * 60 * 24 * 7);
      if (diffWeeks < 0) {
        warnings.push('Selected race date is in the past. Update the date for a forward-looking plan.');
      } else if (diffWeeks < distInfo.minSafeWeeks && profile.planMode !== 'exercise_only') {
        warnings.push(
          `Your ${distInfo.label} is roughly ${Math.max(1, Math.floor(diffWeeks))} week(s) away — shorter than the typical ~${distInfo.minSafeWeeks}-week build-up heuristic. Focus on comfortable arrival and recovery rather than aggressive mileage.`
        );
        }
      }
    }

    if (profile.experience === 'beginner' && (profile.goalDistance === '42.2K' || profile.goalDistance === '50K')) {
      warnings.push(
        `As a beginner targeting a ${distInfo.label}, consider building gradually through shorter distances first. No plan can guarantee race readiness.`
      );
    }

    if (profile.isMinor) {
      warnings.push(
        'Age-appropriate mode is active: mileage progression stays conservative and adult performance assumptions are not applied.'
      );
    }

    return { missing, warnings, distInfo };
  }

  function detectBackToBackLoad(sessions, preferredTimes) {
    const flags = [];
    const times = preferredTimes || [];
    const hasNight = times.includes('night');
    const hasMorning = times.includes('morning');

    const active = sessions.filter((s) => s.type !== 'rest');
    for (let i = 0; i < sessions.length - 1; i++) {
      const a = sessions[i];
      const b = sessions[i + 1];
      if (a.type === 'rest' || b.type === 'rest') continue;

      if (a.intensity === 'hard' && b.intensity === 'hard') {
        flags.push({
          dayA: a.day,
          dayB: b.day,
          reason: `Back-to-back demanding sessions (${a.title} -> ${b.title}). Consider spacing them with an easy or rest day.`
        });
      }
      if ((a.timeSlot === 'night' && b.timeSlot === 'morning') || (hasNight && hasMorning && a.type !== b.type)) {
        flags.push({
          dayA: a.day,
          dayB: b.day,
          reason: `Night session (${a.day}) followed closely by a morning session (${b.day}) reduces recovery window. Monitor fatigue and keep the second session easy if legs feel heavy.`
        });
      }
    }

    if (active.length >= 6) {
      flags.push({
        dayA: 'Week',
        dayB: 'Load',
        reason: '6+ active sessions scheduled this week. Ensure at least one genuine recovery day.'
      });
    }
    return flags;
  }

  function estimateBaseWeeklyKm(profile) {
    const exp = profile.experience || 'beginner';
    const longest = Number(profile.longestComfortableKm) || 0;
    const baseByExp = {
      beginner: 12,
      casual: 22,
      regular: 35,
      experienced: 50
    };
    let base = baseByExp[exp] || 15;
    if (longest > 0) {
      base = Math.max(8, Math.min(80, Math.round(longest * 3.1)));
    }
    if (profile.isMinor) {
      base = Math.min(base, 25);
    }
    return base;
  }

  function estimateEasyPaceSecPerKm(profile) {
    const rt = profile.recentTime;
    if (rt && Number(rt.distanceKm) > 0 && Number(rt.minutes) > 0) {
      const racePace = (Number(rt.minutes) * 60) / Number(rt.distanceKm);
      // Heuristic: easy run pace is typically slower than hard 5K/10K race pace
      return Math.round(racePace * 1.22);
    }
    return null; // Never fabricate pace if no recent performance was given
  }

  function buildWeeklySchedule(profile, weekNumber = 1) {
    const mode = profile.planMode || 'running_only';
    const available = (profile.availableDays && profile.availableDays.length > 0)
      ? profile.availableDays
      : ['Tue', 'Thu', 'Sat'];
    const times = profile.preferredTimes || ['flexible'];
    const defaultSlot = times.includes('flexible') ? 'flexible' : times[0];

    if (mode === 'exercise_only') {
      return DAYS_ORDER.map((day, idx) => {
        const isAvailable = available.includes(day);
        if (!isAvailable) {
          return {
            id: `w${weekNumber}-${day}`,
            day,
            type: 'rest',
            title: 'Rest & Recovery',
            distanceKm: 0,
            durationMin: 0,
            intensity: 'recovery',
            timeSlot: 'flexible',
            explanation: 'Recovery lets muscles and connective tissue adapt between sessions.',
            completed: false
          };
        }
        const isMobility = idx % 2 === 1;
        return {
          id: `w${weekNumber}-${day}`,
          day,
          type: isMobility ? 'mobility' : 'strength',
          title: isMobility ? 'Mobility & Recovery Flow' : 'Runner Strength Foundation',
          distanceKm: 0,
          durationMin: isMobility ? 20 : 30,
          intensity: isMobility ? 'easy' : 'moderate',
          timeSlot: defaultSlot,
          explanation: isMobility
            ? 'Gentle hip, ankle, and core mobility to support healthy range of motion.'
            : 'Controlled bodyweight strength work at your own pace — no forced timer.',
          completed: false
        };
      });
    }

    const baseKm = estimateBaseWeeklyKm(profile);
    // Conservative weekly build heuristic (~7% per week, with cutback every 4th week)
    const isCutback = weekNumber % 4 === 0;
    const growthFactor = isCutback ? 0.85 : Math.min(1.4, 1 + (weekNumber - 1) * 0.07);
    const weeklyKm = Math.max(6, Math.round(baseKm * growthFactor * 10) / 10);

    const runDays = DAYS_ORDER.filter((d) => available.includes(d));
    const maxRuns = Math.min(runDays.length, Math.max(1, Number(profile.frequencyPerWeek) || runDays.length));
    const chosenRunDays = runDays.slice(0, maxRuns);

    const longShare = chosenRunDays.length >= 3 ? 0.36 : chosenRunDays.length === 2 ? 0.55 : 1;
    const remainingKm = Math.max(0, weeklyKm * (1 - longShare));
    const otherCount = Math.max(1, chosenRunDays.length - 1);
    const easyPace = estimateEasyPaceSecPerKm(profile);

    const schedule = DAYS_ORDER.map((day) => {
      const runIdx = chosenRunDays.indexOf(day);
      if (runIdx === -1) {
        if (mode === 'running_plus_strength' && (day === 'Wed' || day === 'Fri') && !chosenRunDays.includes(day)) {
          const slot = times.includes('night') ? 'night' : defaultSlot;
          return {
            id: `w${weekNumber}-${day}`,
            day,
            type: 'strength',
            title: 'Optional Strength & Mobility',
            distanceKm: 0,
            durationMin: 25,
            intensity: 'moderate',
            timeSlot: slot,
            explanation: 'Optional runner-support exercises. Skip or shorten anytime if you feel fatigued.',
            completed: false
          };
        }
        return {
          id: `w${weekNumber}-${day}`,
          day,
          type: 'rest',
          title: 'Rest Day',
          distanceKm: 0,
          durationMin: 0,
          intensity: 'recovery',
          timeSlot: 'flexible',
          explanation: 'Adaptation happens during rest. Light walking or gentle stretching is fine if you want to move.',
          completed: false
        };
      }

      const isLong = runIdx === chosenRunDays.length - 1 && chosenRunDays.length >= 2;
      const isQuality = !isLong && runIdx === 1 && chosenRunDays.length >= 3 && profile.experience !== 'beginner';
      const distKm = Math.round((isLong ? weeklyKm * longShare : remainingKm / otherCount) * 10) / 10;

      const type = isLong ? 'long_run' : isQuality ? 'tempo' : 'easy_run';
      const title = isLong ? 'Long Easy Run' : isQuality ? 'Controlled Progression Run' : 'Easy Conversational Run';
      const intensity = isLong ? 'moderate' : isQuality ? 'hard' : 'easy';
      const paceHint = easyPace && type !== 'tempo'
        ? `Estimated easy pace ~${formatPaceSecPerKm(easyPace)} (based on your entered recent time).`
        : 'Keep effort conversational — you should be able to speak in short sentences.';

      const explanation = isLong
        ? `Builds aerobic endurance gradually. ${paceHint}`
        : isQuality
          ? 'Comfortably hard middle section after an easy warm-up. Dial back if tired.'
          : paceHint;

      return {
        id: `w${weekNumber}-${day}`,
        day,
        type,
        title,
        distanceKm: Math.max(2, distKm),
        durationMin: easyPace ? Math.round((Math.max(2, distKm) * easyPace) / 60) : null,
        intensity,
        timeSlot: times.includes('morning') && !times.includes('night') ? 'morning' : defaultSlot,
        explanation,
        completed: false
      };
    });

    return schedule;
  }

  function generatePlan(profile) {
    const readiness = assessPlanReadiness(profile);
    const sessions = buildWeeklySchedule(profile, 1);
    const loadFlags = detectBackToBackLoad(sessions, profile.preferredTimes);
    const durationDays = profile.planDuration === 'ongoing' ? null : Number(profile.planDuration) || 30;
    const weeklyKm = Math.round(sessions.reduce((sum, s) => sum + (s.distanceKm || 0), 0) * 10) / 10;

    return {
      id: `plan-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: 'active', // active | paused | stopped
      weekNumber: 1,
      durationDays,
      durationLabel: profile.planDuration === 'ongoing' ? 'Ongoing (until stopped)' : `${durationDays} days`,
      goalDistance: profile.goalDistance || 'none',
      goalLabel: formatGoalLabel(profile.goalTarget, profile.customGoalMinutes, profile.goalDistance || 'none'),
      planMode: profile.planMode || 'running_only',
      weeklyTargetKm: weeklyKm,
      easyPaceSecPerKm: estimateEasyPaceSecPerKm(profile),
      readinessWarnings: readiness.warnings,
      missingInputs: readiness.missing,
      recoveryFlags: loadFlags,
      sessions,
      engineNote: 'Generated deterministically by the PACEBASE Training Engine (no AI/LLM used for calculations). Progression heuristics are general coaching guidelines, not medical advice.'
    };
  }

  function proposePlanAdjustment(currentPlan, updatedProfile) {
    const proposed = generatePlan({ ...updatedProfile });
    return {
      id: `prop-${Date.now()}`,
      createdAt: new Date().toISOString(),
      summary: `Update plan to ${proposed.planMode.replace(/_/g, ' ')} • ${proposed.weeklyTargetKm} km/week (${proposed.durationLabel})`,
      previousWeeklyKm: currentPlan ? currentPlan.weeklyTargetKm : 0,
      proposedPlan: proposed
    };
  }

  root.PaceTraining = {
    DAYS_ORDER,
    DISTANCES,
    getTimePeriod,
    buildGreeting,
    formatPaceSecPerKm,
    formatDuration,
    formatGoalLabel,
    assessPlanReadiness,
    detectBackToBackLoad,
    generatePlan,
    proposePlanAdjustment
  };
})(typeof window !== 'undefined' ? window : globalThis);
