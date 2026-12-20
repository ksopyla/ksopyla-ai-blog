---
title: "A Tree of Summaries: Trained on 256K-Token Rows, Finding a Planted Number 4 Million Tokens Back"
date: 2026-12-20
draft: true
description: "concept-tree-140m-66.1bt is a 141.5M-parameter model that keeps everything it reads as a tree of summaries. Trained for about $2,040 of cloud time on rows of at most 256k tokens, it finds a planted number 4 million tokens back and most of its digits at 10 million. How it is built, how it reads, how it was trained, and where it still falls short."
tags: ["AI", "MrCogito", "Concept Reasoning", "Long Context", "Memory", "Research", "Open Models"]
categories: ["AI Research"]
showReadingTime: true
---

{{< katex >}}

{{< lead >}}
In September I ended a post with a problem I could not solve yet: one level of compressed memory was not enough, and a million tokens would need at least two. On 19 December the multi-level version went public. concept-tree-140m-66.1bt is a 141.5M-parameter model that keeps everything it reads as a tree of summaries. It finds a 7-digit number planted four million tokens back, and most of its digits at ten million. It never saw a training row longer than 256k tokens, it reads the 10M-token text on one RTX 3090, and its training cost about $2,040 of cloud time.
{{< /lead >}}

For [MrCogito](/projects/concept-reasoning/), my open research project on models that compress long text into concepts, this is the biggest step so far: the best reader yet at the 10M-token length I set as the goal, with 25 of 28 digits there against 20 for the model before it.

## From a notebook to a table of contents

The picture I use is a student reading a long book for an exam. Rereading every page for every question is full attention: exact, but its cost grows with the square of the book's length, and at 10 million tokens that is out of reach on my budget. In [September](/posts/memory-that-reads-by-content/) the student kept a notebook, and it found a planted fact at 128k tokens after training on 16k. A coarser notebook, at the density a million tokens would need, failed. Hence the two levels.

In November came the first public MrCogito models, four models of about 140M parameters that differ only in how they read the far past. The one this model grew from, [concept-memory-140m-11.5bt](https://huggingface.co/Meridian21Lab/concept-memory-140m-11.5bt), keeps one line per group of similar words on every page, and scans every line for every question.

The new model turns the notebook into a book with a table of contents: page, chapter and part summaries. For each question the student starts at the top, opens the parts and chapters that matter, reads the others as one line each, and rereads the best-matching words in full.

## What it can do

The test is RULER's number needle [[2]](#references): *"One of the special magic numbers for &lt;word&gt; is: &lt;7 digits&gt;."*, hidden in held-out books, papers and reports joined to the asked length, with the question at the end. The score is per digit, the model's best guess for each digit given the right ones before it; guessing gets about 6 of 56. Two early mistakes of mine shaped this test: a scorer that missed answers starting with a colon or "the", and repeated filler at 1M and 2M. Now every text past 256k draws on 13.4M distinct tokens.

![Line chart of the planted number's digits found against text length from 64k to 10M tokens. This model with the carry stays at 98 to 100% up to 2M, 86% at 4M and 89% at 10M. The earlier 12.2B-token tree model falls to 64% at 4M with the carry. Qwen3.5-0.8B-Base is near 100% inside its 262k window and falls to 11% at 2M; Qwen3-0.6B-Base falls past its 32k window.](far_read.png "Digits found, by text length. Diamonds: with the carry, explained below.")

Past 256k tokens the model reads window by window, every earlier token still readable through the tree. With the carry, explained below, it gets **56, 55 and 55 of 56 digits** at 512k, 1M and 2M tokens (the whole number in 8, 7 and 7 of 8 texts), **48 of 56 at 4M** (4 of 8 whole), and **25 of 28 at 10M** (2 of 4 whole). At 10M the numbers about 1.3M and 3.9M tokens before the question came back whole; those 6.6M and 9.2M back, with 6 and 5 of their 7 digits. One 10M text takes about 5.6 hours and 20 GB on one RTX 3090.

Qwen3.5-0.8B-Base, 5.3 times this model's size, holds 262k tokens. Inside 256k the two give the whole number equally often, in 89 of 96 texts each. Past its window Qwen reads only its last 262k tokens and gets 31, 15 and 6 of 56 digits at 512k, 1M and 2M. The win is past the window of every model I compared, not inside it.

On ordinary long documents (the last pages of 55 held-out 64k-token documents) the model needs **0.776 bits per byte**, the bits needed to store each unseen character using its own predictions; gzip needs 2.49. That is level with IBM's Granite 4.0 350M [[8]](#references), which has 2.5 times the parameters and about 230 times the training text. On the Tiny-ML Leaderboard [[9]](#references) for models up to 150M parameters it is **18th of 101**, and 8th on grammar.

## How the model is built

Most of the model is an ordinary small transformer. Only one layer of thirteen sees further back than 128 tokens:

```text
tokens → 3 local layers → [tree-reading layer → 1 local layer] × 4 → 8 local layers → next token
```

The width is 896 and the tokenizer is SmolLM2's [[7]](#references). The tree-reading layer has 14 query heads, a single key/value head of 64 numbers, and no positional encoding: it reads by content, the lesson from September. It runs four times per token with the local layer after it, each pass reading the tree with a refined query.

### The tree

As the model reads, every closed block of 512 tokens is filed into 64 groups by meaning, with a balanced k-means on the reading layer's keys (three rounds, no gradient). A group, which I call a concept, holds about 8 tokens. It keeps links to them, so they can be reopened word for word, and four statistics: the count *n*, the mean key *μ*, the key spread *σ²* and the mean value.

A block's 64 concepts are grouped again by meaning into 8 nodes. Every level above groups the nodes of 8 neighbouring spans into 8: one span per 4k tokens, then per 32k, 256k, 2M and so on. A node's statistics are the exact sums of its children's. This is the design choice I like most: the tree has no weights, so a level the model first meets at 10M tokens needs nothing new.

### The read: one softmax per token

![Diagram of the tree of summaries. Levels from top to bottom: higher levels, level 4 with 8 nodes per 32k tokens, level 3 with 8 per 4k, level 2 with 8 per 512-token block, level 1 with 64 concepts per block. The walk from the top follows a few violet nodes down to their children; grey nodes that are not followed are read as one summary each. Below, the text read so far, with the first 4 tokens and the window at the end in violet and scattered orange marks for up to 512 opened tokens chosen by a scan over every concept. At the bottom, one softmax over three parts: the window word for word, the opened tokens word for word, and one summary entry per branch not followed, with the summary's score formula.](tree_read.png "The read for one token, drawn with 3 children per node and 5 concepts per block (the model uses 8 and 64, and the walk follows the 64 best nodes per level).")

For each new token the reading layer builds one attention over:

1. the document's first 4 tokens and the current and previous 512-token block, word for word;
2. up to 512 earlier tokens from anywhere in the text, opened word for word from the best-matching concepts;
3. one summary for every branch not followed, at every level of the tree.

The walk starts at the top. At each level it follows the 64 nodes with the most estimated attention and reads every other node as one entry. Every earlier token counts exactly once: in the window, opened, or inside one summary.

A summary can sit in the same softmax as real tokens because of its score:

$$\log n + \frac{q \cdot \mu}{\sqrt{d}} + \frac{|q|^2 \sigma^2}{2d}$$

It estimates how much attention all its tokens would get together, from their count, their mean key and a correction for their spread (the second-order expansion of the exponential kernel). Its value is their mean value. The split is an old idea from physics: large contributions computed exactly, the rest from their moments, as in the fast multipole method [[4]](#references) and Barnes–Hut [[5]](#references). Follow every branch and the read becomes the flat concept memory of the November model.

I planned to choose the tokens to open by walking down the tree, but a plain scan that scores every concept of the whole text, one matrix product, beat it: 32 of 32 planted numbers at 64k against 13 of 32. So the walk is bounded, but the scan's cost still grows with the text, with a small constant.

## How it was trained

The model was trained from scratch, from short rows to long ones:

| Stage | Tokens | Row length | Machine and time |
|---|---:|---:|---|
| Main, decay, long-document and tree stages | 11.8B | 4k → 256k | 4 × NVIDIA L40S, AWS spot |
| Summary stage | 0.2B | 128k | one RTX 3090, ≈16 h |
| Continued pre-training on a 10× larger mix | 50.0B | 4k | 4 × L40S, ≈137 h |
| Cool-down on long documents | 3.5B | 16k, 64k | 4 × L40S, ≈42 h |
| 256k stage, a quarter short web text | 0.6B | 256k | 4 × L40S, ≈26 h |

The first two rows are the stages of the earlier tree model, [concept-tree-140m-12.2bt](https://huggingface.co/Meridian21Lab/concept-tree-140m-12.2bt), public on 6 December for about $390 of cloud time. It averages two summary-stage runs; this model continues from one of them. The rest cost about $1,650. All data comes from public Hugging Face datasets: web text, code and math, plus books, science PDFs, arXiv papers and government documents in the long stages. Under 2% of the tokens are constructed rows with planted facts and multi-hop questions. Muon [[6]](#references) trains the weight matrices, AdamW the rest.

**The summaries had to be needed.** Before the summary stage the model never relied on them, because the best 512 tokens were always opened; read alone, they were worse than cutting the far past off. The fix: read two fifths of the training rows through the summaries alone, with nothing opened, and train every weight by plain next-word prediction. At 64k, the share of the far past's value the summaries keep on their own went from 17% to 35% in the 12.2B model, and to 58% in this one.

**Continued pre-training needs a cool-down.** At 30B tokens the model was 2.5 points better on seven short tests than the published 12.2B model, but its loss on 64k-token documents rose from 2.28 to 3.24 nats per token, and RULER at 16k fell from 0.44 to 0.20. Just 0.35B tokens of long documents brought RULER at 16k back to 0.52 and kept the short-test gain. The released model got the full 3.5B-token cool-down.

**Short text inside long rows.** For the last stage I asked for a quarter of short web text packed into the 256k-token rows, to train the summaries and the language together. The short tests held.

## Two switches past the training length

Neither switch needs retraining; each is one line of code after loading the model [[1]](#references).

**The length scale.** Past 256k tokens a query faces more candidates and its attention flattens. The switch multiplies the reading layer's queries by ln N / ln 262,144 for an N-token text: ×1.11 at 1M, ×1.30 at 10M, no change up to 256k. The idea comes from Scalable-Softmax [[3]](#references), here fixed at test time. On the 12.2B model at 2M it lifted the digits found from 15 to 42 of 56.

**The carry.** At 4M tokens the first passes of the looped reading layer often opened the planted number, and the later passes lost it to their own choices. With the carry, each later pass also reads the 64 best places every earlier pass opened. It lifts 4M from 29 to 48 digits and from 0 to 4 whole numbers, and costs nothing at shorter lengths. At 10M the model was read only with the carry, so its lead there over the 12.2B model (25 against 20 of 28 digits) comes from training and carry together.

## Where it stands

![Line chart of bits per byte on the last pages of 55 held-out 64k-token documents against the context given, from 1k to 61k tokens. This model improves steadily and ends at 0.776, level with Granite 4.0 350M and ahead of the earlier 12.2B tree model, Gemma 3 270M and SmolLM2-135M. Qwen3-0.6B-Base at 0.732 and Qwen3.5-0.8B-Base at 0.711 are ahead.](long_docs.png "Long documents: bits per byte by context given. Up is better.")

- **Bigger models read better inside their windows.** Qwen3-0.6B-Base and Qwen3.5-0.8B-Base, 4–5 times the size and with about 550 times the training text where stated, read long documents 0.04–0.06 bits per byte better and score 0.73 and 0.83 on RULER at 8k, against 0.56. Full attention is the ceiling, not the opponent; the point is reaching lengths it cannot afford.
- **Small samples past 256k:** 8 texts per length up to 4M and 4 at 10M, so a few digits either way is within chance. Earlier stages also trained on planted-fact rows of a similar shape, so the test is not zero-shot.
- **It knows less than models trained on more text:** 48.9% on seven short tests, below SmolLM2-135M's checkpoint at 252B tokens (50.5%). It makes things up: continuing "In 1905, Albert Einstein published", it gets special relativity right, then invents a 1907 Nobel Prize.
- **Hard tasks stay hard:** following a chain of variables in RULER stays near 0, and BABILong is near chance from 16k tokens (both Qwen models from 4k). One training seed.
- **It does not reason over concepts yet.** The reasoner over the tree (a learned correction to every summary, plus a "plan" vector fed back to the text) is in the code and switched off: the plan cost 0.009–0.023 nats of loss, and the reasoner alone at best tied.

## What comes next

Next are training rows past 256k aimed at 10M, so the two farthest numbers come back whole; an index over the concepts' keys, so the cost per token stops growing with the text; and the reasoner, switched on. A 0.5B concept tree trained from scratch with reasoning data started this week.

Three lessons carry over to any long-context project. Test past every window you compare against, with non-repeating filler and a per-digit score. A count, a mean and a spread can sit in a softmax next to real tokens, but only once training makes the model need them. And continued pre-training on short text quietly erases long-context skills, so plan a long-document cool-down after it.

The weights, code and raw results are public under Apache-2.0 [[1]](#references). If you try the model on your own long documents, tell me what it finds and what it misses.

## References

1. Sopyła, K. (Dec 2026). [**concept-tree-140m-66.1bt: a small base model that reads a planted fact four million tokens back**](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt). Meridian21 Lab, Hugging Face. [Evaluation details](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt/blob/main/EVALUATION.md) · [code](https://github.com/ksopyla/MrCogito/tree/09f22039)
2. Hsieh, C.-P. et al. (Apr 2024). [**RULER: What's the Real Context Size of Your Long-Context Language Models?**](https://arxiv.org/abs/2404.06654). NVIDIA. COLM 2024. arXiv:2404.06654
3. Nakanishi, K. M. (Jan 2025). [**Scalable-Softmax Is Superior for Attention**](https://arxiv.org/abs/2501.19399). arXiv:2501.19399
4. Greengard, L., Rokhlin, V. (Dec 1987). [**A fast algorithm for particle simulations**](https://doi.org/10.1016/0021-9991(87)90140-9). Journal of Computational Physics 73(2).
5. Barnes, J., Hut, P. (Dec 1986). [**A hierarchical O(N log N) force-calculation algorithm**](https://doi.org/10.1038/324446a0). Nature 324.
6. Jordan, K. et al. (Dec 2024). [**Muon: An optimizer for hidden layers in neural networks**](https://kellerjordan.github.io/posts/muon/). Keller Jordan blog.
7. Allal, L. B. et al. (Feb 2025). [**SmolLM2: When Smol Goes Big — Data-Centric Training of a Small Language Model**](https://arxiv.org/abs/2502.02737). Hugging Face. arXiv:2502.02737
8. Reference models on Hugging Face: [Granite 4.0 350M base](https://huggingface.co/ibm-granite/granite-4.0-350m-base), [Qwen3-0.6B-Base](https://huggingface.co/Qwen/Qwen3-0.6B-Base), [Qwen3.5-0.8B-Base](https://huggingface.co/Qwen/Qwen3.5-0.8B-Base), [SmolLM2-135M](https://huggingface.co/HuggingFaceTB/SmolLM2-135M)
9. Glint Research. [**Tiny-ML Leaderboard**](https://huggingface.co/spaces/Glint-Research/Tiny-ML-Leaderboard). Hugging Face Space.
10. Sopyła, K. (Sep 2026). [**A Memory That Reads by Content: Trained on Short Books, Still Finding Facts at 128K Tokens**](https://ai.ksopyla.com/posts/memory-that-reads-by-content/). ai.ksopyla.com

*All numbers are from my own runs, one harness for every model; the raw results are in the model repository. Not independently reproduced yet.*
