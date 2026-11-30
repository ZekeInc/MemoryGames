# Builds icons/icon.svg for Memory Games: one square per game, in game-picker
# order, laid out 2 / 3 / 2 (rows) inside the same 100..412 art area as
# Multi Puzzle's 2 x 2 icon. Run from the repo folder: python3 icons/make_icon.py > icons/icon.svg
TILE = 96          # each game's square, px (3 per row: 3*96 + 2*GAP = 312)
GAP = 12
LEFT = 100         # art area starts here (matches Multi Puzzle)
RADIUS = 14
BG = '#12151c'     # dark theme background
LIGHT = '#f6f7f9'  # light square (like Multi Puzzle's light tiles)
DARK = '#1f2531'   # dark square
CELL = '#2b3344'   # --card-back (dark theme): idle tile / face-down card
FACE = '#e9edf4'   # --card-face (dark theme)
INK = '#1d2330'
M = {'terracotta': '#c0694e', 'ochre': '#d6a54f', 'sage': '#7f9f69', 'slate': '#5f84ad',
     'rose': '#c27a8d', 'olive': '#8a8a4a', 'lavender': '#8d7cc0', 'teal': '#4f9590'}
ACCENT = '#2b59c3'  # light theme accent (for text on light squares)

# Picture shapes from pictures.js (24 x 24 units).
STAR = 'm12 2.5 2.8 6.1 6.7.7-5 4.5 1.4 6.6L12 17l-5.9 3.4 1.4-6.6-5-4.5 6.7-.7Z'
HEART = 'M12 20.5S3.5 15.4 3.5 9.4A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8.5 2.1c0 6-8.5 11.1-8.5 11.1Z'
TRIANGLE = 'M12 3.5 21 19.5H3Z'
DROP = 'M12 2.5s7.5 8 7.5 12.5a7.5 7.5 0 0 1-15 0C4.5 10.5 12 2.5 12 2.5Z'


def mix(colour, base, share):
    """`share` of `colour` over `base` (like CSS color-mix), for dim pads."""
    a = [int(colour[i:i + 2], 16) for i in (1, 3, 5)]
    b = [int(base[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x * share + y * (1 - share)):02x}' for x, y in zip(a, b))


def picture(path, colour, x, y, size):
    """A pictures.js shape, `size` px wide, top-left at x, y."""
    return f'<path transform="translate({x:g} {y:g}) scale({size / 24:g})" fill="{colour}" d="{path}"/>'


def cells(count, margin, gap):
    """Top-left corners and size of a count x count grid filling the square."""
    size = (TILE - 2 * margin - (count - 1) * gap) / count
    return size, [(margin + c * (size + gap), margin + r * (size + gap)) for r in range(count) for c in range(count)]


def pairs():
    # A face-up card with a star (Pairs' picture), like the old icon.
    return f'<rect width="{TILE}" height="{TILE}" rx="{RADIUS}" fill="{LIGHT}"/>' + picture(STAR, M['ochre'], 10, 10, 76)


def sequence():
    # 2 x 2 pads, dim, with one lit (as in playback).
    size, spots = cells(2, 9, 8)
    colours = [M['terracotta'], M['ochre'], M['sage'], M['slate']]
    lit = 1
    out = f'<rect width="{TILE}" height="{TILE}" rx="{RADIUS}" fill="{DARK}"/>'
    for i, (x, y) in enumerate(spots):
        fill = colours[i] if i == lit else mix(colours[i], DARK, 0.45)
        out += f'<rect x="{x:g}" y="{y:g}" width="{size:g}" height="{size:g}" rx="7" fill="{fill}"/>'
    return out


def missing():
    # Three pictures and a gap where the fourth went.
    size, spots = cells(2, 9, 8)
    shapes = [(HEART, M['rose']), (DROP, M['teal']), (TRIANGLE, M['sage']), None]
    out = f'<rect width="{TILE}" height="{TILE}" rx="{RADIUS}" fill="{DARK}"/>'
    for (x, y), shape in zip(spots, shapes):
        if shape is None:
            out += (f'<rect x="{x + 1.5:g}" y="{y + 1.5:g}" width="{size - 3:g}" height="{size - 3:g}" rx="6" '
                    f'fill="none" stroke="#4a556d" stroke-width="3" stroke-dasharray="6 4"/>')
            continue
        out += f'<rect x="{x:g}" y="{y:g}" width="{size:g}" height="{size:g}" rx="7" fill="{FACE}"/>'
        out += picture(shape[0], shape[1], x + 5, y + 5, size - 10)
    return out


def where():
    # A 3 x 3 grid, mostly hidden, with two pictures in their spots.
    size, spots = cells(3, 9, 6)
    shown = {2: (STAR, M['ochre']), 6: (HEART, M['lavender'])}
    out = f'<rect width="{TILE}" height="{TILE}" rx="{RADIUS}" fill="{DARK}"/>'
    for i, (x, y) in enumerate(spots):
        out += f'<rect x="{x:g}" y="{y:g}" width="{size:g}" height="{size:g}" rx="4" fill="{FACE if i in shown else CELL}"/>'
        if i in shown:
            out += picture(shown[i][0], shown[i][1], x + 2.5, y + 2.5, size - 5)
    return out


def grid():
    # A 3 x 3 grid with three squares lit (slate blue, like .tile.lit).
    size, spots = cells(3, 9, 6)
    lit = {0, 4, 5}
    out = f'<rect width="{TILE}" height="{TILE}" rx="{RADIUS}" fill="{DARK}"/>'
    for i, (x, y) in enumerate(spots):
        out += f'<rect x="{x:g}" y="{y:g}" width="{size:g}" height="{size:g}" rx="4" fill="{M["slate"] if i in lit else CELL}"/>'
    return out


def nback():
    # A row of squares, the newest matching the one 2 back, with an arrow
    # pointing back to it.
    size, gap, y = 22, 6, 58
    xs = [9 + i * (size + gap) for i in range(3)]
    out = f'<rect width="{TILE}" height="{TILE}" rx="{RADIUS}" fill="{DARK}"/>'
    fills = [M['teal'], CELL, M['teal']]
    for x, fill in zip(xs, fills):
        out += f'<rect x="{x:g}" y="{y}" width="{size}" height="{size}" rx="4" fill="{fill}"/>'
    start, end = xs[2] + size / 2, xs[0] + size / 2
    out += (f'<path d="M{start:g} {y - 6}C{start:g} 22 {end:g} 22 {end:g} {y - 10}" fill="none" stroke="#c4cad6" '
            f'stroke-width="5" stroke-linecap="round"/>'
            f'<path d="M{end - 8:g} {y - 18}L{end:g} {y - 7}L{end + 8:g} {y - 18}" fill="none" stroke="#c4cad6" '
            f'stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
    return out


def numbers():
    # A number to remember, with one digit in the accent colour.
    return (f'<rect width="{TILE}" height="{TILE}" rx="{RADIUS}" fill="{LIGHT}"/>'
            f'<g font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="34" text-anchor="middle">'
            f'<text x="25" y="60" fill="{INK}">3</text><text x="48" y="60" fill="{ACCENT}">7</text>'
            f'<text x="71" y="60" fill="{INK}">4</text></g>'
            f'<path d="M18 72h14M41 72h14M64 72h14" stroke="#c9ced8" stroke-width="4" stroke-linecap="round"/>')


# Rows of games, in the game picker's order.
ROWS = [[pairs, sequence], [missing, where, grid], [nback, numbers]]

parts = [f'<rect width="512" height="512" fill="{BG}"/>']
for row, games in enumerate(ROWS):
    width = len(games) * TILE + (len(games) - 1) * GAP
    x0 = 256 - width / 2
    y = LEFT + row * (TILE + GAP)
    for i, game in enumerate(games):
        x = x0 + i * (TILE + GAP)
        parts.append(f'  <!-- {game.__name__} -->\n  <g transform="translate({x:g} {y:g})">{game()}</g>')

print('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">')
print('  <!-- Memory Games: one square per game, in game-picker order: Pairs, Sequence /')
print("       What's missing, Where was it, Grid recall / N-back, Number span.")
print('       Made by icons/make_icon.py: edit that, not this file; PNGs are rendered from this file. -->')
print('  ' + parts[0])
print('\n'.join(parts[1:]))
print('</svg>')
