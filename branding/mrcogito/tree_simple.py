"""Draw the simple tree-of-summaries picture used in the post and on the project page.

Run: uv run --with matplotlib branding/mrcogito/tree_simple.py
Writes: content/posts/tree-of-summaries/tree_simple.png and content/projects/concept-reasoning/tree_simple.png

One branch is followed here; the model follows up to 64 per level. The detailed version is tree_diagram.py.
"""
from pathlib import Path

import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

SURFACE, INK, INK2 = "#fcfcfb", "#0b0b0b", "#52514e"
VIOLET, ORANGE, GREY, GREY_LIGHT = "#6a4fc4", "#eb6834", "#a9a8a2", "#ecebe6"
ROOT = Path(__file__).resolve().parents[2] / "content"
OUT = [ROOT / "posts/tree-of-summaries/tree_simple.png", ROOT / "projects/concept-reasoning/tree_simple.png"]

plt.rcParams.update({"font.family": "DejaVu Sans", "text.color": INK,
                     "figure.facecolor": SURFACE, "savefig.facecolor": SURFACE})
fig = plt.figure(figsize=(9, 7.4))
ax = fig.add_axes([0, 0, 1, 1])
ax.set_xlim(0, 90)
ax.set_ylim(0, 74)
ax.axis("off")

levels = [("parts", 62, [34, 55, 76], 55), ("chapters", 47, [41, 55, 69], 41), ("pages", 32, [31, 41, 51], 51)]
parent = None
for name, y, xs, followed in levels:
    ax.text(3, y, name, fontsize=19, fontweight="bold", va="center")
    for x in xs:
        if parent:
            ax.plot([parent[0], x], [parent[1] - 3, y + 3], lw=2.4, zorder=1,
                    color=VIOLET if x == followed else GREY)
        ax.scatter([x], [y], s=1050, zorder=3, linewidths=2.2,
                   color=VIOLET if x == followed else GREY_LIGHT, edgecolors=VIOLET if x == followed else GREY)
    parent = (followed, y)

# the text itself: a strip of words, a few of them read again exactly
ax.text(3, 17.5, "words", fontsize=19, fontweight="bold", va="center")
n, x0, x1 = 34, 24, 86
step = (x1 - x0) / n
opened = {4, 13, 14, 15, 27}
for i in range(n):
    ax.add_patch(FancyBboxPatch((x0 + i * step, 15.6), step * 0.62, 3.8, boxstyle="round,pad=0,rounding_size=0.4",
                                lw=0, color=ORANGE if i in opened else GREY_LIGHT))
ax.plot([parent[0], x0 + 14.3 * step], [parent[1] - 3, 20.4], color=VIOLET, lw=2.4, zorder=1)

for x, colour, edge, text in ((4, VIOLET, VIOLET, "opened"), (25, GREY_LIGHT, GREY, "read as one summary"),
                              (61, ORANGE, ORANGE, "read word for word")):
    ax.scatter([x], [5.5], s=230, color=colour, edgecolors=edge, linewidths=1.8)
    ax.text(x + 2.4, 5.5, text, fontsize=16, color=INK2, va="center")

for out in OUT:
    fig.savefig(out, dpi=180)
    print(out)
