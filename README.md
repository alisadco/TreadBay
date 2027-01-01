# TreadBay

A shop management app for tire shops: track each job from estimate to invoice.

> **Status:** In development, with a test copy running on a home server. Not ready for real customer or payment data.

## Features so far

**Accounts and shops**
- Register, log in and log out
- Reset a forgotten password with a link by email, or one the site admin makes
- Create, join, switch and leave shops
- Owner, manager and tech roles: whoever creates a shop owns it, and anyone who joins with the code starts as a tech
- Owners see everyone in the shop, set their roles, remove people and change the join code (removing someone changes it too); techs can't see Reports, delete tickets, or void or refund payments
- Font size setting

**Selling it to other shops**
- An admin page that only opens on the server's own network, for one account, with a code from an authenticator app
- Registration codes that give a trial, access until a date, or permanent access; each opens one shop or renews one
- When a shop's access ends it keeps working with a notice on the screen, until the admin turns it off
- Every shop with its owners, access and last use, plus private notes and a record of access changes
- Limits on wrong passwords and wrong codes

**Ticket board**
- Custom columns, plus built-in Estimate and Invoice
- Drag tickets between and within columns
- Reorder columns, and delete empty ones, from the Shops window
- Two people can work at once: a move only changes that ticket, and everyone's board catches up within 30 seconds
- An edit made from an older copy of a ticket is refused with a message, instead of overwriting someone else's
- Search by name, phone, vehicle, plate, service or ticket number
- Colored tags, service counts and the ticket's age on cards

**Notes on tickets**
- A chat on each ticket for the people in the shop; customers never see it and it is never printed
- A card shows how many notes are new to you, with the latest one, until you read them
- People delete their own notes; owners and managers can delete anyone's

**Customers and vehicles**
- Search customers by name, phone or email
- Contact and address details
- Multiple vehicles per customer, and shared vehicles
- Color, VIN, plate, trim and odometer in/out
- Customer and vehicle history

**Money**
- Service lines with a quantity, and totals, with discounts, surcharges and sales tax
- Canned services made of parts, labor and misc items
- Canned service search on a ticket, by name or tire size, with prices and how many the stock covers; the list stays open, and each tap on **Add** raises the quantity by one
- A4 receipts
- Card and cash payment records, including deposits
- A payment history that can't be deleted: owners and managers void mistakes and record refunds, with who, when and why
- Only fully paid tickets can move to Invoice

**Inventory**
- Stock that follows parts on tickets, min/max levels and a reorder report
- Tire size search that accepts `2256517`, `225/65R17` or `225 65 17`

**Vehicle lookup**
- VIN camera scanning and decoding
- Tire sizes that fit a ticket's vehicle, from Wheel-Size: factory and optional sizes, rims, pressures, bolt pattern and wheel torque
- One click on a size finds the canned services that use it

**Reports**
- Revenue, cost of parts and profit per day, week or month

## Planned

**Payments**
- [ ] Card processing through a provider such as Stripe or Square (never store card numbers)
- [x] Refunds and voids (as records; the app doesn't move money)
- [x] Sales tax, fees and discounts

**Messaging**
- [x] Text messaging with customers, with consent and opt-out
- [ ] Text "your car is ready" and estimate approval links

**Receipts and invoices**
- [x] Print receipts
- [ ] Create PDF estimates, invoices and receipts
- [ ] Email a PDF
- [ ] Text a link to a PDF
- [ ] Keep a fixed copy of each invoice as it was issued

**Canned services**
- [x] Services page where each shop sets names, prices and labor (replaces the temporary list)
- [x] Packages, such as a tire with mounting, balancing and disposal

**Inventory**
- [ ] Tires by brand, model, size and quantity
- [x] Stock deducted when used on a ticket
- [ ] Low-stock alerts, suppliers and cost tracking

**Vehicle lookup**
- [x] Camera VIN scanning
- [x] VIN decoding with the NHTSA vPIC database
- [x] Tire and wheel fitment from the Wheel-Size API
- [ ] License plate search through a plate-to-VIN service

## Suggested additions

- [ ] Appointment calendar
- [x] Owner, manager and technician roles
- [x] Remove someone from a shop
- [ ] Assign a technician to a ticket
- [ ] Digital inspections with photos, tread depth and tire pressure
- [ ] Customer signature to approve work
- [ ] Tire DOT numbers for recall tracking
- [ ] Seasonal tire storage
- [ ] Wheel torque check log
- [ ] Rotation and service reminders
- [ ] End-of-day cash drawer report
- [ ] Accounting export (QuickBooks or CSV)
- [ ] Activity log of who changed what
- [x] Automated tests, run by Jenkins before each update
- [ ] Automatic backups that have been tested by restoring one
- [x] Login attempt limits
- [ ] Approval for people who join with the code (attempts are limited, and owners can change the code)
- [ ] Online payment for subscriptions
- [x] Password reset

## Tech stack

| Area | Tool |
|---|---|
| Frontend | React, Vite, Storybook |
| Backend | Spring Boot, Java 21, Spring Security |
| Database | PostgreSQL, Flyway |
| Local setup | Docker Compose |

## Run it locally (Windows PowerShell)

You need Docker Desktop (running), JDK 21 or newer and Node.js.

```powershell
# from the project root
docker compose up -d

# terminal 1
cd backend
.\mvnw.cmd spring-boot:run

# terminal 2
cd frontend
npm install
npm run dev
```

To send texts and look up tire sizes, put these in `backend/.env` before starting the backend. Git ignores that file; never commit it. With the Twilio lines filled in, texts sent from your local copy are real.

```
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...
TWILIO_FROM_NUMBER=+1...
WHEELSIZE_API_KEY=...
```

Without a Wheel-Size key, everything but the tire size lookup works. Wheel-Size limits how many lookups a plan gets per day (its free plan is for testing only), and says each business needs its own subscription.

To try the admin page, also add `ADMIN_EMAIL=` with your account's email and open http://localhost:5173/admin. New shops then need a registration code.

Open http://localhost:5173 and create an account. For Storybook, run `npm run storybook` in `frontend`.

### Demo data

This needs Python 3. It asks for a login and shows which shop it will fill before it changes anything.

```powershell
# customers, cars, tires, services and tickets; adds only what is missing
python demo/add_demo_data.py http://localhost:5173

# replaces ALL inventory and canned services in the shop, and leaves customers, tickets and payments alone
python demo/add_demo_data.py --replace-stock http://localhost:5173
```

Leave out the address and it fills the live app instead. The old lists are saved to a file in your home folder before they are replaced. The tires, parts and services are in [demo/catalog.py](demo/catalog.py); prices and stock are made up.

### Tests

```powershell
# frontend
cd frontend
npm test
npm run lint

# backend; needs Docker
cd backend
.\mvnw.cmd verify

# the whole app in a real browser, from the project root
docker compose -p treadbay-e2e -f compose.e2e.yaml build
docker compose -p treadbay-e2e -f compose.e2e.yaml run --rm e2e
docker compose -p treadbay-e2e -f compose.e2e.yaml down -v
```

## Run it on a server

To run it on a TrueNAS server, tested and updated by Jenkins, see [deploy/README.md](deploy/README.md).

Database changes go in new files under `backend/src/main/resources/db/migration`. Don't edit a migration that has already run.
