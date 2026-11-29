// Film 01, "Glue engineers": the LinkedIn post of 2026-11-29 (content/linkedin/2026-11-systems-thinkers/) told in ~50 s.
// The one point: the people who quietly connect the dots across teams are the ones organizations need in a
// world with AI, because code is no longer the moat; alignment is.
// The proof: Krzysztof's own story (management pulled him from the code; his connecting work stayed hidden)
// and the Netflix interview line "We need more systems thinkers in a world with AI."
// The engine: not a joke but a turn. Hidden threads -> felt less valuable -> the quote -> the threads ignite.
import type {FilmScript} from '../../kit/script';

export const script: FilmScript = {
  id: '01-glue-engineers',
  title: 'Alignment is the new moat.',
  // "George": warm, mature British storyteller; the voice of the earlier blog explainers
  voice: {voiceId: 'JBFqnCBsd6RMkjVDRZzb', model: 'eleven_v4'},
  aliases: {},
  lines: [
    {id: 'hook', text: '[softly] Nobody sees the person who connects the dots.', gap: 0.5},
    {id: 'role', text: 'When management pulled me away from the code, that became my work.', gap: 0.7},
    {id: 'dots', text: 'Product requirements. The architecture vision. The gaps between teams.', gap: 0.35},
    {id: 'api', text: 'Two teams read the same API differently. I point it out.', gap: 0.6},
    {id: 'fix', text: 'They fix it... and my part stays hidden.', gap: 0.45},
    {id: 'felt', text: '[quietly] For a while, I felt less valuable.', gap: 0.8},
    {id: 'quote', text: "Then I heard Netflix's product and technology chief say: we need more systems thinkers in a world with AI.", gap: 1.1},
    {id: 'moat', text: 'With AI agents, code is no longer the moat.', gap: 0.9},
    {id: 'align', text: '[warmly] Alignment is.', gap: 0.35},
    {id: 'matters', text: 'If you do this unnoticed work today... it matters.', gap: 1.2},
    {id: 'org', text: 'Your organization needs more people like you.', gap: 0.5},
    {id: 'cta', text: 'The full story is on my blog.', gap: 0.8},
  ],
  tail: 3.2,
  sounds: {
    whoosh: {prompt: 'soft slow airy cinematic whoosh, a gentle low swish of wind passing the camera, no hiss', seconds: 1.6, takes: 2},
    thread: {prompt: 'a single delicate shimmering glass chime, a thread of light connecting, warm, soft and clean, short tail', seconds: 1.5, takes: 3},
    glitch: {prompt: 'subtle quiet dissonant electronic flicker, a short wavering out-of-tune tone, soft', seconds: 1.0},
    resolve: {prompt: 'two soft tones sliding into perfect harmony, a gentle warm resolving chime', seconds: 1.4},
    swell: {prompt: 'deep cinematic swell rising into a warm bright bloom of light, soft synth pad and low strings, no drums, no impact', seconds: 4},
    wind: {prompt: 'calm high-altitude night wind with soft airy room tone, continuous and even, no gusts, no birds', seconds: 22},
  },
  music: {
    prompt:
      'Slow, reflective cinematic underscore: warm felt piano and soft string pads over a low airy synth drone. Sparse and intimate for the first half, a little melancholic, then gently building to a hopeful, glowing swell at about two thirds, and resolving softly on a warm major chord at the very end. 66 BPM, instrumental, no drums, light bass.',
  },
};
