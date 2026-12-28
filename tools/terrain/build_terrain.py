"""Cut a real landscape out of public elevation data and write a small height grid for the game.

Usage: python build_terrain.py N06E080.hgt OUT_DIR
Data: https://s3.amazonaws.com/elevation-tiles-prod/skadi/N06/N06E080.hgt.gz

The grid is resampled to metres in UTM zone 44N, so one game unit is one real metre.
"""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from pyproj import Transformer

# 6° 38' 55" N, 80° 12' 55" E, as printed in Wedage et al. 2019 (passage fhl-site). Given to the
# second, so good to about 15 m at best. The cave itself is far smaller than one 30 m data cell.
LAT, LON = 6 + 38 / 60 + 55 / 3600, 80 + 12 / 60 + 55 / 3600
SIZE_M, STEPS = 1536, 128  # 129 x 129 points, 12 m apart (resampled from about 30 m)

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
raw = src.read_bytes()
tile = np.frombuffer(raw, ">i2").reshape(3601, 3601).astype(float)
if (tile == -32768).any():
    print("warning: the tile has gaps")

to_utm = Transformer.from_crs(4326, 32644, always_xy=True)
to_geo = Transformer.from_crs(32644, 4326, always_xy=True)
east, north = to_utm.transform(LON, LAT)
offsets = np.linspace(-SIZE_M / 2, SIZE_M / 2, STEPS + 1)
e, n = np.meshgrid(east + offsets, north - offsets)  # row 0 is the northern edge
lon, lat = to_geo.transform(e, n)
col, row = (lon - 80) * 3600, (7 - lat) * 3600


def cubic(t):  # Catmull-Rom weights, so the 30 m cells do not show as facets
    return np.stack([-t**3 + 2 * t**2 - t, 3 * t**3 - 5 * t**2 + 2, -3 * t**3 + 4 * t**2 + t, t**3 - t**2]) / 2


r0, c0 = np.floor(row).astype(int), np.floor(col).astype(int)
wr, wc = cubic(row - r0), cubic(col - c0)
h = sum(wr[i] * wc[j] * tile[r0 + i - 1, c0 + j - 1] for i in range(4) for j in range(4))

back = to_geo.transform(*to_utm.transform(LON, LAT))
error_m = float(np.hypot((back[0] - LON) * 110_570, (back[1] - LAT) * 110_570))
assert error_m < 0.01, "coordinate round trip failed"

lo, hi = float(h.min()), float(h.max())
grid = np.round((h - lo) / (hi - lo) * 65535).astype("<u2")
(out / "terrain.bin").write_bytes(grid.tobytes())
meta = {
    "id": "fa-hien-lena-surroundings",
    "status": "illustrative; modern ground surface, not the ancient one",
    "anchor": {"lon": LON, "lat": LAT, "source": "claim cave-location, passage fhl-site", "uncertaintyMetres": 30},
    "sourceCrs": "EPSG:4326", "projectedCrs": "EPSG:32644", "verticalDatum": "EGM96 (orthometric metres)",
    "axes": "x = east, y = up, z = south, metres from the anchor",
    "sizeMetres": SIZE_M, "points": STEPS + 1, "minHeight": round(lo, 2), "maxHeight": round(hi, 2),
    "encoding": "uint16 little endian, row 0 north, 0 = minHeight, 65535 = maxHeight",
    "source": "Terrain Tiles on AWS, N06E080, mainly NASA SRTM 1 arc-second, about 30 m",
    "credit": "Elevation: Terrain Tiles (Mapzen, AWS Open Data); SRTM courtesy of the U.S. Geological Survey",
    "sourceSha256": hashlib.sha256(raw).hexdigest(), "gridSha256": hashlib.sha256(grid.tobytes()).hexdigest(),
}
(out / "terrain.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")
c = STEPS // 2
print(f"heights {lo:.1f} to {hi:.1f} m, anchor {h[c, c]:.1f} m, round trip {error_m:.6f} m")
print(np.round(h[c - 12:c + 13:3, c - 12:c + 13:3]).astype(int))
