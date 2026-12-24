"""Make the TTFs that share cards are drawn with, from the same packages the
site uses. Run after changing the type sites can choose from: python3 scripts/card-fonts.py"""
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
M = 'node_modules/'
STATIC = {'italiana': 'italiana', 'script': 'pinyon-script', 'caslon': 'libre-caslon-display', 'yeseva': 'yeseva-one', 'upright': 'cormorant-upright', 'poiret': 'poiret-one'}
VARIABLE = {'bodoni': ('bodoni-moda', 'opsz', {'wght': 400, 'opsz': 28}), 'fredoka': ('fredoka', 'wght', {'wght': 500}), 'kalnia': ('kalnia', 'wght', {'wght': 300}), 'jost': ('jost', 'wght', {'wght': 250}), 'text': ('hanken-grotesk', 'wght', {'wght': 450}), 'hedvig': ('hedvig-letters-serif', 'opsz', {'opsz': 24})}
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
for name, (pkg, axes, at) in VARIABLE.items(): save(instantiateVariableFont(TTFont(f'{M}@fontsource-variable/{pkg}/files/{pkg}-latin-{axes}-normal.woff2'), at), name)
