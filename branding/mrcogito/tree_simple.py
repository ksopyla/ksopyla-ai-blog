"""Draw the simple tree-of-summaries picture used in the post and on the project page.

Run: uv run --with matplotlib branding/mrcogito/tree_simple.py
Writes: content/posts/tree-of-summaries/tree_simple.png and content/projects/concept-reasoning/tree_simple.png

Top: one branch opened from a part down to a few words; the closed branches are summaries.
Bottom: what reaches the next word, the closed branches (one summary each) next to the exact words.
Colours close to the 0.5B explainer page: indigo = opened, ochre = read as a summary, teal = read word for word.
One branch is opened here; the model opens up to 64 per level. The detailed version is tree_diagram.py.
"""
from pathlib import Path

import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

SURFACE, INK, INK2, GREY = "#fcfcfb", "#0b0b0b", "#52514e", "#dddbd4"
OPEN, SUM, SUM_FILL, WORD = "#4549be", "#a35c00", "#f6e3c6", "#008e8a"
ROOT = Path(__file__).resolve().parents[2] / "content"
OUT = [ROOT / "posts/tree-of-summaries/tree_simple.png", ROOT / "projects/concept-reasoning/tree_simple.png"]

plt.rcParams.update({"font.family": "DejaVu Sans", "text.color": INK,
                     "figure.facecolor": SURFACE, "savefig.facecolor": SURFACE})
fig = plt.figure(figsize=(9, 8.6))
ax = fig.add_axes([0, 0, 1, 1])
ax.set_xlim(0, 90)
ax.set_ylim(0, 86)
ax.axis("off")


def node(x, y, opened, size=1050):
    ax.scatter([x], [y], s=size, zorder=3, linewidths=2.2,
               color=OPEN if opened else SUM_FILL, edgecolors=OPEN if opened else SUM)


def word(x, y, colour, w=1.15, h=3.8):
    ax.add_patch(FancyBboxPatch((x - w / 2, y - h / 2), w, h, boxstyle="round,pad=0,rounding_size=0.4",
                                lw=0, color=colour, zorder=3))


# the tree
levels = [("parts", 79, [34, 55, 76], 55), ("chapters", 65.5, [41, 55, 69], 41), ("pages", 52, [31, 41, 51], 51)]
parent = None
for name, y, xs, opened in levels:
    ax.text(3, y, name, fontsize=19, fontweight="bold", va="center")
    for x in xs:
        if parent:
            ax.plot([parent[0], x], [parent[1], y], lw=2.4, zorder=1, color=OPEN if x == opened else SUM,
                    alpha=1 if x == opened else 0.45)
        node(x, y, x == opened)
    parent = (opened, y)

# the text itself, three words of the opened page read exactly
WORDS_Y = 39.5
ax.text(3, WORDS_Y, "words", fontsize=19, fontweight="bold", va="center")
n, x0, x1 = 34, 25, 86
step = (x1 - x0) / (n - 1)
picked = [13, 14, 15]
for i in range(n):
    word(x0 + i * step, WORDS_Y, WORD if i in picked else GREY)
ax.plot([parent[0], x0 + 14 * step], [parent[1], WORDS_Y + 2.6], color=OPEN, lw=2.4, zorder=1)

# what reaches the next word
ax.add_patch(FancyBboxPatch((3, 12.5), 84, 18.5, boxstyle="round,pad=0,rounding_size=1.6",
                            lw=1.6, edgecolor=GREY, facecolor="#ffffff", zorder=0))
ax.text(6, 27.3, "what the model reads to write the next word", fontsize=16.5, fontweight="bold", va="center")
for x, label in ((14, "2 parts"), (33, "2 chapters"), (52, "2 pages")):
    node(x - 2.9, 21.2, False, 640)
    node(x + 2.9, 21.2, False, 640)
    ax.text(x, 15.4, label, fontsize=15, color=INK2, ha="center", va="center")
for k in (-1, 0, 1):
    word(74 + k * step, 21.2, WORD)
ax.text(74, 15.4, "3 exact words", fontsize=15, color=INK2, ha="center", va="center")

# legend
for x, face, edge, text in ((5, OPEN, OPEN, "opened"), (26, SUM_FILL, SUM, "read as one summary"),
                            (61.5, WORD, WORD, "read word for word")):
    if face == WORD:
        word(x, 5.5, WORD, 1.0, 3.2)
    else:
        ax.scatter([x], [5.5], s=230, color=face, edgecolors=edge, linewidths=1.8)
    ax.text(x + 2.4, 5.5, text, fontsize=16, color=INK2, va="center")

for out in OUT:
    fig.savefig(out, dpi=180)
    print(out)
