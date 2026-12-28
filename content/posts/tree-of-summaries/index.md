---
title: "A Tree of Summaries: A Small Model That Finds a Number 4 Million Tokens Back"
date: 2026-12-21
lastmod: 2026-12-28
draft: false
description: "An idea I have carried since the end of the holidays: concepts arranged in a tree, where branches are summaries and leaves are words. How I got there, what I got wrong, and what I want to try next."
tags: ["AI", "MrCogito", "Concept Reasoning", "Long Context", "Memory", "Research", "Open Models"]
categories: ["AI Research"]
featureImage: "feature_tree_of_summaries.jpg"
featureAlt: "Abstract digital art: a wide river of glowing text-like particles gathers into bright clusters that rise into a luminous tree whose branches hold hexagonal nodes, with a thin golden beam running from the top of the tree down to the stream"
showReadingTime: true
---

{{< lead >}}
In this post I would like to describe an idea that has been with me since the end of the holidays, but I only started to implement it in autumn. My model groups what it reads into concepts and arranges them in a tree: the branches are finer and finer summaries, and the leaves are words. At each level it picks where to go deeper and where to stop, depending on the attention.
{{< /lead >}}

## From a notebook to a tree

I work on this in the evenings, after my day job, so I like small models: I can train one from scratch, change one idea and see what happens. My goal is a small model that can read ten million tokens. A standard transformer looks back at every earlier word before it writes the next one, so the work grows with the square of the text length. I could never pay for that.

The picture I keep in mind is a student with a long book and a notebook. In [September](/posts/memory-that-reads-by-content/) my model learned to keep such a notebook. It worked for a long book, but for a very long one the notes had to be so short that the facts started to disappear.

The tree was my answer: notes about the notes, like a table of contents. At the end of September I saved it in my repository as [a short note](https://github.com/ksopyla/MrCogito/blob/dev/docs/experiments_specs/ahead/E32_two_level_concept_memory.md) with the status "parked", because I first wanted to know the limits of the simpler versions.

I came back to it in November, after reading about [Next-Concept Modeling](https://arxiv.org/abs/2610.14162), a way to write text from coarse to fine. I wrote to my agents that the summaries could "help to steer where the reader should focus, going deeper into the tree, from trunk through branches to leaves". The same night the first version was already training.

Less than a month later, the model finds a number hidden four million tokens back. That is about 30 novels of text.

## Trunk, branches, leaves

The model puts similar words into small groups, which I call **concepts**, and makes one summary for each group. Then it summarises the summaries, level by level. In a book these would be pages, chapters and parts.

Before each new word, the model starts at the top of the tree. At every level the attention decides: open this branch and go deeper, or stop here and take its summary.

![Diagram of a tree with four levels: parts, chapters, pages and words. One branch is opened from a part down to a few words. The branches that were not opened are marked as summaries. At the bottom, one row shows what the model reads to write the next word: two parts, two chapters and two pages, each as one summary, next to the three exact words.](tree_simple.png "Simplified: the real model opens up to 64 branches per level, and finds the exact words with a quick search over the whole text.")

A branch that stays closed is still read. The exact words go to the model together with the parts, chapters and pages where it stopped, each in its summarised form. So for every new word it has the whole book in front of it: a few lines in full, and the rest in short.

## Two things I got wrong

**I wanted the summaries to be learned.** In the same November message I wrote "not averaging any more". In September, averages had lost the facts I was looking for.

But the versions that learned to write their own summaries were worse than plain averages, or at best equal. So I went back to averages, and the tree has nothing to train. Every summary is computed from the summaries below it. Now this is the part I like most: when the text gets longer, the tree just grows another level.

**I let the student keep the book open.** A student who can always reopen the book writes lazy notes. My model did the same. It could always go back to the exact words, so its summaries were almost useless on their own.

The fix was a closed-book exam. In the long training stages, the model read two of every five texts through its summaries only. By the end, the summaries alone kept 58% of what the distant text is worth to the model. Before, it was 17%.

## Does it work?

I hide a 7-digit number in a long text made of real books and papers, and ask for it at the end. This is a [known test](https://arxiv.org/abs/2404.06654), and I count the digits the model gets right.

![Line chart of the hidden number's digits found against text length, from 64k to 10M tokens. My 0.14B model stays between 96 and 100% up to 2M tokens, then 86% at 4M and 89% at 10M. Qwen3.5 0.8B is close to 100% up to 256k tokens and falls to 11% at 2M. A dashed line at 256k marks the longest text in my training and Qwen's window.](digits_found.png "Past 256k tokens my model runs with two small reading switches, explained on the project page.")

At 4 million tokens it finds 48 of 56 digits. At 10 million, 25 of 28. The whole number comes back in half of the texts.

[Qwen3.5](https://huggingface.co/Qwen/Qwen3.5-0.8B-Base), five times bigger, is just as good at this while the text fits in its window, and better at most other things. Past the window it quickly loses the digits, and at 2 million tokens it only guesses. This is the one thing the tree gives my small model: it can look further back.

The training cost about $2,040 of cloud time, and one RTX 3090 is enough to read 10 million tokens. It takes more than five hours, so please be patient.

## What it cannot do

It is a small model, and it knows less than models trained on more text. It also makes things up: in one sample it gave Einstein a Nobel Prize in 1907.

My tests are small too: 8 texts at 4 million tokens, 4 at 10 million, and one training run. A few digits could be luck. And finding a number is not the same as understanding a book.

## What I want to try next

The project is called Concept Reasoning, and the reasoning part is still switched off. I built a small module that thinks over the concepts, but so far it helps nothing. Making it useful is the next phase.

These are the questions I keep coming back to:

- Can a model reason over summaries, without going back to the words?
- Can two models exchange concepts instead of text?
- How do you teach a model to write a better summary than a plain average?

The [model and all results](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt) are open, and you can read [the code](https://github.com/ksopyla/MrCogito). How the tree works, with diagrams, is on the [project page](/projects/concept-reasoning/#how-the-tree-of-summaries-works). If one of these questions gives you an idea, try it and tell me what you found.

## References

1. Sopyła, K. (Dec 2026). [**concept-tree-140m-66.1bt**](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt). Model card with every number in this post. Meridian21 Lab, Hugging Face.
2. Kumbong, H. et al. (Oct 2026). [**Next-Concept Modeling: Fast, Parallel Coarse-to-Fine Text Generation**](https://arxiv.org/abs/2610.14162). arXiv:2610.14162
3. Hsieh, C.-P. et al. (Apr 2024). [**RULER: What's the Real Context Size of Your Long-Context Language Models?**](https://arxiv.org/abs/2404.06654). NVIDIA. COLM 2024. arXiv:2404.06654

*All numbers are from my own runs and have not been independently reproduced yet.*
