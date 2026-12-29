/* Interactive figures of the concept tree posts. Used by layouts/_shortcodes/concept-tree.html. */
(() => {
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* A row of buttons where one is pressed. */
  const segment = (label, items, current, onPick) => {
    const box = el("div", "ct-seg");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", label);
    items.forEach(([key, text]) => {
      const b = el("button", "", text);
      b.type = "button";
      b.setAttribute("aria-pressed", key === current);
      b.addEventListener("click", () => {
        box.querySelectorAll("button").forEach((o) => o.setAttribute("aria-pressed", o === b));
        onPick(key);
      });
      box.appendChild(b);
    });
    return box;
  };

  const table = (summary, head, rows) => {
    const cells = (r) => r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join("");
    return el(
      "details",
      "",
      `<summary>${summary}</summary><div class="ct-scroll"><table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${cells(r)}</tr>`).join("")}</tbody></table></div>`,
    );
  };

  /* ------------------------------------------------------------------ race */
  /* Seconds to read the document once on one 48 GB L40S; null = its memory does not fit the card.
     gb = memory that holds the document at 2M tokens; it grows in step with the length. */
  const LENGTHS = [
    ["256k", 1 / 8],
    ["512k", 1 / 4],
    ["1M", 1 / 2],
    ["2M", 1],
    ["4M", 2],
    ["8M", 4],
  ];
  const RACE = [
    { name: "concept-tree-490m", us: true, s: [12.34, 23.82, 51.1, 116.76, 275.94, 713.12], gb: 4.56, mems: [0.71, 1.43, 2.28, 4.56, 9.13, 18.05] },
    { name: "Gemma 3 1B", s: [6.12, 18.66, 63.76, 224.33, 866.81, null], gb: 8, out: { 5: "does not fit, 1.4 GB short" } },
    { name: "Olmicro-450M", s: [3.98, 12.38, 43.22, 163.46, null, null], gb: 24 },
    { name: "Olmicro-810M", s: [7.95, 25.06, 86.31, 324.49, null, null], gb: 24 },
    { name: "Qwen3.5-0.8B", s: [11.28, 41.91, 161.87, 616.48, null, null], gb: 24 },
    { name: "Qwen2.5-0.5B", s: [17.99, 70.23, 273.51, 1108.35, null, null], gb: 24 },
    { name: "Qwen3-0.6B", s: [43.45, null, null, null, null, null], gb: 224 },
    { name: "SmolLM3-3B", s: [65.02, null, null, null, null, null], gb: 144, out: { 1: "did not start" } },
  ];
  const clock = (s) => {
    if (s < 60) return `${s < 10 ? s.toFixed(1) : Math.round(s)} s`;
    const r = Math.round(s);
    return `${Math.floor(r / 60)} min ${String(r % 60).padStart(2, "0")} s`;
  };
  const gigs = (g) => `${g < 10 ? g.toFixed(1).replace(".0", "") : Math.round(g)} GB`;

  const race = (root) => {
    let at = 4;
    let frame = 0;
    root.appendChild(el("p", "ct-title", "Time to read one document, from the first word to the last"));
    const ctl = el("div", "ct-ctl");
    const bars = el("div", "ct-bars");
    const time = el("span", "ct-clock");
    const again = el("button", "ct-pri", "Race again");
    again.type = "button";

    const draw = () => {
      bars.textContent = "";
      const order = RACE.map((m) => ({ ...m, t: m.s[at], mem: m.mems ? m.mems[at] : m.gb * LENGTHS[at][1] })).sort(
        (a, b) => (a.t ?? 1e9 + a.mem) - (b.t ?? 1e9 + b.mem),
      );
      const slowest = Math.max(...order.map((m) => m.t || 0));
      order.forEach((m) => {
        const row = el("div", "ct-row" + (m.us ? " is-us" : ""), `<div class="ct-name">${m.name}<small>${gigs(m.mem)} of memory</small></div>`);
        const track = el("div", "ct-track");
        if (m.t == null) {
          track.appendChild(el("span", "ct-out", `✕ ${m.out?.[at] || "does not fit"}`));
        } else {
          m.bar = el("i", "ct-bar");
          m.val = el("span", "ct-val");
          track.append(m.bar, m.val);
        }
        row.appendChild(track);
        bars.appendChild(row);
      });
      const paint = (now) => {
        order.forEach((m) => {
          if (m.t == null) return;
          const t = Math.min(now, m.t);
          m.bar.style.width = `calc((100% - 6.2rem) * ${t / slowest})`;
          m.val.textContent = clock(t);
        });
      };
      return { paint, slowest };
    };

    const run = (animate) => {
      cancelAnimationFrame(frame);
      const { paint, slowest } = draw();
      if (!animate || calm()) {
        paint(slowest);
        time.textContent = "Shorter is better";
        return;
      }
      const length = 8000;
      let start;
      const tick = (stamp) => {
        start ??= stamp;
        const part = Math.min(1, (stamp - start) / length);
        paint(part * slowest);
        time.textContent = part < 1 ? `Clock: ${clock(part * slowest)}` : "Shorter is better";
        if (part < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    again.addEventListener("click", () => run(true));
    ctl.append(
      segment("Document length", LENGTHS.map(([k], i) => [i, `${k} tokens`]), at, (i) => {
        at = i;
        run(true);
      }),
      again,
      time,
    );
    root.append(ctl, bars);
    root.appendChild(
      table(
        "The same numbers as a table",
        ["Model", ...LENGTHS.map(([k]) => k), "Memory at 2M"],
        RACE.map((m) => [m.name, ...m.s.map((s, i) => (s == null ? m.out?.[i] || "does not fit" : clock(s))), gigs(m.gb)]),
      ),
    );
    root.appendChild(
      el(
        "p",
        "ct-note",
        "One NVIDIA L40S, 45 GB usable. The others ran on vLLM, Olmicro on Transformers. Memory of models that do not fit is calculated. Most of these lengths are past what the other models were trained for, so this compares speed only.",
      ),
    );
    run(false);
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        run(true);
      },
      { threshold: 0.6 },
    );
    seen.observe(bars);
  };

  /* ----------------------------------------------------------------- tests */
  /* Fixed order, from the least training text to the most, so a model keeps its place in every test. */
  const MODELS = [
    ["concept-tree-490m", "0.127 trillion tokens"],
    ["Olmicro-450M", "0.95 trillion tokens"],
    ["Olmicro-810M", "1.6 trillion tokens"],
    ["SmolLM2-360M", "4 trillion tokens"],
    ["Qwen2.5-0.5B", "18 trillion tokens"],
    ["Qwen3-0.6B", "36 trillion tokens"],
    ["Qwen3.5-0.8B", "tokens not published"],
  ];
  const TESTS = [
    { key: "gsm", tab: "School maths", v: [42.2, 28.8, 40.8, 4.2, 36.8, 55.3, 36.4], max: 60, about: "GSM8K: word problems answered exactly right, after eight worked examples." },
    { key: "core", tab: "Classic tasks", v: [57.5, 58.9, 64.3, 62.0, 58.7, 60.5, 62.5], max: 70, guess: 28.6, about: "Average of ARC-Easy, ARC-Challenge, HellaSwag, LAMBADA, PIQA, SciQ and WinoGrande." },
    { key: "crux", tab: "Reading code", v: [23.0, 19.5, 21.8, 19.5, 21.8, 26.5, 25.2], max: 30, about: "CRUXEval-O: what does this short Python function return?" },
    { key: "ruler", tab: "Finding facts", v: [90.2, null, null, null, null, 85.6, 95.6], out: { 3: "reads only 8k" }, max: 100, about: "RULER, five needle tasks: facts hidden in a text of 32k tokens. My model saw similar tasks in training." },
    { key: "mmlu", tab: "Knowledge", v: [29.1, 41.6, 48.9, 25.2, 47.5, 52.5, 48.3], max: 60, guess: 25, about: "MMLU: exam questions from 57 subjects, four choices each." },
  ];
  const topOf = (t) => Math.max(...t.v.filter((v) => v != null));
  const score = (t, i) => `${t.v[i] === topOf(t) ? "★ " : ""}${t.v[i].toFixed(1)}`;
  const tests = (root) => {
    root.appendChild(el("p", "ct-title", "Test scores, from the least training text to the most"));
    const about = el("p", "ct-sub");
    const guess = el("div", "ct-guesslab", "<div></div><div><span></span></div>");
    const bars = el("div", "ct-bars ct-ease");
    const rows = MODELS.map(([name, tokens], i) => {
      const row = el("div", "ct-row" + (i ? "" : " is-us"), `<div class="ct-name">${name}<small>${tokens}</small></div>`);
      const track = el("div", "ct-track");
      const line = el("span", "ct-guess");
      const bar = el("i", "ct-bar");
      const val = el("span", "ct-val");
      track.append(bar, val, line);
      row.appendChild(track);
      bars.appendChild(row);
      return { bar, val, line };
    });
    const place = (x, t) => `calc((100% - 5.2rem) * ${x / t.max})`;
    const show = (key) => {
      const t = TESTS.find((x) => x.key === key);
      about.textContent = `${t.about} Percent right, ★ marks the best score.`;
      const label = guess.querySelector("span");
      guess.style.display = t.guess ? "" : "none";
      label.textContent = t.guess ? `guessing: ${Math.round(t.guess)}%` : "";
      if (t.guess) label.style.left = place(t.guess, t);
      rows.forEach((r, i) => {
        const v = t.v[i];
        r.bar.style.width = v == null ? "0" : place(v, t);
        r.val.className = v == null ? "ct-out" : v === topOf(t) ? "ct-val is-best" : "ct-val";
        r.val.textContent = v == null ? t.out?.[i] || "not tested" : `${score(t, i)}%`;
        r.line.style.display = t.guess ? "" : "none";
        if (t.guess) r.line.style.left = place(t.guess, t);
      });
    };
    root.append(segment("Test", TESTS.map((t) => [t.key, t.tab]), "gsm", show), about, guess, bars);
    root.appendChild(
      table(
        "The same numbers as a table",
        ["Model", ...TESTS.map((t) => t.tab)],
        MODELS.map(([name], i) => [name, ...TESTS.map((t) => (t.v[i] == null ? "–" : score(t, i)))]),
      ),
    );
    root.appendChild(el("p", "ct-note", "Base models, all measured by me with the same settings. Training sizes are from each model's own report."));
    show("gsm");
  };

  /* ------------------------------------------------------------------ walk */
  /* A toy built by hand: 8 short pages, three groups of words ("concepts") a page. word|group */
  const PAGES = [
    "Mara|0 kept|0 the|1 old|1 lighthouse|1 on|1 Gull|1 Island|1 with|2 her|2 grey|2 cat|2 Pepper.|2",
    "Every|0 spring|0 the|0 supply|0 boat|0 brought|0 flour,|1 lamp|1 oil|1 and|2 letters|2 from|2 town.|2",
    "The|0 vault|0 under|0 the|0 tower|0 opened|0 only|0 with|1 the|1 code|1 4719,|1 painted|2 on|2 an|2 oar.|2",
    "In|0 March|0 a|0 storm|0 broke|1 the|1 great|1 lamp|1 and|2 two|2 ships|2 lost|2 their|2 way.|2",
    "Mara|0 rowed|0 to|0 town,|0 bought|1 new|1 glass|1 and|2 met|2 a|2 young|2 engineer|2 named|2 Tomas.|2",
    "Tomas|0 fixed|0 the|0 broken|0 lamp|0 in|1 two|1 nights|1 and|2 stayed|2 for|2 the|2 summer.|2",
    "Pepper|0 caught|0 a|0 fish|0 each|1 morning|1 and|2 slept|2 in|2 the|2 warm|2 lamp|2 room.|2",
    "At|0 the|0 summer|0 fair|0 Mara|1 won|1 first|1 prize|1 for|2 her|2 blackberry|2 jam.|2",
  ];
  const TAGS = [
    ["mara keeper kept", "lighthouse island gull", "cat pepper grey"],
    ["boat supply spring brought", "flour lamp oil goods", "letters town mail"],
    ["vault tower opened", "code 4719 number", "oar painted"],
    ["storm march", "lamp broke great broken", "ships lost"],
    ["mara rowed town", "glass bought new", "tomas engineer"],
    ["tomas fixed lamp broken repair", "nights two", "stayed summer"],
    ["pepper fish caught cat", "morning", "slept lamp room warm"],
    ["fair summer", "mara prize won", "jam blackberry"],
  ];
  const QUESTIONS = [
    { text: "What code opens the vault?", tags: "code vault number 4719 open", answer: "4719" },
    { text: "Who fixed the broken lamp?", tags: "fixed lamp broken tomas repair", answer: "Tomas" },
    { text: "What did the boat bring?", tags: "boat supply bring flour oil goods letters", answer: "flour and lamp oil" },
  ];
  const BUDGET = 6; /* words opened at most */

  const words = [];
  const concepts = [];
  PAGES.forEach((line, p) => {
    [0, 1, 2].forEach((g) => concepts.push({ page: p, tags: TAGS[p][g].split(" "), words: [] }));
    line.split(" ").forEach((token) => {
      const [text, g] = token.split("|");
      concepts[p * 3 + +g].words.push(words.length);
      words.push({ text, page: p });
    });
  });
  const inPage = (p) => words.flatMap((w, i) => (w.page === p ? [i] : []));
  const inPart = (s) => words.flatMap((w, i) => (w.page >> 2 === s ? [i] : []));
  const logSum = (a) => Math.log(a.reduce((s, x) => s + Math.exp(x), 0));
  const best = (ids, score) => ids.reduce((a, b) => (score[b] > score[a] ? b : a));

  const descend = (q) => {
    const asked = QUESTIONS[q].tags.split(" ");
    const score = concepts.map((c, i) => 1.2 * c.tags.filter((t) => asked.includes(t)).length + ((i * 37 + 11) % 9) / 20);
    const mass = concepts.map((c, i) => Math.log(c.words.length) + score[i]);
    const page = PAGES.map((_, p) => logSum([0, 1, 2].map((g) => mass[p * 3 + g])));
    const part = [0, 1].map((s) => logSum([0, 1, 2, 3].map((k) => page[s * 4 + k])));
    const s = best([0, 1], part);
    const pages = [0, 1, 2, 3].map((k) => s * 4 + k);
    const p = best(pages, page);
    const inside = [0, 1, 2].map((g) => p * 3 + g);
    const open = [];
    let used = 0;
    for (const c of [...inside].sort((a, b) => score[b] - score[a])) {
      if (used + concepts[c].words.length > BUDGET) break;
      open.push(c);
      used += concepts[c].words.length;
    }
    return { part: s, pages, page: p, inside, open, used, closed: inside.filter((c) => !open.includes(c)) };
  };

  const walk = (root) => {
    let q = 0;
    let step = 0;
    let timer = 0;
    const partName = ["Part 1", "Part 2"];
    root.appendChild(el("p", "ct-title", "Ask the story a question and follow the walk down the tree"));
    const pick = segment("Question", QUESTIONS.map((x, i) => [i, x.text]), 0, (i) => {
      q = i;
      halt();
      step = 0;
      paint();
      play();
    });
    root.appendChild(pick);
    root.appendChild(
      el("div", "ct-key", '<span class="k-follow"><i></i>followed deeper</span><span class="k-sum"><i></i>read as one summary</span><span class="k-open"><i></i>read word for word</span>'),
    );
    const level = (label, count, cls) => {
      root.appendChild(el("p", "ct-lvl", label));
      const box = el("div", `ct-nodes ${cls}`);
      box.setAttribute("aria-hidden", "true");
      const nodes = Array.from({ length: count }, (_, i) => {
        const n = el("div", "ct-nd", cls === "n2" ? partName[i] : cls === "n8" ? String(i + 1) : "");
        const ids = cls === "n2" ? inPart(i) : cls === "n8" ? inPage(i) : concepts[i].words;
        n.addEventListener("pointerenter", () => ids.forEach((w) => spans[w].classList.add("hl")));
        n.addEventListener("pointerleave", () => spans.forEach((x) => x.classList.remove("hl")));
        box.appendChild(n);
        return n;
      });
      root.appendChild(box);
      return nodes;
    };
    const spans = [];
    const parts = level("Parts", 2, "n2");
    const pages = level("Pages", 8, "n8");
    const groups = level("Concepts: small groups of words", 24, "n24");
    const story = el("p", "ct-story");
    words.forEach((w, i) => {
      if (!i || words[i - 1].page !== w.page) story.appendChild(el("span", "ct-pg", String(w.page + 1)));
      const s = el("span", "ct-w");
      s.textContent = w.text;
      spans.push(s);
      story.append(s, " ");
    });
    root.appendChild(story);

    const panel = el("div", "ct-step");
    const title = el("p", "ct-stept");
    const body = el("p", "ct-stepb");
    const live = el("div");
    live.setAttribute("aria-live", "polite");
    live.append(title, body);
    const ctl = el("div", "ct-ctl");
    const button = (text, cls, fn) => {
      const b = el("button", cls, text);
      b.type = "button";
      b.addEventListener("click", fn);
      ctl.appendChild(b);
      return b;
    };
    const back = button("← Back", "", () => (halt(), step--, paint()));
    const next = button("Next step →", "ct-pri", () => (halt(), step++, paint()));
    const auto = button("Play", "", () => (timer ? halt() : ((step = step === 4 ? 0 : step), paint(), play())));
    const count = el("span", "ct-count");
    ctl.appendChild(count);
    panel.append(live, ctl);
    pick.after(panel);
    root.appendChild(
      el("p", "ct-note", "A toy I built by hand to show the idea: the story, the groups and the scores are made up. The real model learns what to look for. It files every 512 tokens into 64 concepts, follows up to 64 branches at each level and opens up to 512 tokens."),
    );

    const halt = () => {
      clearInterval(timer);
      timer = 0;
      auto.textContent = "Play";
    };
    const play = () => {
      if (calm()) {
        step = 4;
        paint();
        return;
      }
      auto.textContent = "Pause";
      timer = setInterval(() => {
        step++;
        paint();
        if (step >= 4) halt();
      }, 2200);
    };

    const paint = () => {
      const w = descend(q);
      const other = 1 - w.part;
      const asked = QUESTIONS[q].text.split(" ").length;
      const quote = (c) => `“${concepts[c].words.map((i) => words[i].text).join(" ").replace(/[.,]$/, "")}”`;
      const summaries = 1 + 3 + w.closed.length;
      parts.forEach((n, i) => (n.className = "ct-nd " + (step < 1 ? "" : i === w.part ? "follow" : "sum")));
      pages.forEach((n, i) => {
        const inside = w.pages.includes(i);
        n.className = "ct-nd " + (step >= 1 && !inside ? "out" : step === 1 ? "read" : step >= 2 ? (i === w.page ? "follow" : "sum") : "");
      });
      groups.forEach((n, i) => {
        const inside = w.inside.includes(i);
        const gone = (step >= 1 && !w.pages.includes(concepts[i].page)) || (step >= 2 && !inside);
        n.className = "ct-nd " + (gone ? "out" : step === 2 ? "read" : step >= 3 ? (w.open.includes(i) ? "open" : "sum") : "");
      });
      const mark = new Array(words.length).fill("");
      if (step >= 1) inPart(other).forEach((i) => (mark[i] = "sum"));
      if (step >= 2) w.pages.filter((p) => p !== w.page).forEach((p) => inPage(p).forEach((i) => (mark[i] = "sum")));
      if (step >= 3) {
        w.closed.forEach((c) => concepts[c].words.forEach((i) => (mark[i] = "sum")));
        w.open.forEach((c) => concepts[c].words.forEach((i) => (mark[i] = "open")));
      }
      spans.forEach((s, i) => (s.className = "ct-w " + mark[i]));

      const text = [
        ["The question arrives", `The model has read the story once and filed its ${words.length} words into the tree below. Now it has to answer: “${QUESTIONS[q].text}”`],
        ["Start at the top", `${partName[w.part]} fits the question better, so the walk goes there. ${partName[other]} is not thrown away: all its ${inPart(other).length} words are read as one summary.`],
        ["One level down", `Inside ${partName[w.part]}, page ${w.page + 1} fits best. The other three pages become one summary each.`],
        ["Open the best words", `On page ${w.page + 1} the model opens ${w.open.map(quote).join(" and ")} and reads it word for word. The rest of the page stays short.`],
        ["Answer", `The model reads ${w.used} exact words, ${summaries} summaries and the question, instead of the whole story. The answer: <b>${QUESTIONS[q].answer}</b>.`],
      ][step];
      title.innerHTML = `${text[0]} <span>· step ${step + 1} of 5</span>`;
      body.innerHTML = text[1];
      const read = step < 1 ? words.length + asked : asked + 1 + (step >= 2 ? 3 : 0) + (step >= 3 ? w.closed.length + w.used : 0);
      count.innerHTML = step === 4 ? `Reads <b>${read}</b> items instead of ${words.length + asked}` : "";
      back.disabled = step === 0;
      next.disabled = step === 4;
    };
    paint();
  };

  const start = { race, tests, walk };
  document.querySelectorAll("[data-ctree]").forEach((root) => start[root.dataset.ctree]?.(root));
})();
