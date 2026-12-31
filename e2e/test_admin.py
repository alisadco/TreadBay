from urllib.error import HTTPError
from urllib.request import Request, urlopen

import pytest

from conftest import ADMIN_BASE, ADMIN_EMAIL, BASE, PASSWORD


@pytest.mark.parametrize("path", ["/admin", "/api/admin/login", "/api//admin/login", "/api/%61dmin/login", "/api/x/../admin/login"])
def test_the_public_address_has_no_admin_page(admin, path):
    cookies = "; ".join(f"{c.name}={c.value}" for c in admin.cookies)
    request = Request(BASE + path, headers={"Cookie": cookies, "X-Admin-Site": "yes"})
    with pytest.raises(HTTPError) as refused:
        urlopen(request)
    assert refused.value.code == 404


def test_the_admin_runs_a_shop_from_code_to_shut_off(app):
    app.driver.get(ADMIN_BASE)  # goes to /admin; still signed in as someone else
    app.see("only opens for the site admin")
    app.click("Log out")
    app.fill("Email", ADMIN_EMAIL)
    app.fill("Password", PASSWORD)
    app.click("Log in")
    app.see("Code from your phone")
    app.fill("6-digit code", app.admin.phone_code(ahead=1))
    app.click("Continue")

    app.see("New code")
    app.fill("Trial days", 5)
    app.fill("Who it’s for", "Northside")
    app.click("Create code")
    app.see("Trial, 5 days, for Northside")
    code = app.find('//div[contains(@class, "made")]/strong').text

    # a shop opens with it, and is warned because the end is near
    app.new_account()
    app.shop = app.api("POST", "/api/shops", {"name": "Northside Tire", "phone": "", "registrationCode": code})["id"]
    owner = app.email
    app.reload()
    app.see("Your trial ends in 5 days")
    app.click("Enter a code")
    app.fill("Registration code", app.admin.code(kind="TRIAL", trialDays=30))
    app.click("Use code")
    app.not_see("Your trial ends")

    # the plug is pulled, and put back
    app.admin.send(f"/api/admin/shops/{app.shop}/turn", {"off": True})
    app.reload()
    app.see("Northside Tire is turned off", "Nothing was deleted")
    app.not_see("+ New ticket")
    app.admin.send(f"/api/admin/shops/{app.shop}/turn", {"off": False})
    app.click("Check again")
    app.see("+ New ticket")
    assert app.api("GET", "/api/auth/me")["email"] == owner

    # a new code opens it again too, without the admin
    app.admin.send(f"/api/admin/shops/{app.shop}/turn", {"off": True})
    app.reload()
    app.see("Northside Tire is turned off")
    app.click("Enter a code")
    app.fill("Registration code", app.admin.code())
    app.click("Use code")
    app.see("+ New ticket")


def test_the_admin_keeps_notes_on_a_shop(app):
    session = next(c.value for c in app.admin.cookies if c.name == "JSESSIONID")
    app.driver.delete_all_cookies()
    app.driver.add_cookie({"name": "JSESSIONID", "value": session})
    app.driver.get(ADMIN_BASE)
    app.open("Shops")
    app.fill("Search shops", app.email)
    app.click("Open Test Tires")
    app.fill("Write a note", "Pays by check")
    app.click("Add note")
    app.see("Pays by check")
    app.click("Turn off")
    app.answer("Turn off Test Tires?")
    app.see("Turned off.", "Turn back on")
    app.close()
    app.see("Test Tires", "Pays by check", "Turned off")
