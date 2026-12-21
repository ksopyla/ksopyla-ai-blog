---
title: "MrCogito — Concept Reasoning Model"
description: "An open research project on small language models that compress long text into concepts and read them back by content, aiming at about 10M tokens of context and, next, reasoning over the concepts."
summary: "Open research on small language models that compress long text into concepts and read it back by content. Public models on Hugging Face."
date: 2026-02-15
lastmod: 2026-12-21
weight: 10
draft: false
tags: ["AI research", "Concept Reasoning", "Concept Encoder", "MrCogito", "Latent Reasoning", "Long Context"]
categories: ["AI research"]
featureAlt: "Concept reasoning architecture diagram showing input tokens compressed into concept tokens via cross-attention, then refined through recursive reasoning"
icon: "🧠"
showReadingTime: true
aliases:
  - /projects/concept-encoder/
---

{{< lead >}}
What if a transformer did not attend over every token, but instead compressed long sequences into a small number of dense "concept tokens" and reasoned from there?
{{< /lead >}}

MrCogito is my open research project exploring this question. It is a solo effort, hobby project done alongside a full-time job, and I document the process honestly — including the failures.

The name comes from the poem *"Mr. Cogito"* by Zbigniew Herbert, a figure who thinks carefully, doubts patiently, and keeps going. That felt right for this kind of work.

**Repository:** [github.com/ksopyla/MrCogito](https://github.com/ksopyla/MrCogito)
**Models:** [huggingface.co/Meridian21Lab](https://huggingface.co/Meridian21Lab)
**Experiment tracking:** [wandb.ai/ksopyla/MrCogito](https://wandb.ai/ksopyla/MrCogito)
**Evaluation datasets:** [Cogito Capability Checks](/projects/cogito-capability-datasets/), long-context tests for small models

---

## Where It Stands Now

*Updated December 2026.*

The project now builds small language models whose long-range memory is made of concepts: groups of similar tokens, summarised and read back by content. The models are public on Hugging Face under [Meridian21Lab](https://huggingface.co/Meridian21Lab), with weights, code and raw results:

| Released | Model | What it showed |
|---|---|---|
| 19 Dec 2026 | [concept-tree-140m-66.1bt](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt) | Finds a planted number 4M tokens back and most of its digits at 10M, trained on rows of at most 256k tokens; reads long documents as well as Granite 4.0 350M |
| 6 Dec 2026 | [concept-tree-140m-12.2bt](https://huggingface.co/Meridian21Lab/concept-tree-140m-12.2bt) | The first tree of summaries: most digits of a planted number at 2M tokens |
| 18 Nov 2026 | [concept-memory-140m-11.5bt](https://huggingface.co/Meridian21Lab/concept-memory-140m-11.5bt), [topic-index-140m-11.5bt](https://huggingface.co/Meridian21Lab/topic-index-140m-11.5bt), [catalogue-150m-11.5bt](https://huggingface.co/Meridian21Lab/catalogue-150m-11.5bt), [full-attention-140m-11.5bt](https://huggingface.co/Meridian21Lab/full-attention-140m-11.5bt) | Four models of about 140M parameters on the same 11.5B tokens, differing only in how they read the far past |

The latest model keeps everything it reads as a **tree of summaries**: each 512-token block is filed into 64 concepts, and the concepts are summarised again at every level above, like a table of contents. For every next word, one reading layer walks the tree from the top, follows the branches that matter, reads every other branch as one summary, and reopens the best-matching earlier tokens word for word. It has 141.5M parameters and was trained on 66.1B tokens of public data for about $2,040 of cloud time. The story of this release is in [A Tree of Summaries](/posts/tree-of-summaries/); how the model works is below.

What it does not do yet is reason over the concepts. The reasoning module over the tree is built and switched off in these releases, because in tests it did not improve on the plain read.

---

## How the Tree of Summaries Works

*This section describes [concept-tree-140m-66.1bt](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt). Every number here comes from its model card and [evaluation details](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt/blob/main/EVALUATION.md); the code is at [commit 09f22039](https://github.com/ksopyla/MrCogito/tree/09f22039).*

### The model

Only one of the thirteen layers sees further back than 128 tokens. The rest is an ordinary small transformer whose local layers see the last 128 tokens:

{{< mermaid >}}
flowchart TB
  A["Tokens"] --> B["3 local layers"]
  B --> L
  subgraph L ["Looped 4 times"]
    direction LR
    C["Tree-reading layer"] --> D["1 local layer"]
  end
  L --> E["8 local layers"]
  E --> F["Next token"]
{{< /mermaid >}}

The width is 896 and the tokenizer is [SmolLM2's](https://arxiv.org/abs/2502.02737). The tree-reading layer has 14 query heads, a single key/value head of 64 numbers, and no positional encoding: it reads by content, the lesson from [A Memory That Reads by Content](/posts/memory-that-reads-by-content/). It runs four times per token together with the local layer after it, with the same weights each time, and each pass reads the tree with a refined query.

### The tree

As the model reads, every closed block of 512 tokens is filed into 64 groups by meaning, with a balanced k-means on the reading layer's keys (three rounds, no gradient). A group, which I call a concept, holds about 8 tokens. It keeps links to them, so they can be reopened word for word, and four statistics: the count *n*, the mean key *μ*, the key spread *σ²* and the mean value.

A block's 64 concepts are grouped again by meaning into 8 nodes. Every level above groups the nodes of 8 neighbouring spans into 8:

{{< mermaid >}}
flowchart BT
  B["One 512-token block"] -->|"balanced k-means"| K["Level 1: 64 concepts,<br/>about 8 tokens each"]
  K -->|"grouped by meaning"| L2["Level 2: 8 nodes per block"]
  L2 -->|"8 blocks' nodes into 8"| L3["Level 3: 8 nodes per 4k tokens"]
  L3 -->|"the same, level by level"| L4["Levels 4, 5, 6 …:<br/>8 nodes per 32k, 256k, 2M … tokens"]
{{< /mermaid >}}

A node's four statistics are computed exactly from its children's. This is the design choice I like most: the tree has no weights, so the levels the model first meets past its 256k-token training length need nothing new.

### The read: one softmax per token

![Diagram of the tree of summaries. Levels from top to bottom: higher levels, level 4 with 8 nodes per 32k tokens, level 3 with 8 per 4k, level 2 with 8 per 512-token block, level 1 with 64 concepts per block. The walk from the top follows a few violet nodes down to their children; grey nodes that are not followed are read as one summary each. Below, the text read so far, with the first 4 tokens and the window at the end in violet and scattered orange marks for up to 512 opened tokens chosen by a scan over every concept. At the bottom, one softmax over three parts: the window word for word, the opened tokens word for word, and one summary entry per branch not followed, with the summary's score formula.](tree_read.png "The read for one token, drawn with 3 children per node and 5 concepts per block (the model uses 8 and 64, and the walk follows the 64 best nodes per level).")

For each new token the reading layer builds one attention over three parts:

{{< mermaid >}}
flowchart TB
  Q["Query of the new token"]
  Q --> W["The window, word for word:<br/>first 4 tokens + current and previous 512-token block"]
  Q --> S["A scan over every concept<br/>(one matrix product)"]
  S --> O["Up to 512 opened tokens,<br/>word for word"]
  Q --> TW["A walk from the top of the tree:<br/>follow the 64 best nodes per level"]
  TW --> SU["One summary for every<br/>branch not followed"]
  W --> SM["One softmax"]
  O --> SM
  SU --> SM
{{< /mermaid >}}

The walk starts at the top. At each level it follows the 64 nodes with the most estimated attention and reads every other node as one entry. Every earlier token counts exactly once: in the window, opened, or inside one summary.

{{< katex >}}

A summary can sit in the same softmax as real tokens because of its score:

$$\log n + \frac{q \cdot \mu}{\sqrt{d}} + \frac{|q|^2 \sigma^2}{2d}$$

It estimates how much attention all its tokens would get together, from their count, their mean key and a correction for their spread (the second-order expansion of the exponential kernel). Its value is their mean value. The split is an old idea from physics: large contributions computed exactly, the rest from their moments, as in the [fast multipole method](https://doi.org/10.1016/0021-9991(87)90140-9) and [Barnes–Hut](https://doi.org/10.1038/324446a0). Follow every branch and the read becomes the flat concept memory of the November model.

I planned to choose the tokens to open by walking down the tree, but a plain scan that scores every concept of the whole text, one matrix product, beat it: 32 of 32 planted numbers at 64k against 13 of 32. So the walk is bounded, but the scan's cost still grows with the text, with a small constant. An index over the concepts' keys is the planned fix.

### Two switches past the training length

Neither switch needs retraining; each is one line of code after loading the model.

**The length scale.** Past 256k tokens a query faces more candidates and its attention flattens. The switch multiplies the reading layer's queries by ln N / ln 262,144 for an N-token text: ×1.11 at 1M, ×1.30 at 10M, no change up to 256k. The idea comes from [Scalable-Softmax](https://arxiv.org/abs/2501.19399), here fixed at test time. On concept-tree-140m-12.2bt at 2M it lifted the digits found from 15 to 42 of 56.

**The carry.** At 4M tokens the first passes of the looped reading layer often opened the planted number, and the later passes lost it to their own choices. With the carry, each later pass also reads the 64 best places every earlier pass opened:

{{< mermaid >}}
flowchart TB
  P1["Pass 1: opens its own tokens"] --> P2["Pass 2: its own + the 64 best of pass 1"]
  P2 --> P3["Pass 3: its own + the 64 best of passes 1 and 2"]
  P3 --> P4["Pass 4: its own + the 64 best of passes 1 to 3"]
{{< /mermaid >}}

It lifts 4M from 29 to 48 digits and from 0 to 4 whole numbers, and costs nothing at shorter lengths. At 10M the model was read only with the carry, so its lead over concept-tree-140m-12.2bt there comes from training and carry together.

### How it was trained

The model was trained from scratch, from short rows to long ones, on public Hugging Face datasets: web text, code and math, plus books, papers and documents in the long stages. Under 2% of the tokens are constructed rows with planted facts and multi-hop questions. [Muon](https://kellerjordan.github.io/posts/muon/) trains the weight matrices, AdamW the rest.

{{< mermaid >}}
flowchart TB
  S1["Main, decay, long-document and tree stages<br/>11.8B tokens, 4k → 256k"] --> S2["Summary stage<br/>0.2B tokens, 128k"]
  S2 -->|"average of two runs"| M1(["concept-tree-140m-12.2bt"])
  S2 -->|"one run continues"| S3["Continued pre-training<br/>50.0B tokens, 4k"]
  S3 --> S4["Cool-down on long documents<br/>3.5B tokens, 16k and 64k"]
  S4 --> S5["256k stage<br/>0.6B tokens"]
  S5 --> M2(["concept-tree-140m-66.1bt"])
{{< /mermaid >}}

| Stage | Tokens | Row length | Machine and time |
|---|---:|---:|---|
| Main, decay, long-document and tree stages | 11.8B | 4k → 256k | 4 × NVIDIA L40S, AWS spot |
| Summary stage | 0.2B | 128k | one RTX 3090, ≈16 h |
| Continued pre-training on a 10× larger mix | 50.0B | 4k | 4 × L40S, ≈137 h |
| Cool-down on long documents | 3.5B | 16k, 64k | 4 × L40S, ≈42 h |
| 256k stage, a quarter short web text | 0.6B | 256k | 4 × L40S, ≈26 h |

The first two stages cost about $390 of cloud time and the rest about $1,650. Three of them changed the model's behaviour most:

- **The summary stage made the summaries needed.** Before it, the model never relied on them, because the best 512 tokens were always opened; read alone, they were worse than cutting the far past off. The fix was to read two fifths of the training rows through the summaries alone, with nothing opened, and train every weight by plain next-word prediction. At 64k, the share of the far past's value the summaries keep on their own went from 17% to 35% in concept-tree-140m-12.2bt, and to 58% in this one.
- **The cool-down repaired the long reading.** At 30B tokens of continued pre-training the model was 2.5 points better on seven short tests than concept-tree-140m-12.2bt, but its loss on 64k-token documents rose from 2.28 to 3.24 nats per token (natural-log units: lower is better), and RULER at 16k fell from 0.44 to 0.20. Just 0.35B tokens of long documents brought RULER at 16k back to 0.52 and kept the short-test gain.
- **The 256k stage mixed short text into long rows.** A quarter of short web text packed into the 256k-token rows trained the summaries and the language together, and the short tests held.

### How it is tested

The long-context test is [RULER's](https://arxiv.org/abs/2404.06654) number needle: *"One of the special magic numbers for &lt;word&gt; is: &lt;7 digits&gt;."*, hidden in held-out books, papers and reports joined to the asked length, with the question at the end. The score is per digit: the model's best guess for each digit given the right ones before it, so a model that opens its answer with a colon or " the" is not marked wrong. Guessing gets about 6 of 56.

Past 256k tokens the model reads window by window, every earlier token still readable through the tree, and every text draws on 13.4M distinct tokens, so no filler repeats. There are 8 texts per length up to 4M and 4 at 10M. At 10M the four numbers sit about 1.3M, 3.9M, 6.6M and 9.2M tokens before the question; the first two came back whole, the others with 6 and 5 of their 7 digits. One 10M text takes about 5.6 hours and 20 GB on one RTX 3090.

---

## Why This Project Exists

The standard transformer architecture is remarkable, but it has a structural problem: self-attention is O(N²). At 128K tokens the attention matrix is enormous. At 1M tokens it is computationally intractable. The field's answer so far has been better hardware, clever approximations, and bigger clusters.

I want to explore a different direction.

Instead of making self-attention cheaper, what if the model did not need it at all for most of its reasoning? What if it compressed the input into a compact semantic state and then operated on that?

This is not a new idea in isolation — Perceivers, Flamingo, and Meta's Large Concept Models all use forms of cross-attention bottlenecks. But most of those systems treat the bottleneck as a means to an end (efficiency or multimodal fusion), not as the primary locus of reasoning.

MrCogito asks: **can a small set of concept tokens become the model's working memory?**

If the answer is yes, that opens several doors at once:

- **Efficient long-context processing.** O(C×N) instead of O(N²), where C is the number of concepts and C << N.
- **Test-time compute scaling.** A recursive, weight-tied encoder can run more iterations at inference to "think harder" without retraining.
- **Modality-agnostic reasoning.** If different inputs (text, audio) map into the same concept space, the reasoning module does not need to know the modality.
- **Interpretable internal states.** A small concept bank is easier to inspect than 32K hidden states.

The bet is straightforward: if I can make the concept bottleneck carry real semantic content, the rest of the architecture becomes simpler, cheaper, and more composable.

---

## Where It Is Going

The goal has not changed: a model that compresses long text into concepts and reasons over them, with about **10 million tokens** of context. The next steps:

1. **Reasoning over concepts.** Switch on the reasoner over the tree and make it earn its place: it should blend the concepts the tree brings back, connect them, and pass the result back to the text. This is the next phase of the project.
2. **The full 10M tokens.** Training rows longer than 256k, so the farthest planted numbers come back whole, and a bounded search (an index over the concepts' keys), so the cost per token stops growing with the text.
3. **Agents that pass concepts, not text.** Copies of the model that exchange concept vectors instead of text, once the concept space is stable and reasons well.
4. **Other modalities, later.** Image and then audio adapters into the same concept space, once the text core reasons well. The original end goal, an audio conversational model, sits here.

---

## Phase 1: The Concept Encoder (to April 2026)

The first design was a concept-bottleneck encoder with learned concept tokens. It is not the current design; that is the [tree of summaries](#how-the-tree-of-summaries-works) described above.

```
Input text (N tokens)
  → Encoder: cross-attention compresses N tokens into C concept tokens
  → Reasoning: recursive concept refinement (K iterations, weight-tied)
  → Decoder: generates text output from refined concepts
```

The encoder uses cross-attention between a small set of learned concept tokens (C) and the full input sequence (N). This produces a compact representation in concept space:

| Sequence length N | Concepts C | Compression | Self-attn O(N²) | Concept O(C×N) | Speedup |
|---|---|---|---|---|---|
| 512 | 128 | 4:1 | 262K | 65K | 4× |
| 4,096 | 512 | 8:1 | 16.7M | 2.1M | **8×** |
| 32,768 | 2,048 | 16:1 | 1.07B | 67M | **16×** |
| 1,048,576 | 8,192 | 128:1 | 1.1T | 8.6B | **128×** |

At 1M tokens, full self-attention is impossible on any current hardware. Concept attention with C=8K remains tractable — while forcing the model to produce increasingly abstract, semantic representations.

The Phase 1 model was small by design, **~21M parameters** in the Micro-2 configuration: I wanted to prove the architecture works before scaling, not prove that enough parameters can brute-force any objective. The plan of that time had six gated phases, from proving that the bottleneck captures meaning (STS-B above 0.70) through generation, instruction tuning and recursive reasoning to an audio model.

**Where Phase 1 ended (April 2026):** Phase 1 ran into concept collapse (128 concepts collapsing to ~5-20 effective dimensions) across every objective I tried — combined losses, diffusion reconstruction, prefix generation. None of them solved the core problem alone, but each one taught me something specific about *why* collapse happens.

### The Concept Collapse Problem

The best checkpoint so far reaches decent downstream numbers: MRPC = 82.7%, STS-B = 0.650, QQP = 73.4%. Those look reasonable for a 21M parameter model.

But the internal geometry tells a different story. I allocated 128 concept slots, and the model uses effectively **5 of them**. That is 4% utilization. The concepts have collapsed into a low-dimensional subspace.

This is the core problem. High downstream scores with collapsed concepts means the evaluation head is doing all the work, not the concept space. And a collapsed concept space cannot support generation, reasoning, or modality transfer.

### What Failed

I document failures because I think they are as instructive as successes.

| Approach | What happened |
|---|---|
| Combined loss + Kendall-Gal weighting | Concept rank jumped to 95%, but all semantic metrics collapsed — concepts were diverse but empty |
| Combined loss + fixed weight | Rank stuck at 12%, everything regressed |
| CLS-query classification head | 128:1 information collapse — a single query flattens all concept structure |
| Diffusion L2 self-reconstruction | Rank 2× better but STS-B near-random (0.138) |
| Deep diffusion + ELBO + VICReg | Rank barely moved (5.74/128), STS-B 0.174 |
| Prefix generation v1 (without BiXT) | Rank 6.19/128, STS-B 0.337 — better direction but underpowered |

**The root insight:** Self-reconstruction (feed in X, reconstruct X) teaches the model to build a positional hash function, not to extract semantics. The decoder needs to generate content the encoder never saw. This is the SODA principle (Hudson et al., 2024).

### What I Concluded Then

- Self-reconstruction through a bottleneck optimizes the wrong information path
- Prefix-conditioned generation (encode prefix, decode suffix) is the most promising current direction
- BiXT (bidirectional cross-attention) is no longer optional — the token side needs to evolve alongside concepts
- Geometric diversity without semantic content is not a win
- Regularization alone cannot fix collapse if the training objective rewards the wrong shortcut

A fuller account of this diagnostic journey: [Quicker Failures Lead to Better Questions](/posts/quicker-failures-better-questions/).

### What Came After

Phase 1 never solved collapse head-on. The work moved to the memory side of the vision: concepts as a compressed memory that a language model must read to predict the next word. [Auto-Research Can Run the Experiments. It Cannot Have the Idea.](/posts/auto-research-and-human-ideas/) and [A Memory That Reads by Content](/posts/memory-that-reads-by-content/) (September 2026) tell that part; the released models above are where it led.

---

## Research Workflow and Tools

This section is for people curious about the practical side: how a solo researcher runs a multi-track research project with limited compute, AI-assisted development, and remote GPU clusters.

### Agentic Auto-Research

Since Phase 2 the project runs as **agentic auto-research**. Instead of running experiments by hand, I use agents that read the experiment log, propose the next run, start the training, write up the results and update the research log. I set the goals, the budgets and the ideas. The bet is that a solo researcher with limited evening hours can cover more of the architecture and hyperparameter space if the boring parts of the loop run while they sleep.

### Cursor as the Research IDE

I run the entire project inside [Cursor](https://www.cursor.com/). Not just for writing code faster — the real value is in research navigation.

When I am in the middle of diagnosing a failed experiment, I need to move quickly between training scripts, experiment logs, analysis plots, papers, and notes. Cursor with Claude Opus 4.6 (and recently GPT 5.4) made that loop significantly faster.

But the raw AI capability is only part of it. What made it actually useful was building **custom Cursor skills** — structured instructions that teach the agent how my specific project works.

### Custom AI Skills

The MrCogito repository has a set of [Cursor skills](https://github.com/ksopyla/MrCogito/tree/dev/.cursor/skills) that encode the project's conventions, so the AI agent can work within the project context rather than guessing:

- **experiment-tracking** — structured logging of runs, metrics, and comparisons. The agent knows where experiment logs live, how they are formatted, and how to compare runs.
- **research-methodology** — hypothesis formulation, ablation design, failure analysis. When I ask "why did this run fail?", the agent follows a diagnostic protocol instead of making things up.
- **pytorch-architecture** — model building conventions and architecture templates. The agent writes code that fits the existing codebase, not generic PyTorch.
- **engineering-change-tracking** — tracking code and config changes across experiment iterations. Every change is logged with rationale.
- **huggingface-project** — dataset and model management on HuggingFace Hub.

The blog itself has a parallel set of skills for content creation, publishing, and social media — the same principle of encoding project-specific knowledge into reusable agent instructions.

Everything started to click with Claude Opus 4.6. Earlier models could help with code snippets, but Opus 4.6 was the first that could reliably navigate a complex research codebase, compare experiment reports, trace architectural decisions through code, and maintain coherent multi-step reasoning across a long session.

### Remote Training via SSH

All serious training runs happen on remote GPU clusters. The workflow:

1. **SSH with public key authentication** — no passwords, agents can connect directly.
2. **byobu (tmux wrapper) sessions** — training runs persist across SSH disconnections. Each experiment gets a named session.
3. **Shell logs are critical** — the AI agent can SSH into the server, attach to a byobu session, and read training logs directly. This means I can ask "how is the current run doing?" and get a real answer, not a guess.

The ability for the agent to check live training logs, compare them with previous runs, and suggest next steps — all within the same Cursor session — compresses the feedback loop significantly.

A typical sequence:
- Start training via SSH from Cursor terminal
- Agent monitors logs, spots anomalies early
- When training finishes, agent pulls metrics, runs evaluation, updates the experiment log
- Comparison with previous runs happens in the same context window

### Compute Infrastructure

| Name | Hardware | Role |
|---|---|---|
| Local | RTX 3080 laptop (10 GB VRAM) | Smoke tests, quick experiments, debugging |
| **Polonez** | 4× RTX 3090 (24 GB each) | Primary training cluster — multi-GPU runs |
| **Odra** | 3× RTX 3090 (24 GB each) | Secondary cluster, parallel experiments |
| AWS spot | 4 × NVIDIA L40S (48 GB each) | Pre-training of the public models |

Both clusters are accessible via SSH and run Ubuntu. Training scripts support single-GPU and multi-GPU (via PyTorch DDP) with the same entrypoint.

This is modest hardware by industry standards. It was enough for Phase 1 on the Minipile dataset (0.6B tokens), and the RTX 3090 cards now run the long-context evaluations: a 10M-token read fits on one card. The public models were pre-trained mostly on AWS spot nodes with 4 × NVIDIA L40S; concept-tree-140m-66.1bt took about $2,040 of cloud time.

### Experiment Tracking

Every training run is logged to [Weights & Biases](https://wandb.ai/ksopyla/MrCogito) with:
- Full hyperparameters and config
- Git commit hash (so every run is reproducible from source)
- Training loss curves, learning rate schedules
- Concept analysis metrics (effective rank, pairwise similarity, singular value distributions)
- GLUE evaluation results

In addition to WandB, I maintain a `master_experiment_log.md` in the repo with human-written summaries of each run: what I tried, what happened, and what I concluded. The machine-readable metrics are in WandB; the reasoning is in the log.

### What the Audience Often Asks

**"Why not just fine-tune an existing model?"**
Because the research question is about the architecture, not the task. I want to know whether concept bottlenecks can work as the primary representation, not whether I can get good STS-B scores (there are easier ways).

**"Why so small? About 140M parameters is tiny."**
Deliberately. A small model lets a solo researcher train from scratch on a budget and test one idea at a time: the four November models differ only in how they read the far past. If the memory design does not work at this size, more parameters will not fix it. Phase 1 went further still, at 21M.

**"What happened to concept collapse?"**
Phase 1 never solved it head-on. Its diagnosis pointed at its training objectives, reconstruction through a bottleneck above all, and the current models use none of them. Their concepts are not learned vectors that can collapse: they are balanced groups of the model's own tokens (each 512-token block split into 64 groups of about 8 tokens), and every weight trains by next-word prediction.

**"How much time do you spend on this?"**
Evenings and weekends, with occasional stretches of deeper focus. This is a side project alongside my full-time work as an AI R&D manager at Pearson. I estimate 10-15 hours per week on average, with significant variance.

**"Can I contribute?"**
The repo is public. The model weights are released under Apache-2.0; I have not chosen a licence for the code yet. I am not actively seeking contributors yet (the project is still too exploratory), but I welcome discussions, feedback, and suggestions. Open an issue or reach out on [LinkedIn](https://www.linkedin.com/in/krzysztof-sopyla/).

---

## Key Papers and Influences

| Paper | Key contribution to MrCogito |
|---|---|
| [TSDAE](https://aclanthology.org/2021.findings-emnlp.59/) (Wang 2021) | Denoising autoencoder — 83× stronger gradient signal per concept vs sparse MLM |
| [SODA](https://openaccess.thecvf.com/content/CVPR2024/html/Hudson_SODA_Bottleneck_Diffusion_Models_for_Representation_Learning_CVPR_2024_paper.html) (Hudson, CVPR 2024) | Bottleneck model learns semantics only when decoder generates different content than encoder saw |
| [TRM](https://hf.co/papers/2510.04871) (Jolicoeur-Martineau 2025) | 7M-param recursive model beats LLMs 1000× its size on ARC-AGI |
| [Recurrent Depth](https://hf.co/papers/2502.05171) (Geiping 2025) | Test-time recurrence — 3.5B model matches 103B equivalent |
| [Coconut](https://github.com/facebookresearch/coconut) (Meta 2024) | Latent chain-of-thought outperforms token-space CoT |
| [BiXT](https://arxiv.org/abs/2402.12138) (Hiller 2024) | Bidirectional cross-attention fixes static token embeddings in Perceivers |
| [Large Concept Models](https://hf.co/papers/2412.08821) (Meta 2024) | Sentence-level concept prediction works for generation at scale |
| [LLaDA](https://arxiv.org/abs/2502.09992) (Nie 2025) | Masked diffusion language model at 8B scale — validates diffusion for text |

---

## Updates

- **2026-12-20** — concept-tree-140m-66.1bt read at 10M tokens: 25 of 28 digits of a planted number, the whole number in 2 of 4 texts. Write-up: [A Tree of Summaries](/posts/tree-of-summaries/).
- **2026-12-19** — Released [concept-tree-140m-66.1bt](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt): a planted number found 4M tokens back.
- **2026-12-06** — Released [concept-tree-140m-12.2bt](https://huggingface.co/Meridian21Lab/concept-tree-140m-12.2bt), the first tree-of-summaries model.
- **2026-11-18** — First public models: four models of about 140M parameters on the same 11.5B tokens, differing only in how they read the far past.
- **2026-09-28** — Published [A Memory That Reads by Content](/posts/memory-that-reads-by-content/): memory cells that find a planted fact at 128k tokens after training on 16k.
- **2026-04-26** — Renamed to **Concept Reasoning Model**. The encoder is one component of the larger reasoning architecture, and "reasoning" — not "encoding" — is what I am ultimately trying to make work. Phase 2 begins under an agentic auto-research operating model.
- **2026-04-12** — Phase 1 closed out. All experiments hit concept collapse; the diagnostic work pointed at the training objective rather than the architecture.
- **2026-03-08** — Published [Quicker Failures Lead to Better Questions](/posts/quicker-failures-better-questions/): how AI helped me navigate the concept collapse diagnosis and find better research directions.
- **2026-02-21** — Architecture overhaul: BiXT, TSDAE, PosOnly decoder, ViaDecoder evaluation, VICReg + t_regs_mst regularization.
- **2026-02-08** — Best baseline checkpoint: Perceiver MLM L6, 40 epochs on Minipile. MRPC 82.7%, STS-B 0.650, concept rank 5/128.

---

## Open Models and Code

The models are released under Apache-2.0. The code, the experiments and the write-ups are public; the licence for the code is not chosen yet.

- **Code:** [github.com/ksopyla/MrCogito](https://github.com/ksopyla/MrCogito)
- **Models:** [huggingface.co/Meridian21Lab](https://huggingface.co/Meridian21Lab) (Apache-2.0)
- **Experiments:** [wandb.ai/ksopyla/MrCogito](https://wandb.ai/ksopyla/MrCogito)
- **Blog:** [ai.ksopyla.com](https://ai.ksopyla.com)

If you find this work interesting, the most useful things you can do are: read the code, open an issue, or tell me what I am getting wrong.
