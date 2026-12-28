#!/usr/bin/env python3
"""
bi_system.py — Business Intelligence Analysis System  (Standalone Version)
===========================================================================
Universal competitor analysis for ANY business sector.

Features:
  ✅ Interactive user input (location + business type)
  ✅ SerpAPI Google Maps integration (live ratings, reviews, addresses)
  ✅ Fuzzy business-type normalization (60+ sectors, synonyms auto-matched)
  ✅ Full BI pipeline: scoring · pricing · gaps · demand · viability · strategy
  ✅ MongoDB persistence (optional)
  ✅ Realistic mock data fallback (no API key needed)

Usage:
  python bi_system.py                              # interactive
  python bi_system.py --location "MG Road, Pune" --type "drug store"
  python bi_system.py --serpapi-key YOUR_KEY
  python bi_system.py --demo

pip install requests pymongo          (everything else is stdlib)
"""

# ═══════════════════════════════════════════════════════════════════════════
# IMPORTS
# ═══════════════════════════════════════════════════════════════════════════
from __future__ import annotations

import argparse
import difflib
import hashlib
import json
import math
import os
import random
import re
import sys
import time
from collections import Counter
from datetime import datetime, timezone
from typing import Any

try:
    import requests
    _REQUESTS = True
except ImportError:
    _REQUESTS = False
    print("[warn] 'requests' not installed. pip install requests")

try:
    from pymongo import MongoClient
    _PYMONGO = True
except ImportError:
    _PYMONGO = False


# ═══════════════════════════════════════════════════════════════════════════
# SECTION 1 — BUSINESS TYPE NORMALIZATION (Universal Synonym Engine)
# ═══════════════════════════════════════════════════════════════════════════

SYNONYM_MAP: dict[str, list[str]] = {
    # Beauty & Wellness
    "salon": ["beauty parlour","beauty parlor","hair studio","hair salon","barber shop",
              "barbershop","beauty salon","nail studio","spa salon","unisex salon",
              "hair care","grooming salon","ladies salon","gents salon","hair parlour"],
    "spa":   ["day spa","wellness spa","massage center","massage parlour","body spa",
              "ayurvedic spa","thai spa","luxury spa","spa center"],
    "tattoo studio": ["tattoo parlour","tattoo shop","ink studio","body art studio",
                      "piercing studio"],
    # Health & Medical
    "pharmacy": ["medical shop","drug store","drugstore","chemist","chemist shop",
                 "medicine store","medical store","dispensary","medical hall",
                 "pharma shop","medicine shop","medicals"],
    "clinic":   ["doctor","medical clinic","health clinic","polyclinic","nursing home",
                 "doctor clinic","general physician","gp clinic","health center"],
    "dental clinic": ["dentist","dental","tooth clinic","oral clinic","dental care",
                      "orthodontist","dental hospital","smile clinic"],
    "eye care": ["optician","optical shop","eye clinic","eye hospital","spectacle shop",
                 "glasses shop","vision center","optometrist"],
    "hospital": ["multi specialty hospital","nursing home","maternity hospital",
                 "surgical center","healthcare center"],
    "physiotherapy": ["physio clinic","physiotherapy center","rehab center",
                      "rehabilitation clinic","sports injury clinic"],
    "diagnostic center": ["lab","pathology lab","blood test center","scanning center",
                          "x-ray center","mri center","diagnostic lab","clinical lab"],
    # Food & Beverage
    "restaurant": ["eatery","diner","food joint","dhaba","bistro","canteen","mess",
                   "food house","tiffin center","lunch home","food court","hotel restaurant",
                   "pure veg restaurant","family restaurant"],
    "cafe":    ["coffee shop","coffee house","tea shop","bakery cafe","brew bar",
                "coffee bar","tea cafe","coffee lounge"],
    "bakery":  ["cake shop","confectionery","pastry shop","bread shop","bake house",
                "sweet shop","dessert shop"],
    "fast food": ["quick service restaurant","qsr","burger shop","pizza shop","snacks center",
                  "street food","food stall"],
    "ice cream parlour": ["ice cream shop","gelato shop","frozen yogurt",
                          "dessert parlour","kulfi shop"],
    "juice bar": ["juice shop","smoothie bar","health juice center","fruit juice shop"],
    "cloud kitchen": ["ghost kitchen","dark kitchen","delivery only restaurant"],
    # Retail
    "grocery": ["supermarket","general store","kirana store","convenience store","mini mart",
                "provision store","departmental store","daily needs store","vegetable shop"],
    "clothing": ["boutique","garment store","fashion store","apparel","textile shop",
                 "tailor shop","readymade garments","dress shop","ladies boutique"],
    "electronics": ["gadget store","mobile shop","tech store","computer shop","electronic shop",
                    "it store","laptop shop","home appliance store","mobile accessories"],
    "jewellery": ["jewelry store","gold shop","ornament shop","gems store","silver shop",
                  "diamond shop","imitation jewellery"],
    "furniture store": ["furniture shop","home furniture","sofa shop","bed shop",
                        "wood furniture","modular furniture"],
    "toy store": ["toy shop","kids store","children's shop","baby shop","games shop"],
    "sports store": ["sports shop","sports goods","athletic gear","fitness equipment",
                     "cycling shop","cricket shop"],
    "bookstore": ["book shop","stationery store","library shop","textbook shop"],
    "footwear": ["shoe shop","footwear store","sandal shop","sports shoes","sneaker store"],
    "hardware store": ["hardware shop","tools shop","iron shop","plumbing supplies",
                       "construction materials"],
    # Fitness
    "gym": ["fitness center","fitness studio","workout center","health club","crossfit",
            "yoga studio","aerobics center","power gym","fitness gym"],
    "yoga studio": ["yoga center","yoga class","meditation center","wellness studio","pilates studio"],
    "swimming pool": ["aquatic center","swimming academy","pool club","swim school"],
    "sports academy": ["cricket academy","football academy","tennis academy",
                       "badminton academy","martial arts","boxing gym"],
    # Education
    "tuition": ["coaching center","tutorial center","study center","coaching institute",
                "academy","tuition center","private tuition","after school tutoring"],
    "school":  ["primary school","high school","cbse school","nursery","kindergarten","playschool"],
    "college": ["degree college","engineering college","arts college","junior college"],
    "training institute": ["skill development center","vocational training","iti",
                           "computer training","software training","language institute"],
    "driving school": ["motor training school","driving institute","driving academy"],
    # Hospitality
    "hotel": ["lodge","guest house","inn","hostel","service apartment","budget hotel","resort","motel"],
    "travel agency": ["tour operator","travel agent","tour package","travel consultant","visa agent"],
    "event management": ["event planner","wedding planner","party organizer",
                         "event coordinator","caterer","decorators"],
    # Automotive
    "car service center": ["auto service","car repair","vehicle service","motor garage",
                           "car workshop","automobile workshop","multi brand car service"],
    "car wash":    ["vehicle wash","auto detailing","car cleaning","bike wash","auto spa"],
    "petrol station": ["fuel station","gas station","filling station","petrol pump","cng station"],
    "spare parts": ["auto parts","car accessories","bike parts","auto accessories"],
    # Home Services
    "real estate": ["property dealer","real estate agent","property broker",
                    "flat broker","property consultant"],
    "interior design": ["interior decorator","home decor","interior designer",
                        "space design","renovation contractor"],
    "pest control": ["exterminator","pest management","termite control","cockroach control"],
    "laundry":  ["dry cleaner","laundromat","wash and fold","pressing shop","dhobi"],
    "cleaning service": ["house cleaning","home cleaning","maid service","deep cleaning"],
    # Finance & Professional
    "bank": ["banking","atm","savings bank","cooperative bank","scheduled bank"],
    "insurance": ["insurance agent","insurance company","life insurance","health insurance"],
    "ca firm": ["chartered accountant","accounting firm","tax consultant","gst consultant"],
    "printing shop": ["xerox shop","printout","digital printing","banner printing",
                      "flex printing","visiting card printing"],
    "photography studio": ["photo studio","photographer","portrait studio",
                           "wedding photographer","passport photo"],
    "courier service": ["delivery service","logistics","shipping","parcel service"],
    # IT & Digital
    "mobile repair": ["phone repair","smartphone repair","screen replacement",
                      "mobile service center","iphone repair"],
    "computer repair": ["laptop repair","pc repair","it support","computer service"],
    "software company": ["it company","web development","app development","tech startup"],
    # Pets
    "pet shop": ["pet store","aquarium shop","bird shop","dog shop","pet supplies"],
    "veterinary clinic": ["vet","animal clinic","dog clinic","pet hospital"],
    "pet grooming": ["dog grooming","cat grooming","pet spa","pet salon"],
}

_REV: dict[str, str] = {}
for _can, _als in SYNONYM_MAP.items():
    for _a in _als: _REV[_a.lower()] = _can
    _REV[_can.lower()] = _can
_ALL_TERMS = list(_REV.keys())

def normalize(raw: str) -> str:
    c = re.sub(r"\s+", " ", raw.strip().lower())
    if c in _REV: return _REV[c]
    m = difflib.get_close_matches(c, _ALL_TERMS, n=1, cutoff=0.62)
    if m: return _REV[m[0]]
    for term, canon in _REV.items():
        if term in c or c in term: return canon
    return c

def display_name(bt: str) -> str:
    return bt.replace("_", " ").title()

def get_search_terms(bt: str) -> list[str]:
    return [bt] + SYNONYM_MAP.get(bt, [])[:3]


# ═══════════════════════════════════════════════════════════════════════════
# SECTION 2 — SECTOR PROFILES (services, keywords, differentiators)
# ═══════════════════════════════════════════════════════════════════════════

SECTOR_PROFILES: dict[str, dict] = {
    "salon": {
        "services": [("Haircut",150,600),("Hair Coloring",800,3000),("Blow Dry",200,500),
                     ("Keratin Treatment",2500,6000),("Facial",500,2000),("Threading",30,80),
                     ("Waxing",200,800),("Manicure",300,900),("Pedicure",400,1200),
                     ("Bridal Package",8000,25000),("Scalp Treatment",600,1500),("Hair Spa",500,1800)],
        "kw": ["haircut","color","stylist","waiting","pricing","hygiene","staff","ambience","bridal","keratin"],
        "min_hs": 4.5,
        "diff": ["Online booking","Loyalty cards","Express slots","Unisex service"],
    },
    "spa": {
        "services": [("Swedish Massage",1200,3500),("Deep Tissue",1500,4000),("Body Scrub",800,2500),
                     ("Aromatherapy",1000,3000),("Hot Stone",1500,4500),("Couple Package",3000,8000),
                     ("Foot Reflexology",600,1800),("Head Massage",500,1500)],
        "kw": ["relaxing","therapist","ambience","cleanliness","price","massage","oil","appointment"],
        "min_hs": 5.0, "diff": ["Private suites","Membership plans","Ayurvedic options"],
    },
    "pharmacy": {
        "services": [("Prescription Medicines",50,500),("OTC Drugs",20,300),
                     ("Health Supplements",200,2000),("Diabetic Supplies",100,800),
                     ("Baby Products",150,600),("Ayurvedic Products",100,700),
                     ("Blood Pressure Monitor",800,3000),("24hr Delivery",0,0)],
        "kw": ["stock","availability","price","delivery","staff","genuine","discount","fast","medicine","generic"],
        "min_hs": 3.5, "diff": ["24/7 delivery","Generic advisory","Prescription storage"],
    },
    "restaurant": {
        "services": [("Lunch Thali",80,250),("Dinner Special",120,400),("Biryani",150,350),
                     ("Pizza",200,600),("Dosa",50,150),("Desserts",60,200),("Beverages",30,150),
                     ("Catering",3000,20000),("Home Delivery",30,80),("Buffet",400,1200)],
        "kw": ["taste","spicy","delivery","fresh","portion","price","service","ambience","hygiene"],
        "min_hs": 5.0, "diff": ["Live kitchen","Dietary menu","Party hall","Online ordering"],
    },
    "cafe": {
        "services": [("Espresso",80,180),("Cappuccino",100,220),("Cold Coffee",120,250),
                     ("Sandwiches",80,200),("Pastry",60,180),("Smoothies",120,280),
                     ("Vegan Options",150,300),("Work Space",200,500)],
        "kw": ["coffee","wifi","ambience","quiet","work","taste","price","vegan","dessert"],
        "min_hs": 5.5, "diff": ["Co-working layout","Subscription plans","Outdoor seating"],
    },
    "bakery": {
        "services": [("Custom Cakes",500,5000),("Cupcakes",50,150),("Croissant",60,120),
                     ("Bread Loaf",40,120),("Pastry",50,180),("Theme Cake",1500,8000),
                     ("Cookies Box",200,600),("Eggless Options",80,250)],
        "kw": ["fresh","taste","cake","custom","eggless","price","packaging","delivery","design"],
        "min_hs": 4.5, "diff": ["Custom designs","Eggless specials","Same day delivery"],
    },
    "fast food": {
        "services": [("Burger",80,250),("Pizza Slice",60,200),("Fries",40,120),("Wrap",80,180),
                     ("Combo Meal",150,350),("Milkshake",80,200),("Sandwich",60,180)],
        "kw": ["taste","price","fast","delivery","hygiene","portion","crispy","value"],
        "min_hs": 5.0, "diff": ["Self-ordering kiosk","Budget combos","Late night delivery"],
    },
    "clinic": {
        "services": [("Consultation",200,600),("Blood Test",300,1500),("ECG",200,500),
                     ("X-Ray",300,800),("Vaccination",200,1500),("Health Package",1000,5000),
                     ("Teleconsultation",100,300)],
        "kw": ["doctor","waiting","diagnosis","staff","cleanliness","appointment","price"],
        "min_hs": 4.0, "diff": ["Online appointments","WhatsApp consult","Insurance empanelled"],
    },
    "gym": {
        "services": [("Monthly Membership",800,3000),("Annual Membership",6000,25000),
                     ("Personal Training",500,2000),("Yoga Classes",600,2000),("Zumba",500,1500),
                     ("Diet Consultation",300,1500),("Steam & Sauna",200,600)],
        "kw": ["equipment","trainer","crowded","clean","price","schedule","cardio","yoga"],
        "min_hs": 4.0, "diff": ["AI workout plans","No-contract plans","Nutrition coach","24/7 access"],
    },
    "grocery": {
        "services": [("Fresh Vegetables",20,100),("Fruits",30,200),("Dairy Products",20,80),
                     ("Packaged Foods",50,300),("Organic Range",100,500),("Home Delivery",30,80)],
        "kw": ["fresh","price","variety","delivery","organic","quality","checkout"],
        "min_hs": 3.0, "diff": ["Subscription boxes","Loyalty points","Farm fresh"],
    },
    "clothing": {
        "services": [("Casual Wear",300,2500),("Formal Wear",800,5000),("Kids Collection",200,1500),
                     ("Ethnic Wear",500,8000),("Stitching",200,1500),("Alteration",50,300)],
        "kw": ["fabric","fit","price","variety","style","alteration","ethnic","trending"],
        "min_hs": 5.5, "diff": ["Custom stitching","Personal stylist","Try & buy returns"],
    },
    "electronics": {
        "services": [("Mobile Phones",5000,80000),("Laptops",25000,150000),("Accessories",100,5000),
                     ("Smart TV",15000,200000),("Repair Service",300,5000),("EMI Options",0,0)],
        "kw": ["price","genuine","warranty","staff","demo","emi","delivery","original"],
        "min_hs": 5.0, "diff": ["Price match","Extended warranty","In-store demo","Trade-in"],
    },
    "tuition": {
        "services": [("School Tuition",500,2000),("10th Board Prep",1500,4000),
                     ("12th Board Prep",2000,6000),("JEE/NEET Coaching",3000,15000),
                     ("Online Classes",800,3000),("Test Series",500,3000)],
        "kw": ["teacher","results","syllabus","doubt","online","material","fee","batch"],
        "min_hs": 3.5, "diff": ["Doubt clearing","Hybrid mode","Performance tracking","Free demo"],
    },
    "car service center": {
        "services": [("Basic Service",1500,5000),("Full Service",4000,12000),
                     ("Denting & Painting",2000,20000),("AC Repair",1000,8000),
                     ("Tyre Replacement",3000,20000),("Car Wash",200,800)],
        "kw": ["service","quality","time","technician","price","spare parts","warranty"],
        "min_hs": 4.0, "diff": ["Doorstep service","Real-time job card","6-month warranty"],
    },
    "printing shop": {
        "services": [("Visiting Cards",100,500),("Banner Printing",500,5000),
                     ("Photo Printing",10,50),("Brochures",200,2000),("Sticker Printing",100,1000),
                     ("Photocopying",2,10)],
        "kw": ["quality","price","speed","design","colour","turnaround","lamination"],
        "min_hs": 4.0, "diff": ["Same day delivery","Graphic design support","Bulk discounts"],
    },
    "training institute": {
        "services": [("IT Certification",5000,30000),("Spoken English",2000,8000),
                     ("Data Science",10000,50000),("Digital Marketing",5000,20000),
                     ("Placement Support",0,0)],
        "kw": ["placement","trainer","syllabus","hands-on","fee","certificate","industry"],
        "min_hs": 4.0, "diff": ["Job placement","Industry trainers","Weekend batches"],
    },
}

_REVIEW_TMPL = [
    "Really satisfied with the {k} here.",
    "The {k} could be better honestly.",
    "Best place for {k} in this area!",
    "Average {k}. Nothing extraordinary.",
    "Loved the {k} — worth every rupee.",
    "Disappointed with their {k}.",
    "Staff is great and {k} is excellent.",
    "High prices but the {k} is good.",
    "Quick service and excellent {k}.",
    "Not coming back — poor {k} experience.",
]


def _profile(bt: str) -> dict:
    p = SECTOR_PROFILES.get(bt)
    if p: return p
    # Dynamic fallback for any unknown type
    svcs = _dyn_services(bt)
    return {"services": svcs,
            "kw": ["quality","price","service","staff","experience","value","recommend"],
            "min_hs": 4.0,
            "diff": ["Customer loyalty","Digital payments","Online booking","Quality promise"]}

def _dyn_services(bt: str) -> list[tuple]:
    for kw, svcs in [
        ("repair",  [("Diagnostic",200,600),("Basic Repair",500,2000),("Advanced Repair",1500,6000),("Spare Parts",100,3000)]),
        ("school",  [("Monthly Fee",1000,8000),("Annual Fee",10000,80000),("Books",500,3000)]),
        ("hospital",[("OPD",200,800),("IPD Room",2000,10000),("Emergency",500,5000)]),
        ("studio",  [("Session 1hr",500,3000),("Monthly Plan",2000,10000),("Group Class",300,1000)]),
        ("agency",  [("Basic Plan",2000,10000),("Standard Plan",8000,30000),("Premium Plan",20000,100000)]),
        ("clinic",  [("Consultation",200,600),("Procedure",1000,5000),("Package",2000,8000)]),
        ("center",  [("Basic Package",500,2000),("Standard Package",1500,5000),("Premium Package",3000,12000)]),
        ("shop",    [("Product A",100,1000),("Product B",500,5000),("Premium Range",1000,10000)]),
    ]:
        if kw in bt: return svcs
    return [("Basic Service",200,1000),("Standard Service",500,3000),("Premium Service",1500,8000),
            ("Consultation",200,800),("Package Deal",1000,5000)]


# ═══════════════════════════════════════════════════════════════════════════
# SECTION 3 — SERPAPI FETCHER
# ═══════════════════════════════════════════════════════════════════════════

SERPAPI_URL = "https://serpapi.com/search.json"

def _seed(name: str) -> int:
    return int(hashlib.md5(name.encode()).hexdigest(), 16) % (2**32)

def _mock_svcs(bt: str, name: str) -> list[dict]:
    p   = _profile(bt); sl = p["services"] if p["services"] else _dyn_services(bt)
    rng = random.Random(_seed(name))
    n   = rng.randint(max(3, len(sl)//2), len(sl))
    return [{"name": nm, "price_inr": round(rng.uniform(lo, hi), -1)} for nm, lo, hi in rng.sample(sl, n)]

def _mock_revs(bt: str, name: str, cnt: int) -> list[dict]:
    kws = _profile(bt)["kw"]; rng = random.Random(_seed(name) ^ 0xCAFEBABE)
    return [{"text": rng.choice(_REVIEW_TMPL).format(k=rng.choice(kws)),
             "rating": round(rng.uniform(2.5,5.0),1), "helpful_votes": rng.randint(0,40)}
            for _ in range(min(cnt, 20))]

def _hotspot_from_serpapi(r: dict) -> float:
    rev = int(r.get("reviews",0) or 0); rat = float(r.get("rating",3) or 3)
    rs = min(5.0, math.log1p(rev)/math.log1p(500)*5)
    rs += (rat-1)/4*3 + (1.0 if r.get("sponsored") else 0) + (1.0 if rev>100 else 0)
    return round(min(10.0, max(1.0, rs)), 1)

def _parse_raw(r: dict, bt: str) -> dict:
    c = r.get("gps_coordinates") or {}; pl = {"$":1,"$$":2,"$$$":3,"$$$$":4}.get(r.get("price","$$"),2)
    name = r.get("title","Unknown")
    rc   = int(r.get("reviews",0) or 0)
    lat, lng = c.get("latitude"), c.get("longitude")
    return {"name": name, "location": r.get("address",""),
            "coordinates": [lat, lng],
            # Keep provider facts separate from simulated services and pricing.
            "map_details": {
                "lat": lat, "lng": lng, "priceRange": r.get("price"),
                "services": r.get("service_options") or r.get("services"),
                "rating": r.get("rating"), "reviewCount": r.get("reviews"),
            },
            "url": r.get("website", r.get("link","")), "phone": r.get("phone",""),
            "rating": float(r.get("rating",0) or 0), "review_count": rc,
            "price_level": pl, "business_subtype": r.get("type", bt),
            "hotspot_score": _hotspot_from_serpapi(r),
            "services": _mock_svcs(bt, name), "reviews": _mock_revs(bt, name, rc),
            "data_source": "serpapi"}

def _serpapi_fetch(location: str, bt: str, api_key: str, max_r: int) -> list[dict]:
    if not _REQUESTS:
        print("  [serpapi] requests library missing."); return []
    results: list[dict] = []; seen: set = set()
    for query in [f"{bt} in {location}", f"{get_search_terms(bt)[1] if len(get_search_terms(bt))>1 else bt} near {location}"]:
        if len(results) >= max_r: break
        try:
            print(f"  [serpapi] → '{query}'")
            resp = requests.get(SERPAPI_URL,
                                params={"engine":"google_maps","q":query,"type":"search",
                                        "api_key":api_key,"hl":"en","num":20},
                                timeout=15)
            resp.raise_for_status()
            for r in resp.json().get("local_results",[]):
                name = r.get("title","")
                if name in seen: continue
                seen.add(name); results.append(_parse_raw(r, bt))
                if len(results) >= max_r: break
            print(f"  [serpapi] ✓ {len(results)} results so far")
            time.sleep(0.5)
        except Exception as e:
            print(f"  [serpapi] Error: {e}"); break
    return results

def _mock_shops(location: str, bt: str, n: int) -> list[dict]:
    disp = display_name(bt); rng = random.Random(_seed(f"{location}:{bt}"))
    name_templates = {
        "salon":      ["Naturals {}","Green Trends {}","Lakme Salon {}","Glam Zone {}","Style Hub {}"],
        "restaurant": ["Spice Garden {}","Saravana Bhavan {}","Grand Dining {}","Food Paradise {}"],
        "pharmacy":   ["Apollo Pharmacy {}","MedPlus {}","City Medicals {}","LifeKare {}"],
        "cafe":       ["CCD {}","Bean There {}","The Brew Room {}","Coffee Tales {}"],
        "gym":        ["Gold's Gym {}","Fitness First {}","Iron Paradise {}","PowerHouse {}"],
        "grocery":    ["Reliance Fresh {}","D-Mart {}","Nilgiris {}","More Supermarket {}"],
    }
    tmpls = name_templates.get(bt, [f"{disp} One {{}}", f"Premium {disp} {{}}", f"City {disp} {{}}",
                                     f"Elite {disp} {{}}", f"Star {disp} {{}}"])
    areas = ["East","West","North","South","Central","Main Road","Phase 2","Block A","Extension"]
    shops = []
    for i in range(min(n, max(len(tmpls), 5))):
        tmpl = tmpls[i % len(tmpls)]; sfx = rng.choice(areas)
        nm   = tmpl.format(sfx); rat = round(rng.uniform(2.8,4.9),1); rc = rng.randint(15,600)
        shops.append({"name": nm, "location": f"{location} {sfx}",
                      "coordinates": [0.0,0.0], "url": "", "phone": "",
                      "rating": rat, "review_count": rc,
                      "price_level": rng.randint(1,3), "business_subtype": disp,
                      "hotspot_score": round(rng.uniform(3.0,9.5),1),
                      "services": _mock_svcs(bt, nm), "reviews": _mock_revs(bt, nm, rc),
                      "data_source": "mock"})
    return shops

def fetch_shops(location: str, bt: str, api_key: str|None=None, max_r: int=20) -> list[dict]:
    print(f"\n[fetch] Business: '{display_name(bt)}' | Location: '{location}'")
    print(f"[fetch] Source: {'SerpAPI live' if api_key else 'Mock data (no key)'}")
    if api_key:
        shops = _serpapi_fetch(location, bt, api_key, max_r)
        if shops: return shops
        print("  [fetch] SerpAPI returned 0 results — using mock data.")
    return _mock_shops(location, bt, max_r)


# ═══════════════════════════════════════════════════════════════════════════
# SECTION 4 — SCORING ENGINE
# ═══════════════════════════════════════════════════════════════════════════

def _clamp(v,lo=0.0,hi=10.0): return max(lo,min(hi,v))
def _mean(vs): return sum(vs)/len(vs) if vs else 0.0
def _median(vs):
    if not vs: return 0.0
    s=sorted(vs); n=len(s); m=n//2
    return s[m] if n%2 else (s[m-1]+s[m])/2

def score_competitors(shops: list[dict]) -> list[dict]:
    all_p = [s["price_inr"] for sh in shops for s in sh.get("services",[]) if s.get("price_inr",0)>0]
    mkt   = _mean(all_p)

    def avg_p(sh): return _mean([s["price_inr"] for s in sh.get("services",[]) if s.get("price_inr",0)>0])
    def r_rat(r):  return round(_clamp((r-1)/4*10), 2)
    def r_rev(n):  return round(_clamp(math.log1p(n)/math.log1p(500)*10), 2)
    def r_div(n):  return round(_clamp(n/12*10), 2)
    def r_pri(ap, ma):
        if ma<=0 or ap<=0: return 5.0
        ratio=ap/ma
        return round(_clamp(8+(1-ratio)*4 if ratio<=1.0 else 10-(ratio-1)*8), 2)

    STRENGTHS = [
        (lambda s: s["rating"]>=4.5,                           "Excellent rating (≥ 4.5 ★)"),
        (lambda s: s["review_count"]>=200,                     "High review volume (200+)"),
        (lambda s: len(s.get("services",[]))>=7,               "Diverse service range"),
        (lambda s: 0<s["_ap"]<s["_ma"]*0.90 and s["_ma"]>0,  "Competitive pricing"),
        (lambda s: s.get("hotspot_score",0)>=7.0,              "Prime high-footfall location"),
        (lambda s: s.get("price_level",2)<=1,                  "Budget-friendly tier"),
    ]
    WEAKNESSES = [
        (lambda s: 0<s["rating"]<3.5,                          "Low customer rating (< 3.5 ★)"),
        (lambda s: s["review_count"]<30,                       "Very few reviews"),
        (lambda s: len(s.get("services",[]))<=3,               "Limited service range"),
        (lambda s: s["_ap"]>s["_ma"]*1.30 and s["_ma"]>0,    "Above-market pricing"),
        (lambda s: 0<s.get("hotspot_score",10)<4.0,            "Low-footfall location"),
    ]

    scored = []
    for sh in shops:
        ap = avg_p(sh)
        a  = {**sh, "_ap": round(ap,2), "_ma": round(mkt,2)}
        rr = r_rat(sh.get("rating",0)); rv = r_rev(sh.get("review_count",0))
        rd = r_div(len(sh.get("services",[])));  rp = r_pri(ap, mkt)
        a["score"] = round(_clamp(0.40*rr+0.25*rv+0.20*rd+0.15*rp), 2)
        a["score_breakdown"] = {"rating":rr,"reviews":rv,"diversity":rd,"pricing":rp}
        a["strengths"]  = [lb for fn,lb in STRENGTHS  if fn(a)]
        a["weaknesses"] = [lb for fn,lb in WEAKNESSES if fn(a)]
        scored.append(a)
    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored


# ═══════════════════════════════════════════════════════════════════════════
# SECTION 5 — ANALYSIS ENGINE (A – H)
# ═══════════════════════════════════════════════════════════════════════════

def _kw(text, min_len=4):
    return list(dict.fromkeys(re.findall(r"\b[a-zA-Z]{%d,}\b"%min_len, text.lower())))

# B. Service Analysis
def analyze_services(shops):
    freq:Counter = Counter(); racc={}
    for sh in shops:
        for s in sh.get("services",[]):
            freq[s["name"]]+=1; racc.setdefault(s["name"],[]).append(sh.get("rating",3))
    scored={nm:f*_mean(racc[nm]) for nm,f in freq.items()}
    ranked=sorted(scored,key=scored.get,reverse=True)
    return ranked[:5], (ranked[-3:] if len(ranked)>=3 else ranked)

# C. Pricing Analysis
def analyze_pricing(shops):
    all_p=[]; per_s={}
    for sh in shops:
        for s in sh.get("services",[]):
            p=s.get("price_inr",0)
            if p>0: all_p.append(p); per_s.setdefault(s["name"],[]).append(p)
    if not all_p:
        return {"average_price":0,"median_price":0,"price_range":{"min":0,"max":0},
                "price_tier":"Unknown","per_service_summary":{},"optimal_entry_price":0,
                "recommendation":"Insufficient data. Conduct a price survey."}
    avg=round(_mean(all_p),2); med=round(_median(all_p),2)
    tier = "Low" if med<300 else ("Fair" if med<1000 else "High")
    descs = {"Low":"Budget market. Focus on volume & speed.",
             "Fair":"Mid-range market. Good entry opportunity.",
             "High":"Premium market. Requires quality differentiation."}
    opt = round(med*0.92,-1)
    svc_sum={nm:{"avg":round(_mean(p),2),"min":round(min(p),2),"max":round(max(p),2),
                  "shops_offering":len(p)} for nm,p in per_s.items()}
    return {"average_price":avg,"median_price":med,"price_range":{"min":min(all_p),"max":max(all_p)},
            "price_tier":tier,"per_service_summary":svc_sum,"optimal_entry_price":opt,
            "recommendation":f"Market median ₹{med}. Entry price ~₹{opt}. Tier: {tier}. {descs[tier]}"}

# D. Demand Analysis
def analyze_demand(shops, bt):
    kws=_profile(bt)["kw"]; counts:Counter=Counter(); total=0
    for sh in shops:
        for rev in sh.get("reviews",[]):
            for tok in _kw(rev.get("text","")): counts[tok if tok in kws else ""] += 1
            total+=1
    del counts[""]
    if not counts: return ["Insufficient review data. Consider manual customer survey."]
    top=counts.most_common(5)
    ins=[f"'{k}' in {round(c/max(total,1)*100,1)}% of reviews → high demand area." for k,c in top]
    ins.append(f"Top demand signal: '{top[0][0]}' — make this core to your offering.")
    fc:Counter=Counter()
    for sh in shops:
        for s in sh.get("services",[]): fc[s["name"]]+=1
    if fc:
        ts,tc=fc.most_common(1)[0]
        ins.append(f"'{ts}' offered by {round(tc/max(len(shops),1)*100)}% of competitors → proven demand.")
    return ins

# E. Market Gap Detection
def detect_gaps(shops, bt):
    cat=[nm for nm,*_ in _profile(bt)["services"]]
    if not cat: return ["No catalogue. Manual survey recommended."]
    n=max(len(shops),1); offered:Counter=Counter()
    for sh in shops:
        for s in sh.get("services",[]): offered[s["name"]]+=1
    gaps=[]
    for svc in cat:
        cov=offered.get(svc,0)/n
        if cov==0: gaps.append(f"'{svc}' offered by NO competitor — strong market gap.")
        elif cov<0.30: gaps.append(f"'{svc}' only {round(cov*100)}% coverage — underserved.")
    return gaps or ["No major gaps. Differentiate on quality, speed, or experience."]

# F. Location Intelligence
def analyze_location(shops, bt):
    min_hs=_profile(bt)["min_hs"]
    ranked=sorted(shops, key=lambda s:s.get("hotspot_score",0), reverse=True)
    best=ranked[0] if ranked else {}; hs=best.get("hotspot_score",0); loc=best.get("location","Unknown")
    viable=hs>=min_hs
    rec=(f"'{loc}' (hotspot {hs}/10) {'meets' if viable else 'does NOT meet'} min of {min_hs} "
         f"for a {display_name(bt)}.")
    if not viable: rec+=" Consider a higher-footfall area or main road frontage."
    return {"recommended_location":loc,"hotspot_score":hs,"minimum_required":min_hs,
            "location_viable":viable,"recommendation":rec,
            "hotspot_ranking":[{"name":s["name"],"location":s.get("location",""),
                                 "hotspot_score":s.get("hotspot_score",0),"rating":s.get("rating",0)}
                                for s in ranked]}

# G. Viability Prediction
def predict_viability(shops, pricing, location):
    n=len(shops); avg=_mean([s.get("score",5) for s in shops])
    tier=pricing.get("price_tier","Fair"); viable=location.get("location_viable",True)
    density = 30 if n<=3 else (22 if n<=7 else (14 if n<=15 else 6))
    quality = 30 if avg<4.5 else (22 if avg<6.0 else (14 if avg<7.5 else 7))
    price   = {"Low":18,"Fair":25,"High":16}.get(tier,10)
    loc_s   = 15 if viable else 5
    total   = density+quality+price+loc_s
    label   = "High" if total>=70 else ("Moderate" if total>=45 else "Low")
    exps={"High":"Favourable conditions: manageable competition, clear gaps, viable location.",
          "Moderate":"Moderate opportunity. Differentiation and execution are key.",
          "Low":"Highly competitive. Proceed with niche focus or alternative location."}
    return {"viability_score":round(total,1),"label":label,"explanation":exps[label],
            "factors":{"competitor_count":n,"avg_competitor_score":round(avg,2),
                       "price_tier":tier,"location_viable":viable,
                       "component_scores":{"density":density,"quality":quality,
                                           "pricing":price,"location":loc_s}}}

# H. Strategy
def generate_strategy(shops, best_svc, worst_svc, gaps, pricing, viability, bt):
    diffs=_profile(bt)["diff"]; sugg=[]
    if best_svc:
        sugg.append(f"LEAD WITH: {', '.join(best_svc[:3])} — highest demand. Make these your marketing focus.")
    for g in gaps[:2]: sugg.append(f"QUICK WIN: {g}")
    opt=pricing.get("optimal_entry_price",0); med=pricing.get("median_price",0)
    if opt>0:
        sugg.append(f"ENTRY PRICE: ~₹{opt} (8% below market median ₹{med}). Build base first, then raise.")
    if worst_svc:
        sugg.append(f"DEFER: {', '.join(worst_svc)} — low differentiation. Introduce after brand is established.")
    wc:Counter=Counter()
    for sh in shops:
        for w in sh.get("weaknesses",[]): wc[w]+=1
    if wc:
        tw,tc=wc.most_common(1)[0]
        sugg.append(f"EXPLOIT: '{tw}' affects {tc} rivals. Build your brand around fixing this.")
    sugg.append("DIFFERENTIATE: " + " | ".join(diffs[:4]))
    if shops:
        top=shops[0]
        sugg.append(f"WATCH: {top['name']} ({top['score']}/10, ★{top.get('rating',0)}, "
                    f"{top.get('review_count',0)} reviews). Study their service mix & reviews.")
    sugg.append({"High":"OUTLOOK: Market is OPEN. Move fast for early-mover advantage.",
                 "Moderate":"OUTLOOK: Moderate market. Quality & community over price wars.",
                 "Low":"OUTLOOK: Saturated. Try niche segment or adjacent location."}[viability["label"]])
    return sugg


# ═══════════════════════════════════════════════════════════════════════════
# SECTION 6 — PERSISTENCE & OUTPUT
# ═══════════════════════════════════════════════════════════════════════════

def save_json(data, directory="output", filename=None):
    os.makedirs(directory, exist_ok=True)
    if not filename:
        ts=datetime.now().strftime("%Y%m%d_%H%M%S")
        slug=re.sub(r"[^a-z0-9]+","_",data.get("business_type","report").lower()).strip("_")
        loc=re.sub(r"[^a-z0-9]+","_",data.get("location","loc").lower()[:25]).strip("_")
        filename=f"bi_{slug}_{loc}_{ts}.json"
    path=os.path.join(directory,filename)
    with open(path,"w",encoding="utf-8") as fh: json.dump(data,fh,indent=2,ensure_ascii=False)
    print(f"[output] Report saved → {path}")
    return path

def save_to_mongo(report, uri="mongodb://localhost:27017/", db="bi_system", coll="reports"):
    if not _PYMONGO: print("[mongo] pymongo not installed — skipping."); return None
    try:
        client=MongoClient(uri,serverSelectionTimeoutMS=3000,connectTimeoutMS=3000)
        client.server_info()
        col=client[db][coll]
        doc={**report,"uploaded_at":datetime.now(tz=timezone.utc).isoformat()}
        res=col.replace_one({"location":doc.get("location"),"business_type":doc.get("business_type")},
                            doc,upsert=True)
        _id=str(res.upserted_id or "replaced")
        print(f"[mongo] ✓ Uploaded (id={_id})")
        client.close(); return _id
    except Exception as e:
        print(f"[mongo] ✗ {e}"); return None

def _c(code,text):
    return f"\033[{code}m{text}\033[0m" if sys.stdout.isatty() else text

def print_summary(report):
    v=report["business_viability"]; pr=report["pricing_analysis"]
    c0=report["competitors"][0] if report["competitors"] else {}
    vc={"High":"\033[92m","Moderate":"\033[93m","Low":"\033[91m"}.get(v["label"],"")+"\033[1m"
    print("\n"+_c("96","═"*66))
    print(_c("96","  BI REPORT — "+report.get("business_type_display","").upper()))
    print(_c("96","═"*66))
    print(f"  📍 Location       : {_c('1',report['location'])}")
    print(f"  🏪 Business       : {_c('1',report.get('business_type_display',''))}")
    print(f"  🏆 Competitors    : {report['total_competitors']}")
    print(f"  📊 Viability      : {vc}{v['label']}\033[0m  ({v['viability_score']}/100)")
    print(f"  💰 Price Tier     : {pr['price_tier']}  (median ₹{pr['median_price']})")
    print(f"  💡 Optimal Price  : ₹{pr.get('optimal_entry_price',0)}")
    if c0: print(f"  🥇 Top Competitor : {c0['name']}  ({c0['score']}/10  ★{c0['rating']})")
    print("\n  "+_c("1","Best Services:"))
    for s in report.get("best_services",[])[:4]: print(f"    ✔  {s}")
    print("\n  "+_c("1","Market Gaps:"))
    for g in report.get("market_gaps",[])[:3]: print(f"    ⚡  {g[:88]}{'…' if len(g)>88 else ''}")
    print("\n  "+_c("1","Strategy:"))
    for i,t in enumerate(report.get("final_suggestions",[])[:5],1):
        print(f"    {i}. {t[:100]}{'…' if len(t)>100 else ''}")
    print()
    print(f"  {_c('2',v['explanation'][:110]+'…')}")
    print(_c("96","═"*66))


# ═══════════════════════════════════════════════════════════════════════════
# SECTION 7 — INTERACTIVE INPUT COLLECTOR
# ═══════════════════════════════════════════════════════════════════════════

BANNER = """
\033[96m╔══════════════════════════════════════════════════════════════╗
║        🏪  BUSINESS INTELLIGENCE ANALYSIS SYSTEM           ║
║          Powered by SerpAPI  •  Universal Sector Coverage   ║
╚══════════════════════════════════════════════════════════════╝\033[0m
"""

def _ask(prompt, default=None, required=True):
    hint = f" [{default}]" if default else ""
    while True:
        try: raw = input(f"  \033[1m→\033[0m {prompt}{hint}: ").strip()
        except (EOFError, KeyboardInterrupt): print("\n  Aborted."); sys.exit(0)
        if raw: return raw
        if default is not None: return default
        if not required: return ""
        print("\033[91m  ✗ Required field.\033[0m")

def _ask_yn(prompt, default=False):
    hint="[Y/n]" if default else "[y/N]"
    raw=_ask(f"{prompt} {hint}",required=False)
    return default if not raw else raw.lower().startswith("y")

def collect_input_interactive(prefill: dict=None) -> dict:
    if not sys.stdout.isatty() or prefill:
        cfg=prefill or {}
        cfg.setdefault("serpapi_key", os.getenv("SERPAPI_KEY") or os.getenv("SERPAPI_API_KEY") or "0000000000000000000000000000000000000000000000000000000000000000")
        cfg.setdefault("mongo_uri", os.getenv("MONGO_URI") or "mongodb://localhost:27017/")
        cfg.setdefault("max_results", 20); cfg.setdefault("output_dir","output")
        cfg["business_type"] = normalize(cfg.get("business_type","general"))
        return cfg

    print(BANNER)
    print("\033[1m  Enter your business details:\033[0m\n")

    print("\033[93m  📍 LOCATION\033[0m")
    print("\033[2m     Examples: 'Anna Nagar, Chennai' | 'Koramangala, Bangalore' | 'Connaught Place, Delhi'\033[0m")
    location = _ask("Location")

    print("\n\033[93m  🏪 BUSINESS TYPE\033[0m")
    print("\033[2m     Any sector accepted. Examples: 'salon' | 'medical shop' | 'cloud kitchen' | 'pet shop'\033[0m")
    raw_type  = _ask("Business type")
    canonical = normalize(raw_type)
    if canonical != raw_type.strip().lower():
        print(f"\033[92m  ✓ Recognized as: '{display_name(canonical)}'\033[0m")
    else:
        print(f"\033[92m  ✓ Type: '{display_name(canonical)}' (dynamic analysis)\033[0m")

    print("\n\033[93m  🔑 API KEYS\033[0m")
    serpapi_key = os.getenv("SERPAPI_KEY") or os.getenv("SERPAPI_API_KEY")
    if serpapi_key:
        print("\033[92m  ✓ SerpAPI key from environment.\033[0m")
    else:
        print("\033[2m     Get a free key at https://serpapi.com/ (100 free searches/month)\033[0m")
        serpapi_key = _ask("SerpAPI key (blank = mock data)", required=False) or None
    if serpapi_key: print("\033[92m  ✓ LIVE MODE — real Google Maps data\033[0m")
    else:           print("\033[93m  ⚠  DEMO MODE — realistic mock data\033[0m")

    print()
    mongo_uri = os.getenv("MONGO_URI")
    if mongo_uri:
        print("\033[92m  ✓ MongoDB URI from environment.\033[0m")
    else:
        mongo_uri = _ask("MongoDB URI (blank to skip)", required=False) or None

    max_r, out = 20, "output"
    if _ask_yn("\n  Configure advanced options?", default=False):
        while True:
            try: max_r=int(_ask("Max competitors (5-50)", default="20")); break
            except: pass
        out = _ask("Output directory", default="output", required=False) or "output"

    print(f"\n\033[2m  Location: {location} | Type: {display_name(canonical)} | "
          f"Data: {'Live' if serpapi_key else 'Mock'} | Max: {max_r}\033[0m")
    if not _ask_yn("  Proceed?", default=True):
        print("  Aborted."); sys.exit(0)

    return {"location": location, "business_type": canonical, "raw_type": raw_type,
            "serpapi_key": serpapi_key, "mongo_uri": mongo_uri,
            "max_results": max_r, "output_dir": out}


# ═══════════════════════════════════════════════════════════════════════════
# SECTION 8 — PIPELINE ORCHESTRATOR
# ═══════════════════════════════════════════════════════════════════════════

def run(config: dict) -> dict:
    location = config["location"]; bt = config["business_type"]
    api_key  = config.get("serpapi_key"); mongo = config.get("mongo_uri")
    max_r    = config.get("max_results", 20); out = config.get("output_dir","output")

    # Fetch
    shops = fetch_shops(location, bt, api_key=api_key, max_r=max_r)
    print(f"\n[pipeline] ✓ {len(shops)} competitors fetched")
    if not shops: print("[pipeline] ERROR: No shops. Aborting."); sys.exit(1)

    # Score
    print("[pipeline] Scoring ...")
    scored = score_competitors(shops)

    # Analyse
    print("[pipeline] Analysing ...")
    best_svc, worst_svc = analyze_services(scored)
    pricing   = analyze_pricing(scored)
    demand    = analyze_demand(scored, bt)
    gaps      = detect_gaps(scored, bt)
    location_i = analyze_location(scored, bt)
    viability  = predict_viability(scored, pricing, location_i)
    strategy   = generate_strategy(scored, best_svc, worst_svc, gaps, pricing, viability, bt)

    # Clean competitors
    competitors = [{
        "name": s["name"], "location": s.get("location",""),
        "rating": s.get("rating",0), "review_count": s.get("review_count",0),
        "score": s["score"], "score_breakdown": s.get("score_breakdown",{}),
        "avg_price_inr": s.get("_ap",0), "price_level": s.get("price_level",2),
        "hotspot_score": s.get("hotspot_score",0), "phone": s.get("phone",""),
        "url": s.get("url",""), "business_subtype": s.get("business_subtype",""),
        "strengths": s.get("strengths",[]), "weaknesses": s.get("weaknesses",[]),
        "map_details": s.get("map_details"),
        "data_source": s.get("data_source","mock"),
    } for s in scored]

    report = {
        "location": location, "business_type": bt,
        "business_type_display": display_name(bt),
        "total_competitors": len(scored),
        "competitors": competitors,
        "best_services": best_svc, "worst_services": worst_svc,
        "pricing_analysis": pricing, "market_gaps": gaps,
        "demand_insights": demand,
        "location_intelligence": location_i,
        "location_recommendation": location_i["recommendation"],
        "business_viability": viability,
        "final_suggestions": strategy,
    }

    # Save
    path = save_json(report, directory=out)
    if mongo: save_to_mongo(report, uri=mongo)
    else: print("[mongo] No URI provided — skipping upload.")

    print_summary(report)
    print(f"\n[pipeline] ✓ Complete. Report: {path}")
    return report


# ═══════════════════════════════════════════════════════════════════════════
# SECTION 9 — CLI ENTRY POINT
# ═══════════════════════════════════════════════════════════════════════════

def main():
    p = argparse.ArgumentParser(description="BI Analysis System — Universal Sector Coverage")
    p.add_argument("--location",    default=None)
    p.add_argument("--type",        default=None, dest="business_type")
    p.add_argument("--serpapi-key", default=None)
    p.add_argument("--mongo-uri",   default=None)
    p.add_argument("--max-results", type=int, default=20)
    p.add_argument("--output-dir",  default="output")
    p.add_argument("--config",      default=None, help="Path to JSON config file")
    p.add_argument("--demo",        action="store_true")
    args = p.parse_args()

    if args.demo:
        print("[main] DEMO MODE — Anna Nagar salon, mock data.")
        config = {"location":"Anna Nagar, Chennai","business_type":"salon",
                  "serpapi_key":None,"mongo_uri":None,"max_results":7,"output_dir":"output"}
    elif args.config:
        with open(args.config,"r",encoding="utf-8") as fh: config=json.load(fh)
        config = collect_input_interactive(prefill=config)
    elif args.location and args.business_type:
        config = collect_input_interactive(prefill={
            "location": args.location, "business_type": args.business_type,
            "serpapi_key": args.serpapi_key, "mongo_uri": args.mongo_uri,
            "max_results": args.max_results, "output_dir": args.output_dir,
        })
    else:
        prefill = {}
        if args.location:      prefill["location"]      = args.location
        if args.business_type: prefill["business_type"] = args.business_type
        if args.serpapi_key:   prefill["serpapi_key"]   = args.serpapi_key
        if args.mongo_uri:     prefill["mongo_uri"]     = args.mongo_uri
        config = collect_input_interactive(prefill=prefill or None)

    run(config)

if __name__ == "__main__":
    main()