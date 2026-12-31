import pytest
from selenium.webdriver import ActionChains
from selenium.webdriver.common.actions.action_builder import ActionBuilder
from selenium.webdriver.common.actions.pointer_input import PointerInput


@pytest.fixture
def board(app):
    """Two tickets in Estimate and an empty Working column."""
    app.tickets = [app.new_ticket(("Flat repair", 25)), app.new_ticket(("Rotate", 40))]
    app.post("/board", {"columns": [{"id": "work", "name": "Working"}], "placements": []})
    app.reload()
    app.card(app.tickets[0])
    return app


def shows(app, column, tickets):
    app.until(lambda: app.cards(column) == [f"#{t}" for t in tickets], f"{column} should show {tickets}")


def test_drag_a_ticket_to_another_column(board):
    one, two = board.tickets
    board.drag(board.card(one), board.column("Working"), y=200)
    shows(board, "Working", [one])
    board.until(lambda: {"ticketId": one, "columnId": "work"} in board.get("/board")["placements"], "the move was not saved")
    board.reload()
    shows(board, "Working", [one])
    shows(board, "Estimate", [two])


def test_drag_a_ticket_above_another(board):
    one, two = board.tickets
    shows(board, "Estimate", [one, two])
    board.drag(board.card(two), board.card(one), y=-40)
    shows(board, "Estimate", [two, one])


def lines(app):
    """Where the line for a dragged card is, such as "drop-above 3"."""
    return app.driver.execute_script(
        "return [...document.querySelectorAll('.drop-above, .drop-below')].map((c) => c.className + ' ' + c.dataset.ticket)")


def test_a_line_shows_where_a_card_lands(board):
    one, two = board.tickets
    (ActionChains(board.driver).move_to_element(board.card(one)).click_and_hold().move_by_offset(8, 8).pause(0.1)
     .move_to_element_with_offset(board.card(two), 0, 40).pause(0.1).move_by_offset(1, 1).pause(0.1).perform())
    board.until(lambda: lines(board) == [f"drop-below {two}"], "no line under the last card")
    ActionChains(board.driver).release().perform()
    shows(board, "Estimate", [two, one])
    assert lines(board) == []


def test_a_line_shows_where_a_finger_drops_a_card(board):
    one, two = board.tickets
    # the finger has to go down and up in one go, so the page remembers the lines it showed in between
    board.driver.execute_script("""
        window.lines = []
        new MutationObserver((changes) => changes.forEach(({ target }) => {
          if (/^drop-/.test(target.className)) window.lines.push(target.className + ' ' + target.dataset.ticket)
        })).observe(document.querySelector('.board'), { subtree: true, attributeFilter: ['class'] })""")
    board.touch_drag(board.card(one), board.card(two), y=40)
    shows(board, "Estimate", [two, one])
    assert board.driver.execute_script("return window.lines.at(-1)") == f"drop-below {two}"
    assert lines(board) == []


def test_drag_a_ticket_with_a_finger(board):
    one, two = board.tickets
    board.touch_drag(board.card(one), board.column("Working"), y=200)
    shows(board, "Working", [one])
    board.until(lambda: {"ticketId": one, "columnId": "work"} in board.get("/board")["placements"], "the move was not saved")
    board.not_see("Grand total")  # letting go doesn't open the ticket
    board.touch_drag(board.card(two), board.column("Working"), y=200, hold=0)  # a swipe
    shows(board, "Estimate", [two])


def test_a_finger_at_the_edge_scrolls_the_board(board):
    one, two = board.tickets
    board.post("/board", {"columns": [{"id": f"c{n}", "name": f"Step {n}"} for n in range(10)], "placements": []})
    board.reload()
    card = board.card(one)
    area = board.driver.find_element("css selector", ".board")
    scrolled = lambda: board.driver.execute_script("return document.querySelector('.board').scrollLeft")
    assert scrolled() == 0
    actions = ActionBuilder(board.driver, mouse=PointerInput("touch", "finger"), duration=300)
    (actions.pointer_action.move_to(card, 0, 0).pointer_down().pause(0.6)
     .move_to(area, area.size["width"] // 2 - 10, 0).pause(1.5).pointer_up())
    actions.perform()
    shows(board, "Estimate", [two])
    assert scrolled() > 200


def test_an_unpaid_ticket_cannot_go_to_invoice(board):
    one, two = board.tickets
    board.drag(board.card(one), board.column("Invoice"), y=200)
    board.answer("fully paid")
    shows(board, "Invoice", [])
    shows(board, "Estimate", [one, two])


def test_add_a_column(board):
    board.click("+ Add column")
    board.fill("Column name", "working")
    board.click("Add column")
    board.see("You already have a column with that name.")
    board.fill("Column name", "Waiting")
    board.click("Add column")
    board.column("Waiting")
    board.until(lambda: len(board.get("/board")["columns"]) == 2, "the column was not saved")
    board.reload()
    board.column("Waiting")


def test_reorder_and_delete_columns(board):
    one, _ = board.tickets
    board.post("/board", {"columns": [{"id": "work", "name": "Working"}, {"id": "wait", "name": "Waiting"}],
                          "placements": [{"ticketId": one, "columnId": "work"}]})
    board.reload()
    board.open("Shops")
    board.click("Move Waiting up")
    board.until(lambda: [c["id"] for c in board.get("/board")["columns"]] == ["wait", "work"], "the order was not saved")
    board.click("Delete", nth=1)
    board.see("Move the 1 ticket(s) out of “Working” before deleting it.")
    board.click("Delete", nth=0)
    board.answer("Delete the empty “Waiting” column?")
    board.not_see("Waiting")
    board.open("Workflow")
    board.column("Working")
    assert "Waiting" not in board.words()


def test_search_and_tags(board):
    one, two = board.tickets
    board.click("Add tag")
    board.fill("Tag name", "Rush")
    board.click("Color #c81e1e")
    board.click("Add")
    board.see("Rush")
    board.until(lambda: not board.window().find_elements("css selector", ".tag-form"), "the tag form did not close")
    board.click("Add tag")
    board.click("Remove tag Rush")
    board.not_see("Rush")
    board.fill("Search tickets", "rotate")
    shows(board, "Estimate", [two])
    board.fill("Search tickets", f"#{one}")
    shows(board, "Estimate", [one])
    board.fill("Search tickets", "zzz")
    board.see("No tickets match “zzz”.")
    board.click("Clear search")
    shows(board, "Estimate", [one, two])
