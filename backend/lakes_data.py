"""Curated list of major Indian lakes with coordinates for search & map centering."""

INDIAN_LAKES = [
    {"name": "Dal Lake", "state": "Jammu & Kashmir", "lat": 34.1218, "lng": 74.8522, "area_km2": 18.0, "type": "Freshwater"},
    {"name": "Wular Lake", "state": "Jammu & Kashmir", "lat": 34.3612, "lng": 74.5766, "area_km2": 130.0, "type": "Freshwater"},
    {"name": "Pangong Tso", "state": "Ladakh", "lat": 33.7566, "lng": 78.6489, "area_km2": 700.0, "type": "Endorheic"},
    {"name": "Tso Moriri", "state": "Ladakh", "lat": 32.9036, "lng": 78.3186, "area_km2": 120.0, "type": "Brackish"},
    {"name": "Chilika Lake", "state": "Odisha", "lat": 19.7167, "lng": 85.3167, "area_km2": 1100.0, "type": "Brackish Lagoon"},
    {"name": "Vembanad Lake", "state": "Kerala", "lat": 9.5916, "lng": 76.3888, "area_km2": 230.0, "type": "Brackish"},
    {"name": "Loktak Lake", "state": "Manipur", "lat": 24.5236, "lng": 93.7854, "area_km2": 287.0, "type": "Freshwater"},
    {"name": "Sambhar Salt Lake", "state": "Rajasthan", "lat": 26.9500, "lng": 75.0800, "area_km2": 190.0, "type": "Saltwater"},
    {"name": "Pulicat Lake", "state": "Andhra Pradesh / Tamil Nadu", "lat": 13.6667, "lng": 80.1833, "area_km2": 450.0, "type": "Brackish Lagoon"},
    {"name": "Hussain Sagar", "state": "Telangana", "lat": 17.4239, "lng": 78.4738, "area_km2": 5.7, "type": "Artificial"},
    {"name": "Bellandur Lake", "state": "Karnataka", "lat": 12.9357, "lng": 77.6712, "area_km2": 3.6, "type": "Urban Freshwater"},
    {"name": "Ulsoor Lake", "state": "Karnataka", "lat": 12.9822, "lng": 77.6215, "area_km2": 0.5, "type": "Urban Freshwater"},
    {"name": "Nainital Lake", "state": "Uttarakhand", "lat": 29.3919, "lng": 79.4542, "area_km2": 0.5, "type": "Freshwater"},
    {"name": "Bhimtal Lake", "state": "Uttarakhand", "lat": 29.3450, "lng": 79.5628, "area_km2": 0.5, "type": "Freshwater"},
    {"name": "Sattal Lake", "state": "Uttarakhand", "lat": 29.3400, "lng": 79.5350, "area_km2": 0.2, "type": "Freshwater"},
    {"name": "Nakki Lake", "state": "Rajasthan", "lat": 24.5952, "lng": 72.7080, "area_km2": 0.11, "type": "Artificial"},
    {"name": "Pichola Lake", "state": "Rajasthan", "lat": 24.5715, "lng": 73.6797, "area_km2": 6.9, "type": "Artificial"},
    {"name": "Fateh Sagar Lake", "state": "Rajasthan", "lat": 24.6033, "lng": 73.6800, "area_km2": 4.0, "type": "Artificial"},
    {"name": "Ana Sagar Lake", "state": "Rajasthan", "lat": 26.4664, "lng": 74.6218, "area_km2": 1.3, "type": "Artificial"},
    {"name": "Powai Lake", "state": "Maharashtra", "lat": 19.1275, "lng": 72.9057, "area_km2": 2.1, "type": "Artificial"},
    {"name": "Vihar Lake", "state": "Maharashtra", "lat": 19.1450, "lng": 72.9075, "area_km2": 7.0, "type": "Artificial"},
    {"name": "Tulsi Lake", "state": "Maharashtra", "lat": 19.1700, "lng": 72.9080, "area_km2": 1.4, "type": "Artificial"},
    {"name": "Lonar Lake", "state": "Maharashtra", "lat": 19.9765, "lng": 76.5083, "area_km2": 1.13, "type": "Crater / Saline"},
    {"name": "Kolleru Lake", "state": "Andhra Pradesh", "lat": 16.7167, "lng": 81.2167, "area_km2": 245.0, "type": "Freshwater"},
    {"name": "Sasthamkotta Lake", "state": "Kerala", "lat": 9.0333, "lng": 76.6167, "area_km2": 3.75, "type": "Freshwater"},
    {"name": "Ashtamudi Lake", "state": "Kerala", "lat": 8.9500, "lng": 76.6000, "area_km2": 61.4, "type": "Brackish"},
    {"name": "Deepor Beel", "state": "Assam", "lat": 26.1250, "lng": 91.6500, "area_km2": 40.0, "type": "Freshwater"},
    {"name": "Chandubi Lake", "state": "Assam", "lat": 25.9833, "lng": 91.4667, "area_km2": 2.5, "type": "Freshwater"},
    {"name": "Umiam Lake", "state": "Meghalaya", "lat": 25.6608, "lng": 91.8877, "area_km2": 220.0, "type": "Artificial"},
    {"name": "Tsomgo Lake", "state": "Sikkim", "lat": 27.3745, "lng": 88.7620, "area_km2": 0.2, "type": "Glacial"},
    {"name": "Gurudongmar Lake", "state": "Sikkim", "lat": 28.0270, "lng": 88.7095, "area_km2": 1.18, "type": "Glacial"},
    {"name": "Renuka Lake", "state": "Himachal Pradesh", "lat": 30.6119, "lng": 77.4548, "area_km2": 0.2, "type": "Freshwater"},
    {"name": "Chandra Taal", "state": "Himachal Pradesh", "lat": 32.4791, "lng": 77.6167, "area_km2": 0.49, "type": "Glacial"},
    {"name": "Suraj Taal", "state": "Himachal Pradesh", "lat": 32.7500, "lng": 77.4667, "area_km2": 0.11, "type": "Glacial"},
    {"name": "Bhopal Upper Lake (Bhojtal)", "state": "Madhya Pradesh", "lat": 23.2650, "lng": 77.3130, "area_km2": 31.0, "type": "Artificial"},
    {"name": "Bhopal Lower Lake", "state": "Madhya Pradesh", "lat": 23.2500, "lng": 77.4180, "area_km2": 1.29, "type": "Artificial"},
    {"name": "Tawa Reservoir", "state": "Madhya Pradesh", "lat": 22.5570, "lng": 77.9820, "area_km2": 202.0, "type": "Reservoir"},
    {"name": "Salim Ali Lake", "state": "Maharashtra", "lat": 19.9038, "lng": 75.3350, "area_km2": 0.04, "type": "Urban"},
    {"name": "Rankala Lake", "state": "Maharashtra", "lat": 16.6867, "lng": 74.2100, "area_km2": 0.36, "type": "Urban"},
    {"name": "Kankaria Lake", "state": "Gujarat", "lat": 22.9974, "lng": 72.6015, "area_km2": 0.30, "type": "Artificial"},
    {"name": "Nal Sarovar", "state": "Gujarat", "lat": 22.7833, "lng": 72.0500, "area_km2": 120.0, "type": "Wetland"},
    {"name": "Hemkund Lake", "state": "Uttarakhand", "lat": 30.7008, "lng": 79.6118, "area_km2": 0.15, "type": "Glacial"},
    {"name": "Roopkund Lake", "state": "Uttarakhand", "lat": 30.2620, "lng": 79.7317, "area_km2": 0.01, "type": "Glacial"},
    {"name": "Kodaikanal Lake", "state": "Tamil Nadu", "lat": 10.2381, "lng": 77.4892, "area_km2": 0.24, "type": "Artificial"},
    {"name": "Ooty Lake", "state": "Tamil Nadu", "lat": 11.4064, "lng": 76.6853, "area_km2": 0.34, "type": "Artificial"},
    {"name": "Berijam Lake", "state": "Tamil Nadu", "lat": 10.2500, "lng": 77.3830, "area_km2": 0.42, "type": "Reservoir"},
    {"name": "Yercaud Lake", "state": "Tamil Nadu", "lat": 11.7756, "lng": 78.2100, "area_km2": 0.10, "type": "Freshwater"},
    {"name": "Karanji Lake", "state": "Karnataka", "lat": 12.3131, "lng": 76.6644, "area_km2": 0.36, "type": "Urban"},
    {"name": "Kukkarahalli Lake", "state": "Karnataka", "lat": 12.3082, "lng": 76.6280, "area_km2": 0.24, "type": "Urban"},
    {"name": "Agara Lake", "state": "Karnataka", "lat": 12.9151, "lng": 77.6438, "area_km2": 0.40, "type": "Urban"},
    {"name": "Varthur Lake", "state": "Karnataka", "lat": 12.9410, "lng": 77.7480, "area_km2": 2.20, "type": "Urban Freshwater"},
    {"name": "Hebbal Lake", "state": "Karnataka", "lat": 13.0450, "lng": 77.5920, "area_km2": 0.60, "type": "Urban"},
    {"name": "Sanjay Lake", "state": "Delhi", "lat": 28.6210, "lng": 77.2900, "area_km2": 0.13, "type": "Artificial"},
    {"name": "Bhalswa Lake", "state": "Delhi", "lat": 28.7395, "lng": 77.1697, "area_km2": 0.35, "type": "Freshwater"},
    {"name": "Rabindra Sarobar", "state": "West Bengal", "lat": 22.5089, "lng": 88.3486, "area_km2": 0.30, "type": "Urban"},
    {"name": "Santragachi Jheel", "state": "West Bengal", "lat": 22.5820, "lng": 88.2790, "area_km2": 0.06, "type": "Wetland"},
    {"name": "East Kolkata Wetlands", "state": "West Bengal", "lat": 22.5350, "lng": 88.4360, "area_km2": 125.0, "type": "Wetland"},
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
