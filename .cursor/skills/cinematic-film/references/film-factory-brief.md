# Building a promo film factory: character-animated Shorts with Remotion and ElevenLabs

This brief tells you how to set up and run a small "film factory" for short promo films (35–50 s) in two cuts:
- **YouTube Shorts:** 9:16, 1080×1920.
- **LinkedIn feed:** 4:5, 1080×1350.

It was proven on one product's series. Adapt the cast, the world and the claims to this project; keep the pipeline, the craft rules and the checks.

## 0. The idea in one paragraph

Characters act out a story while a narrator tells it. Every picture, camera move and sound effect is tied to **the frame where a spoken word starts**. Those frames come from the TTS service's character timestamps. So a new voice take re-times the whole film by itself, and nothing is hard-coded to a frame. Quality comes from written craft rules with numbers and from automatic checks, not from taste on the day.

**Why it is built this way:** the first attempt (Python/Pillow slides with a flat voice) was rejected as "dull, too techie, unprofessional". What fixed it:
- characters that act instead of slides;
- an expressive narrator who is a character;
- a joke in every film;
- motion and sound rules borrowed from animation and broadcast practice.

## 1. Stack and requirements

- **Remotion 4** (React rendered in headless Chrome) with TypeScript, Node 24. Pin exact versions:
  - `remotion`, `@remotion/cli`, `@remotion/fonts`, `@remotion/media-utils`, `@remotion/noise`;
  - `react` and `react-dom` 19;
  - dev: `tsx`, `typescript`, `vitest`.
- **ElevenLabs API** for narration (with timestamps), sound effects and music. The key goes in `.env` as `ELEVENLABS_API_KEY=...`. Read it in code, and never print or commit it.
  - A Starter plan is enough. It caps output at `mp3_44100_128`.
- **ffmpeg and ffprobe** on PATH. A Homebrew ffmpeg may lack `drawtext`, so don't rely on it.
- **uv**, to run a local Whisper (`mlx-whisper` on Apple silicon) that checks pronunciation.
- **Remotion licence:** free for teams of 3 or fewer. Check this for the new project.

`remotion.config.ts`:
```ts
Config.setVideoImageFormat('jpeg'); Config.setJpegQuality(92);
Config.setCodec('h264'); Config.setCrf(16); Config.setPixelFormat('yuv420p'); Config.setConcurrency(8);
```

## 2. Folder layout

```
promo/
  src/
    Root.tsx            registers every film × format as a Composition, plus a cover Still per format
    index.ts            registerRoot(Root)
    kit/                shared engine, the same for every film
      formats.ts        the two cuts, FPS = 30
      script.ts         types: FilmScript, VoiceData, SoundData, MusicData
      words.ts          caption words, TTS text with aliases, alignment -> words
      timeline.ts       lines laid end to end; tl.word(lineId, word) -> frame
      film.ts           calculateMetadata: loads the audio JSON, sets the duration from the timeline
      motion.ts         EASE curves, springAt, ease, keys, wobble (noise), hop, blinkAt, duckedVolume
      Camera.tsx        world camera: shotTrack keyframes, handheld drift + shakes, parallax Layer, whip blur
      Captions.tsx      word-highlight captions
      Sound.tsx         SoundProvider, Voice, Sfx, Music; gains from measured loudness
      Finish.tsx        vignette, grain, light leaks
      Overlays.tsx      transitions and lower thirds (e.g. binocular iris, tail wipe, species card)
      theme.ts          palette and fonts
    cast/               characters as SVG "puppets" with a pose type
    world/              set pieces, props, particles, the shared title and end cards
    films/<nn>-<slug>/
      script.ts         narration lines, sounds, music prompt (the only file the audio scripts read)
      Film.tsx          the scenes; exports Film and Cover
      publish.md        titles, descriptions, hashtags, upload notes
  scripts/
    lib/eleven.ts       API key, POST helper, content-hash cache, atomic writes, film loader
    lib/audio.ts        ffprobe duration, ffmpeg ebur128 loudness
    voice.ts sfx.ts music.ts   the generators (npm run voice|sfx|music -- <film>)
    render.sh           both cuts, two-pass loudnorm master, covers, contact sheets
    sheet.sh            contact sheet: one thumbnail per second, 8 per row
    check.ts            automatic gate (loudness, peak, stillness, length)
  test/                 vitest unit tests for words, timeline, motion, formats, check
  public/fonts/         OFL fonts (in git)
  public/films/<film>/  generated audio + voice.json / sounds.json / music.json (gitignored, paid for)
  out/<film>/           renders (gitignored)
```

Git holds only text: the kit, cast, scripts, fonts and publish notes. The paid audio and the renders are gitignored. Back them up elsewhere (NAS, S3) with a small push/pull script, so a fresh checkout never pays for the same audio twice.

## 3. A film is two files

### `script.ts`: narration, sounds, music

```ts
export const script: FilmScript = {
  id: '01-some-slug',
  title: 'The tagline.',
  voice: {voiceId: '<ElevenLabs library voice id>', model: 'eleven_v4'},
  aliases: {Brand: 'Brahnd'},          // whole-word swaps sent to TTS only, to fix pronunciation
  lines: [
    {id: 'hook',  text: '[excited] Behold! The AI assistant.', gap: 0.15},
    {id: 'gold',  text: '[whispers] And with the memory of... a goldfish.', gap: 0.25},
    // ... 12–15 lines, 80–110 words in total
  ],
  tail: 1.6,                            // seconds after the last line
  sounds: {
    whoosh: {prompt: 'quick cartoon whoosh, a short swish of air', seconds: 0.7, takes: 3},
    pop:    {prompt: 'soft cartoon bubble pop, small and playful', seconds: 0.5},
  },
  music: {prompt: 'Playful orchestral comedy underscore... pizzicato, marimba... resolves cleanly at the end. 108 BPM, instrumental, light bass.'},
};
```

- `gap` is the silence before a line. Comic timing lives in the gaps: 0.6–1.2 s after a punchline, 0.15–0.3 s between lines that run together.
- `[tags]` are ElevenLabs v4 audio tags. They steer the delivery and are stripped from the captions.
- Put a comment at the top: the one point, the one proof, and the comic engine.

### `Film.tsx`: the scenes

- Build the timeline once: `const tl = buildTimeline(script, mix.voice, FPS)`.
- Compute every beat as `tl.word('lineId', 'word')`, never as a literal frame number.
- Feed the same beat frames to the pictures, the camera keyframes and the sound effects.
- Keep a scene list (A–J) in a header comment: what happens on screen, line by line.

## 4. The audio pipeline (ElevenLabs)

Everything is **cached by a content hash**: sha256 of JSON with stable key order, over everything that shapes the clip (text, voice, model, settings, or prompt and seconds), first 12 hex chars. The hash is in the file name, e.g. `voice/<lineId>-<hash>.mp3`. Only changed lines cost credits. Write files atomically (temp file, then rename), so a failed run never leaves a half file that looks cached. The cache key doesn't include the film, so a clip with the same text or prompt can be copied from an earlier film's folder.

### Voice: `POST /v1/text-to-speech/{voiceId}/with-timestamps?output_format=mp3_44100_128`
Body: `{text, model_id: 'eleven_v4', voice_settings?}`. The response has `audio_base64` and `alignment` (characters with start and end seconds).

To turn the alignment into words, walk the characters. Skip anything inside `[...]`, split on whitespace, and keep each word's first start and last end.

Then check that the spoken word count equals the caption word count (the text without tags), and **fail the line if it doesn't**. This catches TTS that drops or adds words.

Write `voice.json`: `{lineId: {file, duration, lufs, words: [{text, start, end}]}}`. Duration comes from ffprobe and loudness from ffmpeg `ebur128`.

### Sound effects: `POST /v1/sound-generation?output_format=mp3_44100_128`
Body: `{text: prompt, duration_seconds, prompt_influence: 0.6}`. The duration must be 0.5–30 s. Generate `takes: n` variants for anything used more than once, and rotate them. Store the loudness of each take in `sounds.json`.

### Music: `POST /v1/music?output_format=mp3_44100_128`
Body: `{prompt, music_length_ms, force_instrumental: true}`. Run it **after** the voice, because the length comes from the timeline total. Prompt for playful instruments, light bass (phone speakers lose it) and a resolving final phrase. Write `music.json`.

### Pronunciation check
Run a local Whisper over every voice clip. Each line must come back as written, and the brand name as intended. Use aliases to fix any word that comes back wrong. If a stale Hugging Face token breaks the model download, set `HF_HUB_DISABLE_IMPLICIT_TOKEN=1`.

## 5. The timeline (the core of the kit)

```ts
let cursor = 0;
lines = script.lines.map(l => {
  const v = voice[l.id];                       // throw if missing: "run npm run voice -- <film>"
  const from = cursor + Math.round((l.gap ?? 0.25) * fps);
  const to = from + Math.round(v.duration * fps);
  cursor = to;
  return {id: l.id, from, to, file: v.file,
          words: v.words.map((w, i) => ({text: captionWords(l.text)[i], from: from + Math.round(w.start*fps), to: from + Math.round(w.end*fps)}))};
});
total = cursor + Math.round(script.tail * fps);
// tl.word(id, word, nth=0): normalise (lower case, strip punctuation), find the nth match, return .from; THROW if not said
// tl.wordEnd(...), tl.line(id), tl.speaking(frame)
```

`film.ts` supplies Remotion's `calculateMetadata`. It fetches `voice.json`, `sounds.json` and `music.json` via `staticFile`, sets `durationInFrames = timeline.total`, and passes the mix as a prop. Until the audio exists, the duration falls back to 1 s.

`Root.tsx` registers `<slug>-shorts`, `<slug>-feed`, `<slug>-cover-shorts` and `<slug>-cover-feed` for each film.

## 6. Formats: one world, two crops

Compose everything in **world pixels of the 9:16 frame** (1080×1920). The 4:5 cut shows the central band, `bandTop = 285`, so world y runs from 285 to 1635.

```ts
export const FORMATS = {
  shorts: {width: 1080, height: 1920, bandTop: 0,   captionY: 1330},
  feed:   {width: 1080, height: 1350, bandTop: 285, captionY: 1045},
};
export const FPS = 30;
```

The camera works in world space, so the feed cut gets the right framing automatically. Keep the key action inside the band, and check the feed contact sheet. In a 2× close-up, anything more than about 650 world px above the shot's centre falls out of the 4:5 crop.

**YouTube Shorts overlays** (measured on a live Short) cover:
- the top 9%;
- the bottom 12%;
- the right edge from 70% of the height down.

Captions and key props must avoid all three.

## 7. Craft rules, with numbers (write these into the project's skill)

### Motion (`motion.ts`)
- **Every animated value is a pure function of the frame.** Use seeded noise (`@remotion/noise`) and seeded `rand()`, never `Math.random()`.
- **Nothing moves linearly** except constant drift.
  - Arrivals use a spring with overshoot: damping 10–14, stiffness 160–260.
  - Moves ease out with `cubic-bezier(0.22, 1, 0.36, 1)`.
  - Exits ease in and take about two-thirds of the entry time.
- **Anticipation:** 3–5 frames the other way before an action.
- **Squash and stretch:** a landing squashes to 0.80–0.85; the airborne stretch is at most 1.15. Have a `hop()` helper that does both, plus a settle wobble.
- **Follow-through:** tails and ears lag the body by 2–4 frames. Use a spring with damping 6–8.
- **Stagger** siblings 2–4 frames apart.
- **Holds:** a pose lasts at least 6 frames; a comic reaction at least 0.6 s.
- **Idle life is always on:** breathing, blinks every 2.5–4.5 s, ear flicks. A character never freezes.

### Timing
- A beat lands on the start frame of its word. A sound effect plays 1 frame after the picture that causes it.
- No stretch of more than 3 s without visible change. In the first 10 s, change the shot or the action every 2–4 s.
- Length 35–50 s, with 80–110 words of narration.

### Camera (`Camera.tsx`)
- **A shot is `{x, y, zoom, rot}`:** the world point at the frame's centre. Interpolate zoom in log space, so push-ins feel even.
- **Emphasis:** push in 10–30% over a line. A snap zoom (×1.4–1.5 in 4–6 frames) makes a comic close-up.
- **Whip pans** take 10–12 frames, ease in-out, with directional blur from the camera's own speed. The first 12 px per frame stay sharp, capped at 36 px.
- **Hand-held drift** is always on: about ±5 px and ±0.35°. Shakes of 8–14 px decay over 14 frames, on impacts only.
- **Parallax depths:** sky 0.05, far trees 0.3, mid 0.6, set 1.0, foreground 1.3.

### Light and finish (`Finish.tsx`)
- A warm key light from the top left.
- Contact shadows: ink at opacity 0.12–0.15, flattened ellipses that shrink as a character lifts.
- Vignette: about 30% at the corners.
- Grain: fractal noise as a 9% overlay, re-seeded every frame.
- Light leaks only on reveals and the tagline: at most 2 per film, about 40 frames each.

### Transitions
- Stay inside the world: whip pans, push-ins and pull-backs. No cross-dissolves.
- At most 3 kinds of transition per film.
- A signature wipe goes into the title card (e.g. the mascot's tail).

### Type
- **Captions:**
  - a bold display font at 84 px, cream with an 11 px dark stroke and a hard drop shadow;
  - at most 3 words per group, broken at punctuation;
  - the spoken word lights in the accent colour and scales to 1.07;
  - 110 px side margins;
  - hidden when the same words are already on screen (tagline, end card).
- **Other on-screen text** is at least 40 px at the shot's zoom.
- **Fonts:** OFL fonts kept locally in `public/fonts`, loaded with `@remotion/fonts`.

### Sound (`Sound.tsx` + `render.sh`)
- **Set levels from measured loudness, never by ear.** Each clip's LUFS is stored when it is made.
  - **Narration:** about −18 LUFS, keeping 40% of its natural range. Per line, `gain_db = −18 + 0.4·(lufs − mean) − lufs`, so a whisper stays a whisper.
  - **Sound effects:** about −21 LUFS, 2–4 dB lower when repeated. Each has a visible cause.
  - **Music:** about −22 LUFS in the gaps, ducked 10 dB under the voice (5-frame attack, 14-frame release). It fades in over 8 frames and out over the last 40.
- Pull all gains down together so the largest is ≤ 1, because Remotion `volume` must stay ≤ 1. The master stage brings the level back up.
- Give every clip a one-frame (30 ms) fade at each end, so nothing clicks.

### The hook (first 2 seconds)
- Frame 1 shows a character in motion. Never a title card, never black.
- Name the problem or the character within 2 s.
- The first comic beat lands by 8 s.

## 8. Characters as SVG puppets

- **Build each character from the brand's own SVG.** Group its shapes into parts (head, ears, tail, paws, eyes, mouth, brows), each rotating about its own pivot.
- **Give each character a `Pose` type:** x, y, scale, flip, lean, squash, lift, headRot, ear angles, tail, tailCurl, eye direction, blink, lid, brow, mouth enum, paws. Add an `idle<Name>(frame, seed)` that returns breathing, blinks and ear flicks to merge into any pose.
- **Pose in → SVG out, nothing else.** Film code computes poses from `tl.word` beats with the motion helpers.
- **SVG `<defs>` ids are global per frame.** Give repeated ids a unique suffix.
- **Flat colours with no outlines vanish when a part overlaps a part of the same colour.** Add a rim or a different shade there, and check close-ups at full size.
- **Keep a `cast-sheet` composition** that shows every character in every pose, for quick checks.

## 9. Making a film, step by step

1. **Brief.** One point, one proof, one comic engine. Recheck every claim against the project's current source of truth (README or docs). Keep at most one number per film, said plainly and shown big.
2. **Script.** Copy the reference film folder and rewrite `script.ts`: 80–110 words, line ids, gaps, audio tags, aliases, sound prompts, music prompt, cover word. **Show the narration to the author before paying for the voice.**
3. **Generate:** `npm run voice -- <film>`, then `npm run sfx -- <film>`, then `npm run music -- <film>` (music last).
4. **Listen.** Run Whisper on every clip. Re-voice any line that comes back wrong.
5. **Block, then animate `Film.tsx`.** Start with rough positions and camera on the word beats, then add the motion polish. Register the film in `Root.tsx`. Iterate with half-size drafts:
   ```bash
   npx remotion render src/index.ts <slug>-shorts out/drafts/s.mp4 --scale=0.5
   bash scripts/sheet.sh out/drafts/s.mp4 out/drafts/sheet.jpg 1
   ```
   **Look at the contact sheet yourself** (open the jpg as an image). To inspect particular beats, cut frames out of one draft with `ffmpeg -vf "select=eq(n\,F)"`; that is far faster than many `remotion still` runs. `npm run studio` opens Remotion Studio for scrubbing.
6. **Render and master** (`scripts/render.sh <film>`). For each cut:
   - render `<slug>-<cut>` to a raw mp4;
   - **pass 1:** `ffmpeg -af loudnorm=I=-14:TP=-2:LRA=11:print_format=json -f null -` to measure;
   - **pass 2:** `loudnorm=...:measured_I=..:measured_TP=..:measured_LRA=..:measured_thresh=..:offset=..:linear=true` with `-c:v copy -c:a aac -b:a 192k -ar 48000 -movflags +faststart`;
   - render the cover Still to a jpg;
   - make contact sheets for both cuts.

   The target is −2 dBTP because AAC encoding adds up to about 0.7 dB of overshoot.
7. **Check** (`npm run check -- <film>`, which exits 1 on failure):
   - integrated loudness −14 ±1 LUFS and true peak ≤ −1 dBTP (ffmpeg `ebur128=peak=true`);
   - no still stretch over 3 s. Sample at 10 fps, scale to 54×96 grey, take the mean absolute difference between frames, and flag runs below 0.35;
   - length 25–60 s.
8. **Blind review.** Before the author sees anything, give a fresh subagent only the contact sheets and a few full-size frames, not the code or your intentions. Ask it for:
   - the weakest scene;
   - whether the first 2 seconds hook;
   - readability on a phone;
   - problems in the 4:5 crop;
   - brand risk.

   Fix what holds up.
9. **Hand over.** Send the author both mp4s and both covers, and fill in `publish.md`.
   - **YouTube Short:** the title is the hook plus `#Shorts`; 3 hashtags. After upload, unpublish the automatic subtitles, because the captions are burned in.
   - **LinkedIn:** upload the 4:5 file natively with the cover as the thumbnail. Links go in the first comment.
   - **Never post to the author's accounts yourself.**
10. **Archive.** Once a cut is accepted, push the renders and the paid audio to backup storage.

## 10. Unit tests worth having (vitest)

- `words`: tags stripped from captions; aliases swapped only as whole words; alignment → words skips tags.
- `timeline`: gaps and durations add up; `word()` finds the nth occurrence and throws on a missing word.
- `motion`: springs settle; easing endpoints hold; `hop` squash and stretch stay within limits.
- `formats`: band maths (`toWorldY`).
- `check`: the still-run detector on synthetic diffs.
- `eleven`: the cache key is stable under key order.

## 11. Things to decide for the new project

- **The cast and the one running joke** of the series. Write a short "series bible": who is who, the world, the running gags.
- **The narrator:** pick an ElevenLabs library voice that is a character, never an imitation of a real person. Choose aliases for any brand words.
- **The claims list:** what a film may say (with sources) and what it must never say. Re-read the source before every script.
- **Brand safety:** no third-party logos or mascots; don't draw a partner's product as one of your characters.
- **The palette and fonts** in `theme.ts`, and the shared title and end cards.
- **Copy rules** for `publish.md`: plain and specific, no hype words, no "In this video". The author's edits are final.
