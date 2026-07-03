"""Curated list of major Indian lakes for search suggestions."""

INDIAN_LAKES = [
    {"name": "Dal Lake", "state": "Jammu & Kashmir", "lat": 34.1218, "lng": 74.8522, "area_km2": 18.0},
    {"name": "Wular Lake", "state": "Jammu & Kashmir", "lat": 34.3612, "lng": 74.5766, "area_km2": 130.0},
    {"name": "Pangong Tso", "state": "Ladakh", "lat": 33.7566, "lng": 78.6489, "area_km2": 700.0},
    {"name": "Tso Moriri", "state": "Ladakh", "lat": 32.9036, "lng": 78.3186, "area_km2": 120.0},
    {"name": "Chilika Lake", "state": "Odisha", "lat": 19.7167, "lng": 85.3167, "area_km2": 1100.0},
    {"name": "Vembanad Lake", "state": "Kerala", "lat": 9.5916, "lng": 76.3888, "area_km2": 230.0},
    {"name": "Loktak Lake", "state": "Manipur", "lat": 24.5236, "lng": 93.7854, "area_km2": 287.0},
    {"name": "Sambhar Salt Lake", "state": "Rajasthan", "lat": 26.9500, "lng": 75.0800, "area_km2": 190.0},
    {"name": "Pulicat Lake", "state": "Andhra Pradesh / Tamil Nadu", "lat": 13.6667, "lng": 80.1833, "area_km2": 450.0},
    {"name": "Hussain Sagar", "state": "Telangana", "lat": 17.4239, "lng": 78.4738, "area_km2": 5.7},
    {"name": "Bellandur Lake", "state": "Karnataka", "lat": 12.9357, "lng": 77.6712, "area_km2": 3.6},
    {"name": "Ulsoor Lake", "state": "Karnataka", "lat": 12.9822, "lng": 77.6215, "area_km2": 0.5},
    {"name": "Nainital Lake", "state": "Uttarakhand", "lat": 29.3919, "lng": 79.4542, "area_km2": 0.5},
    {"name": "Bhimtal Lake", "state": "Uttarakhand", "lat": 29.3450, "lng": 79.5628, "area_km2": 0.5},
    {"name": "Pichola Lake", "state": "Rajasthan", "lat": 24.5715, "lng": 73.6797, "area_km2": 6.9},
    {"name": "Fateh Sagar Lake", "state": "Rajasthan", "lat": 24.6033, "lng": 73.6800, "area_km2": 4.0},
    {"name": "Powai Lake", "state": "Maharashtra", "lat": 19.1275, "lng": 72.9057, "area_km2": 2.1},
    {"name": "Vihar Lake", "state": "Maharashtra", "lat": 19.1450, "lng": 72.9075, "area_km2": 7.0},
    {"name": "Lonar Lake", "state": "Maharashtra", "lat": 19.9765, "lng": 76.5083, "area_km2": 1.13},
    {"name": "Kolleru Lake", "state": "Andhra Pradesh", "lat": 16.7167, "lng": 81.2167, "area_km2": 245.0},
    {"name": "Ashtamudi Lake", "state": "Kerala", "lat": 8.9500, "lng": 76.6000, "area_km2": 61.4},
    {"name": "Deepor Beel", "state": "Assam", "lat": 26.1250, "lng": 91.6500, "area_km2": 40.0},
    {"name": "Umiam Lake", "state": "Meghalaya", "lat": 25.6608, "lng": 91.8877, "area_km2": 220.0},
    {"name": "Tsomgo Lake", "state": "Sikkim", "lat": 27.3745, "lng": 88.7620, "area_km2": 0.2},
    {"name": "Gurudongmar Lake", "state": "Sikkim", "lat": 28.0270, "lng": 88.7095, "area_km2": 1.18},
    {"name": "Chandra Taal", "state": "Himachal Pradesh", "lat": 32.4791, "lng": 77.6167, "area_km2": 0.49},
    {"name": "Bhopal Upper Lake (Bhojtal)", "state": "Madhya Pradesh", "lat": 23.2650, "lng": 77.3130, "area_km2": 31.0},
    {"name": "Kankaria Lake", "state": "Gujarat", "lat": 22.9974, "lng": 72.6015, "area_km2": 0.30},
    {"name": "Nal Sarovar", "state": "Gujarat", "lat": 22.7833, "lng": 72.0500, "area_km2": 120.0},
    {"name": "Kodaikanal Lake", "state": "Tamil Nadu", "lat": 10.2381, "lng": 77.4892, "area_km2": 0.24},
    {"name": "Ooty Lake", "state": "Tamil Nadu", "lat": 11.4064, "lng": 76.6853, "area_km2": 0.34},
    {"name": "Varthur Lake", "state": "Karnataka", "lat": 12.9410, "lng": 77.7480, "area_km2": 2.20},
    {"name": "Hebbal Lake", "state": "Karnataka", "lat": 13.0450, "lng": 77.5920, "area_km2": 0.60},
    {"name": "Sanjay Lake", "state": "Delhi", "lat": 28.6210, "lng": 77.2900, "area_km2": 0.13},
    {"name": "Rabindra Sarobar", "state": "West Bengal", "lat": 22.5089, "lng": 88.3486, "area_km2": 0.30},
    {"name": "East Kolkata Wetlands", "state": "West Bengal", "lat": 22.5350, "lng": 88.4360, "area_km2": 125.0},
    {"name": "Ana Sagar Lake", "state": "Rajasthan", "lat": 26.4664, "lng": 74.6218, "area_km2": 1.3},
    {"name": "Nakki Lake", "state": "Rajasthan", "lat": 24.5952, "lng": 72.7080, "area_km2": 0.11},
    {"name": "Renuka Lake", "state": "Himachal Pradesh", "lat": 30.6119, "lng": 77.4548, "area_km2": 0.2},
    {"name": "Karanji Lake", "state": "Karnataka", "lat": 12.3131, "lng": 76.6644, "area_km2": 0.36},
]


def search_lakes(query: str, limit: int = 15):
    if not query or not query.strip():
        return INDIAN_LAKES[:limit]
    q = query.strip().lower()
    scored = []
    for lake in INDIAN_LAKES:
        name_l = lake["name"].lower()
        state_l = lake["state"].lower()
        score = 0
        if q == name_l:
            score = 100
        elif name_l.startswith(q):
            score = 80
        elif q in name_l:
            score = 60
        elif q in state_l:
            score = 30
        if score > 0:
            scored.append((score, lake))
    scored.sort(key=lambda x: -x[0])
    return [lake for _, lake in scored[:limit]]
