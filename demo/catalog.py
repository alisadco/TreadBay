"""The made-up tires, parts and canned services that add_demo_data.py puts in a shop.

Sizes are common ones in the US and Canada. Prices and stock are invented, and a real tire line may not
come in every size it is listed with here.
"""

# How much of each tire a shop keeps: reorder below, fill up to
LEVELS = {"A": (8, 24), "B": (4, 16), "C": (4, 8)}

# size | level | tires with their price, a budget one first and a premium one second
# Level A is the most popular sizes: they get a canned service for both of those tires, the others for the first.
# A shop can have 200 canned services, so this leaves room for its own.
TIRES = """
185/60R15 | C | Kumho Solus TA51a 84 ; Michelin Defender2 128
185/65R15 | B | General AltiMAX RT45 86 ; Michelin Defender2 126
195/60R15 | C | Hankook Kinergy ST H735 82 ; Continental TrueContact Tour 54 118
195/65R15 | A | Hankook Kinergy ST H735 84 ; Michelin Defender2 129 ; Bridgestone Blizzak WS90 122
205/65R15 | B | General AltiMAX RT45 89 ; Goodyear Assurance WeatherReady 2 138
235/75R15 | C | Cooper Discoverer AT3 4S 142 ; BFGoodrich All-Terrain T/A KO3 189
195/55R16 | C | Kumho Solus TA51a 98 ; Bridgestone Turanza EverDrive 139
205/55R16 | A | Hankook Kinergy ST H735 96 ; Michelin Defender2 152 ; Bridgestone Blizzak WS90 139 ; General AltiMAX RT45 99
205/60R16 | B | General AltiMAX RT45 104 ; Michelin CrossClimate2 168
215/55R16 | B | Kumho Solus TA51a 101 ; Continental TrueContact Tour 54 142
215/60R16 | A | Hankook Kinergy ST H735 99 ; Michelin Defender2 156 ; Bridgestone Blizzak WS90 142
215/65R16 | B | Cooper Endeavor 109 ; Goodyear Assurance WeatherReady 2 159
215/70R16 | C | General AltiMAX RT45 115 ; Michelin Defender2 169
225/60R16 | B | Cooper Endeavor 112 ; Bridgestone Turanza QuietTrack 158
225/70R16 | C | General Grabber HTS60 126 ; Michelin Defender LTX M/S2 189
235/70R16 | B | Cooper Discoverer Road+Trail AT 142 ; Michelin Defender LTX M/S2 194
245/70R16 | C | General Grabber HTS60 138 ; Michelin Defender LTX M/S2 201
245/75R16 | B | Falken Wildpeak A/T4W 176 ; Michelin Defender LTX M/S2 206
265/70R16 | B | Cooper Discoverer AT3 4S 172 ; BFGoodrich All-Terrain T/A KO3 229
265/75R16 | B | Toyo Open Country A/T III 184 ; Michelin Defender LTX M/S2 219
205/50R17 | C | Kumho Solus TA51a 108 ; Continental ExtremeContact DWS06 Plus 162
215/45R17 | B | Hankook Kinergy ST H735 109 ; Michelin Pilot Sport All Season 4 189
215/50R17 | B | General AltiMAX RT45 114 ; Michelin CrossClimate2 189
215/55R17 | A | Hankook Kinergy ST H735 118 ; Bridgestone Turanza QuietTrack 172 ; Bridgestone Blizzak WS90 169
215/60R17 | B | Cooper Endeavor 124 ; Michelin CrossClimate2 188
215/65R17 | B | Goodyear Assurance All-Season 136 ; Michelin Defender2 179
225/45R17 | A | General G-MAX AS-07 118 ; Michelin Pilot Sport All Season 4 194 ; Bridgestone Blizzak WS90 168
225/50R17 | A | Hankook Kinergy ST H735 123 ; Michelin CrossClimate2 198
225/55R17 | B | General AltiMAX RT45 128 ; Continental TrueContact Tour 54 169
225/60R17 | A | Cooper Endeavor 129 ; Michelin CrossClimate2 192 ; Bridgestone Blizzak WS90 171
225/65R17 | A | Cooper Endeavor 134 ; Michelin Defender2 182 ; Bridgestone Blizzak WS90 175 ; Michelin CrossClimate2 196 ; General AltiMAX RT45 131
235/45R17 | C | General G-MAX AS-07 126 ; Continental ExtremeContact DWS06 Plus 179
235/50R17 | C | Kumho Solus TA51a 124 ; Pirelli P7 AS Plus 3 176
235/55R17 | B | Kumho Solus TA51a 129 ; Goodyear Assurance WeatherReady 2 182
235/60R17 | B | Cooper Endeavor 136 ; Michelin CrossClimate2 201
235/65R17 | A | Cooper Endeavor 138 ; Michelin CrossClimate2 204 ; Bridgestone Blizzak WS90 184
245/65R17 | B | General Grabber HTS60 149 ; Michelin Defender LTX M/S2 214
245/70R17 | B | General Grabber HTS60 154 ; Michelin Defender LTX M/S2 221
245/75R17 | B | Falken Wildpeak A/T4W 186 ; Michelin Defender LTX M/S2 224
255/65R17 | C | Cooper Discoverer Road+Trail AT 168 ; Michelin Defender LTX M/S2 219
255/70R17 | C | Firestone Destination LE3 164 ; BFGoodrich All-Terrain T/A KO3 236
255/75R17 | C | Cooper Discoverer AT3 4S 184 ; BFGoodrich All-Terrain T/A KO3 242
265/65R17 | A | Toyo Open Country A/T III 189 ; Michelin Defender LTX M/S2 231 ; BFGoodrich All-Terrain T/A KO3 244
265/70R17 | A | General Grabber HTS60 168 ; Michelin Defender LTX M/S2 229 ; Falken Wildpeak A/T4W 206 ; BFGoodrich All-Terrain T/A KO3 249
285/70R17 | B | Cooper Discoverer AT3 4S 229 ; BFGoodrich All-Terrain T/A KO3 284
215/55R18 | C | General AltiMAX RT45 138 ; Michelin CrossClimate2 206
225/40R18 | B | General G-MAX AS-07 124 ; Michelin Pilot Sport All Season 4 204
225/45R18 | B | Hankook Kinergy ST H735 132 ; Continental ExtremeContact DWS06 Plus 189
225/50R18 | C | Hankook Kinergy ST H735 136 ; Michelin CrossClimate2 211
225/55R18 | B | Cooper Endeavor 142 ; Michelin CrossClimate2 209
225/60R18 | A | Cooper Endeavor 146 ; Michelin CrossClimate2 208 ; Bridgestone Blizzak WS90 192
235/40R18 | B | General G-MAX AS-07 136 ; Michelin Pilot Sport All Season 4 218
235/45R18 | A | Hankook Kinergy ST H735 138 ; Michelin CrossClimate2 219 ; Bridgestone Blizzak WS90 198
235/50R18 | B | General AltiMAX RT45 146 ; Continental ExtremeContact DWS06 Plus 204
235/55R18 | B | Goodyear Eagle Sport All-Season 179 ; Michelin CrossClimate2 221
235/60R18 | A | Cooper Endeavor 154 ; Bridgestone Turanza QuietTrack 199 ; Michelin CrossClimate2 222 ; Bridgestone Blizzak WS90 201
235/65R18 | B | General Grabber HTS60 158 ; Michelin CrossClimate2 224
245/40R18 | B | General G-MAX AS-07 142 ; Michelin Pilot Sport All Season 4 228
245/45R18 | B | Kumho Solus TA51a 144 ; Continental ExtremeContact DWS06 Plus 212
245/60R18 | A | General Grabber HTS60 160 ; Michelin CrossClimate2 229 ; Bridgestone Blizzak WS90 211
255/55R18 | C | Firestone Destination LE3 169 ; Michelin CrossClimate2 241
255/65R18 | B | Firestone Destination LE3 177 ; Michelin Defender LTX M/S2 236
255/70R18 | B | Falken Wildpeak A/T4W 209 ; BFGoodrich All-Terrain T/A KO3 256
265/60R18 | B | Cooper Discoverer Road+Trail AT 189 ; Michelin Defender LTX M/S2 246
265/65R18 | A | Goodyear Wrangler Workhorse AT 206 ; Michelin Defender LTX M/S2 249 ; Falken Wildpeak A/T4W 219
265/70R18 | B | Toyo Open Country A/T III 214 ; Michelin Defender LTX M/S2 252
275/65R18 | A | Falken Wildpeak A/T4W 229 ; Michelin Defender LTX M/S2 259 ; Cooper Discoverer AT3 4S 218
225/55R19 | B | Cooper Endeavor 164 ; Michelin CrossClimate2 238
235/35R19 | C | General G-MAX AS-07 158 ; Michelin Pilot Sport All Season 4 256
235/40R19 | B | Hankook Kinergy ST H735 162 ; Michelin Pilot Sport All Season 4 262
235/45R19 | C | Kumho Solus TA51a 164 ; Continental ExtremeContact DWS06 Plus 231
235/50R19 | C | General AltiMAX RT45 168 ; Michelin CrossClimate2 246
235/55R19 | A | Cooper Endeavor 169 ; Michelin CrossClimate2 248 ; Bridgestone Blizzak WS90 229
245/40R19 | B | General G-MAX AS-07 169 ; Michelin Pilot Sport All Season 4 268
245/45R19 | B | Kumho Solus TA51a 172 ; Continental ExtremeContact DWS06 Plus 239
245/55R19 | B | Cooper Endeavor 176 ; Michelin CrossClimate2 252
255/40R19 | C | General G-MAX AS-07 178 ; Michelin Pilot Sport All Season 4 279
255/45R19 | B | Hankook Kinergy ST H735 184 ; Michelin CrossClimate2 274
255/50R19 | B | Firestone Destination LE3 189 ; Michelin CrossClimate2 269
275/40R19 | C | General G-MAX AS-07 192 ; Michelin Pilot Sport All Season 4 298
235/55R20 | B | Cooper Endeavor 184 ; Michelin CrossClimate2 268
245/45R20 | C | General G-MAX AS-07 189 ; Continental ExtremeContact DWS06 Plus 259
245/50R20 | B | Goodyear Assurance WeatherReady 2 219 ; Michelin CrossClimate2 272
245/60R20 | C | General Grabber HTS60 198 ; Michelin Defender LTX M/S2 276
255/35R20 | C | General G-MAX AS-07 194 ; Michelin Pilot Sport All Season 4 304
255/45R20 | C | Hankook Kinergy ST H735 198 ; Michelin CrossClimate2 289
255/50R20 | B | Firestone Destination LE3 202 ; Michelin CrossClimate2 284
255/55R20 | B | Cooper Discoverer Road+Trail AT 214 ; Michelin CrossClimate2 286
265/50R20 | B | Goodyear Assurance WeatherReady 2 228 ; Michelin Defender LTX M/S2 288
275/55R20 | A | General Grabber HTS60 194 ; Michelin Defender LTX M/S2 279 ; Falken Wildpeak A/T4W 244 ; Bridgestone Blizzak WS90 249
275/60R20 | A | Firestone Destination LE3 206 ; Michelin Defender LTX M/S2 284 ; Toyo Open Country A/T III 256
265/45R21 | C | Hankook Kinergy ST H735 226 ; Michelin CrossClimate2 319
275/50R22 | B | Goodyear Wrangler Workhorse AT 262 ; Michelin Defender LTX M/S2 329
285/45R22 | B | General Grabber HTS60 238 ; Michelin Defender LTX M/S2 338
235/65R16C | C | Hankook Vantra LT 158 ; Michelin Agilis CrossClimate 219
LT225/75R16 | C | Firestone Transforce AT2 176 ; Michelin Agilis CrossClimate 232
LT245/75R16 | B | Firestone Transforce AT2 184 ; Michelin Defender LTX M/S2 239
LT265/75R16 | B | Cooper Discoverer AT3 4S 209 ; BFGoodrich All-Terrain T/A KO3 256
LT215/85R16 | C | Firestone Transforce AT2 179 ; Michelin Agilis CrossClimate 238
LT235/85R16 | C | Cooper Discoverer AT3 4S 196 ; BFGoodrich All-Terrain T/A KO3 246
LT235/80R17 | C | Firestone Transforce AT2 214 ; Michelin Defender LTX M/S2 274
LT245/75R17 | C | Falken Wildpeak A/T4W 228 ; Michelin Defender LTX M/S2 268
LT265/70R17 | B | Falken Wildpeak A/T4W 238 ; BFGoodrich All-Terrain T/A KO3 279
LT285/70R17 | B | Toyo Open Country A/T III 264 ; BFGoodrich All-Terrain T/A KO3 299
LT275/65R18 | B | Cooper Discoverer AT3 4S 249 ; Michelin Defender LTX M/S2 304
LT275/70R18 | B | Falken Wildpeak A/T4W 269 ; Michelin Defender LTX M/S2 312
LT275/65R20 | B | Toyo Open Country A/T III 299 ; Michelin Defender LTX M/S2 348
31x10.50R15LT | C | Cooper Discoverer AT3 4S 189 ; BFGoodrich All-Terrain T/A KO3 234
33x12.50R20LT | C | Falken Wildpeak A/T4W 328 ; Nitto Ridge Grappler 379
35x12.50R20LT | C | Toyo Open Country A/T III 369 ; Nitto Ridge Grappler 419
37x12.50R17LT | C | Toyo Open Country A/T III 419 ; BFGoodrich All-Terrain T/A KO3 459
ST205/75R15 | C | Carlisle Radial Trail HD 84 ; Goodyear Endurance 124
ST225/75R15 | C | Carlisle Radial Trail HD 98 ; Goodyear Endurance 139
ST235/80R16 | C | Carlisle Radial Trail HD 128 ; Goodyear Endurance 179
"""

# name | cost | price | in stock | reorder below | fill up to
PARTS = """
Rubber valve stem              |   0.60 |   4.00 | 260 | 100 | 400
Wheel weights (per wheel)      |   0.80 |   3.00 | 340 | 120 | 500
TPMS sensor, universal         |  24.00 |  55.00 |  22 |   8 |  32
TPMS service kit               |   2.50 |   8.00 |  72 |  24 | 100
Patch-plug, 1/4 in             |   1.10 |   6.00 |  60 |  20 | 100
Bead sealer (per wheel)        |   0.75 |   4.00 |  48 |  12 |  60
Lug nut, chrome                |   1.40 |   4.50 | 120 |  40 | 200
Wheel lock set                 |  18.00 |  39.00 |   6 |   4 |  10
Wiper blade, 18 in             |   6.50 |  16.00 |  12 |   8 |  24
Wiper blade, 22 in             |   7.50 |  18.00 |  14 |   8 |  24
Wiper blade, 26 in             |   8.50 |  20.00 |   9 |   8 |  24
Oil, full synthetic 0W-20 (qt) |   4.75 |   9.50 |  84 |  24 | 120
Oil, full synthetic 5W-30 (qt) |   4.75 |   9.50 |  66 |  24 | 120
Oil filter, spin-on            |   4.20 |  11.00 |  28 |  10 |  40
Cabin air filter               |   8.00 |  24.00 |  12 |   6 |  18
Engine air filter              |   9.50 |  27.00 |  11 |   6 |  18
Brake pads, front ceramic (set) | 38.00 |  79.00 |   8 |   4 |  12
Brake pads, rear ceramic (set) |  34.00 |  72.00 |   6 |   4 |  12
Brake rotor, front             |  46.00 |  89.00 |   8 |   4 |  12
Battery, group 35 AGM          | 138.00 | 209.00 |   4 |   2 |   6
Battery, group 48 AGM          | 152.00 | 229.00 |   3 |   2 |   6
"""

RATE = 150  # labor, per hour
FEE = "Tire disposal"
STEM, WEIGHTS = "Rubber valve stem", "Wheel weights (per wheel)"


def mounted(price=20):
    """What goes with one tire."""
    return [("misc", "Mount and balance", 1, price), ("part", STEM, 1), ("part", WEIGHTS, 1), ("misc", FEE, 1, 3)]


# each item is part, labor (hours) or misc (flat price): (kind, name, quantity, price); parts take their price from stock
SERVICES = {
    "Mount and balance (1 tire)": mounted(),
    "Mount and balance, 20 in and up (1 tire)": mounted(28),
    "Tire rotation": [("misc", "Rotate tires and set pressures", 1, 25)],
    "Rotate and rebalance": [("misc", "Rotate and rebalance", 4, 15), ("part", WEIGHTS, 4)],
    "Flat repair": [("misc", "Patch and rebalance", 1, 24), ("part", "Patch-plug, 1/4 in", 1)],
    "Bead leak repair": [("misc", "Clean rim, reseal and rebalance", 1, 28), ("part", "Bead sealer (per wheel)", 1)],
    "Wheel alignment": [("labor", "Four-wheel alignment", 0.7, RATE)],
    "TPMS sensor replacement": [("part", "TPMS sensor, universal", 1), ("labor", "Replace and program sensor", 0.3, RATE)],
    "TPMS service (4 wheels)": [("part", "TPMS service kit", 4), ("labor", "Rebuild and relearn sensors", 0.2, RATE)],
    "Seasonal changeover (tires on rims)": [("labor", "Swap four wheels", 0.4, RATE)],
    "Seasonal changeover (tires off rims)": [("misc", "Dismount, mount and balance", 4, 22), ("part", WEIGHTS, 4)],
    "Tire storage (one season)": [("misc", "Store four tires", 1, 80)],
    "Wheel locks installed": [("part", "Wheel lock set", 1), ("labor", "Install wheel locks", 0.1, RATE)],
    "Lug nut set (20)": [("part", "Lug nut, chrome", 20), ("labor", "Replace lug nuts", 0.2, RATE)],
    "Synthetic oil change (5 qt)": [("part", "Oil, full synthetic 0W-20 (qt)", 5), ("part", "Oil filter, spin-on", 1), ("labor", "Change oil and filter", 0.2, RATE)],
    "Synthetic oil change, truck (8 qt)": [("part", "Oil, full synthetic 5W-30 (qt)", 8), ("part", "Oil filter, spin-on", 1), ("labor", "Change oil and filter", 0.3, RATE)],
    "Front brake pads": [("part", "Brake pads, front ceramic (set)", 1), ("labor", "Replace front pads", 1, RATE)],
    "Front brake pads and rotors": [("part", "Brake pads, front ceramic (set)", 1), ("part", "Brake rotor, front", 2), ("labor", "Replace front pads and rotors", 1.4, RATE)],
    "Rear brake pads": [("part", "Brake pads, rear ceramic (set)", 1), ("labor", "Replace rear pads", 1, RATE)],
    "Brake inspection": [("misc", "Measure pads and rotors", 1, 30)],
    "Battery replacement": [("part", "Battery, group 35 AGM", 1), ("labor", "Replace and test battery", 0.3, RATE)],
    "Battery replacement (group 48)": [("part", "Battery, group 48 AGM", 1), ("labor", "Replace and test battery", 0.3, RATE)],
    "Wiper blades (pair)": [("part", "Wiper blade, 22 in", 1), ("part", "Wiper blade, 26 in", 1)],
    "Cabin air filter": [("part", "Cabin air filter", 1), ("labor", "Replace filter", 0.1, RATE)],
    "Engine air filter": [("part", "Engine air filter", 1), ("labor", "Replace filter", 0.1, RATE)],
}


def table(text):
    return [[cell.strip() for cell in line.split("|")] for line in text.strip().splitlines()]


def build_stock():
    """Every item as the inventory page wants it, by name."""
    items = {}
    # shares of a full rack, in turn, so that a few tires are low or sold out, as in a real shop
    shares = [1, 0.75, 0.5, 1, 0.75, 1, 0.25, 0.75, 1, 0.5, 1, 0.75, 0]
    for size, level, tires in table(TIRES):
        low, high = LEVELS[level]
        for tire in tires.split(";"):
            name, price = tire.strip().rsplit(" ", 1)
            share = shares[len(items) % len(shares)]
            items[f"{size} {name}"] = {"cost": round(int(price) * 0.72), "price": int(price),
                                       "quantity": int(high * share), "minQty": low, "maxQty": high}
    for name, cost, price, quantity, low, high in table(PARTS):
        items[name] = {"cost": float(cost), "price": float(price), "quantity": int(quantity), "minQty": int(low), "maxQty": int(high)}
    return items


def build_canned():
    """The everyday services, then one tire installed for each size. It is added once for every tire."""
    canned = dict(SERVICES)
    for size, level, tires in table(TIRES):
        rim = size.split("R")[-1].rstrip("LTC")
        each = 28 if int(rim) >= 20 or "LT" in size else 20
        for tire in tires.split(";")[:2 if level == "A" else 1]:
            name = tire.strip().rsplit(" ", 1)[0]
            canned[f"{size} {name}, installed"] = [("part", f"{size} {name}", 1), *mounted(each)]
    return canned


STOCK = build_stock()
CANNED = build_canned()
