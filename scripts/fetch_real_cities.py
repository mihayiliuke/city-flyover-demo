import json
import math
import os
import urllib.parse
import urllib.request

OUT_DIR = r"C:\Users\Mikhail\.gemini\antigravity\scratch\city-flyover-demo\src\data"
os.makedirs(OUT_DIR, exist_ok=True)


def http_json(url, data=None, timeout=35):
    headers = {"User-Agent": "AntigravityCityGISDemo/1.0"}
    req = urllib.request.Request(url, data=data, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def latlon_to_local(lat, lon, lat0, lon0):
    """Equirectangular local tangent plane projection in meters (X = East, Z = South, so -Z = North)."""
    r_lat = 111320.0
    r_lon = 111320.0 * math.cos(math.radians(lat0))
    x = (lon - lon0) * r_lon
    z = -(lat - lat0) * r_lat
    return round(x, 1), round(z, 1)


def simplify_ring(coords, max_pts=24):
    """Deduplicate consecutive close vertices and cap excessive polygon vertices for silky WebGL."""
    out = []
    for x, z in coords:
        if not out or (abs(x - out[-1][0]) + abs(z - out[-1][1])) > 1.2:
            out.append([x, z])
    if len(out) > 2 and (abs(out[0][0] - out[-1][0]) + abs(out[0][1] - out[-1][1])) < 1.5:
        out.pop()
    if len(out) > max_pts:
        step = len(out) / max_pts
        out = [out[int(i * step)] for i in range(max_pts)]
    return out


def fetch_la_geohub_buildings(bbox, lat0, lon0):
    """Fetch REAL official City of LA LARIAC LiDAR 3D Building Footprints (with measured HEIGHT in ft!)."""
    south, west, north, east = bbox
    base = "https://services5.arcgis.com/7nsPwEMP38bSkCjy/arcgis/rest/services/Building_Footprints/FeatureServer/0/query"
    params = urllib.parse.urlencode({
        "where": "1=1",
        "geometry": f"{west},{south},{east},{north}",
        "geometryType": "esriGeometryEnvelope",
        "inSR": "4326",
        "spatialRel": "esriSpatialRelIntersects",
        "outFields": "HEIGHT,AREA,BLD_ID",
        "outSR": "4326",
        "resultRecordCount": "1600",
        "f": "geojson",
    })
    url = f"{base}?{params}"
    print("Fetching LA GeoHub LARIAC buildings...")
    gj = http_json(url, timeout=40)
    feats = gj.get("features", [])
    print(f"LA GeoHub returned {len(feats)} raw building features")

    buildings = []
    for f in feats:
        geom = f.get("geometry") or {}
        gtype = geom.get("type")
        rings = []
        if gtype == "Polygon" and geom.get("coordinates"):
            rings = [geom["coordinates"][0]]
        elif gtype == "MultiPolygon" and geom.get("coordinates"):
            rings = [poly[0] for poly in geom["coordinates"] if poly]
        if not rings:
            continue

        props = f.get("properties") or {}
        h_ft = props.get("HEIGHT")
        try:
            h_m = float(h_ft) * 0.3048 if h_ft is not None else 14.0
        except Exception:
            h_m = 14.0
        h_m = max(6.0, min(340.0, h_m))

        for ring in rings:
            pts = [latlon_to_local(pt[1], pt[0], lat0, lon0) for pt in ring]
            pts = simplify_ring(pts)
            if len(pts) >= 3:
                buildings.append({
                    "p": pts,
                    "h": round(h_m, 1),
                })
    return buildings


def fetch_overpass(bbox, lat0, lon0, include_buildings=True):
    """Fetch REAL OpenStreetMap road network (and optionally 3D buildings with heights/levels)."""
    south, west, north, east = bbox
    bldg_part = f'way["building"]({south},{west},{north},{east});' if include_buildings else ""
    query = f"""
[out:json][timeout:35];
(
  {bldg_part}
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified)$"]({south},{west},{north},{east});
);
out body;
>;
out skel qt;
""".strip()

    endpoints = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
    ]
    data = None
    for ep in endpoints:
        try:
            print(f"Querying Overpass ({ep})...")
            data = http_json(ep, data=("data=" + urllib.parse.quote(query)).encode("utf-8"), timeout=45)
            break
        except Exception as e:
            print(f"Overpass {ep} failed: {e}")
    if data is None:
        raise RuntimeError("All Overpass endpoints failed")

    nodes = {}
    for el in data.get("elements", []):
        if el.get("type") == "node":
            nodes[el["id"]] = (el["lat"], el["lon"])

    roads = []
    buildings = []
    for el in data.get("elements", []):
        if el.get("type") != "way":
            continue
        tags = el.get("tags") or {}
        nds = [nodes[nid] for nid in el.get("nodes", []) if nid in nodes]
        if len(nds) < 2:
            continue
        pts = [list(latlon_to_local(lat, lon, lat0, lon0)) for lat, lon in nds]

        if "highway" in tags:
            hw = tags["highway"]
            width = 16 if hw in ("motorway", "trunk") else 13 if hw == "primary" else 11 if hw == "secondary" else 8.5
            roads.append({
                "p": pts,
                "w": width,
                "t": hw,
                "n": tags.get("name", ""),
            })
        elif "building" in tags and include_buildings:
            h_m = None
            raw_h = tags.get("height")
            if raw_h:
                try:
                    s = str(raw_h).lower().replace("m", "").replace("'", "").strip().split()[0]
                    h_m = float(s)
                except Exception:
                    pass
            if h_m is None and tags.get("building:levels"):
                try:
                    h_m = float(str(tags["building:levels"]).split(";")[0]) * 3.8
                except Exception:
                    pass
            if h_m is None:
                # Realistic downtown baseline height when OSM lacks explicit tag
                h_m = 16.0
            h_m = max(6.5, min(330.0, h_m))
            simp = simplify_ring(pts)
            if len(simp) >= 3:
                buildings.append({
                    "p": simp,
                    "h": round(h_m, 1),
                    "n": tags.get("name", ""),
                })

    return buildings, roads


def main():
    # --- 1. REAL DOWNTOWN LOS ANGELES (LA GeoHub LARIAC LiDAR Buildings + OSM Roads) ---
    # Origin: S Figueroa St & W 7th St (FIGat7th) -> Destination: Crypto.com Arena / LA Live (~1.05 km SW along Figueroa!)
    la_lat0, la_lon0 = 34.0493, -118.2602
    la_bbox = (34.0395, -118.2735, 34.0585, -118.2485)

    la_buildings = fetch_la_geohub_buildings(la_bbox, la_lat0, la_lon0)
    _, la_roads = fetch_overpass(la_bbox, la_lat0, la_lon0, include_buildings=False)

    # Real S Figueroa St route waypoints (W 7th St -> W 8th -> W 9th -> Olympic -> W 11th / Crypto.com Arena)
    la_route_ll = [
        (34.0493, -118.2602),  # Start: S Figueroa St & W 7th St (FIGat7th)
        (34.0478, -118.2615),  # W 8th St
        (34.0462, -118.2628),  # W 9th St
        (34.0445, -118.2643),  # W Olympic Blvd
        (34.0432, -118.2654),  # W 11th St (LA Live)
        (34.0430, -118.2670),  # Destination: Crypto.com Arena Plaza
    ]
    la_landmarks_ll = [
        ("Wilshire Grand Center · 335m", 34.0500, -118.2594, 335),
        ("U.S. Bank Tower · 310m",       34.0510, -118.2544, 310),
        ("Figueroa at Wilshire · 218m",  34.0507, -118.2600, 218),
        ("Crypto.com Arena · Dest",      34.0430, -118.2673, 55),
    ]

    la_payload = {
        "id": "la",
        "name": "Los Angeles · Downtown Figueroa",
        "source": "City of LA GeoHub (LARIAC LiDAR 3D Buildings) + OpenStreetMap Roads",
        "originLabel": "S Figueroa St & W 7th St",
        "destLabel": "Crypto.com Arena · LA Live",
        "routeKm": 1.05,
        "buildings": la_buildings,
        "roads": la_roads,
        "route": [list(latlon_to_local(a, b, la_lat0, la_lon0)) for a, b in la_route_ll],
        "landmarks": [
            {"name": n, "x": latlon_to_local(a, b, la_lat0, la_lon0)[0], "z": latlon_to_local(a, b, la_lat0, la_lon0)[1], "h": h}
            for n, a, b, h in la_landmarks_ll
        ],
    }
    la_path = os.path.join(OUT_DIR, "la_dtla.json")
    with open(la_path, "w", encoding="utf-8") as f:
        json.dump(la_payload, f, separators=(",", ":"))
    print(f"Saved LA: {len(la_buildings)} buildings, {len(la_roads)} roads -> {os.path.getsize(la_path)/1024:.1f} KB")

    # --- 2. REAL DOWNTOWN HOUSTON (OpenStreetMap 3D Buildings + Roads) ---
    # Origin: Louisiana St & McKinney St (Theater/Skyscraper Core) -> Destination: Discovery Green Park (~1.05 km SE)
    htx_lat0, htx_lon0 = 29.7590, -95.3672
    htx_bbox = (29.7490, -95.3790, 29.7685, -95.3540)

    htx_buildings, htx_roads = fetch_overpass(htx_bbox, htx_lat0, htx_lon0, include_buildings=True)

    htx_route_ll = [
        (29.7590, -95.3672),  # Start: Louisiana St & McKinney St
        (29.7575, -95.3652),  # McKinney St & Milam St
        (29.7562, -95.3635),  # McKinney St & Main St
        (29.7549, -95.3618),  # McKinney St & San Jacinto St
        (29.7536, -95.3601),  # McKinney St & La Branch St
        (29.7530, -95.3592),  # Destination: Discovery Green
    ]
    htx_landmarks_ll = [
        ("JPMorgan Chase Tower · 305m", 29.7602, -95.3637, 305),
        ("Wells Fargo Plaza · 302m",    29.7586, -95.3680, 302),
        ("Heritage Plaza · 232m",       29.7587, -95.3703, 232),
        ("Discovery Green · Dest",      29.7530, -95.3592, 42),
    ]

    htx_payload = {
        "id": "houston",
        "name": "Houston · Downtown Skyscraper Core",
        "source": "OpenStreetMap 3D Buildings (height/levels) + OpenStreetMap Road Network",
        "originLabel": "Louisiana St & McKinney St",
        "destLabel": "Discovery Green · Convention District",
        "routeKm": 1.02,
        "buildings": htx_buildings,
        "roads": htx_roads,
        "route": [list(latlon_to_local(a, b, htx_lat0, htx_lon0)) for a, b in htx_route_ll],
        "landmarks": [
            {"name": n, "x": latlon_to_local(a, b, htx_lat0, htx_lon0)[0], "z": latlon_to_local(a, b, htx_lat0, htx_lon0)[1], "h": h}
            for n, a, b, h in htx_landmarks_ll
        ],
    }
    htx_path = os.path.join(OUT_DIR, "houston_dt.json")
    with open(htx_path, "w", encoding="utf-8") as f:
        json.dump(htx_payload, f, separators=(",", ":"))
    print(f"Saved Houston: {len(htx_buildings)} buildings, {len(htx_roads)} roads -> {os.path.getsize(htx_path)/1024:.1f} KB")


if __name__ == "__main__":
    main()
