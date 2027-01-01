from selenium.webdriver import Keys


def saved(app, ticket):
    return next(t for t in app.get("/tickets") if t["id"] == ticket)


def test_new_ticket_with_a_new_customer_and_car(app):
    app.click("+ New ticket")
    app.see("New ticket")
    app.fill("Customer", "Bo Diaz")
    app.click("+ New customer")
    assert app.value("First") == "Bo" and app.value("Last") == "Diaz"
    app.click("+ Add car")
    app.see("Phone number is required")
    app.fill("Phone number", "313-555-0123")
    app.click("+ Add car")
    app.fill("Year", 2020)
    app.click("Red")
    app.fill("Make", "Ford")
    app.fill("Model", "Escape")
    app.fill("License plate", "XYZ789")
    app.fill("Odometer in", 41000)
    app.close()
    app.see("Services (0)", "Red 2020 Ford Escape")
    app.close()
    app.see("Bo Diaz", "Red 2020 Ford Escape", "XYZ789")
    app.reload()
    app.see("Bo Diaz", "Red 2020 Ford Escape", "XYZ789")


def test_picking_a_customer_fills_in_their_only_car(app):
    app.new_car(app.new_customer())
    ticket = app.new_ticket()
    app.reload()
    app.open_ticket(ticket)
    app.fill("Customer", "0199")
    app.find('//div[contains(@class, "menu")]//button[contains(., "Ann Lee")]').click()
    app.see("Blue 2019 Honda Civic")
    app.until(lambda: saved(app, ticket)["customerName"] == "Ann Lee", "the customer was not saved")
    app.close()

    # the ticket is now part of the customer's history, and an edit shows up on the card
    app.open_ticket(ticket)
    app.click("Edit", nth=0)
    app.click("Customer history")
    app.see(f"#{ticket},")
    app.fill("Last", "Smith")
    app.close()
    app.see("Services (0)", "Ann Smith")


def test_parts_labor_tax_and_discount_add_up(app):
    app.new_item(price=100, quantity=10)
    app.post("/profile", {"taxRate": 10, "taxLabor": False, "address": "1 Main", "phone": "", "logo": ""})
    ticket = app.new_ticket()
    app.reload()
    app.open_ticket(ticket)
    app.click("+ New service")
    app.fill("Service name", "New tires")
    app.choose("Add a part from inventory", "Tire")
    app.fill("Qty", 2)
    app.click("+ Labor")
    app.see("Subtotal: $350.00", "Tax: $20.00", "Grand total: $370.00")
    app.fill("Amount", 50)
    app.see("Discount $50.00, now $300.00")
    app.fill("Amount", "")
    app.see("Grand total: $370.00")
    app.close()

    # saved, and the parts came out of stock
    app.until(lambda: saved(app, ticket)["price"] == 370, "the total was not saved")
    assert app.get("/inventory")[0]["quantity"] == 8
    app.see("New tires", "$370.00")


def test_a_canned_service(app):
    app.post("/services", {"services": [{"name": "Alignment", "items": '[{"kind":"misc","name":"Alignment","qty":1,"price":90}]'}]})
    ticket = app.new_ticket()
    app.reload()
    app.open_ticket(ticket)
    app.fill("Add a canned service", "align")
    app.click("Add Alignment")
    app.see("Services (1)")
    assert app.value("Service name") == "Alignment"
    app.close()
    app.until(lambda: saved(app, ticket)["service"] == "Alignment", "the service was not saved")


def test_pay_a_deposit_then_the_rest_and_invoice(app):
    ticket = app.new_ticket(("Flat repair", 100))
    app.post("/profile", {"taxRate": 0, "taxLabor": False, "address": "1 Main", "phone": "", "logo": ""})
    app.reload()
    app.open_ticket(ticket)
    app.see("Unpaid", "Grand total: $100.00")
    app.choose("Workflow status", "Invoice")
    app.see("This ticket isn’t fully paid, so it can’t go to Invoice.")

    app.fill("Amount ($)", 500)
    app.click("Record payment")
    app.see("Enter an amount up to $100.00.")
    app.fill("Amount ($)", 30)
    app.choose("Method", "Cash")
    app.click("Record payment")
    app.see("Deposit paid: $30.00, $70.00 due")
    app.until(lambda: app.value("Amount ($)") == "70.00", "the rest was not filled in")
    app.click("Record payment")
    app.see("Paid in full")

    app.click("Print")
    receipt = app.printed()
    for text in [f"Receipt for ticket #{ticket}", "Test Tires", "1 Main", "Flat repair", "$30.00", "$70.00"]:
        assert text in receipt

    app.choose("Workflow status", "Invoice")
    app.close()
    app.until(lambda: app.cards("Invoice") == [f"#{ticket}"], "the ticket did not move")
    app.see("Paid")
    # the card moves before the server has it, and reloading sooner would cancel the save
    app.until(lambda: {"ticketId": ticket, "columnId": "invoice"} in app.get("/board")["placements"], "the move was not saved")
    app.reload()
    app.until(lambda: app.cards("Invoice") == [f"#{ticket}"], "the move did not last")


def test_refund_and_void_keep_the_history(app):
    ticket = app.new_ticket(("Flat repair", 100))
    app.post(f"/tickets/{ticket}/payments", {"method": "CARD", "amount": 30})
    app.reload()
    app.see("Deposit $30.00")
    app.open_ticket(ticket)
    app.see("Taken by Test User")
    app.click("Refund")
    app.fill("Refund ($)", 10)
    app.click("Record refund")
    app.see("Say why, for the payment history.")
    app.fill("Reason", "Gave a discount")
    app.click("Record refund")
    app.see("Deposit paid: $20.00, $80.00 due", "Refund, Card, -$10.00", "Gave a discount")

    app.click("Void")  # the refund; the payment can't be voided while it has one
    app.fill("Reason", "Typed it twice")
    app.click("Void refund")
    app.see("Deposit paid: $30.00, $70.00 due", "Voided by Test User", "Typed it twice")
    app.click("Void")
    app.fill("Reason", "Wrong ticket")
    app.click("Void payment")
    app.see("Unpaid", "Wrong ticket")
    assert app.driver.execute_script("const a = document.querySelector('.payments'); return a.scrollWidth <= a.clientWidth"), "the payments are too wide"
    assert len(app.get(f"/tickets/{ticket}/payments")) == 2

    app.click("Delete ticket")
    app.answer("Delete this ticket?")
    app.see("This ticket has a payment history, so it can’t be deleted.")


def test_warns_before_losing_a_service_without_a_name(app):
    ticket = app.new_ticket()
    app.reload()
    app.open_ticket(ticket)
    app.click("+ New service")
    app.fill("Price", 25)
    app.see("Name this service to save it.")
    app.click("Close")
    app.answer("Close without saving?", yes=False)
    app.fill("Service name", "Patch")
    app.not_see("Name this service to save it.")
    app.close()
    app.until(lambda: saved(app, ticket)["service"] == "Patch", "the service was not saved")


def test_delete_a_ticket(app):
    ticket = app.new_ticket(("Flat repair", 25))
    app.reload()
    app.open_ticket(ticket)
    app.click("Delete ticket")
    app.answer("Delete this ticket?")
    app.until(lambda: app.cards("Estimate") == [], "the ticket is still there")
    assert app.get("/tickets") == []


def test_messages_need_consent_and_twilio(app):
    app.new_customer()
    ticket = app.new_ticket(("Flat repair", 25))
    app.reload()
    app.open_ticket(ticket)
    app.click("Message")
    app.see("Add a customer before sending a message.")
    app.fill("Customer", "Ann")
    app.find('//div[contains(@class, "menu")]//button[contains(., "Ann Lee")]').click()
    app.not_see("+ New customer")
    app.see("Ann Lee")
    app.click("Message")
    app.see("No messages yet.", "Twilio is not set up")
    app.choose("Pre-made messages", "Car is ready")
    app.until(lambda: app.value("Message").startswith("Hi Ann, your car is ready for pick up. - Test Tires"), "wrong message")
    app.field("Customer agreed").click()
    customer = app.get("/customers?q=Ann")[0]["id"]
    app.until(lambda: app.get(f"/customers/{customer}/messages")["consent"], "consent was not saved")
    assert not app.find('//button[.="Send message"]').is_enabled()


def test_a_coworkers_note_shows_on_the_card_until_it_is_read(app):
    ticket = app.new_ticket(("Flat repair", 25))
    owner, code = app.email, app.api("GET", "/api/auth/me")["shops"][0]["joinCode"]
    app.new_account()
    app.api("POST", "/api/shops/join", {"code": code})
    app.reload()
    app.open_ticket(ticket)
    app.see("No notes yet.")
    app.fill("Write a note", "Stud is stripped")
    app.field("Write a note").send_keys(Keys.ENTER)
    app.until(lambda: app.value("Write a note") == "", "the note was not sent")
    app.fill("Write a note", "Car is on lift 2" + " and waiting" * 30)
    app.click("Send")
    app.until(lambda: len(app.get(f"/tickets/{ticket}/notes")["notes"]) == 2, "the notes were not saved")
    app.close()
    app.see("2 notes")

    app.log_in(owner)
    app.reload()
    app.see("2 new Test User: Car is on lift 2")
    assert app.column("Estimate").size["width"] == app.column("Invoice").size["width"], "a long note stretched the column"
    app.open_ticket(ticket)
    app.until(lambda: app.field("Write a note").location_once_scrolled_into_view, "no place to write")
    app.see("Stud is stripped", "Car is on lift 2")
    app.until(lambda: app.get("/notes")[0]["unread"] == 0, "the notes were not marked as read")
    app.close()
    app.see("2 notes")
    app.not_see("2 new")
