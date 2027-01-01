"""Fills a TreadBay shop with made-up customers, cars, tires, services and tickets.

    python add_demo_data.py                              the live app
    python add_demo_data.py http://localhost:5173        another copy of the app
    python add_demo_data.py --replace-stock              only inventory and canned services: removes all the old
                                                         ones and puts in the ones from catalog.py

It asks for a login, shows which shop it will fill, and waits for a yes. Everything goes through the
app's own API, so the app's rules apply. Running it again adds only what is missing.
--replace-stock saves the old lists to a file first, and leaves customers, tickets and payments alone.
Phone numbers are 555-01xx, which are reserved for fiction, and emails end in example.com.
"""
import getpass
import http.cookiejar
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

from catalog import CANNED, STOCK

# first, last, phone, street, city, zip, then one or more cars: year, make, model, trim, color, tire size
CUSTOMERS = """
Maya    | Torres    | 313-555-0111 | 1420 Alder Ct      | Detroit          | 48201 | 2021 Honda, CR-V, EX, Blue, 235/65R17
Sam     | Okafor    | 313-555-0112 | 88 Birchline Dr    | Detroit          | 48207 | 2018 Ford, F-150, XLT, Black, 265/70R17 ; 2016 Ford, Fusion, SE, Silver, 235/50R17
Priya   | Nair      | 248-555-0113 | 2305 Fernhollow Rd | Royal Oak        | 48067 | 2020 Toyota, Camry, SE, White, 235/45R18
Leo     | Martin    | 734-555-0114 | 517 Quarry Ln      | Ann Arbor        | 48103 | 2019 Honda, Civic, EX, Red, 215/55R16
Nora    | Haddad    | 313-555-0115 | 6011 Cedarwick Ave | Dearborn         | 48126 | 2020 BMW, 330i, , Gray, 225/45R18 ; 2019 Honda, Odyssey, EX-L, White, 235/60R18
Chris   | Walker    | 734-555-0116 | 940 Millrace St    | Livonia          | 48150 | 2017 Jeep, Grand Cherokee, Laredo, Green, 245/70R17
Dana    | Kim       | 248-555-0117 | 73 Larkmoor Blvd   | Troy             | 48084 | 2019 Subaru, Outback, 2.5i Premium, Silver, 225/65R17
Omar    | Reyes     | 313-555-0118 | 3312 Stonegate Pl  | Detroit          | 48210 | 2020 Chevrolet, Silverado 1500, LT, White, 265/65R18
Grace   | Bennett   | 586-555-0119 | 215 Willowmere Dr  | Warren           | 48089 | 2019 Chevrolet, Equinox, LT, Red, 225/65R17
Hassan  | Saleh     | 313-555-0120 | 7450 Orchard Bend  | Dearborn         | 48124 | 2020 Toyota, RAV4, XLE, Gray, 225/65R17 ; 2018 Toyota, Corolla, LE, Black, 205/55R16
Emily   | Novak     | 734-555-0121 | 1809 Pinecrest Way | Canton           | 48187 | 2018 Ford, Explorer, XLT, Blue, 245/60R18
Marcus  | Greene    | 313-555-0122 | 402 Foundry Row    | Detroit          | 48226 | 2019 Dodge, Charger, SXT, Black, 235/55R18
Linda   | Kowalski  | 586-555-0123 | 56 Hawthorn Cir    | Sterling Heights | 48310 | 2018 Chevrolet, Malibu, LT, Silver, 225/55R17
Andre   | Bishop    | 248-555-0124 | 9120 Copperfield Rd | Southfield      | 48075 | 2018 Chrysler, 300, Touring, White, 215/65R17
Sofia   | Mendez    | 313-555-0125 | 1177 Riverbend Ter | Detroit          | 48209 | 2017 Dodge, Grand Caravan, SXT, Red, 225/65R17
Tyler   | Brooks    | 734-555-0126 | 38 Granger Hill    | Ypsilanti        | 48197 | 2019 Toyota, Tacoma, SR5, Gray, 245/75R16
Fatima  | Aziz      | 313-555-0127 | 5208 Meadowlark St | Dearborn Heights | 48127 | 2020 Hyundai, Elantra, SEL, Blue, 205/55R16
Greg    | Patterson | 586-555-0128 | 670 Tamarack Dr    | Clinton Township | 48035 | 2021 Ram, 1500, Big Horn, Black, 275/65R18 ; 2020 Jeep, Wrangler, Sport, Orange, 245/75R17
Aisha   | Coleman   | 248-555-0129 | 2744 Bridgeton Ave | Pontiac          | 48341 | 2019 Nissan, Rogue, SV, White, 225/65R17
Peter   | Lindgren  | 248-555-0130 | 131 Summerfield Ln | Novi             | 48375 | 2021 Tesla, Model 3, Standard Range Plus, White, 235/45R18
Rosa    | Delgado   | 313-555-0131 | 8816 Vineyard Ct   | Detroit          | 48216 | 2017 Chevrolet, Cruze, LT, Gray, 205/55R16
Kevin   | O'Brien   | 734-555-0132 | 460 Thistledown Rd | Plymouth         | 48170 | 2019 Ford, Edge, SEL, Blue, 245/60R18
Hannah  | Schultz   | 586-555-0133 | 29 Maplecrest Blvd | Roseville        | 48066 | 2019 Mazda, CX-5, Touring, Red, 225/65R17
Jamal   | Foster    | 313-555-0134 | 3951 Harborview St | Detroit          | 48214 | 2019 GMC, Sierra 1500, SLE, Silver, 265/65R18
Wendy   | Chang     | 248-555-0135 | 706 Kestrel Way    | Farmington Hills | 48334 | 2019 Honda, Accord, LX, Black, 225/50R17
Victor  | Popescu   | 586-555-0136 | 1525 Lindenwood Dr | Warren           | 48092 | 2019 Volkswagen, Jetta, SE, White, 205/60R16
Tasha   | Reynolds  | 313-555-0137 | 244 Ashgrove Ave   | Detroit          | 48221 | 2019 Buick, Encore, Preferred, Blue, 215/55R18
Brian   | Hoffman   | 734-555-0138 | 6300 Fieldstone Rd | Westland         | 48185 | 2020 Chevrolet, Traverse, LT, Gray, 255/65R18
Yusuf   | Rahman    | 313-555-0139 | 918 Juniper Sq     | Hamtramck        | 48212 | 2018 Toyota, Camry, LE, Silver, 215/55R17
Claire  | Dubois    | 248-555-0140 | 55 Heronwood Ct    | Birmingham       | 48009 | 2019 Chrysler, Pacifica, Touring L, Gray, 235/65R17 ; 2017 Ford, Escape, SE, White, 235/55R17
"""

TAGS = {"Quote": "#1d4ed8", "Parts ordered": "#c2410c", "Waiting here": "#b91c1c", "Call customer": "#15803d", "Fleet": "#6d28d9"}
MIDDLE = ["Waiting on parts", "In the bay", "Ready for pickup"]
# phone, which car, column, odometer, tags, paid (none, half or full), how, services. "4 Cooper" means four Coopers in the car's size
TICKETS = [
    ("313-555-0111", 0, "Estimate", 41250, ["Quote"], None, None, ["4 Michelin CrossClimate2", *["Mount and balance (1 tire)"] * 4, "Wheel alignment"]),
    ("313-555-0122", 0, "Estimate", 58810, ["Quote"], None, None, ["4 Goodyear", *["Mount and balance (1 tire)"] * 4]),
    ("734-555-0138", 0, "Estimate", 47390, [], None, None, ["Front brake pads", "Tire rotation"]),
    ("248-555-0135", 0, "Estimate", 52940, ["Call customer"], None, None, ["2 Hankook", *["Mount and balance (1 tire)"] * 2]),
    ("313-555-0115", 1, "Waiting on parts", 63120, ["Parts ordered"], "half", "CARD", ["4 Bridgestone Turanza", *["Mount and balance (1 tire)"] * 4]),
    ("586-555-0128", 0, "Waiting on parts", 39870, ["Parts ordered", "Fleet"], "half", "CARD", ["4 Falken", *["Mount and balance (1 tire)"] * 4, "Wheel alignment"]),
    ("734-555-0114", 0, "In the bay", 61480, ["Waiting here"], None, None, ["2 Continental", *["Mount and balance (1 tire)"] * 2, "Tire rotation"]),
    ("313-555-0120", 0, "In the bay", 44205, [], None, None, ["Synthetic oil change (5 qt)", "Rotate and rebalance", "Cabin air filter"]),
    ("313-555-0118", 0, "In the bay", 71660, ["Waiting here"], None, None, ["TPMS sensor replacement", "Flat repair"]),
    ("734-555-0116", 0, "Ready for pickup", 88430, ["Call customer"], "full", "CARD", ["Wheel alignment"]),
    ("248-555-0117", 0, "Ready for pickup", 56075, ["Call customer"], None, None, ["4 Bridgestone Blizzak", "Seasonal changeover (tires off rims)"]),
    ("586-555-0123", 0, "Ready for pickup", 69340, [], None, None, ["Battery replacement"]),
    ("586-555-0119", 0, "Invoice", 38715, [], "full", "CARD", ["4 Cooper", *["Mount and balance (1 tire)"] * 4]),
    ("313-555-0112", 0, "Invoice", 82190, [], "full", "CARD", ["4 Michelin", *["Mount and balance (1 tire)"] * 4, "Wheel alignment"]),
    ("734-555-0126", 0, "Invoice", 54020, [], "full", "CASH", ["Flat repair"]),
    ("313-555-0127", 0, "Invoice", 33580, [], "full", "CASH", ["Synthetic oil change (5 qt)", "Tire rotation"]),
    ("248-555-0129", 0, "Invoice", 49905, [], "full", "CARD", ["2 Cooper", *["Mount and balance (1 tire)"] * 2]),
    ("313-555-0139", 0, "Invoice", 66310, [], "full", "CARD", ["Brake inspection", "Wiper blades (pair)"]),
]


def rows(table):
    return [[cell.strip() for cell in line.split("|")] for line in table.strip().splitlines()]


def cents(amount):
    return Decimal(amount).quantize(Decimal("0.01"), ROUND_HALF_UP)


class Refused(Exception):
    pass


class App:
    def __init__(self, address):
        self.address = address.rstrip("/")
        self.cookies = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cookies))

    def send(self, method, path, body=None, form=False):
        headers = {"User-Agent": "treadbay-demo-data"}
        if method == "POST":
            token = next((c.value for c in self.cookies if c.name == "XSRF-TOKEN"), "")
            headers["X-XSRF-TOKEN"] = urllib.parse.unquote(token)
            if form:
                body = urllib.parse.urlencode(body).encode()
            else:
                headers["Content-Type"] = "application/json"
                body = json.dumps(body, default=float).encode()
        request = urllib.request.Request(self.address + path, data=body, headers=headers, method=method)
        try:
            with self.opener.open(request, timeout=30) as reply:
                text = reply.read().decode()
        except urllib.error.HTTPError as error:
            raise Refused(f"{method} {path}: {error.code} {error.read().decode()[:300]}") from None
        return json.loads(text) if text[:1] in ("{", "[") else None

    def login(self, email, password):
        self.send("GET", "/api/health")  # sets the security token cookie
        self.send("POST", "/api/auth/login", {"email": email, "password": password}, form=True)
        self.send("GET", "/api/health")  # the token changes after logging in
        return self.send("GET", "/api/auth/me")

    def get(self, path):
        return self.send("GET", f"/api/shops/{self.shop}{path}")

    def post(self, path, body=None):
        return self.send("POST", f"/api/shops/{self.shop}{path}", body)


def add_inventory(app):
    have = {item["name"] for item in app.get("/inventory")}
    missing = [name for name in STOCK if name not in have]
    for name in missing:
        app.post("/inventory", {"name": name, **STOCK[name]})
    print(f"Inventory: added {len(missing)} of {len(STOCK)}")
    return {item["name"]: item for item in app.get("/inventory")}


def build_items(items, stock):
    built = []
    for kind, name, quantity, *price in items:
        item = {"kind": kind, "name": name, "qty": quantity}
        if kind == "part":
            item.update(inventoryId=stock[name]["id"], price=stock[name]["price"])
        else:
            item["price"] = price[0]
        built.append(item)
    return built


def add_canned_services(app, stock):
    # saving replaces the whole list, so the services already there are sent back with the new ones
    current = app.get("/services")
    have = {service["name"] for service in current}
    missing = [{"name": name, "items": json.dumps(build_items(items, stock))} for name, items in CANNED.items() if name not in have]
    if missing:
        app.post("/services", {"services": current + missing})
    print(f"Canned services: added {len(missing)} of {len(CANNED)}")


def replace_stock(app, items, services):
    """Leaves the shop with exactly the inventory and canned services in catalog.py."""
    backup = Path.home() / f"treadbay-backup-{datetime.now():%Y-%m-%d-%H%M%S}.json"
    backup.write_text(json.dumps({"inventory": items, "services": services}, indent=1), encoding="utf-8")
    print(f"The old lists are saved in {backup}")

    # an old item that is also in the new list is updated instead, so tickets that use it stay linked to it
    kept = {}
    for item in items:
        if item["name"] in STOCK:
            kept.setdefault(item["name"], item["id"])
    for number, (name, details) in enumerate(STOCK.items(), 1):
        app.post("/inventory", {"id": kept.get(name), "name": name, **details})
        if number % 50 == 0:
            print(f"  {number} of {len(STOCK)} items")
    stock = {item["name"]: item for item in app.get("/inventory")
             if item["id"] in kept.values() or item["id"] not in {old["id"] for old in items}}
    app.post("/services", {"services": [{"name": name, "items": json.dumps(build_items(parts, stock))} for name, parts in CANNED.items()]})

    # last, so stopping halfway never leaves the shop empty
    for item in items:
        if item["id"] not in kept.values():
            app.post(f"/inventory/{item['id']}/delete")
    print(f"Inventory: now {len(app.get('/inventory'))} items. Canned services: now {len(app.get('/services'))}.")


def add_customers(app):
    """Returns the customer id and the cars, with their tire sizes, by phone number."""
    people, added, cars_added = {}, 0, 0
    for number, (first, last, phone, street, city, zip_code, cars) in enumerate(rows(CUSTOMERS), 1):
        found = next((c for c in app.get(f"/customers?q={phone}") if c["phone"] == phone and c["name"] == f"{first} {last}"), None)
        if not found:
            email = f"{first}.{last}@example.com".lower().replace("'", "")
            found = app.post("/customers", {"firstName": first, "lastName": last, "phone": phone, "email": email,
                                            "address": street, "city": city, "state": "MI", "zip": zip_code})
            added += 1
        owned = []
        for letter, car in zip("ABC", cars.split(";")):
            year_make, model, trim, color, size = [part.strip() for part in car.split(",")]
            year, make = year_make.split(" ", 1)
            plate = f"DEMO{number:02}{letter}"
            existing = next((c for c in found["cars"] if c["plate"] == plate), None)
            if not existing:
                existing = app.post(f"/customers/{found['id']}/cars", {"year": int(year), "make": make, "model": model, "trim": trim,
                                                                       "color": color, "plate": plate, "plateState": "MI", "vin": ""})
                cars_added += 1
            owned.append((existing["id"], size))
        people[phone] = (found["id"], owned)
    print(f"Customers: added {added} of {len(people)}, with {cars_added} cars")
    return people


def service_line(text, count, size, stock, profile):
    """A canned service by name, or tires such as "4 Cooper". The price is worked out the way the ticket screen does it."""
    if text in CANNED:
        name, items = text, build_items(CANNED[text], stock)
    else:
        quantity, brand = text.split(" ", 1)
        count = int(quantity)
        name = next(n for n in stock if n.startswith(f"{size} {brand}"))
        items = build_items([("part", name, 1)], stock)
    amount = lambda item: cents(Decimal(str(item["qty"])) * Decimal(str(item["price"])))
    base = count * sum(map(amount, items))
    labor = count * sum(amount(i) for i in items if i["kind"] == "labor")
    rate, tax_labor = Decimal(str(profile["taxRate"] or 0)), bool(profile["taxLabor"])
    tax = cents((base if tax_labor else base - labor) * rate / 100)
    extra = {"base": float(base), "kind": "discount", "value": 0, "percent": False, "rate": float(rate), "taxLabor": tax_labor}
    return {"name": name, "qty": count, "price": base + tax, "items": json.dumps(items), "extra": json.dumps(extra)}


def add_tickets(app, people, stock):
    profile, board = app.get("/profile"), app.get("/board")
    if not board["columns"]:
        board["columns"] = [{"id": name.lower().replace(" ", "-"), "name": name} for name in MIDDLE]
        for column in board["columns"]:
            app.post("/board/columns", column)
    column_ids = {c["name"]: c["id"] for c in board["columns"]} | {"Estimate": "estimate", "Invoice": "invoice"}
    added = 0
    for phone, car_number, column, odometer, tags, paid, method, services in TICKETS:
        customer, cars = people[phone]
        car, size = cars[car_number]
        # a ticket left half-made by an interrupted run has no payment or column yet, so it is finished here
        ticket = next(iter(app.get(f"/tickets?customerId={customer}&vehicleId={car}")), None)
        if ticket and any(p["ticketId"] == ticket["id"] for p in board["placements"]):
            continue
        lines = [service_line(text, count, size, stock, profile) for text, count in Counter(services).items()]
        total = sum(line["price"] for line in lines)
        if ticket:
            ticket_id, already = ticket["id"], Decimal(str(ticket["paid"]))
        else:
            ticket_id, already = app.post("/tickets")["id"], Decimal(0)
            app.post(f"/tickets/{ticket_id}", {"customerId": customer, "vehicleId": car, "services": lines, "odoIn": odometer, "odoOut": None,
                                               "version": 0})
            for tag in tags:
                app.post(f"/tickets/{ticket_id}/tags", {"name": tag, "color": TAGS[tag]})
        due = {"full": total, "half": cents(total / 2), None: Decimal(0)}[paid] - already
        if due > 0:
            app.post(f"/tickets/{ticket_id}/payments", {"method": method, "amount": due})
        app.post(f"/board/tickets/{ticket_id}/move", {"columnId": column_ids.get(column, "estimate")})
        added += 1
    print(f"Tickets: added {added} of {len(TICKETS)}")


def main():
    replacing = "--replace-stock" in sys.argv
    addresses = [a for a in sys.argv[1:] if a != "--replace-stock"]
    if len(addresses) > 1 or any(a.startswith("-") for a in addresses):
        sys.exit(__doc__)
    app = App(addresses[0] if addresses else "https://treadbay.alisadco.com")
    email = input("Email: ").strip()
    password = getpass.getpass("Password (stays hidden while you type): ")
    try:
        me = app.login(email, password)
        shop = next((s for s in me["shops"] if s["id"] == me["defaultShopId"]), None)
        if not shop:
            sys.exit("This account has no shop selected. Create or pick one in TreadBay first.")
        app.shop = shop["id"]
        if replacing:
            items, services = app.get("/inventory"), app.get("/services")
            print(f'This removes ALL {len(items)} inventory items and {len(services)} canned services from "{shop["name"]}" at {app.address},')
            print(f"and puts in {len(STOCK)} made-up items and {len(CANNED)} canned services. Customers, tickets and payments stay.")
            if input("Type replace to go ahead: ").strip().lower() != "replace":
                sys.exit("Nothing was changed.")
            replace_stock(app, items, services)
            print("Done. Refresh TreadBay to see it.")
            return
        if input(f'Add demo data to the shop "{shop["name"]}" at {app.address}? Type yes: ').strip().lower() != "yes":
            sys.exit("Nothing was added.")
        stock = add_inventory(app)
        add_canned_services(app, stock)
        add_tickets(app, add_customers(app), stock)
    except Refused as problem:
        sys.exit("Wrong email or password." if "/auth/login: 401" in str(problem) else f"Stopped: {problem}\nIt is safe to run this again.")
    except urllib.error.URLError as problem:
        sys.exit(f"Could not reach {app.address}: {problem.reason}")
    print("Done. Refresh TreadBay to see it.")


if __name__ == "__main__":
    main()
