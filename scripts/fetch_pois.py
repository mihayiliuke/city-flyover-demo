import json
import math
import urllib.parse
import urllib.request

DATA_DIR = r"C:\Users\Mikhail\.gemini\antigravity\scratch\city-flyover-demo\src\data"


def http_json(url, data=None, timeout=45):
    req = urllib.request.Request(url, data=data, headers={"User-Agent": "AntigravityCityGISDemo/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def latlon_to_local(lat, lon, lat0, lon0):
    r_lat = 111320.0
    r_lon = 111320.0 * math.cos(math.radians(lat0))
    return round((lon - lon0) * r_lon, 1), round(-(lat - lat0) * r_lat, 1)


def dist_to_polyline(px, pz, route):
    best = 1e9
    best_u = 0.0
    total_len = 0.0
    seg_lens = []
    for i in range(len(route) - 1):
        l = math.hypot(route[i + 1][0] - route[i][0], route[i + 1][1] - route[i][1])
        seg_lens.append(l)
        total_len += l
    accum = 0.0
    for i in range(len(route) - 1):
        ax, az = route[i]
        bx, bz = route[i + 1]
        dx, dz = bx - ax, bz - az
        l2 = dx * dx + dz * dz + 1e-6
        t = max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / l2))
        cx, cz = ax + dx * t, az + dz * t
        d = math.hypot(px - cx, pz - cz)
        if d < best:
            best = d
            best_u = (accum + seg_lens[i] * t) / max(1.0, total_len)
        accum += seg_lens[i]
    return best, best_u


def fetch_pois_for_city(json_path, lat0, lon0, bbox):
    south, west, north, east = bbox
    query = f"""
[out:json][timeout:35];
(
  node["amenity"="parking"]({south},{west},{north},{east});
  way["amenity"="parking"]({south},{west},{north},{east});
  node["amenity"="fuel"]({south},{west},{north},{east});
  way["amenity"="fuel"]({south},{west},{north},{east});
  node["shop"="car_repair"]({south},{west},{north},{east});
  way["shop"="car_repair"]({south},{west},{north},{east});
);
out center tags;
""".strip()

    endpoints = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
    ]
    raw = None
    for ep in endpoints:
        try:
            print(f"Querying Overpass POIs ({ep})...")
            raw = http_json(ep, data=("data=" + urllib.parse.quote(query)).encode("utf-8"), timeout=45)
            break
        except Exception as e:
            print(f"  failed: {e}")
    if raw is None:
        raise RuntimeError("All Overpass endpoints failed")

    with open(json_path, "r", encoding="utf-8") as f:
        city = json.load(f)
    route = city["route"]

    by_cat = {"parking": [], "fuel": [], "repair": []}
    for el in raw.get("elements", []):
        tags = el.get("tags") or {}
        lat = el.get("lat") if "lat" in el else (el.get("center") or {}).get("lat")
        lon = el.get("lon") if "lon" in el else (el.get("center") or {}).get("lon")
        if lat is None or lon is None:
            continue

        if tags.get("amenity") == "parking":
            cat = "parking"
            default_name = "Public Parking" if tags.get("parking") != "multi-storey" else "Parking Garage"
        elif tags.get("amenity") == "fuel":
            cat = "fuel"
            default_name = tags.get("brand") or "Gas Station"
        elif tags.get("shop") == "car_repair":
            cat = "repair"
            default_name = tags.get("brand") or "Auto Repair"
        else:
            continue

        name = (tags.get("name") or tags.get("operator") or default_name).strip()
        x, z = latlon_to_local(lat, lon, lat0, lon0)
        d_route, route_u = dist_to_polyline(x, z, route)

        # Prefer named POIs closer to the route
        score = d_route - (45.0 if tags.get("name") else 0.0)
        by_cat[cat].append({
            "cat": cat,
            "name": name[:28],
            "x": x,
            "z": z,
            "dist": int(round(d_route)),
            "u": round(route_u, 3),
            "score": score,
        })

    # Deduplicate nearby POIs within 75m of same category & pick balanced real nearby items along the route
    selected = []
    caps = {"parking": 7, "fuel": 5, "repair": 5}
    for cat, items in by_cat.items():
        items.sort(key=lambda it: it["score"])
        kept = []
        for it in items:
            if it["dist"] > 950:
                continue
            if any(math.hypot(it["x"] - k["x"], it["z"] - k["z"]) < 75.0 for k in kept):
                continue
            kept.append({k: v for k, v in it.items() if k != "score"})
            if len(kept) >= caps[cat]:
                break
        print(f"  {cat}: {len(items)} raw -> kept {len(kept)} nearest real POIs:", [(k["name"], f"{k['dist']}m") for k in kept])
        selected.extend(kept)

    city["pois"] = selected
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(city, f, separators=(",", ":"))
    print(f"Updated {json_path} with {len(selected)} real OSM POIs.")


def main():
    # Expanded slightly around LA & Houston routes so nearby real gas stations & auto repair shops are captured too!
    fetch_pois_for_city(
        f"{DATA_DIR}\\la_dtla.json",
        34.0493, -118.2602,
        (34.0340, -118.2820, 34.0620, -118.2440),
    )
    fetch_pois_for_city(
        f"{DATA_DIR}\\houston_dt.json",
        29.7590, -95.3672,
        (29.7420, -95.3880, 29.7740, -95.3460),
    )


if __name__ == "__main__":
    main()
