# PACEBASE — 3D Exercise Demonstration Assets (Production Spec)

Place pre-rendered, compressed 720p studio videos and poster images inside each exercise folder:

```text
assets/exercises/
├── bodyweight-squat/
│   ├── 45deg.webm     (VP9, 1280x720, 30fps, muted, ~1.5–2.2 MB)
│   ├── 45deg.mp4      (H.264, 1280x720, 30fps, muted, fallback)
│   ├── side.webm      (VP9, 1280x720, 30fps, muted)
│   ├── side.mp4       (H.264, 1280x720, 30fps, muted)
│   └── poster.jpg     (1280x720 JPEG, quality 82, <120 KB)
├── reverse-lunge/
├── glute-bridge/
└── forearm-plank/
```

## Global Studio & Compression Standard
- **Engine / Workflow**: Blender (Cycles or EEVEE Next) with a consistent rigged athletic human model (anatomically accurate proportions, neutral dark matte athletic wear, visible joint alignment), OR properly licensed commercial 3D motion assets re-rendered in a unified dark studio scene.
- **Studio Backdrop**: Matte dark charcoal gradient (`#0c0e10` to `#181c22`) with grounded contact shadow.
- **Lighting**: 3-point instructional rig — soft neutral key light (front-side 45°), subtle fill to keep shadowed limbs legible, cool rim light for silhouette separation. Never let dramatic shadows obscure knee, hip, ankle, or spine alignment.
- **Camera**: Static tripod (no handheld shake or distracting zooms), 50mm–65mm equivalent focal length to minimise perspective distortion.
- **Audio**: Strip audio track completely (`-an` in ffmpeg).
- **Encoding (ffmpeg reference)**:
  - WebM (VP9): `ffmpeg -i input.mp4 -an -vf scale=1280:720 -c:v libvpx-vp9 -crf 33 -b:v 0 -row-mt 1 -pix_fmt yuv420p output.webm`
  - MP4 (H.264): `ffmpeg -i input.mp4 -an -vf scale=1280:720 -c:v libx264 -crf 24 -preset slow -movflags +faststart -pix_fmt yuv420p output.mp4`
- **Target size**: `1.5–2.5 MB` max per clip so playback stays fast and memory-safe on budget Android devices.
- **No hotlinking**: Do not link external copyrighted exercise videos.

## Pilot Activation Checklist
Once a pilot asset is rendered and verified, update its record in `exercise-library.js`:
1. Set `media.status` to `'ready'`.
2. Populate `webmUrl`, `mp4Url`, and `posterUrl` per camera view.
3. Verify and copy the real video timestamps into `phaseTimeline` (replacing `null`).
4. Update `media.provenance` with the exact asset creator/license source.
5. Keep `professionalReviewStatus: 'unreviewed'` unless a qualified professional actually reviews the clip.
