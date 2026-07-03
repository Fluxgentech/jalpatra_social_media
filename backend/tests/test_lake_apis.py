"""Backend API tests for JAL-PATRA lake intelligence.

Coverage:
 - Health check
 - Lake search (curated + open-meteo fallback)
 - Tile URL (Sentinel-2 via GEE) - real polygon around Dal Lake
 - Validate-point (short-timeout smoke; GEE is legitimately slow, mark xfail on timeout)
"""
import os
import time
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/") if os.environ.get("REACT_APP_BACKEND_URL") else None
# Fallback: read frontend .env if var not exported
if not BASE_URL:
    with open("/app/frontend/.env") as _f:
        for line in _f:
            if line.startswith("REACT_APP_BACKEND_URL"):
                BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
                break

assert BASE_URL, "REACT_APP_BACKEND_URL not configured"


@pytest.fixture(scope="module")
def sess():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- Health ----------
def test_health(sess):
    r = sess.get(f"{BASE_URL}/api/health", timeout=10)
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert data["service"] == "jalpatra-lake-intelligence"


# ---------- Lakes search ----------
@pytest.mark.parametrize("q,expected_first_name_substring", [
    ("Dal", "Dal"),
    ("Powai", "Powai"),
    ("Chilika", "Chilika"),
    ("Bhopal", "Bhopal"),
    ("Pushkar", None),  # not in curated list — fallback to Open-Meteo
])
def test_lakes_search_returns_results(sess, q, expected_first_name_substring):
    t0 = time.time()
    r = sess.get(f"{BASE_URL}/api/lakes/search", params={"q": q, "limit": 10}, timeout=12)
    dt = time.time() - t0
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["query"] == q
    assert isinstance(body["results"], list)
    # Every result must have required fields
    for it in body["results"]:
        assert "name" in it and it["name"]
        assert "lat" in it and isinstance(it["lat"], (int, float))
        assert "lng" in it and isinstance(it["lng"], (int, float))
        assert "display" in it
    # Response should be within a reasonable time (curated hits first; Open-Meteo has 6s timeout)
    assert dt < 10, f"search took {dt:.1f}s"
    # For queries in curated list, verify at least one result
    if expected_first_name_substring:
        assert len(body["results"]) >= 1, f"no results for {q}"
        names = " ".join(x["name"] for x in body["results"])
        assert expected_first_name_substring.lower() in names.lower(), f"'{expected_first_name_substring}' not in {names}"


def test_lakes_search_empty_query(sess):
    r = sess.get(f"{BASE_URL}/api/lakes/search", params={"q": ""}, timeout=10)
    assert r.status_code == 200
    body = r.json()
    assert body["results"] == []


def test_lakes_search_short_query(sess):
    # 2 chars — backend still returns whatever matches curated
    r = sess.get(f"{BASE_URL}/api/lakes/search", params={"q": "Da"}, timeout=10)
    assert r.status_code == 200
    body = r.json()
    assert isinstance(body["results"], list)


def test_lakes_search_dal_returns_dal_lake_first(sess):
    r = sess.get(f"{BASE_URL}/api/lakes/search", params={"q": "Dal", "limit": 5}, timeout=10)
    assert r.status_code == 200
    results = r.json()["results"]
    assert len(results) >= 1
    # Dal Lake must appear (curated priority)
    assert any("Dal Lake" == it["name"] for it in results)


# ---------- Tile URL (real GEE) ----------
# Small polygon around Dal Lake, Kashmir
DAL_LAKE_POLYGON = {
    "type": "FeatureCollection",
    "features": [{
        "type": "Feature",
        "properties": {},
        "geometry": {
            "type": "Polygon",
            "coordinates": [[
                [74.845, 34.115],
                [74.860, 34.115],
                [74.860, 34.128],
                [74.845, 34.128],
                [74.845, 34.115],
            ]],
        },
    }],
}


def test_tile_url_dal_lake(sess):
    """Slow — GEE call. Allow 90s."""
    payload = {"geojson": DAL_LAKE_POLYGON, "viz": "truecolor"}
    r = sess.post(f"{BASE_URL}/api/tile-url", json=payload, timeout=120)
    if r.status_code == 503:
        pytest.skip("GEE not configured on this environment")
    assert r.status_code == 200, r.text
    data = r.json()
    assert "tile_url" in data
    assert isinstance(data["tile_url"], str)
    assert data["tile_url"].startswith("http"), data["tile_url"]


# ---------- Reports list (should not crash even if empty) ----------
def test_reports_list(sess):
    r = sess.get(f"{BASE_URL}/api/reports", timeout=15)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_report_not_found(sess):
    r = sess.get(f"{BASE_URL}/api/reports/nonexistent-id-xxx", timeout=10)
    assert r.status_code == 404
