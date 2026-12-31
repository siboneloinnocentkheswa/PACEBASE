/* PACEBASE V1 — Optional Strength & Mobility Library
 * Note on asset integrity:
 * Final professionally reviewed human-figure video/Lottie assets are NOT yet
 * licensed/installed. Each item explicitly carries assetStatus: 'placeholder_svg'
 * so the player never falsely claims to be a reviewed medical/coaching video.
 */
(function (root) {
  const EXERCISES = [
    {
      id: 'bodyweight-squat',
      name: 'Bodyweight Squat',
      category: 'strength',
      difficulty: 'Beginner',
      primaryMuscles: ['Quadriceps', 'Glutes', 'Hamstrings'],
      suggestedSets: 3,
      suggestedReps: '10–12 reps',
      suggestedRestSec: 30,
      easierAlternative: 'Chair-assisted squat (box squat) with shallower depth',
      phases: [
        '1. Stand with feet roughly shoulder-width apart and toes slightly turned out.',
        '2. Lower smoothly by sitting hips back while keeping heels grounded.',
        '3. Pause briefly at a comfortable depth, then press through mid-foot to stand.'
      ],
      cues: [
        'Keep your chest natural and spine neutral.',
        'Track knees roughly in line with toes.',
        'Move at a controlled pace — exhale as you stand.'
      ],
      commonMistakes: [
        'Knees collapsing sharply inward.',
        'Heels lifting off the floor.',
        'Rushing the bottom of the movement.'
      ],
      safetyNotes: 'Stop if you feel sharp joint pain. Depth should match your comfortable range of motion.',
      assetStatus: 'placeholder_svg',
      assetUrl: null
    },
    {
      id: 'reverse-lunge',
      name: 'Reverse Lunge',
      category: 'strength',
      difficulty: 'Beginner–Intermediate',
      primaryMuscles: ['Glutes', 'Quadriceps', 'Calves'],
      suggestedSets: 2,
      suggestedReps: '8–10 reps per leg',
      suggestedRestSec: 30,
      easierAlternative: 'Split stance static lunge holding a wall or chair for balance',
      phases: [
        '1. Stand tall with hands on hips or near a support.',
        '2. Step one foot back softly and lower both knees comfortably.',
        '3. Push through the front foot to return to standing.'
      ],
      cues: [
        'Keep weight centred over the front mid-foot.',
        'Maintain an upright torso without leaning forward excessively.',
        'Keep hips level.'
      ],
      commonMistakes: [
        'Stepping too narrow like a tightrope (loses balance).',
        'Slamming the back knee into the floor.'
      ],
      safetyNotes: 'Use support for balance whenever helpful.',
      assetStatus: 'placeholder_svg',
      assetUrl: null
    },
    {
      id: 'calf-raise',
      name: 'Standing Calf Raise',
      category: 'strength',
      difficulty: 'Beginner',
      primaryMuscles: ['Calves (Gastrocnemius & Soleus)', 'Achilles Support'],
      suggestedSets: 3,
      suggestedReps: '12–15 reps',
      suggestedRestSec: 25,
      easierAlternative: 'Seated calf raise or shorter range of motion',
      phases: [
        '1. Stand tall near a wall or counter for light balance.',
        '2. Press slowly up onto the balls of your feet.',
        '3. Lower heels back down over 2–3 seconds.'
      ],
      cues: [
        'Avoid bouncing at the bottom.',
        'Keep pressure spread across the ball of the big toe and little toe.'
      ],
      commonMistakes: [
        'Using momentum instead of calf strength.',
        'Rolling outward onto the ankles.'
      ],
      safetyNotes: 'Ease back if you have active Achilles or heel irritation.',
      assetStatus: 'placeholder_svg',
      assetUrl: null
    },
    {
      id: 'glute-bridge',
      name: 'Glute Bridge',
      category: 'strength',
      difficulty: 'Beginner',
      primaryMuscles: ['Glutes', 'Hamstrings', 'Lower Core'],
      suggestedSets: 3,
      suggestedReps: '10–12 reps',
      suggestedRestSec: 25,
      easierAlternative: 'Smaller lift range focusing on gentle glute engagement',
      phases: [
        '1. Lie on your back with knees bent and feet flat, hip-width apart.',
        '2. Gently brace your core and lift hips until shoulders-to-knees form a straight line.',
        '3. Hold briefly, then lower with control.'
      ],
      cues: [
        'Drive through your heels.',
        'Avoid over-arching the lower back at the top.'
      ],
      commonMistakes: [
        'Pushing hips too high using the lower back.',
        'Placing feet too far from the glutes (overloads hamstrings).'
      ],
      safetyNotes: 'Use a mat or folded towel under your back if on a hard floor.',
      assetStatus: 'placeholder_svg',
      assetUrl: null
    },
    {
      id: 'forearm-plank',
      name: 'Forearm Plank Hold',
      category: 'strength',
      difficulty: 'Beginner–Intermediate',
      primaryMuscles: ['Core', 'Shoulders', 'Glutes'],
      suggestedSets: 2,
      suggestedReps: '20–40 sec comfortable hold',
      suggestedRestSec: 30,
      easierAlternative: 'Incline plank with hands on a sturdy bench or wall',
      phases: [
        '1. Set elbows directly under shoulders.',
        '2. Form a steady line from head to heels (or knees).',
        '3. Breathe steadily — end the hold when form starts to sag.'
      ],
      cues: [
        'Keep neck relaxed, looking slightly ahead of your hands.',
        'Lightly squeeze glutes and abdomen.'
      ],
      commonMistakes: [
        'Holding your breath.',
        'Letting hips drop toward the floor.'
      ],
      safetyNotes: 'You decide when to finish the hold — no forced countdown.',
      assetStatus: 'placeholder_svg',
      assetUrl: null
    },
    {
      id: 'hip-flexor-mobility',
      name: 'Kneeling Hip Flexor Mobility',
      category: 'mobility',
      difficulty: 'Beginner',
      primaryMuscles: ['Hip Flexors', 'Quadriceps', 'Pelvis Stabilisers'],
      suggestedSets: 2,
      suggestedReps: '30 sec per side (gentle)',
      suggestedRestSec: 15,
      easierAlternative: 'Standing split-stance gentle pelvic tuck',
      phases: [
        '1. Kneel softly with one foot forward (use a cushion under the back knee).',
        '2. Gently tuck your pelvis under until you feel a mild front-hip stretch.',
        '3. Breathe slowly and relax your shoulders.'
      ],
      cues: [
        'A mild stretch is enough — never force pain.',
        'Keep ribs stacked over hips.'
      ],
      commonMistakes: [
        'Arching the lower back instead of tucking the pelvis.',
        'Leaning aggressively forward.'
      ],
      safetyNotes: 'Mobility work supports comfort and movement; it is not guaranteed to prevent injuries.',
      assetStatus: 'placeholder_svg',
      assetUrl: null
    },
    {
      id: 'ankle-mobility',
      name: 'Knee-to-Wall Ankle Mobilisation',
      category: 'mobility',
      difficulty: 'Beginner',
      primaryMuscles: ['Ankle Joint', 'Soleus', 'Lower Calf'],
      suggestedSets: 2,
      suggestedReps: '8–10 slow rocks per side',
      suggestedRestSec: 15,
      easierAlternative: 'Seated ankle circles and gentle toe raises',
      phases: [
        '1. Face a wall with toes a short distance away.',
        '2. Gently glide your knee forward toward the wall while keeping the heel flat.',
        '3. Return slowly and repeat without bouncing.'
      ],
      cues: [
        'Keep your heel grounded the entire time.',
        'Move smoothly in and out.'
      ],
      commonMistakes: [
        'Standing too far from the wall and lifting the heel.',
        'Letting the knee drop inward.'
      ],
      safetyNotes: 'Stop if you feel sharp pinching at the front of the ankle.',
      assetStatus: 'placeholder_svg',
      assetUrl: null
    }
  ];

  function listByCategory(category) {
    if (!category || category === 'all') return EXERCISES;
    return EXERCISES.filter((e) => e.category === category);
  }

  function getById(id) {
    return EXERCISES.find((e) => e.id === id) || null;
  }

  function renderPlaceholderSvg(exercise) {
    const label = exercise ? exercise.primaryMuscles.join(' • ') : '';
    return `
      <svg class="figure-svg" viewBox="0 0 140 150" role="img" aria-label="${label} schematic placeholder">
        <rect x="6" y="6" width="128" height="138" rx="14" fill="#161a1f" stroke="#2a3038" />
        <g class="anim-body">
          <circle cx="70" cy="34" r="11" fill="#3a434f" stroke="#c6ff00" stroke-width="1.5"/>
          <line x1="70" y1="45" x2="70" y2="82" stroke="#e5e7eb" stroke-width="7" stroke-linecap="round"/>
          <line x1="70" y1="54" x2="46" y2="70" stroke="#9aa4b2" stroke-width="5" stroke-linecap="round"/>
          <line x1="70" y1="54" x2="94" y2="70" stroke="#9aa4b2" stroke-width="5" stroke-linecap="round"/>
          <line x1="70" y1="82" x2="54" y2="108" stroke="#c6ff00" stroke-width="6" stroke-linecap="round"/>
          <line x1="70" y1="82" x2="86" y2="108" stroke="#c6ff00" stroke-width="6" stroke-linecap="round"/>
          <line x1="54" y1="108" x2="54" y2="128" stroke="#e5e7eb" stroke-width="5" stroke-linecap="round"/>
          <line x1="86" y1="108" x2="86" y2="128" stroke="#e5e7eb" stroke-width="5" stroke-linecap="round"/>
        </g>
        <text x="70" y="139" text-anchor="middle" fill="#6e7886" font-size="8.5" font-family="system-ui, sans-serif">PLACEHOLDER SCHEMATIC</text>
      </svg>
    `;
  }

  root.PaceExercises = {
    EXERCISES,
    listByCategory,
    getById,
    renderPlaceholderSvg
  };
})(typeof window !== 'undefined' ? window : globalThis);
