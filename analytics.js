/* PACEBASE V1 — Performance Analytics & Personal Records Engine
 * Strictly derived from stored manual runs. Never fabricates history or PRs.
 */
(function (root) {
  const PR_TARGETS = [
    { key: '5K', label: '5K', minKm: 5.0 },
    { key: '10K', label: '10K', minKm: 10.0 },
    { key: '15K', label: '15K', minKm: 15.0 },
    { key: '21.1K', label: 'Half Marathon', minKm: 21.1 },
    { key: '42.2K', label: 'Marathon', minKm: 42.2 }
  ];

  function startOfWeek(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay(); // 0 Sun..6 Sat
    const diff = (day === 0 ? -6 : 1) - day;
    d.setDate(d.getDate() + diff);
    return d;
  }

  function toIsoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function computePaceSecPerKm(run) {
    if (!run || !(run.distanceKm > 0) || !(run.durationSec > 0)) return null;
    return run.durationSec / run.distanceKm;
  }

  function computeSummary(runs) {
    const valid = (runs || []).filter((r) => r && r.distanceKm > 0 && r.durationSec > 0);
    const totalKm = valid.reduce((s, r) => s + r.distanceKm, 0);
    const totalSec = valid.reduce((s, r) => s + r.durationSec, 0);

    const now = new Date();
    const thisWeekStart = startOfWeek(now);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const weekRuns = valid.filter((r) => new Date(r.date + 'T00:00:00') >= thisWeekStart);
    const monthRuns = valid.filter((r) => new Date(r.date + 'T00:00:00') >= monthStart);

    const weeklyKm = weekRuns.reduce((s, r) => s + r.distanceKm, 0);
    const monthlyKm = monthRuns.reduce((s, r) => s + r.distanceKm, 0);

    const avgPaceSecPerKm = totalKm > 0 ? totalSec / totalKm : null;
    const bestPaceRun = valid.length
      ? valid.reduce((best, r) => {
          const p = computePaceSecPerKm(r);
          const bp = computePaceSecPerKm(best);
          return p < bp ? r : best;
        }, valid[0])
      : null;

    // 6-week rolling distance buckets for trend chart
    const weeklyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const ws = new Date(thisWeekStart);
      ws.setDate(ws.getDate() - i * 7);
      const we = new Date(ws);
      we.setDate(we.getDate() + 7);
      const km = valid
        .filter((r) => {
          const rd = new Date(r.date + 'T00:00:00');
          return rd >= ws && rd < we;
        })
        .reduce((s, r) => s + r.distanceKm, 0);
      weeklyTrend.push({
        label: `${ws.getDate()}/${ws.getMonth() + 1}`,
        km: Math.round(km * 10) / 10
      });
    }

    const activeWeeks = weeklyTrend.filter((w) => w.km > 0).length;

    return {
      runCount: valid.length,
      totalKm: Math.round(totalKm * 100) / 100,
      totalSec,
      weeklyKm: Math.round(weeklyKm * 100) / 100,
      monthlyKm: Math.round(monthlyKm * 100) / 100,
      weeklyRunCount: weekRuns.length,
      avgPaceSecPerKm,
      bestPaceSecPerKm: bestPaceRun ? computePaceSecPerKm(bestPaceRun) : null,
      weeklyTrend,
      activeWeeksInLast6: activeWeeks
    };
  }

  /* Personal Records:
   * Only computed when a logged run actually covered >= target distance.
   * For a run slightly longer than the exact distance (within +10%), pace-scaled
   * equivalent time is explicitly labeled 'scaled_manual'. Exact matches (within 0.25 km)
   * are labeled 'manual_entry'. Never extrapolates shorter runs upward.
   */
  function computePersonalRecords(runs) {
    const valid = (runs || []).filter((r) => r && r.distanceKm > 0 && r.durationSec > 0);
    return PR_TARGETS.map((target) => {
      const candidates = valid.filter((r) => r.distanceKm >= target.minKm - 0.05 && r.distanceKm <= target.minKm * 1.15);
      if (candidates.length === 0) {
        return {
          key: target.key,
          label: target.label,
          hasRecord: false,
          timeSec: null,
          date: null,
          basis: null,
          sourceRunId: null
        };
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
    computePaceSecPerKm,
    computeSummary,
    computePersonalRecords,
    formatDistance,
    toIsoDate
  };
})(typeof window !== 'undefined' ? window : globalThis);
