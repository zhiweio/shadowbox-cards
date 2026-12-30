"""Rebuild the two gallery subsets with fonttools 4.62.1 and Brotli 1.2.1."""

from hashlib import sha256
from io import BytesIO
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

FONTS = Path(__file__).resolve().parents[1] / 'public' / 'fonts'


def build(source, digest, family, ranges):
    data = (FONTS / f'{source}.woff2').read_bytes()
    if sha256(data).hexdigest() != digest:
        raise ValueError(f'Review the character ranges and name records for {source} before rebuilding')
    font = TTFont(BytesIO(data), recalcTimestamp=False)
    options = subset.Options()
    options.layout_features = ['*']
    options.name_IDs = ['*']
    options.name_languages = ['*']
    options.notdef_outline = True
    options.harfbuzz_repacker = False
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=subset.parse_unicodes(ranges))
    subsetter.subset(font)

    # Rename the subset and all named instances, retaining original credits and license.
    original = font['name'].getDebugName(6).split('-')[0]
    for name in font['name'].names:
        if name.nameID in (1, 3, 4, 6) or name.nameID >= 256:
            text = name.toUnicode().replace('Cormorant Garamond', family).replace(original, family)
            name.string = text.encode(name.getEncoding())
    output = BytesIO()
    font.save(output)
    content = output.getvalue()
    path = FONTS / f'{source}.{sha256(content).hexdigest()[:10]}.woff2'
    path.write_bytes(content)
    print(path.name, len(content))


if __name__ == '__main__':
    build('inter-latin', 'dd8a4575be9806105ac3decd02805cd2782fe7c05abb02c582316bc436ce03ae',
          'GalleryFigures', '0025,002B,002D,0030-0039,00B0,00D7,2212')
    build('cormorant-italic-latin', 'e6d6d1d73858aa9b66f3a3539f9dec22faab2276e61ad1d813bc04dd59c9c122',
          'GalleryMarks', '0026,00B7,00D7,2014,2018-201F,2026')
