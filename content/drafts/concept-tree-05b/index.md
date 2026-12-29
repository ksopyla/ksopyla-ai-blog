---
title: "Concept Tree 0.5B: A Small Open Model That Reads 10 Million Tokens on One GPU"
date: 2026-12-29
draft: true
description: "My new open model reads very long documents and keeps them in little memory. See how it works on a small story, race it against other small models, and find ideas for what to build with it."
tags: ["AI", "MrCogito", "Concept Reasoning", "Long Context", "Memory", "Open Models"]
categories: ["AI Research"]
featureImage: "feature_concept_tree_05b.jpg"
featureAlt: "Digital painting: a small tree with glowing hexagonal nodes stands on a crystal tile, next to a huge river of written pages that winds through mountains to the horizon, and a thin golden thread arcs from the top of the tree to one bright spark far away"
showReadingTime: true
---

{{< lead >}}
In the [previous post](/posts/tree-of-summaries/) I described a small model that arranges what it reads into a tree of summaries. I have now trained a bigger one, with half a billion parameters, and it is open for everyone. Usually I write about what broke. This time I want to praise the model a little, and share ideas for what you could build with it.
{{< /lead >}}

The model is [concept-tree-490m-126.9bt](https://huggingface.co/Meridian21Lab/concept-tree-490m-126.9bt). It has 490 million parameters, it was trained from scratch on English text and code, and the licence is Apache 2.0, so you can use it at work too.

I tested it on texts up to 10 million tokens long, about 75 novels, and it needs only one graphics card for that. On a 48 GB card it reads 2 million tokens in less than two minutes. For 4 million tokens a gaming RTX 3090 is enough. It also learned from very little: on most of my tests it is close to other models of its size, and they saw 7 to 140 times more text.

## How it reads

Think of a long book with a very good table of contents. While the model reads, it groups the words into small **concepts** and writes a summary of each group. Then it summarises the summaries, level by level.

When it needs something from the past, it starts at the top and goes down only where it is worth going. Everything else it still reads, but in short. Pick a question and watch:

{{< concept-tree "walk" >}}

A longer text only makes the tree one level taller. This is why the model can read texts far longer than any it was trained on. More about the tree is on the [project page](/projects/concept-reasoning/#how-the-tree-of-summaries-works).

## The longer the text, the bigger the win

In most models each new word looks back at all the words before it. When the text doubles, that work grows about four times. In my model it grows only a little more than two times.

You can see it in this race. Start with 2 million tokens, about 15 novels. Then try 8 million, and the short ones too:

{{< concept-tree "race" >}}

With 256k tokens my model is only fifth of eight, and Olmicro-450M is three times faster. At 2 million tokens mine is first. From 256k to 2 million the text gets 8 times longer: my model needs about 9.5 times more time, and the others that finish need 37 to 62 times more.

At 8 million tokens only my model finishes, in 12 minutes. Gemma 3 1B is close, it runs out of memory by just 1.4 GB.

It also needs little memory to hold the document: less than 5 GB for 2 million tokens. Qwen2.5-0.5B, a model of the same size, needs 24 GB for the same text.

## It finds a detail 10 million tokens back

Reading fast is useless if you forget what you read. So I hide a 7-digit number in a long text made of real books and papers, ask for it at the end, and count the digits the model gets right.

| Length of the text | 512k | 1M | 2M | 4M | 10M |
|---|---:|---:|---:|---:|---:|
| **concept-tree-490m** | **100%** | **100%** | **100%** | **89%** | **86%** |
| Qwen3.5-0.8B | 55% | 27% | 11% | – | – |
| Olmicro-810M | 30% | 32% | 9% | 11% | – |

Guessing gives about 10%. The longest text in the training had 256k tokens, so at 10 million the model works 40 times past what it has seen. The other two were not made for these lengths. Qwen3.5 sees only the last 262k tokens here, and inside that window it is excellent. As far as I know, my two tree models are the only open general-purpose base models below 2 billion parameters with a published recall test at 10 million tokens.

Up to 4 million tokens my model ran on one RTX 3090. For 10 million it needs a card with 48 GB. If you only have the RTX 3090, my smaller [concept-tree-140m-66.1bt](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt) reads 10 million tokens on it.

This test was slow: about one hour for each text of 4 million tokens, and six hours for each text of 10 million. I ran it with an older version of my reading code. The public model uses the fast version from the race. In my comparison the two give almost the same answers, but I have not repeated the whole recall test with the fast one yet.

## It learned a lot from little text

I can't pay for trillions of training tokens. This model saw 127 billion, and the training took one week and about $4,370 of cloud time. Qwen2.5-0.5B, which has the same size, was trained on 18 trillion.

{{< concept-tree "tests" >}}

I am most happy with school maths. My model solves 42% of the problems, more than Qwen2.5-0.5B and Qwen3.5-0.8B. On the seven classic tasks it stays about one point behind the two models of its size, and it finds facts in a 32k text better than Qwen3-0.6B.

Not all of this comes from the tree. Almost a third of the main training stage was maths and worked solutions, and I have not yet measured how much each part helped. Knowledge is the weak side: you can't remember facts you have never read.

## What you could build with it

This is a base model. It continues a text, it does not chat or follow instructions, so for a real product you would first fine-tune it on your task. These are the directions I find most promising.

**A private archive that is read only once.** Imagine ten years of contracts, reports or meeting notes. The model reads them once and you save the result to disk, about 1 GB for each million tokens. Later it loads in about a second, and a new question takes seconds instead of a new reading. Nothing leaves your computer.

**A long memory for an agent.** Agents forget, because their history does not fit in the window, or it costs too much to send it again with every step. A small model could keep the whole history of messages and tool calls next to the big model that does the thinking. The same would work for a support assistant that knows every past ticket, or a tutor that remembers the whole school year.

**A scout for a bigger model.** Let the small model read millions of tokens and pass on only the few pages that matter. The tree helps here: the model has to choose which branches to open, so a tool built on it can show you where an answer came from.

**Search in logs and records.** One transaction number, one amount or one error in months of logs. This is the closest to what I have tested. If you know the exact words, plain search is still faster and more accurate, so I would use the model as an addition to search, not a replacement.

**A cheap start for your own research.** Long-context experiments usually need a cluster. This one fits on one card, and the weights, the code and all my results are open.

## Before you start

The model makes mistakes that bigger models don't. It invents facts, it can't call tools yet, and its knowledge is only a little better than guessing on the MMLU exam. My tests with very long texts are also small: 8 texts for each length, and 4 at 10 million tokens. Finding a number is not yet understanding a book.

If this does not scare you, here is how to run it:

```python
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

repo = "Meridian21Lab/concept-tree-490m-126.9bt"
tok = AutoTokenizer.from_pretrained(repo, trust_remote_code=True)
model = AutoModelForCausalLM.from_pretrained(
    repo, trust_remote_code=True, dtype=torch.bfloat16, attn_backend="flex"
).to("cuda")

inputs = tok("The capital of France is", return_tensors="pt").to("cuda")
out = model.generate(**inputs, max_new_tokens=40, do_sample=True, temperature=0.7, top_p=0.9)
print(tok.decode(out[0], skip_special_tokens=True))
```

The [model card](https://huggingface.co/Meridian21Lab/concept-tree-490m-126.9bt) explains the one setting you need for texts longer than 256k tokens. The tools for reading once, saving and asking many questions are in the [MrCogito repository](https://github.com/ksopyla/MrCogito/blob/dcb0d9be/nn/incremental.py).

I would love to see what you try with it. Which very long text would you give it first?

## References

1. Sopyła, K. (Dec 2026). [**concept-tree-490m-126.9bt**](https://huggingface.co/Meridian21Lab/concept-tree-490m-126.9bt). Model card with the test results in this post. Meridian21 Lab, Hugging Face.
2. Sopyła, K. (Dec 2026). [**concept-tree-140m-66.1bt**](https://huggingface.co/Meridian21Lab/concept-tree-140m-66.1bt). Model card of the smaller model. Meridian21 Lab, Hugging Face.
3. Hsieh, C.-P. et al. (Apr 2024). [**RULER: What's the Real Context Size of Your Long-Context Language Models?**](https://arxiv.org/abs/2404.06654). NVIDIA. COLM 2024. arXiv:2404.06654
4. Cobbe, K. et al. (Oct 2021). [**Training Verifiers to Solve Math Word Problems**](https://arxiv.org/abs/2110.14168). OpenAI. The GSM8K school maths test. arXiv:2110.14168
5. Gu, A. et al. (Jan 2024). [**CRUXEval: A Benchmark for Code Reasoning, Understanding and Execution**](https://arxiv.org/abs/2401.03065). MIT and Meta AI. arXiv:2401.03065
6. Hendrycks, D. et al. (Sep 2020). [**Measuring Massive Multitask Language Understanding**](https://arxiv.org/abs/2009.03300). The MMLU test. ICLR 2021. arXiv:2009.03300

*All numbers are from my own runs and have not been independently reproduced yet. The reading times and memory were measured on the released weights. Only the time to reload a saved document comes from an earlier checkpoint of the same design.*
