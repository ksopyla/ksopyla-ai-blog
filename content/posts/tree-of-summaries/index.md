---
title: "A Tree of Summaries: Trained on 256K-Token Rows, Finding a Planted Number 4 Million Tokens Back"
date: 2026-12-21
draft: false
description: "A small model that keeps what it reads as a tree of summaries finds a planted number 4 million tokens back, after training on rows of at most 256k tokens for about $2,040 of cloud time."
tags: ["AI", "MrCogito", "Concept Reasoning", "Long Context", "Memory", "Research", "Open Models"]
categories: ["AI Research"]
featureImage: "feature_tree_of_summaries.jpg"
featureAlt: "Abstract digital art: a wide river of glowing text-like particles gathers into bright clusters that rise into a luminous tree whose branches hold hexagonal nodes, with a thin golden beam running from the top of the tree down to the stream"
showReadingTime: true
---

{{< lead >}}
In September I ended a post with a problem I could not solve yet: one level of compressed memory was not enough, and a million tokens would need at least two. On 19 December the multi-level version went public. It is a model of 141.5M parameters that keeps everything it reads as a tree of summaries. It finds a 7-digit number planted four million tokens back, and most of its digits at ten million. It never saw a training row longer than 256k tokens, it reads a 10M-token text on one RTX 3090, and its training cost about $2,040 of cloud time.
{{< /lead >}}

## TL;DR

**What you will learn:**

- Why I build small models that keep long text as compressed concepts, and why the goal is about 10 million tokens on hardware I can afford
- How a tree of summaries works, explained as a student's book with a table of contents
- The main result: 48 of 56 digits of a planted number found 4 million tokens back, after training on rows of at most 256k tokens
- Where it beats a model 5 times its size (past that model's window) and where it does not (inside it)
- Three things that went wrong in training, each with a lesson for anyone working on long context
- What comes next: reasoning over the concepts the tree brings back

## Why I am building this

A standard transformer looks at every earlier token for every new one, so its cost grows with the square of the text length. At a million tokens that is expensive even for large labs. At ten million it is out of my reach.

[MrCogito](/projects/concept-reasoning/) is my open research project on another path, done in evenings and weekends next to my job leading AI teams. The model compresses long text into **concepts**, groups of similar tokens, and reads them back by content when it needs them. Later it should also reason over them. The goal is about 10 million tokens of context.

I keep the models small on purpose. At about 140M parameters I can train from scratch on my own budget and change one idea at a time. If a memory design does not work at this size, more parameters will not fix it. Since April, agents I built for the project propose the next run, start the training and write up the results; I set the goals, the budgets and the ideas.

## From a notebook to a table of contents

The picture I use is a student reading a long book for an exam. Rereading every page for every question is full attention: exact, but too slow for a very long book. In [September](/posts/memory-that-reads-by-content/) [[6]](#references) the student kept a notebook, and found a planted fact at 128k tokens after training on 16k. A coarser notebook, at the density a million tokens would need, failed. That length needs two levels.

In November came the first public MrCogito models: four models of about 140M parameters that differ only in how they read the far past. The one this model grew from, [concept-memory-140m-11.5bt](https://huggingface.co/Meridian21Lab/concept-memory-140m-11.5bt), keeps one line per group of similar words on every page, and scans every line for every question.

The new model turns the notebook into a book with a table of contents: summaries of pages, chapters and parts. For each question the student starts at the top, opens the parts and chapters that matter, reads the others as one line each, and rereads the best-matching words in full. The tree has no weights of its own, so the levels the model first meets past 256k tokens need nothing new. How the tree is built and read, with diagrams, is on the [project page](/projects/concept-reasoning/#how-the-tree-of-summaries-works).

## What it can do

The test is RULER's number needle [[2]](#references). The sentence *"One of the special magic numbers for &lt;word&gt; is: &lt;7 digits&gt;."* is hidden in held-out books, papers and reports joined to the asked length, and the question comes at the end. I score each digit: the model's best guess for it, given the right digits before it. Guessing gets about 6 of 56.

![Line chart of the planted number's digits found against text length from 64k to 10M tokens. This model with the carry stays at 98 to 100% from 512k to 2M, 86% at 4M and 89% at 10M. The earlier 12.2B-token tree model falls to 64% at 4M with the carry. Qwen3.5-0.8B-Base is near 100% inside its 262k window and falls to 11% at 2M; Qwen3-0.6B-Base falls past its 32k window.](far_read.png "Digits found, by text length. Diamonds: with the carry.")

From 512k to 2 million tokens, with the carry (a reading switch explained below), the model misses at most one digit in 56. At 4 million it gets **48 of 56 digits** and the whole number in 4 of 8 texts. At 10 million it gets **25 of 28 digits** and the whole number in 2 of 4 texts. The two it missed were the farthest, 6.6M and 9.2M tokens before the question, and it still got 6 and 5 of their 7 digits. The lines rise from 4M to 10M because 10M uses different texts, and only four of them. One 10M text takes about 5.6 hours and 20 GB on one RTX 3090, a consumer card from 2020.

Two switches at reading time help past the training length, each one line of code [[1]](#references). The length scale sharpens the reading layer's attention as the text grows, an idea from Scalable-Softmax [[3]](#references); it lifted the earlier tree model at 2M from 15 to 42 digits. The carry lets each of the model's four passes over the tree also see the places the earlier passes opened; it lifted 4M from 29 to 48 digits. The diamonds in the chart use it.

Is that good? I ran the same test on Qwen3.5-0.8B-Base [[4]](#references), 5.3 times the size, with a window of 262k tokens. Inside 256k the two find the whole number equally often, in 89 of 96 texts each. Past its window Qwen sees only its last 262k tokens, and its digits fall to 31, 15 and 6 of 56 at 512k, 1M and 2M. The tree wins past the window, not inside it.

![Line chart of bits per byte on the last pages of 55 held-out 64k-token documents against the context given, from 1k to 61k tokens. This model improves steadily and ends at 0.776, level with Granite 4.0 350M and ahead of the earlier 12.2B tree model, Gemma 3 270M and SmolLM2-135M. Qwen3-0.6B-Base at 0.732 and Qwen3.5-0.8B-Base at 0.711 are ahead.](long_docs.png "Long documents: bits per byte by context given. Up is better.")

It also reads ordinary long documents well. On the last pages of 55 held-out 64k-token documents it needs **0.776 bits per byte**: the bits it would need to store each unseen character, using its own predictions. gzip needs 2.49. That is level with IBM's Granite 4.0 350M [[4]](#references), which has 2.5 times the parameters and about 230 times the training text. On the Tiny-ML Leaderboard [[5]](#references) for models up to 150M parameters it is **18th of 101**.

## What it took

The model was trained from scratch on 66.1B tokens of public Hugging Face data, from rows of 4k tokens up to 256k, mostly on AWS spot machines with four NVIDIA L40S cards. The earlier tree model it continues, [concept-tree-140m-12.2bt](https://huggingface.co/Meridian21Lab/concept-tree-140m-12.2bt), cost about $390; the stages after it cost about $1,650. Three things went wrong on the way, and each one is worth knowing if you work on long context.

**The model ignored its summaries.** At first it always opened the best 512 tokens and never needed the summaries. Read alone, they were worse than cutting the far past off. So two fifths of the training rows were read through the summaries alone, with nothing opened. At 64k tokens, the share of the far past's value that the summaries keep on their own went from 17% to 35% in the earlier tree model, and to 58% in this one. A summary can sit next to real tokens, but only once training makes the model need it.

**More training erased the long reading.** Continuing on 50B tokens of short 4k-token rows made the model better at short text: after 30B tokens it was 2.5 points better on seven short tests. But RULER at 16k fell from 0.44 to 0.20. Just 0.35B tokens of long documents brought it back to 0.52 and kept the short-test gain. After continued pre-training on short text, plan a cool-down on long documents.

**My own test was wrong twice.** The first scorer counted a number as found only if the model's very first token was its first digit, and my models often start with a colon or " the". Later I found that the filler text repeated after about 430k tokens, which flattered the earlier tree model: 44 and 30 digits at 1M and 2M, against 29 and 15 on text that does not repeat. Now every text past 256k draws on 13.4M distinct tokens, and the score is per digit. Test past every window you compare against, with text that does not repeat.

## Where it falls short

- **Bigger models read better inside their windows.** Qwen3-0.6B-Base and Qwen3.5-0.8B-Base, 4–5 times the size and with about 550 times the training text where stated, read long documents 0.04–0.06 bits per byte better and score 0.73 and 0.83 on RULER at 8k, against 0.56. Full attention is the ceiling, not the opponent; the point is reaching lengths it cannot afford.
- **It knows less than models trained on more text:** 48.9% on seven short tests, below SmolLM2-135M's checkpoint at 252B tokens (50.5%). It makes things up: continuing "In 1905, Albert Einstein published", it gets special relativity right, then invents a 1907 Nobel Prize.
- **Hard tasks stay hard:** following a chain of variables in RULER stays near 0, and BABILong is near chance from 16k tokens (both Qwen models from 4k).
- **Small samples:** 8 texts per length from 512k to 4M and 4 at 10M, and one training seed, so a few digits either way is within chance. Earlier stages also trained on planted-fact rows of a similar shape, so the test is not zero-shot.

## What comes next

The next phase is the one in the project's name: reasoning over concepts. The reasoner is meant to think over what the tree brings back: blend the concepts, connect them, and pass the result back to the text. It is already in the code, switched off in this release, because in tests it made the model slightly worse or at best tied. Next to it come training rows longer than 256k, so the two farthest numbers come back whole, and an index over the concepts, so the cost per token stops growing with the text.

The weights and raw results are on Hugging Face under Apache-2.0 [[1]](#references), and the code is on [GitHub](https://github.com/ksopyla/MrCogito). Try the model on your own long documents and tell me what it finds and what it misses.

## References

1. Sopyła, K. (Dec 2026). [**concept-tree-140m-66.1bt: a small base model that reads a planted fact four million tokens back**](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt). Meridian21 Lab, Hugging Face. [Evaluation details](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt/blob/main/EVALUATION.md) · [code](https://github.com/ksopyla/MrCogito/tree/09f22039)
2. Hsieh, C.-P. et al. (Apr 2024). [**RULER: What's the Real Context Size of Your Long-Context Language Models?**](https://arxiv.org/abs/2404.06654). NVIDIA. COLM 2024. arXiv:2404.06654
3. Nakanishi, K. M. (Jan 2025). [**Scalable-Softmax Is Superior for Attention**](https://arxiv.org/abs/2501.19399). arXiv:2501.19399
4. Reference models on Hugging Face: [Granite 4.0 350M base](https://huggingface.co/ibm-granite/granite-4.0-350m-base), [Qwen3-0.6B-Base](https://huggingface.co/Qwen/Qwen3-0.6B-Base), [Qwen3.5-0.8B-Base](https://huggingface.co/Qwen/Qwen3.5-0.8B-Base), [SmolLM2-135M](https://huggingface.co/HuggingFaceTB/SmolLM2-135M)
5. Glint Research. [**Tiny-ML Leaderboard**](https://huggingface.co/spaces/Glint-Research/Tiny-ML-Leaderboard). Hugging Face Space.
6. Sopyła, K. (Sep 2026). [**A Memory That Reads by Content: Trained on Short Books, Still Finding Facts at 128K Tokens**](https://ai.ksopyla.com/posts/memory-that-reads-by-content/). ai.ksopyla.com

*All numbers are from my own runs, one harness for every model; the raw results are in the model repository. Not independently reproduced yet.*
