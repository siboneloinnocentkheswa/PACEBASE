/* PACEBASE V1.4 — Reusable Pre-Rendered 3D Exercise Video Player
 * K-Apps Studio | Lightweight vanilla HTML/CSS/JS (Zero Three.js)
 *
 * Features:
 * - Lazy-loaded HTML5 <video> with WebM primary + MP4 fallback + poster image
 * - Play, Pause, Restart, Speed (0.5x / 1x / 1.25x), Loop toggle, Camera views
 * - Never autoplays with sound (muted + playsinline)
 * - Respects prefers-reduced-motion
 * - IntersectionObserver + visibilitychange auto-pause for low-RAM Android devices
 * - Single active player instance (prevents simultaneous video decoding)
 * - Timeline-synced movement phases strictly driven by video.currentTime
 * - Honest fallback when genuine 3D assets are pending or fail to load
 */
(function (root) {
  let activeInstance = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function prefersReducedMotion() {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function destroyActive() {
    if (activeInstance) {
      activeInstance.destroy();
      activeInstance = null;
    }
  }

  function mount(container, exercise, opts = {}) {
    if (!container || !exercise) return null;
    destroyActive();

    const state = {
      exercise,
      viewKey: opts.viewKey || (exercise.media && exercise.media.defaultView) || 'side',
      speed: opts.speed || 1,
      loop: opts.loop !== false,
      destroyed: false,
      observer: null,
      video: null,
      onVisibilityChange: null
    };

    const instance = {
      getState: () => ({ ...state, video: undefined, observer: undefined }),
      setView(nextKey) {
        if (state.destroyed || nextKey === state.viewKey) return;
        state.viewKey = nextKey;
        render();
      },
      setSpeed(nextSpeed) {
        const s = [0.5, 1, 1.25].includes(nextSpeed) ? nextSpeed : 1;
        state.speed = s;
        if (state.video) {
          state.video.playbackRate = s;
          syncPhase();
        }
        container.querySelectorAll('[data-ex-speed]').forEach((b) => {
          const active = Number(b.getAttribute('data-ex-speed')) === s;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        });
      },
      toggleLoop() {
        state.loop = !state.loop;
        if (state.video) state.video.loop = state.loop;
        const btn = container.querySelector('[data-ex-loop]');
        if (btn) {
          btn.classList.toggle('active', state.loop);
          btn.setAttribute('aria-pressed', String(state.loop));
          btn.textContent = state.loop ? 'Loop: On' : 'Loop: Off';
        }
      },
      play() {
        if (state.video) {
          state.video.muted = true;
          state.video.playbackRate = state.speed;
          const p = state.video.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      },
      pause() {
        if (state.video && !state.video.paused) state.video.pause();
      },
      restart() {
        if (state.video) {
          state.video.currentTime = 0;
          syncPhase();
          instance.play();
        }
      },
      destroy() {
        if (state.destroyed) return;
        state.destroyed = true;
        if (state.observer) {
          state.observer.disconnect();
          state.observer = null;
        }
        if (state.onVisibilityChange && typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', state.onVisibilityChange);
          state.onVisibilityChange = null;
        }
        if (state.video) {
          try {
            state.video.pause();
            state.video.removeAttribute('src');
            state.video.querySelectorAll('source').forEach((s) => s.remove());
            state.video.load();
          } catch (_err) {
            // Safe cleanup across browsers
          }
          state.video = null;
        }
      }
    };

    function syncPhase() {
      const bar = container.querySelector('[data-ex-phase]');
      if (!bar) return;
      if (!state.video || !Array.isArray(exercise.phaseTimeline) || exercise.phaseTimeline.length === 0) {
        return;
      }
      const seg = PaceExercises.getActivePhaseAtTime(exercise, state.video.currentTime);
      if (seg) {
        bar.innerHTML = `<span class="ex3d-phase-name">${esc(seg.label)}</span><span class="ex3d-phase-cue">${esc(seg.cue || '')}</span>`;
      }
    }

    function updatePlayBtn() {
      const btn = container.querySelector('[data-ex-play]');
      if (!btn || !state.video) return;
      const playing = !state.video.paused && !state.video.ended;
      btn.textContent = playing ? 'Pause' : 'Play';
      btn.setAttribute('aria-pressed', String(playing));
    }

    function renderFallback(reasonText) {
      const resolved = PaceExercises.resolveMedia(exercise, state.viewKey);
      const specParts = [];
      if (resolved.targetResolution) specParts.push(resolved.targetResolution);
      if (resolved.durationSec) specParts.push(`~${resolved.durationSec}s loop`);
      if (resolved.recommendedMaxMb) specParts.push(`≤${resolved.recommendedMaxMb} MB`);
      const viewLabel = resolved.activeViewLabel || 'Side Profile';

      container.innerHTML = `
        <div class="ex3d-player" data-ex-player="${esc(exercise.id)}">
          <div class="ex3d-stage ex3d-fallback">
            ${resolved.posterUrl ? `<img class="ex3d-poster" src="${esc(resolved.posterUrl)}" alt="${esc(exercise.name)} poster frame" loading="lazy" />` : ''}
            <div class="ex3d-fallback-body">
              <span class="badge warn">${exercise.isPilot ? '3D Pilot • Asset Pending' : '3D Asset Pending'}</span>
              <h3 class="ex3d-fallback-title">${esc(exercise.name)}</h3>
              <p class="small muted ex3d-fallback-copy">${esc(reasonText)}</p>
              <div class="ex3d-spec-row">
                <span class="ex3d-spec-chip">${esc(viewLabel)}</span>
                ${specParts.map((s) => `<span class="ex3d-spec-chip">${esc(s)}</span>`).join('')}
                <span class="ex3d-spec-chip">WebM + MP4</span>
              </div>
              <p class="small dim" style="margin:6px 0 0;">No flat SVG or fake CSS movement is substituted as a 3D demo. Follow the written phases &amp; cues below.</p>
            </div>
          </div>
          ${Array.isArray(resolved.views) && resolved.views.length > 1 ? `
            <div class="ex3d-view-bar" role="group" aria-label="Planned camera views">
              ${resolved.views.map((v) => `<button type="button" class="chip ${v.key === state.viewKey ? 'active' : ''}" data-ex-view="${esc(v.key)}">${esc(v.label)}</button>`).join('')}
            </div>
          ` : ''}
        </div>
      `;
      container.querySelectorAll('[data-ex-view]').forEach((b) => {
        b.onclick = () => instance.setView(b.getAttribute('data-ex-view'));
      });
    }

    function render() {
      const resolved = PaceExercises.resolveMedia(exercise, state.viewKey);
      if (!resolved.available) {
        renderFallback('Pre-rendered cinematic 3D video has not been added yet. Drop the approved WebM/MP4 and poster into the exercise asset folder to activate playback.');
        return;
      }

      const hasVerifiedSync = Array.isArray(exercise.phaseTimeline) && exercise.phaseTimeline.length > 0;
      const reduced = prefersReducedMotion();

      container.innerHTML = `
        <div class="ex3d-player" data-ex-player="${esc(exercise.id)}">
          <div class="ex3d-stage">
            <div class="ex3d-loader" data-ex-loader aria-live="polite">Loading 3D demo…</div>
            <video
              class="ex3d-video"
              muted
              playsinline
              preload="metadata"
              ${state.loop ? 'loop' : ''}
              ${resolved.posterUrl ? `poster="${esc(resolved.posterUrl)}"` : ''}
              aria-label="${esc(exercise.name)} 3D exercise demonstration (${esc(resolved.activeViewLabel)})"
            >
              ${resolved.webmUrl ? `<source src="${esc(resolved.webmUrl)}" type="video/webm" />` : ''}
              ${resolved.mp4Url ? `<source src="${esc(resolved.mp4Url)}" type="video/mp4" />` : ''}
            </video>
            ${hasVerifiedSync ? `<div class="ex3d-phase-bar" data-ex-phase><span class="ex3d-phase-name">${esc(exercise.phaseTimeline[0].label)}</span><span class="ex3d-phase-cue">${esc(exercise.phaseTimeline[0].cue || '')}</span></div>` : ''}
          </div>

          <div class="ex3d-controls" role="group" aria-label="Video playback controls">
            <div class="row" style="gap:6px;">
              <button type="button" class="btn btn-sm btn-primary" data-ex-play aria-pressed="false">Play</button>
              <button type="button" class="btn btn-sm" data-ex-restart>Restart</button>
              <button type="button" class="btn btn-sm ${state.loop ? 'active' : ''}" data-ex-loop aria-pressed="${state.loop}">${state.loop ? 'Loop: On' : 'Loop: Off'}</button>
            </div>
            <div class="ex3d-speed-group" role="group" aria-label="Playback speed">
              ${[0.5, 1, 1.25].map((sp) => `<button type="button" class="chip ${state.speed === sp ? 'active' : ''}" data-ex-speed="${sp}" aria-pressed="${state.speed === sp}">${sp}x</button>`).join('')}
            </div>
          </div>

          ${Array.isArray(resolved.views) && resolved.views.length > 1 ? `
            <div class="ex3d-view-bar" role="group" aria-label="Camera views">
              ${resolved.views.map((v) => `<button type="button" class="chip ${v.key === state.viewKey ? 'active' : ''}" data-ex-view="${esc(v.key)}">${esc(v.label)}</button>`).join('')}
            </div>
          ` : ''}

          <div class="small dim" style="margin-top:6px;">
            ${hasVerifiedSync ? 'Phase labels are synced directly to the video timeline.' : 'Phase timeline sync will activate once verified timestamps are attached to this video.'}
            ${reduced ? ' • Reduced motion enabled (manual Play).' : ''}
          </div>
        </div>
      `;

      const video = container.querySelector('video');
      const loader = container.querySelector('[data-ex-loader]');
      state.video = video;
      video.muted = true;
      video.playbackRate = state.speed;
      video.loop = state.loop;

      video.addEventListener('loadstart', () => { if (loader) loader.classList.add('show'); });
      video.addEventListener('waiting', () => { if (loader) loader.classList.add('show'); });
      video.addEventListener('canplay', () => { if (loader) loader.classList.remove('show'); });
      video.addEventListener('playing', () => { if (loader) loader.classList.remove('show'); updatePlayBtn(); syncPhase(); });
      video.addEventListener('pause', updatePlayBtn);
      video.addEventListener('ended', updatePlayBtn);
      video.addEventListener('timeupdate', syncPhase);
      video.addEventListener('seeked', syncPhase);
      video.addEventListener('ratechange', syncPhase);
      video.addEventListener('error', () => {
        if (loader) loader.classList.remove('show');
        renderFallback('The 3D video asset could not be loaded right now. Check your connection or verify the asset path.');
      });

      container.querySelector('[data-ex-play]').onclick = () => {
        if (video.paused || video.ended) instance.play(); else instance.pause();
      };
      container.querySelector('[data-ex-restart]').onclick = () => instance.restart();
      container.querySelector('[data-ex-loop]').onclick = () => instance.toggleLoop();
      container.querySelectorAll('[data-ex-speed]').forEach((b) => {
        b.onclick = () => instance.setSpeed(Number(b.getAttribute('data-ex-speed')));
      });
      container.querySelectorAll('[data-ex-view]').forEach((b) => {
        b.onclick = () => instance.setView(b.getAttribute('data-ex-view'));
      });

      // Auto-pause when scrolled off-screen (mobile RAM & battery safeguard)
      if (typeof IntersectionObserver !== 'undefined') {
        state.observer = new IntersectionObserver((entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting && state.video && !state.video.paused) {
              state.video.pause();
            }
          }
        }, { threshold: 0.2 });
        state.observer.observe(video);
      }

      // Auto-pause when browser tab/app is backgrounded
      if (typeof document !== 'undefined') {
        state.onVisibilityChange = () => {
          if (document.hidden && state.video && !state.video.paused) {
            state.video.pause();
          }
        };
        document.addEventListener('visibilitychange', state.onVisibilityChange);
      }

      // Respect reduced motion: never auto-start when user prefers reduced motion
      if (!reduced && opts.autoplayMuted === true) {
        instance.play();
      }
    }

    activeInstance = instance;
    render();
    return instance;
  }

  root.PaceExercisePlayer = {
    mount,
    destroyActive,
    prefersReducedMotion
  };
})(typeof window !== 'undefined' ? window : globalThis);
