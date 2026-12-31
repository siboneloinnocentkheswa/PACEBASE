/* PACEBASE V1 — Race Discovery Client & Separate Search-Intent Splitter
 * Never fabricates race events. When no backend Worker URL is configured,
 * explicitly reports BACKEND_NOT_CONNECTED instead of returning mock races.
 */
(function (root) {
  const DISTANCE_PATTERNS = [
    { key: '5K', re: /\b5\s?k(m)?\b/i },
    { key: '10K', re: /\b10\s?k(m)?\b/i },
    { key: '15K', re: /\b15\s?k(m)?\b/i },
    { key: '21.1K', re: /\b(half[\s-]?marathon|21\.?1\s?k(m)?|21\s?k(m)?)\b/i },
    { key: '42.2K', re: /\b(full\s+)?marathon\b|\b42\.?2\s?k(m)?\b/i },
    { key: '50K', re: /\b(50\s?k(m)?|ultra(\s+marathon)?)\b/i }
  ];

  /* Splits a multi-distance query such as:
   * "Find a 5K race and a marathon in Johannesburg next month"
   * into independent query intents so results are never mixed.
   */
  function splitSearchIntents(rawQuery, fallbackFilters = {}) {
    const text = String(rawQuery || '').trim();
    const matched = [];

    for (const dp of DISTANCE_PATTERNS) {
      if (dp.re.test(text)) {
        // Avoid matching "marathon" inside "half marathon" or "ultra marathon"
        if (dp.key === '42.2K') {
          const stripped = text.replace(/\b(half|ultra)[\s-]?marathon\b/gi, '');
          if (!/\b(full\s+)?marathon\b|\b42\.?2\s?k(m)?\b/i.test(stripped)) continue;
        }
        matched.push(dp.key);
      }
    }

    const distances = matched.length > 0
      ? matched
      : (fallbackFilters.distance && fallbackFilters.distance !== 'all' ? [fallbackFilters.distance] : ['all']);

    return distances.map((distance, idx) => ({
      intentId: `intent-${idx + 1}-${distance}`,
      rawQuery: text,
      distance,
      location: (fallbackFilters.location || '').trim(),
      country: (fallbackFilters.country || '').trim().toUpperCase(),
      dateFrom: fallbackFilters.dateFrom || '',
      dateTo: fallbackFilters.dateTo || '',
      eventType: fallbackFilters.eventType || 'all'
    }));
  }

  async function searchRaces(backendUrl, rawQuery, filters = {}) {
    const intents = splitSearchIntents(rawQuery, filters);
    const cleanBase = String(backendUrl || '').trim().replace(/\/+$/, '');

    if (!cleanBase) {
      return {
        ok: false,
        code: 'BACKEND_NOT_CONNECTED',
        intents,
        groups: [],
        message: 'Live race discovery is not connected yet. Configure your pacebase-api Cloudflare Worker URL in Settings to run verified searches. No demo races are shown as real events.'
      };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        ok: false,
        code: 'OFFLINE',
        intents,
        groups: [],
        message: 'You are currently offline. Live race discovery requires an internet connection.'
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(`${cleanBase}/api/races/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: rawQuery, intents }),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (res.status === 429) {
        return { ok: false, code: 'RATE_LIMITED', intents, groups: [], message: 'Rate limit reached. Please wait a moment before searching again.' };
      }
      if (!res.ok) {
        return { ok: false, code: 'API_ERROR', intents, groups: [], message: `Race search service returned HTTP ${res.status}.` };
      }

      const data = await res.json();
      if (!data || !Array.isArray(data.groups)) {
        return { ok: false, code: 'INVALID_RESPONSE', intents, groups: [], message: 'Unexpected response format from race search backend.' };
      }
      return {
        ok: true,
        code: data.groups.some((g) => (g.events || []).length > 0) ? 'OK' : 'NO_VERIFIED_RESULTS',
        intents,
        groups: data.groups,
        message: data.message || ''
      };
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err && err.name === 'AbortError';
      return {
        ok: false,
        code: isTimeout ? 'TIMEOUT' : 'API_ERROR',
        intents,
        groups: [],
        message: isTimeout
          ? 'The race search request timed out. Please try again.'
          : 'Could not reach the pacebase-api backend. Check your Worker URL and CORS configuration.'
      };
    }
  }

  root.PaceRaces = {
    splitSearchIntents,
    searchRaces
  };
})(typeof window !== 'undefined' ? window : globalThis);
