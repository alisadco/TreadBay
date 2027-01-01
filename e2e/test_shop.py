import struct
import zlib

from selenium.webdriver import Keys
from selenium.webdriver.common.by import By


def red_picture(width, height):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    rows = (b"\0" + b"\xff\0\0" * width) * height
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))


def test_inventory(app):
    app.open("Inventory")
    app.see("No items yet.")
    app.click("New item")
    for label, value in {"Item name": "225/45R18", "Cost": 35, "Sell price": 145, "Stock": 10, "Min": 4, "Max": 3}.items():
        app.fill(label, value)
    app.field("Max").send_keys(Keys.ENTER)
    app.see("Max can’t be lower than min.")
    app.fill("Max", 12)
    app.field("Max").send_keys(Keys.ENTER)
    app.see("225/45R18", "$145.00")

    # clicking away saves too
    app.click("Edit")
    app.fill("Stock", 3)
    app.find('//h2[.="Inventory"]').click()
    app.until(lambda: app.get("/inventory")[0]["quantity"] == 3, "the change was not saved")

    app.click("Print reorder report")
    report = app.printed()
    assert "225/45R18" in report and "Total units to order: 9" in report

    app.fill("Search inventory", "zzz")
    app.see("No items match.")
    app.fill("Search inventory", "225")
    app.click("Delete")
    app.answer("Delete 225/45R18?")
    app.see("No items yet.")


def test_add_a_tire_twice_from_the_open_list(app):
    app.new_item(name="Defender 225/65R17", price=150, quantity=9)
    tire = app.get("/inventory")[0]["id"]
    items = '[{"kind":"part","name":"Defender 225/65R17","qty":1,"price":150,"inventoryId":%d}]' % tire
    app.post("/services", {"services": [{"name": "One Defender", "items": items}, {"name": "Rotate", "items": "[]"}]})
    ticket = app.new_ticket()
    app.reload()
    app.open_ticket(ticket)
    app.fill("Add a canned service", "2256517")
    app.see("enough for 9", "$150.00")
    app.not_see("no stock needed")
    app.click("Add One Defender")
    app.click("Add One Defender")  # the list is still open
    app.see("Services (1)", "One Defender x2", "enough for 7", "2 × $150.00 = $300.00", "Grand total: $300.00")
    app.until(lambda: app.get("/inventory")[0]["quantity"] == 7, "the tires did not leave stock")
    app.find('//h3[starts-with(., "Services")]').click()  # closes the list
    app.fill("Quantity", 4)
    app.until(lambda: app.get("/inventory")[0]["quantity"] == 5, "the new quantity did not leave stock")
    app.close()
    app.see("One Defender x4", "$600.00")


def test_services(app):
    app.post("/services", {"services": []})
    app.new_item(price=100)
    app.open("Services")
    app.click("New service")
    app.see("A service without a name is not saved yet.")
    app.fill("Service name", "Two tires")
    app.choose("Add a part from inventory", "Tire")
    app.fill("Qty", 2)
    app.see("$200.00")
    app.click("Duplicate service")
    app.until(lambda: [s["name"] for s in app.get("/services")] == ["Two tires", "Two tires (copy)"], "the copy was not saved")
    app.click("Delete service")
    app.answer("Delete Two tires (copy)?")
    app.until(lambda: [s["name"] for s in app.get("/services")] == ["Two tires"], "it was not deleted")
    app.reload()
    app.open("Services")
    app.until(lambda: app.value("Service name") == "Two tires", "it was not saved")
    app.see("$200.00")


def test_revenue_and_profit(app):
    app.new_item(price=100, quantity=10)  # each one costs 35
    item = app.get("/inventory")[0]["id"]
    ticket = app.new_ticket()
    app.post(f"/tickets/{ticket}", {"customerId": None, "vehicleId": None, "odoIn": None, "odoOut": None, "version": 0, "services": [
        {"name": "Tires", "price": 220, "extra": '{"base":200,"rate":10}',
         "items": '[{"kind":"part","name":"Tire","qty":2,"price":100,"inventoryId":%d}]' % item}]})
    app.open("Reports")
    app.see("No payments were taken in this time.")
    app.post(f"/tickets/{ticket}/payments", {"method": "CARD", "amount": 220})
    for period in ("Week", "Month", "Day"):
        app.click(period)
        app.see("Revenue $200.00", "Cost of parts $70.00", "Profit $130.00", "Profit margin 65%")
        assert app.driver.execute_script("const p = document.querySelector('.page'); return p.scrollWidth <= p.clientWidth"), "the page is too wide"
    app.click("Earlier")
    app.see("No payments were taken in this time.")
    app.click("Later")
    app.see("Profit $130.00")


def test_profile_and_logo(app, tmp_path):
    picture = tmp_path / "logo.png"
    picture.write_bytes(red_picture(200, 100))
    app.open("Shops")
    app.fill("Sales tax", 45)
    app.see("Not saved yet. Fix the marked fields.")
    app.fill("Sales tax", 6.5)
    app.fill("Address", "12 Main Street")
    app.field("Logo").send_keys(str(picture))
    app.until(lambda: app.get("/profile").get("logo"), "the logo was not saved")
    app.reload()
    app.open("Shops")
    app.until(lambda: app.value("Address") == "12 Main Street" and float(app.value("Sales tax")) == 6.5, "it was not saved")
    logo = app.find('//img[@alt="Shop logo"]')
    assert app.driver.execute_script("return [arguments[0].naturalWidth, arguments[0].naturalHeight]", logo) == [640, 640]


def test_two_shops_keep_their_own_tickets(app):
    app.new_ticket(("Only in the first shop", 25))
    first = app.shop
    app.open("Shops")
    app.click("Create or join a shop")
    app.fill("Shop name", "Second Shop")
    app.fill("Registration code", app.admin.code())
    app.click("Create shop")
    app.until(lambda: "Second Shop" in app.window().text and app.cards("Estimate") == [], "the second shop did not open")
    app.open("Shops")
    app.choose("Current shop", "Test Tires")
    app.see("Only in the first shop")
    app.open("Shops")
    app.click("Leave shop")
    app.answer("Remove Test Tires from your account?")
    app.until(lambda: first not in [s["id"] for s in app.api("GET", "/api/auth/me")["shops"]], "still in the shop")


def test_a_coworker_joins_with_the_code(app):
    app.new_ticket(("Shared ticket", 25))
    app.open("Shops")
    code = app.find('//p[starts-with(., "Join code")]/strong').text
    app.new_account()
    app.reload()
    app.fill("Join code", "ABCD0000")
    app.click("Join shop")
    app.see("No shop has that code.")
    app.fill("Join code", code.lower())
    app.click("Join shop")
    app.see("Test Tires", "Shared ticket")
    app.not_see("Reports")
    app.open("Shops")
    app.see("Your role: Tech")
    app.not_see("People (")


def test_an_owner_makes_someone_a_manager(app):
    owner = app.email
    code = app.api("GET", "/api/auth/me")["shops"][0]["joinCode"]
    coworker = app.new_account()
    app.api("POST", "/api/shops/join", {"code": code})
    app.log_in(owner)
    app.reload()
    app.open("Shops")
    app.see("People (2)", coworker)
    people = app.get("/members")
    nth = next(i for i, p in enumerate(people) if p["email"] == coworker)
    app.field("Role of Test User", nth).find_element(By.XPATH, './option[.="Manager"]').click()
    app.see("is now a manager.")
    app.log_in(coworker)
    app.reload()
    app.open("Reports")
    app.see("No payments were taken in this time.")


def test_an_owner_removes_someone_and_changes_the_code(app):
    owner = app.email
    code = lambda: app.api("GET", "/api/auth/me")["shops"][0]["joinCode"]
    first = code()
    coworker = app.new_account()
    app.api("POST", "/api/shops/join", {"code": first})
    app.log_in(owner)
    app.reload()
    app.open("Shops")
    app.see("People (2)")
    app.click("Remove Test User")
    app.answer("Remove Test User from this shop?")
    app.see("People (1)", "The shop has a new join code.")
    second = code()
    assert second != first
    app.see(second)
    app.click("Change code")
    app.answer("Change the join code?")
    app.not_see(second)
    app.see(code())
    app.log_in(coworker)
    app.api("POST", "/api/shops/join", {"code": first}, expect=(404,))
    app.api("POST", "/api/shops/join", {"code": second}, expect=(404,))
    app.reload()
    app.see("Welcome, Test User")
