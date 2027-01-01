"""Two people in the same shop at once, each in a browser of their own."""


def test_an_older_screen_cannot_overwrite_a_ticket(app, coworker):
    ticket = app.new_ticket(("Flat repair", 25))
    for person in (app, coworker):
        person.reload()
        person.open_ticket(ticket)

    app.fill("Price", 30)
    app.see("All changes saved")
    coworker.click("+ New service")
    coworker.fill("Service name", "Alignment", nth=1)
    coworker.fill("Price", 90, nth=1)
    coworker.see("Someone else changed this ticket, so your last change was not saved.")
    assert coworker.value("Service name", nth=1) == "Alignment"  # what they typed is still there
    assert [s["price"] for s in app.get(f"/tickets/{ticket}/services")] == [30]

    coworker.click("Load the latest version")
    coworker.see("Services (1)", "Grand total: $30.00")
    coworker.click("+ New service")
    coworker.fill("Service name", "Alignment", nth=1)
    coworker.fill("Price", 90, nth=1)
    coworker.until(lambda: [s["price"] for s in app.get(f"/tickets/{ticket}/services")] == [30, 90], "the second try was not saved")
