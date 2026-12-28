"""Rebuilds app/fonts from the Noto originals (SIL Open Font License).

Usage: pip install fonttools brotli && python scripts/build-fonts.py <folder with the four .ttf files>
Each file keeps only the characters and weights this site uses, which is what keeps pages light.
"""
import glob, os, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

src = sys.argv[1]
out = "app/fonts"
LATIN = [*range(0x20, 0x7F), *range(0xA0, 0x100), 0x131, 0x152, 0x153, 0x2BC, 0x2C6, 0x2DC, 0x300, 0x301, 0x303, 0x304, 0x307, 0x323, 0x325,
         *range(0x2010, 0x2016), *range(0x2018, 0x201F), 0x2020, 0x2022, 0x2026, 0x2030, 0x2032, 0x2033, 0x2039, 0x203A, 0x20AC, 0x2122, 0x2212, 0x2713]
# Letters used to write Pali and Sanskrit, plus the long vowels of other transliterations.
LATIN += [ord(c) for c in "ĀāĒēĪīŌōŪūŚśṬṭḌḍṆṇḶḷḸḹṀṁṂṃṄṅṚṛṜṝṢṣḤḥŃńÑñŞşŠšŽž"]
SHARED = [0x200C, 0x200D, 0x25CC]
SINHALA = [*range(0x0D80, 0x0E00), 0x0964, 0x0965, *SHARED]
TAMIL = [*range(0x0B80, 0x0C00), 0x0964, 0x0965, *SHARED]
NAMES = [ord(c) for c in "සිංහලதமிழ்"]

def build(pattern, chars, axes, name):
    font = TTFont(glob.glob(os.path.join(src, pattern + "*.ttf"))[0])
    options = subset.Options(layout_features=["*"], flavor="woff2", hinting=False, notdef_outline=True)
    s = subset.Subsetter(options)
    s.populate(unicodes=chars)
    s.subset(font)
    font = instancer.instantiateVariableFont(font, axes)
    font.flavor = "woff2"
    path = f"{out}/{name}.woff2"
    font.save(path)
    print(name, os.path.getsize(path) // 1024, "KB")

os.makedirs(out, exist_ok=True)
build("NotoSerif?w", LATIN, {"wght": (400, 700), "wdth": (75, 100)}, "noto-serif-latin")
build("NotoSans?w", LATIN, {"wght": (400, 700), "wdth": 100}, "noto-sans-latin")
build("NotoSansSinhala", SINHALA, {"wght": (400, 700), "wdth": 100}, "noto-sans-sinhala")
build("NotoSansTamil", TAMIL, {"wght": (400, 700), "wdth": 100}, "noto-sans-tamil")
build("NotoSansSinhala", NAMES, {"wght": 500, "wdth": 100}, "language-name-si")
build("NotoSansTamil", NAMES, {"wght": 500, "wdth": 100}, "language-name-ta")
