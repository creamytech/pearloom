"""Make the TTFs that share cards are drawn with, from the same packages the
site uses. Run after changing a look's heading font: python3 scripts/card-fonts.py"""
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
M = 'node_modules/'
STATIC = {'marquee': 'anton', 'picnic': 'caprasimo', 'nocturne': 'gloock', 'bloom': 'young-serif', 'balloon': 'bagel-fat-one'}
VARIABLE = {'meld': ('sansita-swashed', 600), 'postmark': ('bricolage-grotesque', 700), 'folio': ('instrument-sans', 500), 'text': ('figtree', 500)}
def save(font, name):
    # One family name per file, so the renderer can ask for it exactly.
    for r in font['name'].names:
        if r.nameID in (1, 4, 16): r.string = f'card-{name}'
        if r.nameID == 2: r.string = 'Regular'
    font['name'].names = [r for r in font['name'].names if r.nameID not in (17, 21, 22, 25)]
    font['OS/2'].usWeightClass = 400
    font.flavor = None
    font.save(f'src/server/fonts/{name}.ttf')
for name, pkg in STATIC.items(): save(TTFont(f'{M}@fontsource/{pkg}/files/{pkg}-latin-400-normal.woff'), name)
for name, (pkg, weight) in VARIABLE.items(): save(instantiateVariableFont(TTFont(f'{M}@fontsource-variable/{pkg}/files/{pkg}-latin-wght-normal.woff2'), {'wght': weight}), name)
