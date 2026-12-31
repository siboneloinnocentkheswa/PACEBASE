/* PACEBASE V1.2 — Optional Strength & Mobility Library
 * 7 distinct articulated side-view human SVG demonstrations, highlighted
 * primary muscle groups, and synced live phase labels (user-controlled speed).
 */
(function (root) {
  const EXERCISES = [
    {
      id: 'bodyweight-squat',
      name: 'Bodyweight Squat',
      category: 'strength',
      animClass: 'ex-squat',
      baseCycleMs: 2800,
      livePhases: ['Lower slowly (hips back)', 'Hold comfortable depth', 'Press up through mid-foot'],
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
        'Extend arms slightly forward for counterbalance.'
      ],
      commonMistakes: [
        'Knees collapsing sharply inward.',
        'Heels lifting off the floor.',
        'Rushing the bottom of the movement.'
      ],
      safetyNotes: 'Stop if you feel sharp joint pain. Depth should match your comfortable range of motion.',
      assetStatus: 'interactive_svg_guide',
      assetUrl: null
    },
    {
      id: 'reverse-lunge',
      name: 'Reverse Lunge',
      category: 'strength',
      animClass: 'ex-lunge',
      baseCycleMs: 2800,
      livePhases: ['Step back softly', 'Lower with torso tall', 'Drive up via front foot'],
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
      assetStatus: 'interactive_svg_guide',
      assetUrl: null
    },
    {
      id: 'calf-raise',
      name: 'Standing Calf Raise',
      category: 'strength',
      animClass: 'ex-calf',
      baseCycleMs: 2400,
      livePhases: ['Rise onto forefoot', 'Brief squeeze at top', 'Lower heels over 2–3s'],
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
      assetStatus: 'interactive_svg_guide',
      assetUrl: null
    },
    {
      id: 'glute-bridge',
      name: 'Glute Bridge',
      category: 'strength',
      animClass: 'ex-bridge',
      baseCycleMs: 2600,
      livePhases: ['Press hips through heels', 'Squeeze glutes at top', 'Lower spine with control'],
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
      assetStatus: 'interactive_svg_guide',
      assetUrl: null
    },
    {
      id: 'forearm-plank',
      name: 'Forearm Plank Hold',
      category: 'strength',
      animClass: 'ex-plank',
      baseCycleMs: 3000,
      livePhases: ['Hold straight body line', 'Breathe slowly & brace', 'Release when form fades'],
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
      assetStatus: 'interactive_svg_guide',
      assetUrl: null
    },
    {
      id: 'hip-flexor-mobility',
      name: 'Kneeling Hip Flexor Mobility',
      category: 'mobility',
      animClass: 'ex-hip',
      baseCycleMs: 3200,
      livePhases: ['Tuck pelvis gently', 'Glide slightly forward', 'Ease back & breathe'],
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
      assetStatus: 'interactive_svg_guide',
      assetUrl: null
    },
    {
      id: 'ankle-mobility',
      name: 'Knee-to-Wall Ankle Mobilisation',
      category: 'mobility',
      animClass: 'ex-ankle',
      baseCycleMs: 2800,
      livePhases: ['Heel flat on floor', 'Glide knee toward wall', 'Return smoothly'],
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
      assetStatus: 'interactive_svg_guide',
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

  function renderExerciseSvg(exercise) {
    const id = exercise ? exercise.id : 'bodyweight-squat';
    const skin = '#d5dde7';
    const hi = '#c6ff00';
    const shirt = '#2f3a47';
    const shoe = '#9aa4b2';
    const floor = '<line x1="20" y1="150" x2="200" y2="150" stroke="#303844" stroke-width="2" stroke-linecap="round"/>';

    if (id === 'bodyweight-squat') {
      return `
        <svg class="figure-svg" viewBox="0 0 220 175" role="img" aria-label="Bodyweight Squat side-view demonstration">
          ${floor}
          <rect x="102" y="143" width="24" height="7" rx="3.5" fill="${shoe}"/>
          <g class="pelvis-g" transform="translate(108, 78)">
            <g class="torso-g">
              <path d="M-8,-40 L10,-40 L8,2 L-7,2 Z" fill="${shirt}" stroke="${skin}" stroke-width="1"/>
              <circle cx="2" cy="-54" r="10.5" fill="${skin}"/>
              <g class="arm-g">
                <line x1="0" y1="-34" x2="36" y2="-34" stroke="${skin}" stroke-width="7.5" stroke-linecap="round"/>
              </g>
            </g>
            <g class="thigh-g">
              <line x1="0" y1="0" x2="0" y2="34" stroke="${skin}" stroke-width="12" stroke-linecap="round"/>
              <ellipse cx="4" cy="15" rx="4.5" ry="11" fill="${hi}" class="muscle-hi"/>
              <circle cx="-4" cy="0" r="6.5" fill="${hi}" class="muscle-hi"/>
              <g class="shin-g">
                <line x1="0" y1="34" x2="0" y2="67" stroke="${skin}" stroke-width="9.5" stroke-linecap="round"/>
              </g>
            </g>
          </g>
          <text x="110" y="167" text-anchor="middle" fill="#6e7886" font-size="9" font-family="system-ui, sans-serif">SIDE VIEW • HIPS BACK, HEELS DOWN</text>
        </svg>`;
    }

    if (id === 'reverse-lunge') {
      return `
        <svg class="figure-svg" viewBox="0 0 220 175" role="img" aria-label="Reverse Lunge side-view demonstration">
          ${floor}
          <g class="pelvis-g" transform="translate(110, 78)">
            <path d="M-8,-42 L8,-42 L7,2 L-7,2 Z" fill="${shirt}" stroke="${skin}" stroke-width="1"/>
            <circle cx="1" cy="-56" r="10" fill="${skin}"/>
            <line x1="0" y1="-34" x2="10" y2="-10" stroke="${skin}" stroke-width="6.5" stroke-linecap="round"/>
            <g class="b-thigh">
              <line x1="0" y1="0" x2="-4" y2="34" stroke="#9aa4b2" stroke-width="10.5" stroke-linecap="round"/>
              <g class="b-shin">
                <line x1="-4" y1="34" x2="-22" y2="66" stroke="#9aa4b2" stroke-width="8.5" stroke-linecap="round"/>
                <rect x="-32" y="62" width="16" height="6.5" rx="3" fill="${shoe}"/>
              </g>
            </g>
            <g class="f-thigh">
              <line x1="2" y1="0" x2="4" y2="34" stroke="${skin}" stroke-width="11.5" stroke-linecap="round"/>
              <ellipse cx="6" cy="14" rx="4.2" ry="10.5" fill="${hi}" class="muscle-hi"/>
              <circle cx="-3" cy="2" r="6" fill="${hi}" class="muscle-hi"/>
              <g class="f-shin">
                <line x1="4" y1="34" x2="4" y2="67" stroke="${skin}" stroke-width="9" stroke-linecap="round"/>
                <rect x="0" y="64" width="21" height="7" rx="3.5" fill="${shoe}"/>
              </g>
            </g>
          </g>
          <text x="110" y="167" text-anchor="middle" fill="#6e7886" font-size="9" font-family="system-ui, sans-serif">SIDE VIEW • STEP BACK SOFTLY, TORSO TALL</text>
        </svg>`;
    }

    if (id === 'calf-raise') {
      return `
        <svg class="figure-svg" viewBox="0 0 220 175" role="img" aria-label="Standing Calf Raise side-view demonstration">
          ${floor}
          <line x1="150" y1="22" x2="150" y2="150" stroke="#3c4654" stroke-width="4" stroke-linecap="round"/>
          <g class="cr-body">
            <circle cx="106" cy="26" r="10.5" fill="${skin}"/>
            <path d="M97,40 L114,40 L112,82 L99,82 Z" fill="${shirt}" stroke="${skin}" stroke-width="1"/>
            <line x1="112" y1="48" x2="148" y2="62" stroke="${skin}" stroke-width="6.5" stroke-linecap="round"/>
            <line x1="106" y1="82" x2="106" y2="114" stroke="${skin}" stroke-width="11.5" stroke-linecap="round"/>
            <line x1="106" y1="114" x2="106" y2="144" stroke="${skin}" stroke-width="9.5" stroke-linecap="round"/>
            <ellipse cx="100" cy="126" rx="4.8" ry="11" fill="${hi}" class="muscle-hi"/>
            <g class="cr-foot">
              <rect x="98" y="142" width="24" height="7.5" rx="3.5" fill="${shoe}"/>
            </g>
          </g>
          <text x="110" y="167" text-anchor="middle" fill="#6e7886" font-size="9" font-family="system-ui, sans-serif">SIDE VIEW • PRESS UP &amp; LOWER SLOWLY</text>
        </svg>`;
    }

    if (id === 'glute-bridge') {
      return `
        <svg class="figure-svg" viewBox="0 0 220 175" role="img" aria-label="Glute Bridge side-view demonstration">
          ${floor}
          <rect x="28" y="145" width="164" height="5" rx="2.5" fill="#252c36"/>
          <circle cx="42" cy="130" r="10" fill="${skin}"/>
          <line x1="142" y1="102" x2="152" y2="142" stroke="${skin}" stroke-width="9.5" stroke-linecap="round"/>
          <rect x="148" y="139" width="21" height="7" rx="3.5" fill="${shoe}"/>
          <g class="gb-torso">
            <line x1="54" y1="134" x2="104" y2="134" stroke="${shirt}" stroke-width="15" stroke-linecap="round"/>
            <ellipse cx="103" cy="132" rx="10" ry="6.5" fill="${hi}" class="muscle-hi"/>
            <line x1="60" y1="138" x2="112" y2="141" stroke="${skin}" stroke-width="5.5" stroke-linecap="round"/>
          </g>
          <g class="gb-thigh">
            <line x1="104" y1="134" x2="142" y2="102" stroke="${skin}" stroke-width="11.5" stroke-linecap="round"/>
            <ellipse cx="122" cy="121" rx="9" ry="4" transform="rotate(-38 122 121)" fill="${hi}" class="muscle-hi"/>
          </g>
          <text x="110" y="167" text-anchor="middle" fill="#6e7886" font-size="9" font-family="system-ui, sans-serif">SIDE VIEW • DRIVE HIPS THROUGH HEELS</text>
        </svg>`;
    }

    if (id === 'forearm-plank') {
      return `
        <svg class="figure-svg" viewBox="0 0 220 175" role="img" aria-label="Forearm Plank Hold side-view demonstration">
          ${floor}
          <rect x="26" y="145" width="168" height="5" rx="2.5" fill="#252c36"/>
          <g class="plank-body">
            <line x1="66" y1="108" x2="66" y2="140" stroke="${skin}" stroke-width="7.5" stroke-linecap="round"/>
            <line x1="66" y1="140" x2="48" y2="140" stroke="${skin}" stroke-width="7" stroke-linecap="round"/>
            <circle cx="48" cy="100" r="9.5" fill="${skin}"/>
            <line x1="64" y1="106" x2="120" y2="108" stroke="${shirt}" stroke-width="14" stroke-linecap="round"/>
            <ellipse cx="98" cy="112" rx="14" ry="4.5" fill="${hi}" class="muscle-hi"/>
            <line x1="120" y1="108" x2="174" y2="138" stroke="${skin}" stroke-width="10.5" stroke-linecap="round"/>
            <rect x="171" y="135" width="8" height="12" rx="3" fill="${shoe}"/>
          </g>
          <text x="110" y="167" text-anchor="middle" fill="#6e7886" font-size="9" font-family="system-ui, sans-serif">SIDE VIEW • STEADY LINE, BREATHE NORMALLY</text>
        </svg>`;
    }

    if (id === 'hip-flexor-mobility') {
      return `
        <svg class="figure-svg" viewBox="0 0 220 175" role="img" aria-label="Kneeling Hip Flexor Mobility side-view demonstration">
          ${floor}
          <rect x="64" y="142" width="28" height="7" rx="3.5" fill="#2d3748"/>
          <line x1="78" y1="141" x2="46" y2="141" stroke="#9aa4b2" stroke-width="8.5" stroke-linecap="round"/>
          <rect x="130" y="142" width="22" height="7" rx="3.5" fill="${shoe}"/>
          <g class="hf-upper">
            <line x1="78" y1="141" x2="96" y2="92" stroke="#9aa4b2" stroke-width="11" stroke-linecap="round"/>
            <line x1="96" y1="92" x2="134" y2="104" stroke="${skin}" stroke-width="11.5" stroke-linecap="round"/>
            <line x1="134" y1="104" x2="134" y2="143" stroke="${skin}" stroke-width="9" stroke-linecap="round"/>
            <path d="M88,48 L104,48 L103,94 L89,94 Z" fill="${shirt}" stroke="${skin}" stroke-width="1"/>
            <circle cx="96" cy="34" r="10" fill="${skin}"/>
            <circle cx="96" cy="94" r="7.5" fill="${hi}" class="muscle-hi"/>
          </g>
          <text x="110" y="167" text-anchor="middle" fill="#6e7886" font-size="9" font-family="system-ui, sans-serif">SIDE VIEW • GENTLE PELVIC TUCK, MILD STRETCH</text>
        </svg>`;
    }

    return `
      <svg class="figure-svg" viewBox="0 0 220 175" role="img" aria-label="Knee-to-Wall Ankle Mobilisation side-view demonstration">
        ${floor}
        <line x1="148" y1="22" x2="148" y2="150" stroke="#3c4654" stroke-width="5" stroke-linecap="round"/>
        <rect x="96" y="142" width="28" height="7.5" rx="3.5" fill="${shoe}"/>
        <line x1="88" y1="92" x2="60" y2="144" stroke="#9aa4b2" stroke-width="9" stroke-linecap="round"/>
        <path d="M80,46 L96,46 L95,94 L81,94 Z" fill="${shirt}" stroke="${skin}" stroke-width="1"/>
        <circle cx="88" cy="32" r="10" fill="${skin}"/>
        <line x1="94" y1="54" x2="146" y2="62" stroke="${skin}" stroke-width="6.5" stroke-linecap="round"/>
        <g class="ank-shin">
          <line x1="108" y1="144" x2="108" y2="100" stroke="${skin}" stroke-width="10" stroke-linecap="round"/>
          <circle cx="108" cy="142" r="6.5" fill="${hi}" class="muscle-hi"/>
          <ellipse cx="103" cy="128" rx="4" ry="8" fill="${hi}" class="muscle-hi"/>
        </g>
        <text x="110" y="167" text-anchor="middle" fill="#6e7886" font-size="9" font-family="system-ui, sans-serif">SIDE VIEW • HEEL FLAT, KNEE TO WALL</text>
      </svg>`;
  }

  root.PaceExercises = {
    EXERCISES,
    listByCategory,
    getById,
    renderExerciseSvg
  };
})(typeof window !== 'undefined' ? window : globalThis);
