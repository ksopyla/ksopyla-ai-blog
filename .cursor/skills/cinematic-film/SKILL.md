---
name: cinematic-film
description: Make a cinematic, studio-quality short film (35-60 s, 4:5 LinkedIn cut and 9:16 Shorts cut) for a blog or LinkedIn post with Remotion, ElevenLabs voice/sound/music and Canva key art, in the films/ project. Use when the user asks for a cinematic, studio or high-quality video, a film, a promo or a Short that should look professional rather than like an animated slide deck. For a quick Pillow-drawn explainer, use explainer-video instead.
---

# Cinematic Film

A ~50 s film that tells one post's story in pictures, a voice and sound. Built in the `films/` Remotion project, where every picture, camera move and sound hangs on the frame where a spoken word starts. A new voice take re-times the whole film by itself.

- **The technical reference** (stack, folder layout, audio pipeline, timeline, formats, craft rules with numbers, checks, tests) is [references/film-factory-brief.md](references/film-factory-brief.md). It came from the Cogi films in the cogito-mem repo; the engine in `films/src/kit/` is a copy of that kit. Read it before changing the kit.
- **The voice and story rules** come from the `explainer-video` skill ("One Story, Three Surfaces" and "His Voice And What Matters To Him"). They apply here too: the film follows the LinkedIn post's order and beats, uses his lines, and never invents claims.

## When to use which video skill

| Need | Skill |
|---|---|
| Cinematic, studio look, a world with depth, camera moves, sound design | `cinematic-film` (this one) |
| A fast explainer with diagrams and text beats | `explainer-video` |

## The project

```
films/
  src/kit/        shared engine: timeline, motion, Camera (parallax layers), Captions ('cinema' look), Sound, Finish, theme
  src/films/<nn>-<slug>/script.ts   narration lines, gaps, audio tags, sound and music prompts
  src/films/<nn>-<slug>/Film.tsx    the world, the beats, the camera keys, the type, the sound cues
  scripts/        voice.ts sfx.ts music.ts (ElevenLabs, cached by content hash), render.sh, sheet.sh, check.ts
  public/fonts/   OFL fonts (in git): Outfit, Work Sans, Cormorant Garamond
  public/films/<film>/   paid audio and Canva art (gitignored)
  out/<film>/     renders (gitignored)
```

Needs Node 24, ffmpeg and `ELEVENLABS_API_KEY` in the repo-root `.env` (never print it). `npm install` once in `films/`.

## Steps

1. **Story.** Start from the approved LinkedIn post. 12 lines, 100-115 words, about 45 s of speech. One turn (for example hidden -> felt less valuable -> the quote -> the payoff), not a joke. Put a header comment in `script.ts`: the one point, the proof, the engine. Show the narration to Krzysztof before paying for the voice when he has not already approved the story.
2. **World and key art.** One visual metaphor from the post's feature image (e.g. islands of teams joined by golden threads). Generate in Canva with `generate-image`, using the post's image as the style reference (`imageReferences`):
   - one empty backdrop plate (9:16), and one image per object (island, figure) on a plain black background;
   - download the full-size files from the signed links in the session transcript (see `image-generation`, "Generating With The Canva Connector");
   - cut objects out locally: `uv run --with "rembg[cpu]" --with Pillow` with the `isnet-general-use` model, then crop to the alpha bounding box. Remove thin painted lines with a MinFilter/MaxFilter opening on the alpha.
   - Canva's image credits run out after a handful of images. Budget them: backdrop + hero object first. Make variants in code (flip + `hueRotate` filter) instead of generating near-duplicates. Crops of busy images with painted threads cut out badly.
3. **Audio.** `npm run voice -- <film>`, `npm run sfx -- <film>`, `npm run music -- <film>` (music last; its length comes from the timeline). Voice: "Wojciech" `h83JI5fjWWu9AOKOVRYh` (a Polish storyteller reading English), model `eleven_v4`; Krzysztof chose it by ear from the 12-voice audition for film 01, so it is the default for his films. "George" `JBFqnCBsd6RMkjVDRZzb` is the voice of the earlier explainers. Audio tags like `[softly]`, `[quietly]`, `[warmly]` steer the delivery.
4. **Pronunciation.** Run a local Whisper (`uv run --with mlx-whisper`, model `mlx-community/whisper-large-v3-turbo`, `HF_HUB_DISABLE_IMPLICIT_TOKEN=1`) over every line; every line must come back as written.
5. **Animate** `Film.tsx`: a `beatsOf(tl)` function with every beat as `tl.word(line, word)`, state functions (thread level, world light, glow) as keyframes on those beats, camera keys on those beats. Half-size drafts: `npx remotion render src/index.ts <slug>-feed out/drafts/feed.mp4 --scale=0.5`, then `bash scripts/sheet.sh ... 1` and look at the sheet.
6. **Render and check.** `bash scripts/render.sh <film>`, then `npm run check -- <film>`: −14 ±1 LUFS, true peak ≤ −1 dBTP, no still stretch over 3 s, 25-60 s.
7. **Blind review.** A fresh subagent gets only the contact sheets, 8-9 full-size frames and the narration text, never the code. Ask for the first-2-seconds hook, the 3 weakest moments, what reads as AI slop or motion graphics, phone readability, the payoff, and a 1-10 studio score. Fix what holds up.
8. **Hand over** both mp4s and covers from `out/<film>/`. Never upload to his accounts.

## Cinematic rules (on top of the brief's craft rules)

Learned from research of practitioner guides (Nov 2026) and the first film:

- **Pictures carry the meaning, code carries the timing.** AI art gives texture and atmosphere; the story elements (threads, pulses, the discrepancy, the ignition) are drawn in code and land on spoken words.
- **Slow, restrained motion.** One camera move per beat, mostly push-ins and pull-backs, hand-held drift at ±2.5 px. Fast motion exposes AI artefacts.
- **One grade for the whole film.** Light and saturation move together as one `worldLight` value (drained in the low point, lifted at the payoff), never per clip.
- **Silhouettes, not faces.** Backlight the figure (glow behind it, not on it).
- **Captions: 'cinema' look.** 64 px cream type with a soft shadow, gold for the spoken word, at most 3 words per group. Hide them when the same words are on screen (quote card, end card).
- **Type that belongs in a film:** a serif (Cormorant Garamond) for quotes, titles and the end card; small spaced capitals for attributions.
- **Sound:** a continuous wind or room-tone bed under everything (overlapping `Sfx` beds with 45-frame fades), one music bed ducked under the voice, a few soft tonal effects with a visible cause (a chime when a thread connects, a dissonant flicker for a mismatch, a resolving chime when it is fixed, a swell into the payoff). No effect on every cut.
- **Quotes are typographic moments:** the quoted words appear one by one with the voice, under the speaker's name and organization.
- **The payoff must be the brightest, widest moment** of the film, with a light leak and the sound swell landing on the word.

## Sound that flows (learned on film 01)

Krzysztof heard "pauses and strange transitions" in the first cut. The audit found three causes; the kit now prevents all three:

- **One take, not twelve.** Per-line TTS resets the intonation on every line, and script gaps stacked on each clip's own silence gave 0.6-1.8 s holes. Use `take: 'single'` in `script.ts`: the whole narration is one request, cut into lines at the middle of each pause, all segments at one gain. `gap` then means *extra* silence on top of the voice's own pause: 0 by default, 0.2-0.5 s only at the turns.
- **Music that never jumps.** ElevenLabs music can open with a second of silence and has sudden instrument entries. `music.json` stores the silent `lead`, which playback skips. `music.ts` writes a `.level.mp3` through a slow `dynaudnorm`. The prompt asks for an immediate soft pad, even dynamics and no hits.
- **No pumping.** Ducking holds across pauses shorter than 36 frames (`bridge`), with an 8-frame attack, a 24-frame release and −8 dB, so the bed doesn't surge in every breath.
- **Audit before handing over.** Measure the silence before each line, the music's 1-second RMS for jumps over 8 dB, and the final mix's 0.5-second RMS for dropouts. The audit script lives in the session scratchpad; recreate it from this description if needed.
- **Timing guards.** A faster take can push two beats past each other. Wrap every keyframe track in `ordered()`. The kit's `ease()` turns a reversed window into a one-frame step instead of crashing the render.

## Choosing the narrator

Audition 10-12 English library voices (`GET /v1/shared-voices`, filtered for male narrative and conversational voices, sorted by usage) on the same 3-4 key lines of the film with `eleven_v4`. Normalise each to −18 LUFS, join them into one reel with 1.5 s pauses (`out/auditions/reel.mp3`), and let Krzysztof choose by ear. Pitch range and pace barely separated the candidates (13-18 semitones, 3.9-4.7 words/s), so the measurements only screen out flat or rushed voices.

## Upgrades worth testing

- **AI video plates** for the hook and the payoff (image-to-video from the same key art, one slow move per shot). Canva's best video model needs a paid plan; Kling 3.0 via the fal MCP is the value pick if he signs up. Only worth it if stills plus camera moves fail the blind review.
- The official skills `remotion-dev/skills` and `elevenlabs/skills` (`npx skills add ...`) teach correct API use; install them under `.cursor/skills/` and symlink, like every skill here.
