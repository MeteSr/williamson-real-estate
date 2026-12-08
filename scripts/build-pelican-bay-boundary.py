#!/usr/bin/env python3
"""Builds data/pelican-bay-boundary.geojson, the Pelican Bay geofence.

The boundary is the outline of every parcel in the recorded Pelican Bay plats
(Volusia County GIS "Parcels" layer, selected by subdivision number), plus the
Pelican Bay golf course parcels, merged and with interior holes filled.
Rerun only if the plat list below changes:  pip install shapely && python3 scripts/build-pelican-bay-boundary.py
"""
import json
import os
import urllib.parse
import urllib.request

from shapely.geometry import MultiPolygon, Polygon, mapping, shape
from shapely.ops import unary_union

BASE = "https://maps5.vcgov.org/arcgis/rest/services/Open_Data/Open_Data_3/MapServer"
OUT = os.path.join(os.path.dirname(__file__), "..", "data", "pelican-bay-boundary.geojson")

# County subdivision numbers (section/township/range + plat) of the Pelican Bay plats,
# from the property appraiser's neighborhood names (PELICAN BAY PH..., CYPRESS COVE @
# PELICAN BAY, SANDPIPER LAKE, HAWKS LANDING, EASTGATE TOWNHOMES, WEST GATE CONDO,
# ST ANDREWS HIGHLANDS). Georgetowne/Yorktowne (523613-523615) and the Beville Rd
# commercial plats are not Pelican Bay.
PLATS = [
    "523503", "523504", "523505", "523507", "523508", "523510", "523511",
    "523603", "523604", "523605", "523606", "523607", "523608", "523609",
    "523610", "523611", "523612", "523616", "523618", "523620",
    "620102", "620103",
]


def query(layer, where, fields):
    feats, offset = [], 0
    while True:
        params = urllib.parse.urlencode({
            "where": where, "outFields": fields, "returnGeometry": "true",
            "outSR": "4326", "f": "geojson", "resultOffset": offset, "resultRecordCount": 1000,
        })
        req = urllib.request.Request(f"{BASE}/{layer}/query?{params}", headers={"User-Agent": "Mozilla/5.0"})
        page = json.load(urllib.request.urlopen(req, timeout=120))
        feats += page.get("features", [])
        if not page.get("properties", {}).get("exceededTransferLimit") and len(page.get("features", [])) < 1000:
            return feats
        offset += 1000


plat_list = ",".join(f"'{p}'" for p in PLATS)
parcels = query(36, f"SUBNUM IN ({plat_list})", "SUBNUM,ALTKEY")
golf = query(34, "NBHD_DESC LIKE 'GOLF COURSE--PELICAN BAY%'", "ALT_ID,NBHD_DESC")
print("plat parcels:", len(parcels), "golf parcels:", len(golf))

shapes = [shape(f["geometry"]).buffer(0) for f in parcels + golf if f.get("geometry")]
# Close the gaps left by streets and canals (~0.0004 deg = ~40 m), then shrink back
# to ~10 m outside the outer parcel lines so edge lots stay inside the fence.
d = 0.0004
merged = unary_union([s.buffer(d) for s in shapes]).buffer(-d + 0.0001)
polys = list(merged.geoms) if isinstance(merged, MultiPolygon) else [merged]
# Keep the real pieces (drop slivers) and fill interior holes.
polys = [Polygon(p.exterior).simplify(0.00003) for p in polys if p.area > 1e-6]
boundary = polys[0] if len(polys) == 1 else MultiPolygon(polys)
print("pieces:", len(polys), "bounds:", boundary.bounds)

with open(OUT, "w") as fh:
    json.dump({
        "type": "Feature",
        "properties": {
            "name": "Pelican Bay, Daytona Beach FL",
            "source": "Volusia County GIS parcels for the Pelican Bay plats (scripts/build-pelican-bay-boundary.py)",
            "plats": PLATS,
        },
        "geometry": json.loads(json.dumps(mapping(boundary), default=list)),
    }, fh, separators=(",", ":"))
    fh.write("\n")
print("wrote", OUT)
