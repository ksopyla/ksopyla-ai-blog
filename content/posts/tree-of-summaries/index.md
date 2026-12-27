---
title: "A Tree of Summaries: A Small Model That Finds a Number 4 Million Tokens Back"
date: 2026-12-21
lastmod: 2026-12-26
draft: false
description: "A note from my research diary: how a small model keeps a very long text as a tree of summaries, what I got wrong on the way, and the questions I cannot answer yet."
tags: ["AI", "MrCogito", "Concept Reasoning", "Long Context", "Memory", "Research", "Open Models"]
categories: ["AI Research"]
featureImage: "feature_tree_of_summaries.jpg"
featureAlt: "Abstract digital art: a wide river of glowing text-like particles gathers into bright clusters that rise into a luminous tree whose branches hold hexagonal nodes, with a thin golden beam running from the top of the tree down to the stream"
showReadingTime: true
---

{{< lead >}}
My small research model can now find a number hidden four million tokens back. That is about 30 novels of text. This is a note from my research diary: the idea, what I got wrong, and what I want to try next.
{{< /lead >}}

## TL;DR

- My model keeps a long text as a tree of summaries, like a book with a table of contents.
- It finds 48 of 56 hidden digits at 4 million tokens, after training on texts 16 times shorter.
- Its summaries became useful only when I made it read with the book closed.

## A student with a very long book

I keep one picture in mind: a student preparing for an exam with a very long book.

A standard transformer is the student who looks back at every page before writing each word. It misses nothing, but the work grows with the square of the book's length. At ten million tokens, my goal, I could never pay for it.

In [September](/posts/memory-that-reads-by-content/) I gave the student a notebook. It worked for a long book, but for a very long one the notes had to be so short that the facts disappeared.

I work on this in the evenings, after my day job. I like small models, because I can train one from scratch, change one idea and see what happens. If a memory does not work in a small model, more parameters will not fix it.

## From trunk to leaves

In November I found a paper on [Next-Concept Modeling](https://arxiv.org/abs/2610.14162), a model that writes text from coarse to fine. The same evening I wrote to my agents that summaries could

> "help to steer where the reader should focus, going deeper into the tree, from trunk through branches to leaves"

A good student does the same with a table of contents.

So the model puts similar words into small groups, which I call **concepts**, and summarises each group. Then it summarises the summaries: pages, chapters, parts. Before each new word it starts at the top and goes down only where it matters. The rest it reads as one-line summaries. The few words that match best, it reads again exactly.

## Two things I got wrong

**I wanted the summaries to be learned.** In the same message I wrote "not averaging any more". In September, averages had lost the facts I was looking for.

But the versions that learned to write their own summaries were worse than plain averages, or at best equal. So I went back to averages, and the tree has nothing to train. Every summary is computed from the summaries below it. Now this is the part I like most: when the text gets longer, the tree just grows another level.

**I let the student keep the book open.** A student who can always reopen the book writes lazy notes. My model did the same. It could always go back to the exact words, so its summaries were almost useless on their own.

The fix was a closed-book exam. In two of every five training texts, the model could read only its summaries. By the end, the summaries alone kept 58% of what the distant text is worth to the model. Before, it was 17%.

## Does it work?

I hide a 7-digit number in a long text made of real books and papers, and ask for it at the end. This is a [known test](https://arxiv.org/abs/2404.06654), and I count the digits the model gets right.

![Line chart of the hidden number's digits found against text length, from 64k to 10M tokens. My 0.14B model stays between 96 and 100% up to 2M tokens, then 86% at 4M and 89% at 10M. Qwen3.5 0.8B is close to 100% up to 256k tokens and falls to 11% at 2M. A dashed line at 256k marks the longest text in my training and Qwen's window.](digits_found.png "Past 256k tokens my model runs with two small reading switches, explained on the project page.")

At 4 million tokens it finds 48 of 56 digits. At 10 million, 25 of 28. The whole number comes back in half of the texts.

[Qwen3.5](https://huggingface.co/Qwen/Qwen3.5-0.8B-Base), five times bigger, is just as good while the text fits in its window. After that it cannot see the number. The tree does not make my model smarter. It lets it look further back.

The training cost about $2,040 of cloud time, and one RTX 3090 is enough to read 10 million tokens. It takes more than five hours, so please be patient.

## What it cannot do

It is a small model, and it knows less than models trained on more text. It also makes things up: in one sample it gave Einstein a Nobel Prize in 1907.

My tests are small too: 8 texts at 4 million tokens, 4 at 10 million, and one training run. A few digits could be luck. And finding a number is not the same as understanding a book.

## What I want to try next

The project is called Concept Reasoning, and the reasoning part is still switched off. I built a small module that thinks over the concepts, but so far it helps nothing. Making it useful is the next phase.

These are the questions I think about in the evenings:

- Can a model reason over summaries, without going back to the words?
- Can two models exchange concepts instead of text?
- How do you teach a model to write a better summary than a plain average?

The [model and all results](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt) are open, and so is [the code](https://github.com/ksopyla/MrCogito). How the tree works, with diagrams, is on the [project page](/projects/concept-reasoning/#how-the-tree-works). If one of these questions gives you an idea, try it and tell me what you found.

## References

1. Sopyła, K. (Dec 2026). [**concept-tree-140m-66.1bt**](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt). Model card with every number in this post. Meridian21 Lab, Hugging Face.
2. Kumbong, H. et al. (Oct 2026). [**Next-Concept Modeling: Fast, Parallel Coarse-to-Fine Text Generation**](https://arxiv.org/abs/2610.14162). arXiv:2610.14162
3. Hsieh, C.-P. et al. (Apr 2024). [**RULER: What's the Real Context Size of Your Long-Context Language Models?**](https://arxiv.org/abs/2404.06654). NVIDIA. COLM 2024. arXiv:2404.06654

*All numbers are from my own runs and have not been independently reproduced yet.*
