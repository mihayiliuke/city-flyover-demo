import json
import math
import urllib.parse
import urllib.request

p = r"C:\Users\Mikhail\.gemini\antigravity\scratch\city-flyover-demo\src\data\la_dtla.json"
with open(p, "r", encoding="utf-8") as f:
    d = json.load(f)

lat0, lon0 = 34.0493, -118.2602
r_lat, r_lon = 111320.0, 111320.0 * math.cos(math.radians(lat0))
route = d["route"]


def d_rt(px, pz):
    best = 1e9
    for i in range(len(route) - 1):
        ax, az = route[i]
        bx, bz = route[i + 1]
        dx, dz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz + 1e-6)))
        best = min(best, math.hypot(px - (ax + dx * t), pz - (az + dz * t)))
    return int(round(best))


repairs = []
for q in ["auto repair", "tire", "car repair", "mercedes benz los angeles"]:
    url = (
        "https://nominatim.openstreetmap.org/search?"
        + urllib.parse.urlencode({
            "q": q,
            "format": "json",
            "viewbox": "-118.285,34.058,-118.242,34.024",
            "bounded": "1",
            "limit": "8",
        })
    )
    req = urllib.request.Request(url, headers={"User-Agent": "AntigravityCityGISDemo/1.0 (contact: local)"})
    try:
        items = json.loads(urllib.request.urlopen(req, timeout=10).read().decode("utf-8"))
        for it in items:
            cls = it.get("class")
            tp = it.get("type")
            if cls != "shop" or tp not in ("car_repair", "tyres", "car", "car_parts"):
                continue
            lat, lon = float(it["lat"]), float(it["lon"])
            x, z = round((lon - lon0) * r_lon, 1), round(-(lat - lat0) * r_lat, 1)
            dist = d_rt(x, z)
            name = (it.get("name") or it.get("display_name", "Auto Repair").split(",")[0]).strip()
            repairs.append({"cat": "repair", "name": name[:28], "x": x, "z": z, "dist": dist, "u": 0.5})
    except Exception as e:
        print("Nominatim err:", q, e)

repairs.sort(key=lambda it: it["dist"])
kept = []
for it in repairs:
    if it["dist"] < 1400 and not any(math.hypot(it["x"] - k["x"], it["z"] - k["z"]) < 90 for k in kept):
        kept.append(it)
    if len(kept) >= 4:
        break

d["pois"] = [x for x in d.get("pois", []) if x["cat"] != "repair"] + kept
with open(p, "w", encoding="utf-8") as f:
    json.dump(d, f, separators=(",", ":"))
print("Verified LA Nominatim repair/auto POIs:", [(x["name"], f"{x['dist']}m") for x in kept])
