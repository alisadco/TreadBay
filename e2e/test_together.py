"""Two people in the same shop at once, each in a browser of their own."""
import pytest


@pytest.fixture
def two(app, coworker):
    """Both look at the same board: two tickets in Estimate and an empty Working column."""
    app.add_columns("Working")
    tickets = [app.new_ticket(("Flat repair", 25)), app.new_ticket(("Rotate", 40))]
    for person in (app, coworker):
        person.reload()
        person.card(tickets[1])
    return tickets


def shows(person, column, tickets):
    person.until(lambda: person.cards(column) == [f"#{t}" for t in tickets], f"{column} should show {tickets}")


def placed(app, column):
    return [p["ticketId"] for p in app.get("/board")["placements"] if p["columnId"] == column]


def test_moves_by_two_people_both_last(app, coworker, two):
    one, other = two
    app.drag(app.card(one), app.column("Working"), y=200)
    app.until(lambda: placed(app, "working") == [one], "the first move was not saved")
    coworker.drag(coworker.card(other), coworker.column("Working"), y=200)
    app.until(lambda: placed(app, "working") == [one, other], "the second move undid the first")
    for person in (app, coworker):
        person.look_again()
        shows(person, "Working", [one, other])
        shows(person, "Estimate", [])


def test_a_move_shows_on_the_other_screen_by_itself(app, coworker, two):
    one, other = two
    app.drag(app.card(one), app.column("Working"), y=200)
    shows(app, "Working", [one])
    coworker.patience = 40  # it looks every 30 seconds
    shows(coworker, "Working", [one])
    shows(coworker, "Estimate", [other])


def test_an_open_ticket_says_when_someone_else_changes_or_deletes_it(app, coworker, two):
    ticket = two[0]
    for person in (app, coworker):
        person.open_ticket(ticket)
    app.fill("Price", 30)
    app.see("All changes saved")
    coworker.look_again()
    coworker.see("Someone else just changed this ticket.")
    assert coworker.value("Price") == "25"
    coworker.click("Load the latest version")
    coworker.see("Grand total: $30.00")
    coworker.not_see("Someone else just changed this ticket.")

    app.click("Delete ticket")
    app.answer("Delete this ticket?")
    app.not_see("Grand total")
    coworker.look_again()
    coworker.answer(f"Someone else deleted ticket #{ticket}.")
    shows(coworker, "Estimate", [two[1]])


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
