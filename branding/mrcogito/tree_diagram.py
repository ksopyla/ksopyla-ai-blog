"""Draw the tree-of-summaries diagram for the concept-tree-140m-66.1bt blog post.

Run: uv run --with matplotlib branding/mrcogito/tree_diagram.py
Writes: content/drafts/tree-of-summaries/tree_read.png

Colours follow the model card's figures (violet = this model, orange = opened tokens).
The tree is drawn with 3 children per followed node; the model uses 8 (64 concepts per block).
"""
from pathlib import Path

import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

SURFACE, INK, INK2, MUTED, GRID = "#fcfcfb", "#0b0b0b", "#52514e", "#898781", "#e1e0d9"
VIOLET, VIOLET_LIGHT, ORANGE, GREY, GREY_LIGHT = "#6a4fc4", "#f1eefa", "#eb6834", "#a9a8a2", "#ecebe6"

OUT = Path(__file__).resolve().parents[2] / "content/drafts/tree-of-summaries/tree_read.png"

plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 15, "text.color": INK,
                     "figure.facecolor": SURFACE, "savefig.facecolor": SURFACE})

fig = plt.figure(figsize=(12, 12.6))
ax = fig.add_axes([0, 0, 1, 1])
ax.set_xlim(0, 100)
ax.set_ylim(0, 126)
ax.axis("off")

# ---------------------------------------------------------------- the tree
Y = {"L4": 108, "L3": 97, "L2": 86, "L1": 75}
labels = [
    (118, "higher levels", "8 nodes per 256k, per 2M, …"),
    (Y["L4"], "level 4", "8 nodes per 32k tokens"),
    (Y["L3"], "level 3", "8 nodes per 4k tokens"),
    (Y["L2"], "level 2", "8 nodes per 512-token block"),
    (Y["L1"], "level 1: concepts", "64 per block, ≈8 tokens each"),
]
for y, head, sub in labels:
    ax.text(1, y + 1.3, head, fontsize=15, fontweight="bold", color=INK, va="center")
    ax.text(1, y - 1.6, sub, fontsize=12.5, color=INK2, va="center")
ax.text(62, 118, "⋮", fontsize=22, color=MUTED, ha="center", va="center")

BIG, MID, SMALL = 520, 380, 150  # marker areas


def node(x, y, followed, size=BIG):
    if followed:
        ax.scatter([x], [y], s=size, color=VIOLET, zorder=3, edgecolors="white", linewidths=1.5)
    else:
        ax.scatter([x], [y], s=size, color=GREY_LIGHT, zorder=3, edgecolors=GREY, linewidths=1.8)


def edges(x0, y0, xs, y1):
    for x in xs:
        ax.plot([x0, x], [y0 - 1.6, y1 + 1.6], color=VIOLET, lw=1.6, alpha=0.75, zorder=2)


# level 4: six nodes; two are followed
l4 = [32, 44, 56, 68, 80, 92]
l4_follow = {44, 80}
for x in l4:
    node(x, Y["L4"], x in l4_follow)

# level 3: three children drawn per followed node
l3 = {44: [36, 44, 52], 80: [72, 80, 88]}
l3_follow = {52, 72}
for parent, kids in l3.items():
    edges(parent, Y["L4"], kids, Y["L3"])
    for x in kids:
        node(x, Y["L3"], x in l3_follow)

# level 2
l2 = {52: [46, 52, 58], 72: [66, 72, 78]}
l2_follow = {46, 78}
for parent, kids in l2.items():
    edges(parent, Y["L3"], kids, Y["L2"])
    for x in kids:
        node(x, Y["L2"], x in l2_follow, MID)

# level 1: the concepts under a followed level-2 node are each one entry
l1 = {46: [38, 42, 46, 50, 54], 78: [70, 74, 78, 82, 86]}
for parent, kids in l1.items():
    edges(parent, Y["L2"], kids, Y["L1"])
    for x in kids:
        node(x, Y["L1"], False, SMALL)

# walk arrow
ax.annotate("", xy=(27.5, Y["L1"]), xytext=(27.5, Y["L4"] + 2),
            arrowprops=dict(arrowstyle="-|>", color=VIOLET, lw=2.2, mutation_scale=22))
ax.text(26.2, (Y["L4"] + Y["L1"]) / 2, "the walk, from the top", rotation=90, fontsize=12.5,
        color=VIOLET, ha="center", va="center", fontweight="bold")

# ------------------------------------------------------- the text and the scan
ys = 57
ax.add_patch(FancyBboxPatch((29, ys - 1.8), 63, 3.6, boxstyle="round,pad=0,rounding_size=1.2",
                            facecolor=GREY_LIGHT, edgecolor=GREY, lw=1.2, zorder=1))
ax.add_patch(FancyBboxPatch((29, ys - 1.8), 1.4, 3.6, boxstyle="square,pad=0",
                            facecolor=VIOLET, edgecolor=VIOLET, zorder=2))
ax.add_patch(FancyBboxPatch((84, ys - 1.8), 8, 3.6, boxstyle="square,pad=0",
                            facecolor=VIOLET, edgecolor=VIOLET, zorder=2))
ax.text(88, ys, "window", fontsize=11.5, color="white", ha="center", va="center", fontweight="bold", zorder=3)
opened = [34, 34.7, 41, 41.7, 42.4, 51, 58.5, 61, 61.7, 66, 74.5, 75.2, 79]
for x in opened:
    ax.plot([x, x], [ys - 1.8, ys + 1.8], color=ORANGE, lw=3.2, zorder=3, solid_capstyle="butt")
ax.scatter([94.5], [ys], marker=">", s=260, color=VIOLET, zorder=3)
ax.text(94.5, ys + 4, "next\ntoken", fontsize=12.5, color=VIOLET, ha="center", va="bottom", fontweight="bold")

ax.text(1, ys + 1.3, "the text read so far", fontsize=15, fontweight="bold", va="center")
ax.text(1, ys - 1.6, "up to millions of tokens", fontsize=12.5, color=INK2, va="center")

ax.text(29.7, ys - 4.3, "first 4\ntokens", fontsize=12, color=VIOLET, ha="center", va="top")
ax.text(56, ys - 4.3, "opened: up to 512 earlier tokens, word for word", fontsize=12.5, color=ORANGE,
        ha="center", va="top", fontweight="bold")
ax.text(88, ys - 4.3, "previous and\ncurrent block", fontsize=12, color=VIOLET, ha="center", va="top")

# the scan: a separate search over every concept of the whole text
ax.text(61, 66.3, "the scan: every concept of the whole text gets a score (one matrix product);"
        "\nthe tokens of the best-matching concepts are opened", fontsize=12.5, color=ORANGE,
        ha="center", va="center")
for x in (41.5, 61.3, 75):
    ax.annotate("", xy=(x, ys + 2.1), xytext=(x, 62.6),
                arrowprops=dict(arrowstyle="-|>", color=ORANGE, lw=1.6, ls=(0, (3, 2)), mutation_scale=16))

# legend
ly = 43.5
ax.scatter([4], [ly], s=BIG, color=VIOLET, edgecolors="white", linewidths=1.5)
ax.text(6.3, ly, "followed: replaced by its children", fontsize=13, va="center")
ax.scatter([44], [ly], s=BIG, color=GREY_LIGHT, edgecolors=GREY, linewidths=1.8)
ax.text(46.3, ly, "not followed: its whole branch is read as one summary", fontsize=13, va="center")

ax.plot([1, 99], [38.5, 38.5], color=GRID, lw=1.5)

# --------------------------------------------------------------- one softmax
ax.text(1, 34, "For each next token, the reading layer builds one softmax over:", fontsize=15.5,
        fontweight="bold", va="center")
by, bh = 22.5, 7.5
segs = [
    (1, 29, VIOLET, "white", "word for word\nfirst 4 tokens + the window"),
    (30, 24, ORANGE, "white", "word for word\nup to 512 opened tokens"),
    (54, 45, GREY_LIGHT, INK, "one summary entry for every branch\nnot followed, at every level"),
]
for x, w, fc, tc, txt in segs:
    ax.add_patch(FancyBboxPatch((x, by), w, bh, boxstyle="round,pad=0,rounding_size=1",
                                facecolor=fc, edgecolor=GREY if fc == GREY_LIGHT else fc, lw=1.2))
    ax.text(x + w / 2, by + bh / 2, txt, fontsize=13, color=tc, ha="center", va="center", fontweight="bold")
ax.text(1, 18.6, "Every earlier token counts exactly once: in the window, opened, or inside one summary.",
        fontsize=13, color=INK2, va="center")

# the summary box
ax.add_patch(FancyBboxPatch((1, 1.2), 98, 13.6, boxstyle="round,pad=0,rounding_size=1.2",
                            facecolor=VIOLET_LIGHT, edgecolor="#bfb2ea", lw=1.2))
ax.text(3, 11.6, "A summary keeps its tokens' count $n$, mean key $\\mu$, key spread $\\sigma^2$ and mean value.",
        fontsize=13.5, va="center")
ax.text(3, 7.2, "Its score:   $\\log n \\;+\\; \\dfrac{q\\cdot\\mu}{\\sqrt{d}} \\;+\\; \\dfrac{|q|^2\\sigma^2}{2d}$"
        "   ≈ the attention all its tokens would get together.", fontsize=13.5, va="center")
ax.text(3, 3.2, "A parent's numbers are the exact sums of its children's, so the tree adds no weights.",
        fontsize=13.5, va="center")

fig.savefig(OUT, dpi=130)
print(OUT)
