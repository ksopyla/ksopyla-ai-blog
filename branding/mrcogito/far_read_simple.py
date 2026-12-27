"""Draw the one chart of the "A Tree of Summaries" post: digits found against text length, two models.

Run: uv run --with matplotlib branding/mrcogito/far_read_simple.py
Writes: content/posts/tree-of-summaries/digits_found.png

Numbers: planted-number table of the concept-tree-140m-66.1bt model card (digits right / digits asked).
The chart with every model and both reading switches is on that card.
"""
from pathlib import Path

import matplotlib.pyplot as plt

SURFACE, INK, INK2, MUTED, GRID = "#fcfcfb", "#0b0b0b", "#52514e", "#898781", "#e1e0d9"
VIOLET = "#6a4fc4"
OUT = Path(__file__).resolve().parents[2] / "content/posts/tree-of-summaries/digits_found.png"

K, M = 1024, 1024 * 1024
tree = {64 * K: 224 / 224, 128 * K: 214 / 224, 256 * K: 223 / 224, 512 * K: 56 / 56,
        M: 55 / 56, 2 * M: 55 / 56, 4 * M: 48 / 56, 10 * M: 25 / 28}
qwen = {64 * K: 224 / 224, 128 * K: 222 / 224, 256 * K: 223 / 224, 512 * K: 31 / 56,
        M: 15 / 56, 2 * M: 6 / 56}

plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 17, "text.color": INK,
                     "figure.facecolor": SURFACE, "axes.facecolor": SURFACE, "savefig.facecolor": SURFACE})
fig, ax = plt.subplots(figsize=(9, 6.2))
fig.subplots_adjust(left=0.1, right=0.965, top=0.9, bottom=0.14)

ax.set_xscale("log", base=2)
ax.set_xlim(54 * K, 13 * M)
ax.set_ylim(-3, 112)
ax.set_yticks([0, 50, 100], ["0%", "50%", "100%"], color=INK2)
ax.set_xticks([64 * K, 256 * K, M, 4 * M, 10 * M], ["64k", "256k", "1M", "4M", "10M"], color=INK2)
ax.xaxis.set_minor_locator(plt.NullLocator())
ax.grid(axis="y", color=GRID, lw=1.2)
ax.tick_params(length=0, pad=8)
for side in ("top", "right", "left"):
    ax.spines[side].set_visible(False)
ax.spines["bottom"].set_color(GRID)

ax.axvline(256 * K, color=MUTED, lw=1.4, ls=(0, (4, 4)), zorder=1)
ax.text(232 * K, 40, "longest text\nin my training,\nand Qwen's window", ha="right", va="center",
        fontsize=14.5, color=INK2, linespacing=1.35)

for data, colour, marker, size, z in ((qwen, INK2, "s", 8, 3), (tree, VIOLET, "o", 11, 4)):
    ax.plot(list(data), [100 * v for v in data.values()], color=colour, lw=3, marker=marker, ms=size,
            markeredgecolor=SURFACE, markeredgewidth=2, zorder=z, solid_capstyle="round")

ax.text(10.6 * M, 76, "my model\n0.14B parameters", ha="right", va="center", fontsize=17, fontweight="bold",
        linespacing=1.3)
ax.text(2.3 * M, 14, "Qwen3.5\n0.8B parameters", ha="left", va="center", fontsize=17, color=INK2, linespacing=1.3)

fig.text(0.022, 0.945, "Digits of the hidden number found", fontsize=18, fontweight="bold")
ax.set_xlabel("length of the text, in tokens", color=INK2, labelpad=8)
fig.savefig(OUT, dpi=180)
print(OUT)
