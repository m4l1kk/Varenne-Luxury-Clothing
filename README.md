# Varenne: Luxury Clothing Web Shop

Web Programming course project. Varenne is an online boutique for a luxury clothing brand:
customers browse the collection, view products, manage a shopping bag, check out and track orders;
admins manage every entity of the shop from a dashboard.

> **Status:** Milestone 4: JWT sign-in with two roles (customer, admin), auth middleware (401/403), request and error
> logging, and every page connected to the REST API with AJAX.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Bootstrap 5.3, Bootstrap Icons, vanilla JavaScript (hash-routed SPA) |
| Backend | PHP 8, FlightPHP 3 (REST routes), PDO, MySQL/MariaDB, Composer |
| Auth | JWT (HS256) with firebase/php-jwt, passwords hashed with `password_hash()` |
| API docs | OpenAPI 3 generated with swagger-php, shown with Swagger UI |
| External API | Frankfurter (ECB exchange rates) for the product price in other currencies |
| Local server | XAMPP (Apache + MySQL) |

## Project structure

```
Foundations-of-Frontend/
├── frontend/
│   ├── index.html          # SPA shell: navbar, <main id="app">, footer
│   ├── css/style.css       # Theme (black / ivory / gold)
│   ├── js/app.js           # View loader, hash router with role guards, page logic
│   ├── js/api.js           # api() for every AJAX call, keeps the JWT, handles 401
│   ├── js/admin.js         # Admin dashboard: create, edit, delete for all 10 entities
│   ├── js/data.js          # Visual presets only (icons, tones, colour swatches)
│   ├── views/              # One HTML template per view (home, shop, product, cart, ...)
│   └── assets/img/         # Static assets
├── backend/
│   ├── dao/                # Database.php, BaseDao.php and one DAO per table
│   ├── database/           # varenne.sql (schema + sample data)
│   ├── services/           # Business logic and validation, one service per entity
│   ├── routes/             # FlightPHP routes with OpenAPI comments, one file per entity
│   ├── public/v1/docs/     # Swagger UI (index.html) and swagger.php (OpenAPI JSON)
│   ├── utils/Logger.php    # Writes logs/info.log and logs/error.log
│   ├── tests/              # dao_test.php (DAO layer) and api_test.php (every endpoint over HTTP)
│   ├── middleware/         # AuthMiddleware (JWT, roles, 401/403) and RequestLogger (info.log)
│   ├── config/             # config.example.php committed, config.php ignored
│   ├── logs/               # ignored by Git
│   ├── composer.json       # flightphp/core, zircote/swagger-php, firebase/php-jwt (vendor/ is not committed)
│   └── index.php           # Starts Flight, registers services, loads routes, handles errors
├── docs/
│   ├── ERD.md              # Entity-relationship diagram and keys
│   └── AI_LOG.md           # AI assistant usage log
├── .github/
│   ├── agents/             # Frontend, Backend and Reviewer agents
│   └── skills/update-ai-log/
├── AGENTS.md               # Rules for AI assistants working in this repo
└── .gitignore
```

## How the SPA works

- `index.html` contains only the shell. When the page first opens, `js/app.js` fetches **every** file in
  `views/` once and injects each one as a `<section id="viewName">`.
- Navbar links use IDs (`#home`, `#shop`, `#about`, `#contact`, ...). On `hashchange` the router only
  shows the matching section and hides the others, so there are no page reloads and no repeated requests.
- Product pages use `#product/{id}`.

| View | Hash | Purpose |
|---|---|---|
| Home | `#home` | Hero, categories, featured products |
| Collection | `#shop` | Product grid with category filters |
| Product | `#product/{id}` | Details, sizes, colours, reviews, **external API slot** |
| Bag | `#cart` | Cart items, summary, checkout form |
| Sign in / Register | `#login`, `#register` | Auth forms with validation |
| Profile | `#profile` | Details, order history, addresses, wishlist (signed-in users) |
| Dashboard | `#dashboard` | Admin stats and a tab with create, edit and delete for each of the 10 entities (admin only) |
| About / Contact | `#about`, `#contact` | Brand story, client care form |

**External API feature:** on the product page, the box marked `data-external-api="currency-converter"` lets the
customer pick USD, GBP, CHF or BAM. `js/app.js` calls `GET backend/products/{id}/prices` (AJAX); the backend asks
[Frankfurter](https://frankfurter.dev) for today's ECB rates (5 second timeout) and works out BAM from its fixed rate
(1 EUR = 1.95583 BAM). If Frankfurter is down, the failure is written to `backend/logs/error.log`, the API answers
503 with a friendly message, the page shows it and the shop keeps working in EUR.

## Running locally

1. Clone the repository into `C:\xampp\htdocs\` (or any web server root).
2. Start Apache in XAMPP.
3. Open `http://localhost/<path-to-repo>/frontend/`.

The views are loaded with `fetch()`, so the site must be opened through a web server, not by
double-clicking `index.html` (`file://` blocks the requests).

### Database and backend

1. Start MySQL in XAMPP and import `backend/database/varenne.sql` in phpMyAdmin (Import tab).
   This creates the `varenne` database with sample data.
2. Copy `backend/config/config.example.php` to `backend/config/config.php` and fill in your database
   user and password and a random `JWT_SECRET` of at least 32 characters. `config.php` is git-ignored.
3. Install the PHP packages: in `backend/`, run `composer install` (creates `backend/vendor/`).
4. Check the DAO layer: `php backend/tests/dao_test.php` should print `0 failed`.
5. Check the API (Apache and MySQL running): `php backend/tests/api_test.php` should print `0 failed`.

The API answers at `http://localhost/<path-to-repo>/backend/` (for example `GET /products`); `backend/.htaccess`
sends every request to `index.php`, so Apache needs `mod_rewrite` (on by default in XAMPP).

### API documentation (Swagger)

Open `http://localhost/<path-to-repo>/backend/public/v1/docs/`. Every endpoint can be tried there with
"Try it out". The OpenAPI JSON itself is at `backend/public/v1/docs/swagger.php`.

## Test accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@varenne.com` | `Admin123!` |
| Customer | `amina@example.com` | `Customer123!` |

The other sample customers (`luca@`, `sara@`, `emir@example.com`) use the same customer password.

## Authentication and roles (Milestone 4)

- **Sign in / sign up:** `#login` sends `POST /auth/login`, `#register` sends `POST /auth/register` (new accounts are
  always customers). The API answers with a JWT that is valid for 24 hours; `js/api.js` keeps it (localStorage with
  "Remember me", otherwise sessionStorage) and sends it as `Authorization: Bearer <token>`.
- **Middleware:** `backend/middleware/AuthMiddleware.php` reads the token before every request. Each route then
  says who may call it. No or invalid token: **401**. Valid token but wrong role or someone else's data: **403**.

| Who | Can do |
|---|---|
| Guest | Browse categories, products, variants, reviews and converted prices; sign in or sign up |
| Customer | Everything a guest can, plus their own bag, checkout, orders, addresses, wishlist, reviews and profile |
| Admin | Everything, plus creating, reading, editing and deleting every entity from the dashboard |

The frontend hides the Dashboard link and guards `#profile` and `#dashboard`, but the real protection is the API:
a customer who calls an admin endpoint directly still gets 403.

## Logging

`backend/logs/` (git-ignored) has two files written by `backend/utils/Logger.php`:

- `info.log`: one line per request from `RequestLogger`, for example
  `[2026-12-20 02:06:07] INFO GET /users 403 user=2 role=customer 1ms ip=::1`, plus successful sign-ins, new sign-ups
  and calls to the external API.
- `error.log`: unexpected server and database errors (the client only gets a generic message), rejected requests
  (401/403), failed sign-ins and external API failures.

Request bodies, passwords and tokens are never logged. `backend/.htaccess` blocks `logs/`, `config/` and `database/`
in the browser (403).

## Database

10 entities: users, addresses, categories, products, product_variants, cart_items, wishlist_items,
orders, order_items, reviews. The diagram, foreign keys and delete rules are in [docs/ERD.md](docs/ERD.md);
the SQL is in [backend/database/varenne.sql](backend/database/varenne.sql). The DAO classes are described in
[backend/README.md](backend/README.md).

## Milestones

- [x] **M1:** Project structure, static SPA, draft ERD, README, AI setup
- [x] **M2:** MySQL database with sample data, DAO layer with a base DAO and CRUD for all 10 entities
- [x] **M3:** Services, FlightPHP routes, OpenAPI/Swagger, external API (Frankfurter)
- [x] **M4:** JWT authentication, roles, middleware, logging, connected frontend
- [ ] **M5:** Frontend MVC, validations, deployment

## AI usage

AI assistant rules are in [AGENTS.md](AGENTS.md); usage is logged in [docs/AI_LOG.md](docs/AI_LOG.md).
