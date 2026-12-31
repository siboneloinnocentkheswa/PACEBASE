/* PACEBASE V1.4 — Exercise Asset Management Architecture
 * K-Apps Studio | Pre-rendered 3D Human Demonstration System
 *
 * Replaces flat CSS/SVG shape animations with structured metadata for
 * pre-rendered 720p WebM/MP4 3D studio videos + poster images.
 * Honest provenance: never marks an exercise as 'ready' or professionally
 * reviewed until genuine assets and verification actually exist.
 */
(function (root) {
  const ASSET_BASE = './assets/exercises';

  function buildExpectedMedia(id, opts) {
    return {
      status: opts.status || 'awaiting_3d_asset', // 'ready' | 'awaiting_3d_asset'
      webmUrl: opts.webmUrl || null,
      mp4Url: opts.mp4Url || null,
      posterUrl: opts.posterUrl || null,
      expectedPaths: {
        webm: `${ASSET_BASE}/${id}/side.webm`,
        mp4: `${ASSET_BASE}/${id}/side.mp4`,
        poster: `${ASSET_BASE}/${id}/poster.jpg`
      },
      targetResolution: '1280x720 (720p 16:9)',
      fps: opts.fps || 30,
      durationSec: opts.durationSec || null,
      recommendedMaxMb: opts.recommendedMaxMb || 2.5,
      defaultView: opts.defaultView || 'side',
      cameraViews: opts.cameraViews || [{ key: 'side', label: 'Side View', webmUrl: null, mp4Url: null, posterUrl: null }],
      lightingProfile: 'Dark matte charcoal studio (#0c0e10–#181c22), soft key + cool rim + grounded contact shadow',
      provenance: opts.provenance || 'No 3D asset bundled yet — ready for Blender/licensed pre-rendered 720p WebM/MP4 drop-in.',
      professionalReviewStatus: 'unreviewed' // 'unreviewed' | 'reviewed'
    };
  }

  const EXERCISES = [
    {
      id: 'bodyweight-squat',
      name: 'Bodyweight Squat',
      category: 'strength',
      isPilot: true,
      description: 'Foundational lower-body strength pattern supporting knee, hip, and ankle control for runners.',
      difficulty: 'Beginner',
      primaryMuscles: ['Quadriceps', 'Glutes', 'Hamstrings'],
      secondaryMuscles: ['Core', 'Calves'],
      suggestedSets: 3,
      suggestedReps: '10–12 reps',
      suggestedRestSec: 30,
      holdBased: false,
      easierAlternative: 'Chair-assisted squat (box squat) with shallower depth',
      modifications: [
        'Easier: Chair-assisted squat (box squat) to a comfortable height.',
        'Support: Lightly hold a wall or sturdy doorframe for balance.',
        'Progression: Pause 2 seconds at the bottom before rising.'
      ],
      phases: [
        '1. Starting position: stand with feet shoulder-width apart, toes slightly turned out.',
        '2. Controlled descent: sit hips back and down while keeping heels grounded.',
        '3. Bottom position: pause briefly at comfortable depth with neutral spine.',
        '4. Controlled return: drive through mid-foot to stand tall.'
      ],
      // Synced ONLY against the real video timeline when asset is ready.
      // Null here prevents claiming fake sync before the 3D render exists.
      phaseTimeline: null,
      expectedPhaseTimeline: [
        { startSec: 0.0, endSec: 0.8, label: 'Starting Position', cue: 'Feet shoulder-width, chest tall' },
        { startSec: 0.8, endSec: 2.3, label: 'Controlled Descent', cue: 'Sit hips back, heels grounded' },
        { startSec: 2.3, endSec: 3.0, label: 'Bottom Position', cue: 'Neutral spine, knees track toes' },
        { startSec: 3.0, endSec: 4.5, label: 'Controlled Return', cue: 'Press through mid-foot to stand' }
      ],
      cues: [
        'Keep your chest natural and spine neutral.',
        'Track knees roughly in line with toes.',
        'Extend arms slightly forward for counterbalance.'
      ],
      commonMistakes: [
        'Knees collapsing sharply inward (valgus).',
        'Heels lifting off the floor.',
        'Rushing the bottom of the movement.'
      ],
      safetyNotes: 'Stop if you feel sharp joint pain. Depth should match your comfortable range of motion.',
      media: buildExpectedMedia('bodyweight-squat', {
        durationSec: 4.5,
        fps: 30,
        recommendedMaxMb: 2.2,
        cameraViews: [
          { key: '45deg', label: '3/4 Front-Side', webmUrl: null, mp4Url: null, posterUrl: null },
          { key: 'side', label: 'Side Profile', webmUrl: null, mp4Url: null, posterUrl: null }
        ],
        defaultView: '45deg'
      })
    },
    {
      id: 'reverse-lunge',
      name: 'Reverse Lunge',
      category: 'strength',
      isPilot: true,
      description: 'Single-leg strength exercise improving hip stability, stride control, and left-right balance.',
      difficulty: 'Beginner–Intermediate',
      primaryMuscles: ['Glutes', 'Quadriceps', 'Hamstrings'],
      secondaryMuscles: ['Calves', 'Core Stabilisers'],
      suggestedSets: 2,
      suggestedReps: '8–10 reps per leg',
      suggestedRestSec: 30,
      holdBased: false,
      easierAlternative: 'Split stance static lunge holding a wall or chair for balance',
      modifications: [
        'Easier: Static split squat with one hand lightly touching a wall.',
        'Range: Shorter step-back and shallower knee bend.',
        'Progression: Alternate legs with a controlled tempo (3s down).'
      ],
      phases: [
        '1. Starting position: stand tall with weight centred.',
        '2. Controlled step back: place rear ball of foot softly behind you.',
        '3. Lowering & bottom position: bend both knees smoothly with upright torso.',
        '4. Controlled return: drive through the front mid-foot to standing.'
      ],
      phaseTimeline: null,
      expectedPhaseTimeline: [
        { startSec: 0.0, endSec: 0.7, label: 'Starting Position', cue: 'Tall posture, hips level' },
        { startSec: 0.7, endSec: 2.1, label: 'Step Back & Lower', cue: 'Front heel down, torso tall' },
        { startSec: 2.1, endSec: 2.8, label: 'Bottom Position', cue: 'Rear knee hovers above floor' },
        { startSec: 2.8, endSec: 4.4, label: 'Drive Up to Stand', cue: 'Push through front mid-foot' }
      ],
      cues: [
        'Keep weight centred over the front mid-foot.',
        'Maintain an upright torso without leaning forward excessively.',
        'Keep hips level rather than letting one side drop.'
      ],
      commonMistakes: [
        'Stepping too narrow like a tightrope (loses balance).',
        'Slamming the back knee into the floor.',
        'Pushing off the toes instead of the whole front foot.'
      ],
      safetyNotes: 'Use a wall or sturdy chair for balance whenever helpful.',
      media: buildExpectedMedia('reverse-lunge', {
        durationSec: 4.4,
        fps: 30,
        recommendedMaxMb: 2.2,
        cameraViews: [
          { key: 'side', label: 'Side Profile', webmUrl: null, mp4Url: null, posterUrl: null },
          { key: '45deg', label: '3/4 Front-Side', webmUrl: null, mp4Url: null, posterUrl: null }
        ],
        defaultView: 'side'
      })
    },
    {
      id: 'glute-bridge',
      name: 'Glute Bridge',
      category: 'strength',
      isPilot: true,
      description: 'Floor-based hip extension exercise strengthening the posterior chain with minimal joint impact.',
      difficulty: 'Beginner',
      primaryMuscles: ['Glutes', 'Hamstrings'],
      secondaryMuscles: ['Lower Core'],
      suggestedSets: 3,
      suggestedReps: '10–12 reps',
      suggestedRestSec: 25,
      holdBased: false,
      easierAlternative: 'Smaller lift range focusing on gentle glute engagement',
      modifications: [
        'Easier: Smaller lift height focusing on smooth hip control.',
        'Comfort: Place a mat or folded towel beneath your back.',
        'Progression: Single-leg glute bridge once bilateral form is solid.'
      ],
      phases: [
        '1. Starting position: lie on back, knees bent, feet flat hip-width apart.',
        '2. Lift: gently brace core and press through heels to raise hips.',
        '3. Top hold: straight line from shoulders through hips to knees.',
        '4. Controlled lowering: lower hips smoothly back to the mat.'
      ],
      phaseTimeline: null,
      expectedPhaseTimeline: [
        { startSec: 0.0, endSec: 0.8, label: 'Starting Position', cue: 'Back flat, feet hip-width' },
        { startSec: 0.8, endSec: 2.0, label: 'Lift Hips', cue: 'Drive evenly through heels' },
        { startSec: 2.0, endSec: 3.1, label: 'Top Squeeze', cue: 'Straight shoulder-to-knee line' },
        { startSec: 3.1, endSec: 4.5, label: 'Controlled Lower', cue: 'Return slowly to mat' }
      ],
      cues: [
        'Drive through your heels without gripping the floor with toes.',
        'Avoid over-arching the lower back at the top.'
      ],
      commonMistakes: [
        'Pushing hips too high using the lower back.',
        'Placing feet too far from the glutes (overloads hamstrings).'
      ],
      safetyNotes: 'Use a mat or folded towel under your back if on a hard floor.',
      media: buildExpectedMedia('glute-bridge', {
        durationSec: 4.5,
        fps: 30,
        recommendedMaxMb: 1.9,
        cameraViews: [
          { key: 'side', label: 'Side Profile (Floor Level)', webmUrl: null, mp4Url: null, posterUrl: null }
        ],
        defaultView: 'side'
      })
    },
    {
      id: 'forearm-plank',
      name: 'Forearm Plank Hold',
      category: 'strength',
      isPilot: true,
      description: 'Isometric core stability hold teaching runners to maintain torso alignment under fatigue.',
      difficulty: 'Beginner–Intermediate',
      primaryMuscles: ['Core (Abs & Obliques)', 'Shoulders'],
      secondaryMuscles: ['Glutes', 'Quadriceps'],
      suggestedSets: 2,
      suggestedReps: '20–40 sec comfortable hold',
      suggestedRestSec: 30,
      holdBased: true,
      easierAlternative: 'Incline plank with forearms on a sturdy bench or wall',
      modifications: [
        'Easier: Knee-supported forearm plank or incline plank on a bench.',
        'Duration: Shorter clean holds (10–20s) before longer sets.'
      ],
      phases: [
        '1. Set-up: elbows directly beneath shoulders, forearms parallel.',
        '2. Isometric hold: steady straight line from head through hips to heels.',
        '3. Controlled breathing: keep trunk braced without sagging or hiking hips.',
        '4. Release: lower knees gently when form starts to fade.'
      ],
      phaseTimeline: null,
      expectedPhaseTimeline: [
        { startSec: 0.0, endSec: 4.0, label: 'Isometric Hold', cue: 'Steady line • breathe normally' }
      ],
      cues: [
        'Keep neck relaxed, looking slightly ahead of your hands.',
        'Lightly squeeze glutes and abdomen.'
      ],
      commonMistakes: [
        'Holding your breath.',
        'Letting hips drop toward the floor or pike upward.'
      ],
      safetyNotes: 'Stop the hold as soon as your lower back begins to sag.',
      media: buildExpectedMedia('forearm-plank', {
        durationSec: 4.0,
        fps: 30,
        recommendedMaxMb: 1.5,
        cameraViews: [
          { key: 'side', label: 'Side Profile (Low Angle)', webmUrl: null, mp4Url: null, posterUrl: null },
          { key: '45deg', label: '3/4 Front-Side', webmUrl: null, mp4Url: null, posterUrl: null }
        ],
        defaultView: 'side'
      })
    },
    {
      id: 'calf-raise',
      name: 'Standing Calf Raise',
      category: 'strength',
      isPilot: false,
      description: 'Targets the gastrocnemius, soleus, and Achilles tendon support for running push-off.',
      difficulty: 'Beginner',
      primaryMuscles: ['Calves (Gastrocnemius & Soleus)', 'Achilles Support'],
      secondaryMuscles: ['Foot Intrinsics'],
      suggestedSets: 3,
      suggestedReps: '12–15 reps',
      suggestedRestSec: 25,
      holdBased: false,
      easierAlternative: 'Seated calf raise or shorter range of motion',
      modifications: ['Easier: Seated calf raise or shorter lift height.'],
      phases: [
        '1. Stand tall near a wall or counter for light balance.',
        '2. Press slowly up onto the balls of your feet.',
        '3. Lower heels back down over 2–3 seconds.'
      ],
      phaseTimeline: null,
      expectedPhaseTimeline: null,
      cues: [
        'Avoid bouncing at the bottom.',
        'Keep pressure spread across the ball of the big toe and little toe.'
      ],
      commonMistakes: [
        'Using momentum instead of calf strength.',
        'Rolling outward onto the ankles.'
      ],
      safetyNotes: 'Ease back if you have active Achilles or heel irritation.',
      media: buildExpectedMedia('calf-raise', { durationSec: 4.0 })
    },
    {
      id: 'hip-flexor-mobility',
      name: 'Kneeling Hip Flexor Mobility',
      category: 'mobility',
      isPilot: false,
      description: 'Gentle pelvic-tuck mobility drill to ease front-of-hip tightness after running or sitting.',
      difficulty: 'Beginner',
      primaryMuscles: ['Hip Flexors', 'Quadriceps'],
      secondaryMuscles: ['Pelvis Stabilisers'],
      suggestedSets: 2,
      suggestedReps: '30 sec per side (gentle)',
      suggestedRestSec: 15,
      holdBased: true,
      easierAlternative: 'Standing split-stance gentle pelvic tuck',
      modifications: ['Easier: Standing split-stance with a cushion if kneeling is uncomfortable.'],
      phases: [
        '1. Kneel softly with one foot forward (use a cushion under the back knee).',
        '2. Gently tuck your pelvis under until you feel a mild front-hip stretch.',
        '3. Breathe slowly and relax your shoulders.'
      ],
      phaseTimeline: null,
      expectedPhaseTimeline: null,
      cues: [
        'A mild stretch is enough — never force pain.',
        'Keep ribs stacked over hips.'
      ],
      commonMistakes: [
        'Arching the lower back instead of tucking the pelvis.',
        'Leaning aggressively forward.'
      ],
      safetyNotes: 'Mobility work supports comfort and movement; it is not guaranteed to prevent injuries.',
      media: buildExpectedMedia('hip-flexor-mobility', { durationSec: 4.0 })
    },
    {
      id: 'ankle-mobility',
      name: 'Knee-to-Wall Ankle Mobilisation',
      category: 'mobility',
      isPilot: false,
      description: 'Controlled ankle dorsiflexion rock supporting smoother stride mechanics and lower-leg comfort.',
      difficulty: 'Beginner',
      primaryMuscles: ['Ankle Joint', 'Soleus', 'Lower Calf'],
      secondaryMuscles: [],
      suggestedSets: 2,
      suggestedReps: '8–10 slow rocks per side',
      suggestedRestSec: 15,
      holdBased: false,
      easierAlternative: 'Seated ankle circles and gentle toe raises',
      modifications: ['Easier: Seated ankle circles and gentle toe raises.'],
      phases: [
        '1. Face a wall with toes a short distance away.',
        '2. Gently glide your knee forward toward the wall while keeping the heel flat.',
        '3. Return slowly and repeat without bouncing.'
      ],
      phaseTimeline: null,
      expectedPhaseTimeline: null,
      cues: [
        'Keep your heel grounded the entire time.',
        'Move smoothly in and out.'
      ],
      commonMistakes: [
        'Standing too far from the wall and lifting the heel.',
        'Letting the knee drop inward.'
      ],
      safetyNotes: 'Stop if you feel sharp pinching at the front of the ankle.',
      media: buildExpectedMedia('ankle-mobility', { durationSec: 4.0 })
    }
  ];

  function listByCategory(category) {
    if (!category || category === 'all') return EXERCISES;
    return EXERCISES.filter((e) => e.category === category);
  }

  function listPilots() {
    return EXERCISES.filter((e) => e.isPilot);
  }

  function getById(id) {
    return EXERCISES.find((e) => e.id === id) || null;
  }

  /* Returns the resolved media sources for the requested camera view. */
  function resolveMedia(exercise, viewKey) {
    if (!exercise || !exercise.media) {
      return { available: false, webmUrl: null, mp4Url: null, posterUrl: null, activeView: 'side', views: [] };
    }
    const views = Array.isArray(exercise.media.cameraViews) ? exercise.media.cameraViews : [];
    const chosen = views.find((v) => v.key === viewKey) || views.find((v) => v.key === exercise.media.defaultView) || views[0] || null;
    const webmUrl = (chosen && chosen.webmUrl) || exercise.media.webmUrl || null;
    const mp4Url = (chosen && chosen.mp4Url) || exercise.media.mp4Url || null;
    const posterUrl = (chosen && chosen.posterUrl) || exercise.media.posterUrl || null;
    const available = exercise.media.status === 'ready' && Boolean(webmUrl || mp4Url);
    return {
      available,
      status: exercise.media.status,
      webmUrl,
      mp4Url,
      posterUrl,
      activeView: chosen ? chosen.key : exercise.media.defaultView,
      activeViewLabel: chosen ? chosen.label : 'Standard View',
      views,
      targetResolution: exercise.media.targetResolution,
      durationSec: exercise.media.durationSec,
      recommendedMaxMb: exercise.media.recommendedMaxMb
    };
  }

  /* Returns the exact movement phase for a video timestamp ONLY when
   * verified phaseTimeline metadata exists (never invents sync). */
  function getActivePhaseAtTime(exercise, currentTimeSec) {
    if (!exercise || !Array.isArray(exercise.phaseTimeline) || exercise.phaseTimeline.length === 0) {
      return null;
    }
    const t = Number.isFinite(currentTimeSec) && currentTimeSec >= 0 ? currentTimeSec : 0;
    for (const seg of exercise.phaseTimeline) {
      if (t >= seg.startSec && t < seg.endSec) return seg;
    }
    return exercise.phaseTimeline[exercise.phaseTimeline.length - 1];
  }

  function getAssetBadge(exercise) {
    if (!exercise || !exercise.media) return { label: 'Asset Pending', cls: 'warn' };
    if (exercise.media.status === 'ready' && (exercise.media.webmUrl || exercise.media.mp4Url)) {
      return { label: '3D Ready', cls: 'ok' };
    }
    return exercise.isPilot
      ? { label: '3D Pilot • Asset Pending', cls: 'warn' }
      : { label: '3D Asset Pending', cls: '' };
  }

  root.PaceExercises = {
    ASSET_BASE,
    EXERCISES,
    listByCategory,
    listPilots,
    getById,
    resolveMedia,
    getActivePhaseAtTime,
    getAssetBadge
  };
})(typeof window !== 'undefined' ? window : globalThis);
