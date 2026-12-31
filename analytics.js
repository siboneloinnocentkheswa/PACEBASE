/* PACEBASE V1.3 — Performance Analytics, Period Summaries (Week/Month/Year),
 * Heatmap, Gear Mileage & Personal Records.
 * Single deterministic calculation source shared by Home, My Runs, and Coach Cairo.
 * Never fabricates history, baselines, or GPS moving time.
 */
(function (root) {
  const PR_TARGETS = [
    { key: '5K', label: '5K', minKm: 5.0 },
    { key: '10K', label: '10K', minKm: 10.0 },
    { key: '15K', label: '15K', minKm: 15.0 },
    { key: '21.1K', label: 'Half Marathon', minKm: 21.1 },
    { key: '42.2K', label: 'Marathon', minKm: 42.2 }
  ];

  // ---------- Calendar Helpers (Timezone-Safe, Zero UTC Drift) ----------
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toYmd(y, m, d) {
    return `${y}-${pad2(m)}-${pad2(d)}`;
  }

  function parseYmd(str) {
    if (typeof str !== 'string') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
    return { y, m, d };
  }

  function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  }

  function daysInMonth(y, m) {
    if (m === 2) return isLeapYear(y) ? 29 : 28;
    if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
    return 31;
  }

  function addDaysYmd(ymd, deltaDays) {
    const p = parseYmd(ymd);
    if (!p) return ymd;
    const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + deltaDays));
    return toYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  function getWeekdayMon0(ymd) {
    const p = parseYmd(ymd);
    if (!p) return 0;
    const dt = new Date(Date.UTC(p.y, p.m - 1, p.d));
    const sun0 = dt.getUTCDay();
    return sun0 === 0 ? 6 : sun0 - 1; // 0 = Monday .. 6 = Sunday
  }

  function getLocalTodayYmd(nowDate, timeZone) {
    const d = nowDate instanceof Date ? nowDate : new Date();
    if (timeZone) {
      try {
        const parts = new Intl.DateTimeFormat('en-CA', {
          timeZone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).formatToParts(d);
        const y = Number(parts.find((p) => p.type === 'year').value);
        const m = Number(parts.find((p) => p.type === 'month').value);
        const day = Number(parts.find((p) => p.type === 'day').value);
        return toYmd(y, m, day);
      } catch (_err) {
        // Fallback to device local date if invalid timezone string
      }
    }
    return toYmd(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  function toIsoDate(d) {
    return toYmd(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  function filterValidRuns(runs) {
    return (runs || []).filter(
      (r) =>
        r &&
        Number.isFinite(r.distanceKm) &&
        r.distanceKm > 0 &&
        Number.isFinite(r.durationSec) &&
        r.durationSec > 0 &&
        parseYmd(r.date) !== null
    );
  }

  function computePaceSecPerKm(run) {
    if (!run || !(run.distanceKm > 0) || !(run.durationSec > 0)) return null;
    return run.durationSec / run.distanceKm;
  }

  function aggregateWindow(validRuns, startYmd, endYmd) {
    const inRange = validRuns.filter((r) => r.date >= startYmd && r.date <= endYmd);
    const totalKm = Math.round(inRange.reduce((s, r) => s + r.distanceKm, 0) * 100) / 100;
    const totalDurationSec = Math.round(inRange.reduce((s, r) => s + r.durationSec, 0));
    const runCount = inRange.length;
    const avgPaceSecPerKm = totalKm > 0 && totalDurationSec > 0 ? totalDurationSec / totalKm : null;
    const longestRun = inRange.length
      ? inRange.reduce((best, r) => (r.distanceKm > best.distanceKm ? r : best), inRange[0])
      : null;

    return {
      startDate: startYmd,
      endDate: endYmd,
      totalKm,
      totalDurationSec,
      runCount,
      avgPaceSecPerKm,
      longestRunKm: longestRun ? longestRun.distanceKm : 0,
      longestRunDate: longestRun ? longestRun.date : null
    };
  }

  /* Computes Week (Mon-based), Month (calendar month), and Year (calendar year)
   * with FAIR elapsed-portion comparisons (comparing Mon..today vs prev Mon..same weekday,
   * day 1..D vs prev month day 1..min(D, prevDays), Jan 1..today vs prev Jan 1..same M/D).
   */
  function computePeriodSummaries(runs, nowDate, timeZone) {
    const valid = filterValidRuns(runs);
    const todayYmd = getLocalTodayYmd(nowDate, timeZone);
    const today = parseYmd(todayYmd);

    // 1. WEEK (Monday start)
    const wd = getWeekdayMon0(todayYmd); // 0..6
    const weekStart = addDaysYmd(todayYmd, -wd);
    const weekFullEnd = addDaysYmd(weekStart, 6);
    const prevWeekStart = addDaysYmd(weekStart, -7);
    const prevWeekEquivEnd = addDaysYmd(prevWeekStart, wd);

    // 2. MONTH (actual calendar month)
    const monthStart = toYmd(today.y, today.m, 1);
    const monthFullEnd = toYmd(today.y, today.m, daysInMonth(today.y, today.m));
    const prevMonthY = today.m === 1 ? today.y - 1 : today.y;
    const prevMonthM = today.m === 1 ? 12 : today.m - 1;
    const prevMonthMaxD = daysInMonth(prevMonthY, prevMonthM);
    const prevMonthStart = toYmd(prevMonthY, prevMonthM, 1);
    const prevMonthEquivEnd = toYmd(prevMonthY, prevMonthM, Math.min(today.d, prevMonthMaxD));

    // 3. YEAR (actual calendar year)
    const yearStart = toYmd(today.y, 1, 1);
    const yearFullEnd = toYmd(today.y, 12, 31);
    const prevYearY = today.y - 1;
    const prevYearMaxD = daysInMonth(prevYearY, today.m);
    const prevYearStart = toYmd(prevYearY, 1, 1);
    const prevYearEquivEnd = toYmd(prevYearY, today.m, Math.min(today.d, prevYearMaxD));

    function buildPeriod(key, label, startYmd, fullEndYmd, prevStartYmd, prevEquivEndYmd) {
      const current = aggregateWindow(valid, startYmd, todayYmd);
      const previous = aggregateWindow(valid, prevStartYmd, prevEquivEndYmd);
      const isPartial = todayYmd < fullEndYmd;

      const hasPreviousData = previous.runCount > 0;
      const comparison = hasPreviousData
        ? {
            available: true,
            distanceDeltaKm: Math.round((current.totalKm - previous.totalKm) * 100) / 100,
            runCountDelta: current.runCount - previous.runCount,
            durationDeltaSec: current.totalDurationSec - previous.totalDurationSec,
            previousStartDate: prevStartYmd,
            previousEndDate: prevEquivEndYmd,
            previousTotalKm: previous.totalKm,
            previousRunCount: previous.runCount,
            isEquivalentPartial: isPartial
          }
        : {
            available: false,
            reason: current.runCount > 0 ? 'first_logged_baseline' : 'no_previous_data',
            previousStartDate: prevStartYmd,
            previousEndDate: prevEquivEndYmd,
            isEquivalentPartial: isPartial
          };

      return {
        period: key,
        label,
        asOfDate: todayYmd,
        calendarStart: startYmd,
        calendarEnd: fullEndYmd,
        isPartial,
        ...current,
        comparison
      };
    }

    return {
      asOfDate: todayYmd,
      timezone: timeZone || 'local',
      week: buildPeriod('week', 'This week', weekStart, weekFullEnd, prevWeekStart, prevWeekEquivEnd),
      month: buildPeriod('month', 'This month', monthStart, monthFullEnd, prevMonthStart, prevMonthEquivEnd),
      year: buildPeriod('year', 'This year', yearStart, yearFullEnd, prevYearStart, prevYearEquivEnd)
    };
  }

  function formatDurationCompact(totalSec) {
    if (!Number.isFinite(totalSec) || totalSec <= 0) return '0:00';
    const sec = Math.round(totalSec);
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}:${pad2(m)}:${pad2(s)}`;
    return `${m}:${pad2(s)}`;
  }

  function formatPeriodSummarySentence(summary, unit = 'km') {
    const scope = summary.period === 'week' ? 'this week' : summary.period === 'year' ? 'this year' : 'this month';
    if (!summary || summary.runCount === 0) {
      return `No runs logged ${scope} yet — your total updates as soon as you add one.`;
    }
    const dist = formatDistance(summary.totalKm, unit);
    const dur = formatDurationCompact(summary.totalDurationSec);
    const runsWord = summary.runCount === 1 ? '1 run' : `${summary.runCount} runs`;
    if (summary.period === 'week') {
      return `This week you've completed ${runsWord} covering ${dist} in ${dur}.`;
    }
    if (summary.period === 'year') {
      return `This year you've logged ${runsWord} covering ${dist} in ${dur}.`;
    }
    return `This month you ran ${dist} in ${dur} across ${runsWord}.`;
  }

  function formatComparisonText(summary, unit = 'km') {
    const cmp = summary && summary.comparison;
    if (!cmp) return '';
    const prevName = summary.period === 'week' ? 'last week' : summary.period === 'year' ? 'last year' : 'last month';
    const suffix = cmp.isEquivalentPartial ? ' (same point in period)' : '';

    if (!cmp.available) {
      if (cmp.reason === 'first_logged_baseline') {
        return `First logged ${summary.period} — baseline established.`;
      }
      return `No prior ${summary.period} data yet for comparison.`;
    }

    const rawDelta = unit === 'mi' ? cmp.distanceDeltaKm * 0.621371 : cmp.distanceDeltaKm;
    const absDelta = Math.abs(rawDelta).toFixed(1);
    const sign = rawDelta > 0.04 ? '+' : rawDelta < -0.04 ? '-' : '';
    const distText = sign ? `${sign}${absDelta} ${unit}` : `Same distance`;

    const runDelta = cmp.runCountDelta;
    const runText = runDelta === 0
      ? ''
      : runDelta > 0
        ? ` • ${runDelta} more ${runDelta === 1 ? 'run' : 'runs'}`
        : ` • ${Math.abs(runDelta)} fewer ${Math.abs(runDelta) === 1 ? 'run' : 'runs'}`;

    return `${distText} vs. ${prevName}${suffix}${runText}`;
  }

  // ---------- Existing Summary, Heatmap, Breakdown, Gear & PRs ----------
  function computeSummary(runs, nowDate, timeZone) {
    const valid = filterValidRuns(runs);
    const totalKm = valid.reduce((s, r) => s + r.distanceKm, 0);
    const totalSec = valid.reduce((s, r) => s + r.durationSec, 0);

    const periods = computePeriodSummaries(valid, nowDate, timeZone);
    const avgPaceSecPerKm = totalKm > 0 ? totalSec / totalKm : null;
    const bestPaceRun = valid.length
      ? valid.reduce((best, r) => (computePaceSecPerKm(r) < computePaceSecPerKm(best) ? r : best), valid[0])
      : null;

    // 6-week rolling distance buckets using timezone-safe Monday boundaries
    const weeklyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const ws = addDaysYmd(periods.week.calendarStart, -i * 7);
      const we = addDaysYmd(ws, 6);
      const agg = aggregateWindow(valid, ws, we);
      const p = parseYmd(ws);
      weeklyTrend.push({
        label: `${p.d}/${p.m}`,
        km: Math.round(agg.totalKm * 10) / 10
      });
    }

    return {
      runCount: valid.length,
      totalKm: Math.round(totalKm * 100) / 100,
      totalSec,
      weeklyKm: periods.week.totalKm,
      monthlyKm: periods.month.totalKm,
      yearlyKm: periods.year.totalKm,
      weeklyRunCount: periods.week.runCount,
      avgPaceSecPerKm,
      bestPaceSecPerKm: bestPaceRun ? computePaceSecPerKm(bestPaceRun) : null,
      weeklyTrend,
      activeWeeksInLast6: weeklyTrend.filter((w) => w.km > 0).length
    };
  }

  function computeHeatmap(runs, weeks = 12, nowDate, timeZone) {
    const valid = filterValidRuns(runs);
    const byDate = {};
    for (const r of valid) {
      byDate[r.date] = (byDate[r.date] || 0) + r.distanceKm;
    }

    const totalDays = weeks * 7;
    const todayYmd = getLocalTodayYmd(nowDate, timeZone);
    const startYmd = addDaysYmd(todayYmd, -(totalDays - 1));

    const cells = [];
    for (let i = 0; i < totalDays; i++) {
      const iso = addDaysYmd(startYmd, i);
      const km = Math.round((byDate[iso] || 0) * 100) / 100;
      let level = 0;
      if (km > 0 && km < 5) level = 1;
      else if (km >= 5 && km < 10) level = 2;
      else if (km >= 10 && km < 18) level = 3;
      else if (km >= 18) level = 4;
      cells.push({ date: iso, km, level });
    }
    return cells;
  }

  function computeRunTypeBreakdown(runs) {
    const valid = filterValidRuns(runs);
    const buckets = [
      { key: 'easy', label: 'Easy / Recovery', color: '#22c55e', km: 0, count: 0 },
      { key: 'long', label: 'Long Run', color: '#38bdf8', km: 0, count: 0 },
      { key: 'tempo', label: 'Tempo / Progression', color: '#f59e0b', km: 0, count: 0 },
      { key: 'race', label: 'Race / Time Trial', color: '#ef4444', km: 0, count: 0 },
      { key: 'treadmill', label: 'Treadmill', color: '#a78bfa', km: 0, count: 0 }
    ];
    let totalKm = 0;
    for (const r of valid) {
      const t = String(r.runType || '').toLowerCase();
      let target = buckets[0];
      if (t.includes('long')) target = buckets[1];
      else if (t.includes('tempo') || t.includes('progression')) target = buckets[2];
      else if (t.includes('race') || t.includes('trial')) target = buckets[3];
      else if (t.includes('treadmill')) target = buckets[4];
      target.km += r.distanceKm;
      target.count += 1;
      totalKm += r.distanceKm;
    }
    const items = buckets.map((b) => ({
      ...b,
      km: Math.round(b.km * 10) / 10,
      pct: totalKm > 0 ? Math.round((b.km / totalKm) * 100) : 0
    }));
    const hardKm = buckets[2].km + buckets[3].km;
    const hardPct = totalKm > 0 ? Math.round((hardKm / totalKm) * 100) : 0;
    const coachingNote = valid.length >= 4 && hardPct >= 40
      ? `${hardPct}% of your logged distance is tempo or race effort. Consider adding a couple of easy conversational runs to support recovery.`
      : '';
    return { totalKm: Math.round(totalKm * 10) / 10, items, hardPct, coachingNote };
  }

  function computeShoeMileage(shoes, runs) {
    const validRuns = filterValidRuns(runs);
    return (shoes || []).map((shoe) => {
      const loggedKm = validRuns
        .filter((r) => r.shoeId === shoe.id)
        .reduce((s, r) => s + r.distanceKm, 0);
      const totalKm = Math.round(((Number(shoe.initialKm) || 0) + loggedKm) * 10) / 10;
      const maxKm = Number(shoe.maxKm) > 0 ? Number(shoe.maxKm) : 650;
      const pct = Math.min(100, Math.round((totalKm / maxKm) * 100));
      return {
        ...shoe,
        loggedKm: Math.round(loggedKm * 10) / 10,
        totalKm,
        maxKm,
        pct,
        nearLimit: pct >= 85
      };
    });
  }

  function computePersonalRecords(runs) {
    const valid = filterValidRuns(runs);
    return PR_TARGETS.map((target) => {
      const candidates = valid.filter((r) => r.distanceKm >= target.minKm - 0.05 && r.distanceKm <= target.minKm * 1.15);
      if (candidates.length === 0) {
        return { key: target.key, label: target.label, hasRecord: false, timeSec: null, date: null, basis: null, sourceRunId: null };
      }
      let best = null;
      for (const r of candidates) {
        const isExact = Math.abs(r.distanceKm - target.minKm) <= 0.25;
        const estSec = isExact ? r.durationSec : (r.durationSec / r.distanceKm) * target.minKm;
        if (!best || estSec < best.timeSec) {
          best = {
            key: target.key,
            label: target.label,
            hasRecord: true,
            timeSec: Math.round(estSec),
            paceSecPerKm: estSec / target.minKm,
            date: r.date,
            basis: isExact ? 'manual_entry' : 'scaled_from_manual',
            sourceRunId: r.id,
            sourceDistanceKm: r.distanceKm
          };
        }
      }
      return best;
    });
  }

  function formatDistance(km, unit = 'km') {
    if (!Number.isFinite(km)) return `0 ${unit}`;
    const v = unit === 'mi' ? km * 0.621371 : km;
    return `${v.toFixed(v >= 100 ? 0 : 1)} ${unit}`;
  }

  root.PaceAnalytics = {
    PR_TARGETS,
    getLocalTodayYmd,
    isLeapYear,
    daysInMonth,
    computePaceSecPerKm,
    computePeriodSummaries,
    formatPeriodSummarySentence,
    formatComparisonText,
    computeSummary,
    computeHeatmap,
    computeRunTypeBreakdown,
    computeShoeMileage,
    computePersonalRecords,
    formatDistance,
    toIsoDate
  };
})(typeof window !== 'undefined' ? window : globalThis);
