# The Literary Haven

> **"Every Book Opens a New World."**

**The Literary Haven** is a full-stack editorial online bookstore built as a comprehensive BCA major project. It pairs a serene, bookshop-inspired storefront with a normalized 19-table PostgreSQL relational database, Firebase Authentication with role-based access control, a personalized reader dashboard, a Chart.js-powered Admin Dashboard, and **Lumi** — an AI reading companion powered by the Google Gemini API and grounded strictly in the live store catalogue.

---

## Table of Contents

1. [Features Overview](#features-overview)
2. [Brand Identity & Design System](#brand-identity--design-system)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Relational Database Schema](#relational-database-schema)
6. [API Endpoints Reference](#api-endpoints-reference)
7. [Gemini AI Integration (Lumi)](#gemini-ai-integration-lumi)
8. [Security Architecture](#security-architecture)
9. [Environment Configuration](#environment-configuration)
10. [Local Setup & Running (Windows / macOS / Linux)](#local-setup--running-windows--macos--linux)
11. [Testing Guide & Sample Coupons](#testing-guide--sample-coupons)
12. [BCA Project Module Explanation](#bca-project-module-explanation)

---

## Features Overview

### 1. Editorial Storefront (Home)
- Full-width split hero banner with custom bookstore photography and direct catalogue search.
- Tabbed shelf collections: **Featured**, **Bestsellers**, **New Arrivals**, **Trending**, and **Staff Picks**.
- Browse directory covering all **16 literary genres** with live title counts.
- **Featured Authors** showcase linked directly to author search results.
- Dedicated invitation section for **Lumi** with one-click starter prompts.
- Newsletter subscription form persisted to PostgreSQL (`subscriptions` table).

### 2. Explore Books Catalogue
- Search across titles, authors, genres, and synopses.
- Filter by any of the **16 genres**: Fiction, Romance, Mystery, Thriller, Crime, Fantasy, Horror, Science Fiction, Self-Help, Biography, History, Classics, Poetry, Adventure, Young Adult, and Philosophy.
- Sort by **Most Popular**, **Highest Rated**, **Newest Arrivals**, **Price: Low to High**, and **Price: High to Low**.
- Price-range slider filter and server-backed pagination.
- Quick wishlist toggling and one-click Add to Bag directly from book cards.

### 3. Book Details Page
- Sticky book cover presentation alongside a contiguous purchase module.
- Shows genre, format, publication year, price, discount percentage, stock count, and aggregate ratings.
- Quantity selector, Add to Bag, Save to Wishlist, and Save to Reading List (for signed-in users).
- Bibliographic metadata table (publisher, pages, language, ISBN).
- **Customer Reviews**: verified readers can submit 1–5 star ratings and reviews; aggregate ratings update automatically.
- **Readers Also Enjoyed**: contextual similar-book recommendations.

### 4. My Reading Space (User Dashboard)
- **Overview**: quick counters for wishlist, orders, reading lists, and reviews, plus **Recently Viewed** and **Recommended for You** shelves.
- **Wishlist**: saved books with instant remove or move-to-bag actions.
- **Orders**: complete order history with reference numbers, payment mode, line items, totals, and live order status.
- **Reading Lists**: create/delete custom reading lists and track books inside them.
- **My Reviews**: view all reviews authored by the user.
- **Profile & Preferences**: edit full name, username, short reader bio, and favourite genres (used to personalize recommendations).

### 5. Shopping Bag & Demo Sandbox Checkout
- Slide-over bag drawer with quantity steppers, item removal, free shipping threshold ($40.00), and coupon validation.
- Safe **Demo Checkout Sandbox** supporting *Demo Card Sandbox* and *Cash on Delivery*. No real card details are ever collected or stored.
- Atomic order creation verifies live stock, deducts inventory, increments sales counts, applies coupon usage limits, and clears the bag.

### 6. Lumi — Your AI Reading Companion
- Floating chat button opening a mobile-friendly conversational drawer.
- Powered by the server-side `@google/genai` Interactions API (`gemini-helium`).
- Grounded strictly in the live PostgreSQL catalogue (never invents prices, titles, or stock quantities).
- Returns structured JSON responses with interactive book recommendation cards that link directly to Book Details and Add to Bag.
- Suggested follow-up prompts, typing indicator, persistent conversation history for signed-in users, and clear-conversation action.

### 7. Admin Dashboard (Role-Protected)
- KPI overview: Total Users, Total Books, Total Genres, Total Orders, Total Revenue, and Lumi Conversations.
- **Chart.js** interactive bar charts: *Revenue by Genre* and *Monthly Order Revenue*.
- **Low-Stock Alerts** (books with 6 or fewer copies remaining).
- **Lumi AI Usage Metrics**: total conversations, messages, and AI replies.
- Management modules:
  - **Books & Stock**: add new books, adjust stock (`-1` / `+5`), delete books.
  - **Genres**: view counts and create new categories.
  - **Orders**: review customer orders and update statuses (`Confirmed`, `Processing`, `Shipped`, `Delivered`, `Cancelled`).
  - **Reviews**: approve, hide, or delete customer reviews.
  - **Users**: view registered readers and suspend/restore accounts.
  - **Coupons**: create and track discount codes.

---

## Brand Identity & Design System

| Token | HEX | Usage |
| :--- | :--- | :--- |
| Midnight Navy | `#0D1B2A` | Navigation bar, hero backdrop, footer, primary dark accents |
| Deep Slate Blue | `#1B263B` | Secondary dark sections (Lumi spotlight), hover surfaces |
| Dusty Blue | `#415A77` | Primary buttons, links, chart series |
| Sage Green | `#778D7A` | Star ratings, availability highlights, secondary chart series |
| Warm Sand | `#D4C4A8` | Hairline borders, foil cover frames, card dividers |
| Ivory Cream | `#F4F1DE` | Main page canvas, high-contrast light text on navy |

- **Typography**: `Playfair Display` (editorial serif headings), `Plus Jakarta Sans` (body prose and UI controls), and `IBM Plex Mono` (ISBNs, order references, tabular numerals).
- **Book Covers**: Generated studio photography for flagship titles combined with custom clothbound-style SVG/CSS edition covers for the rest of the catalogue so every card maintains a consistent `3:4` aspect ratio.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React icons, Chart.js (`react-chartjs-2`).
- **Backend**: Node.js, Express 4 (`tsx server.ts`), Zod request validation.
- **Database**: PostgreSQL (Cloud SQL for PostgreSQL) with **Drizzle ORM** (`drizzle-orm`, `drizzle-kit`, `pg`).
- **Authentication**: Firebase Authentication (Google Sign-In) with server-side ID token verification via `firebase-admin`.
- **AI Integration**: Official `@google/genai` SDK using the server-side Interactions API (`gemini-helium`).

---

## Project Structure

```text
.
├── server.ts                       # Express API server + Vite dev middleware / static prod server
├── index.html                      # HTML entry point, SEO/OpenGraph tags, Google Fonts
├── metadata.json                   # Application identity and server-side Gemini capability flag
├── package.json                    # Dependencies and scripts (dev, build, start, lint)
├── tsconfig.json                   # TypeScript configuration
├── vite.config.ts                  # Vite React + Tailwind v4 configuration
├── .env.example                    # Environment variable template (no real secrets)
├── firebase-applet-config.json     # Firebase client & project config
└── src/
    ├── main.tsx                    # React root mount
    ├── index.css                   # Tailwind v4 theme variables & editorial base rules
    ├── App.tsx                     # App shell, navigation bar, state sync, route views
    ├── assets/images/              # Generated editorial hero & flagship book cover photos
    ├── components/
    │   ├── BookCover.tsx           # Photo + clothbound SVG book cover renderer
    │   ├── BookCard.tsx            # Uniform editorial book card
    │   ├── HomeView.tsx            # Landing page, hero, shelves, 16 genres, authors, newsletter
    │   ├── ExploreView.tsx         # Full catalogue with search, filters, sort & pagination
    │   ├── BookDetailsView.tsx     # Book details, purchase module, reviews & similar books
    │   ├── DashboardView.tsx       # "My Reading Space" personal dashboard
    │   ├── AdminView.tsx           # Role-protected admin panel with Chart.js analytics
    │   ├── CartDrawer.tsx          # Slide-over shopping bag & demo sandbox checkout
    │   └── LumiChatWidget.tsx      # Floating Lumi AI Reading Companion drawer
    ├── db/
    │   ├── index.ts                # Lazy pg.Pool + Drizzle instance (SQL_* env vars)
    │   ├── schema.ts               # Normalized 19-table PostgreSQL schema + relations
    │   ├── drizzle.config.ts       # Drizzle Kit migration config
    │   └── seed.ts                 # Idempotent seed (16 genres, 12 authors, 18 books, coupons)
    ├── lib/
    │   ├── types.ts                # Shared TypeScript interfaces & currency helper
    │   ├── catalog.ts              # Server-side enriched book query helper
    │   ├── firebase.ts             # Client Firebase Auth + Bearer token fetch helpers
    │   ├── firebase-admin.ts       # Server Firebase Admin ID token verifier
    │   └── gemini.ts               # Server-side Gemini Interactions API helper for Lumi
    └── middleware/
        └── auth.ts                 # optionalAuth, requireAuth, requireAdmin & DB user sync
```

---

## Relational Database Schema

The PostgreSQL database defines **19 normalized tables** with primary keys, foreign keys, unique constraints, indexes, and timestamps (defined in `src/db/schema.ts`):

| Table | Purpose |
| :--- | :--- |
| `roles` | Role definitions (`admin`, `customer`) |
| `users` | Registered readers linked by Firebase `uid`, unique email & username, `role_id` |
| `genres` | 16 bookstore categories with unique slug and accent hex |
| `authors` | Author profiles, biographies, nationalities, featured flag |
| `books` | Complete book records (ISBN, pricing, discount, stock, ratings, flags) |
| `book_authors` | Many-to-many join linking books and authors |
| `wishlist` | User-specific saved books (unique per user & book) |
| `cart` | One persistent shopping bag per user |
| `cart_items` | Line items inside each user's shopping bag |
| `coupons` | Discount codes, min order rules, usage limits, expiry |
| `orders` | Placed orders with shipping snapshot, payment mode, status, totals |
| `order_items` | Historical snapshot of purchased books, prices, and quantities |
| `reviews` | Customer ratings (1–5), headlines, comments, moderation flag |
| `reading_lists` | Custom user-created reading collections |
| `reading_list_items` | Books saved to reading lists with reading status |
| `user_preferences` | Favourite genre IDs, recently viewed book IDs, newsletter preference |
| `chatbot_conversations` | Lumi conversation sessions (linked to user when signed in) |
| `chatbot_messages` | Individual messages & recommended book IDs for history/analytics |
| `subscriptions` | Newsletter email subscriptions |

Seeding runs lazily and idempotently on the first API request (`src/db/seed.ts`), populating **16 genres**, **12 authors**, **18 books**, **3 discount coupons**, and initial reader reviews without duplicating records.

---

## API Endpoints Reference

### Public Catalogue
- `GET /api/health` — Server health check.
- `GET /api/home` — Curated homepage shelves, genres with counts, and featured authors.
- `GET /api/genres` — All genres with book counts.
- `GET /api/books?q=&genre=&sort=&minPrice=&maxPrice=&page=&pageSize=` — Search, filter, sort, and paginate catalogue.
- `GET /api/books/:id` — Book details, approved reviews, and similar books.
- `POST /api/newsletter` — Subscribe an email to the weekly dispatch.

### Authenticated Reader Routes (`Authorization: Bearer <idToken>`)
- `GET /api/auth/me` — Sync and return the current user profile and preferences.
- `PUT /api/user/profile` — Update name, username, bio, and favourite genres.
- `POST /api/user/recently-viewed` — Record a viewed book in user preferences.
- `GET /api/user/dashboard` — Fetch wishlist, orders, reading lists, reviews, recently viewed, and personalized picks.
- `GET /api/wishlist`, `POST /api/wishlist`, `DELETE /api/wishlist/:bookId` — Manage wishlist.
- `POST /api/reading-lists`, `DELETE /api/reading-lists/:listId` — Create/delete reading lists.
- `POST /api/reading-lists/:listId/items`, `DELETE /api/reading-lists/:listId/items/:bookId` — Manage books in a reading list.
- `POST /api/books/:id/reviews` — Submit a review and recalculate the book's average rating.
- `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:bookId`, `DELETE /api/cart/items/:bookId` — Shopping bag operations.
- `POST /api/coupons/validate` — Validate a coupon code against the bag subtotal.
- `POST /api/orders` — Place a sandbox order and deduct stock atomically.

### Lumi AI Assistant
- `POST /api/chatbot/message` — Send a reader query (`optionalAuth`, rate-limited to 15 requests/min). Returns grounded reply, matching book records, and follow-up prompts.
- `GET /api/chatbot/history` — Retrieve saved chat history for signed-in users.
- `DELETE /api/chatbot/history` — Clear the signed-in user's conversation history.

### Admin Routes (`requireAuth` + `requireAdmin`)
- `GET /api/admin/overview` — KPIs, Chart.js datasets, low-stock alerts, recent orders/users, and Lumi usage metrics.
- `POST /api/admin/books`, `PUT /api/admin/books/:id`, `DELETE /api/admin/books/:id` — Manage catalogue & stock.
- `POST /api/admin/genres` — Create new genres.
- `GET /api/admin/users`, `PATCH /api/admin/users/:id` — View readers and toggle active status.
- `GET /api/admin/orders`, `PATCH /api/admin/orders/:id` — View orders and update fulfilment status.
- `GET /api/admin/reviews`, `PATCH /api/admin/reviews/:id`, `DELETE /api/admin/reviews/:id` — Moderate reviews.
- `GET /api/admin/coupons`, `POST /api/admin/coupons`, `PATCH /api/admin/coupons/:id`, `DELETE /api/admin/coupons/:id` — Manage coupons.

---

## Gemini AI Integration (Lumi)

All Gemini calls happen exclusively on the backend in `src/lib/gemini.ts`:
- Uses `@google/genai` with `ai.interactions.create({ model: 'gemini-helium', ... })`.
- Passes the live PostgreSQL catalogue (exact IDs, titles, authors, genres, prices, discounts, stock counts, ratings, and summaries) inside `system_instruction`.
- Enforces structured JSON output via `response_format` containing `{ reply, recommendedBookIds, followUpPrompts }`.
- Validates every returned book ID against the live catalogue before sending interactive recommendation cards to the browser.
- Stores conversation records in `chatbot_conversations` and `chatbot_messages` so signed-in users keep their history and admins can monitor usage.
- Protects the endpoint with per-user / per-IP rate limiting (15 requests/minute).

---

## Security Architecture

- **Server-Side Secrets**: `GEMINI_API_KEY` and all `SQL_*` credentials live strictly in server environment variables and are never sent to the browser.
- **Cryptographic Token Verification**: Protected endpoints verify Firebase ID tokens using `firebase-admin` before resolving user records.
- **Role-Based Access Control**: Admin routes enforce both `requireAuth` and `requireAdmin`. The first authenticated user (or the account matching `ADMIN_EMAIL`) is assigned the `admin` role automatically; subsequent accounts receive `customer`.
- **SQL Injection Prevention**: Every database read/write uses parameterized Drizzle ORM queries.
- **Input Validation**: Mutation payloads are validated with `zod` schemas on the server (prices, quantities, emails, ratings, slugs, and status enums).
- **Safe Error Handling**: Internal database errors are logged server-side and returned as sanitized HTTP responses without exposing schema or connection details.
- **No Sensitive Card Storage**: Checkout uses an explicit demo sandbox / Cash on Delivery flow; payment card numbers are never requested or stored.

---

## Environment Configuration

Copy `.env.example` to `.env` and populate the values for your environment:

```env
# Server-side Gemini API key
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# Public URL of the running application
APP_URL="http://localhost:3000"

# PostgreSQL connection parameters (injected automatically in AI Studio Cloud SQL)
SQL_HOST="127.0.0.1"
SQL_USER="your_db_user"
SQL_PASSWORD="your_db_password"
SQL_DB_NAME="literary_haven"
SQL_ADMIN_USER="your_db_admin_user"
SQL_ADMIN_PASSWORD="your_db_admin_password"

# Optional: designate a specific email to receive Admin access on first sign-in
ADMIN_EMAIL="admin@example.com"
```

---

## Local Setup & Running (Windows / macOS / Linux)

### Prerequisites
- **Node.js 20+** installed (`node -v` to verify).
- A **PostgreSQL 14+** database (locally or via Cloud SQL).
- A valid **Firebase project** with Google Sign-In enabled (`firebase-applet-config.json`).
- A **Google Gemini API key** configured in `.env`.

### Step-by-Step Instructions (Windows PowerShell / Command Prompt)

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create your `.env` file**
   ```powershell
   copy .env.example .env
   ```
   Open `.env` and enter your PostgreSQL credentials and `GEMINI_API_KEY`.

3. **Push the database schema**
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts --force
   ```

4. **Start the development server** (runs Express API + Vite frontend on port `3000`)
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser. The catalogue seeds automatically on the first request.

5. **Type-check and build for production**
   ```bash
   npm run lint
   npm run build
   npm start
   ```

> **Note for AI Studio Build**: Inside AI Studio, Cloud SQL PostgreSQL, Firebase Google Sign-In, and `GEMINI_API_KEY` are provisioned automatically—simply click **Sign In** in the preview to sync your account and explore all features.

---

## Testing Guide & Sample Coupons

### Sample Discount Coupons
| Code | Discount | Minimum Order | Description |
| :--- | :--- | :--- | :--- |
| `HAVEN15` | 15% off | $20.00 | Welcome discount for first-time readers |
| `AUTUMN10` | 10% off | None | Seasonal savings on any order |
| `SCHOLAR20` | 20% off | $45.00 | Curated bundle offer on orders over $45 |

### Suggested Verification Flow
1. **Home & Search**: Switch between curated shelf tabs, browse any genre, and search for an author or title.
2. **Explore Filters**: Filter by genre (e.g., *Mystery*), adjust the max price slider, and test sorting options.
3. **Authentication**: Click **Sign In** with Google. The first signed-in user automatically receives the `Admin` tab in the navigation bar.
4. **Book Details & Reviews**: Open a book, adjust quantity, save it to your wishlist, submit a star review, and verify the rating count updates.
5. **Cart & Demo Checkout**: Open the Bag drawer, apply `HAVEN15`, complete the demo checkout form, and confirm the order reference appears in **My Reading Space → Orders**.
6. **Admin Dashboard**: Open **Admin** to inspect Chart.js charts, low-stock alerts, update your newly placed order's status, add a new book, or create a coupon.
7. **Lumi AI**: Click **Ask Lumi**, try *"Suggest a romantic book with a happy ending."* or *"Recommend fantasy books for beginners."*, and verify the returned cards match live catalogue pricing and stock.

---

## BCA Project Module Explanation

- **Presentation Layer (`src/components/*`)**: Modular React components implementing the editorial design system, responsive grids, interactive forms, drawers, and Chart.js visualizations.
- **Application & Routing Layer (`server.ts`)**: REST API built with Express that handles validation (`zod`), authentication middleware, business logic (stock checks, coupon calculation, rating aggregation), and Vite integration.
- **Data Access Layer (`src/db/*`, `src/lib/catalog.ts`)**: Strongly typed Drizzle ORM schema, lazy connection pooling, idempotent seeding, and reusable enrichment queries joining books, genres, and authors.
- **Security & Identity Layer (`src/lib/firebase*.ts`, `src/middleware/auth.ts`)**: Google Sign-In on the client paired with server-side cryptographic ID token verification and role-based access enforcement.
- **AI Recommendation Layer (`src/lib/gemini.ts`, `LumiChatWidget.tsx`)**: Grounded retrieval-augmented prompt construction passing live PostgreSQL inventory to Gemini and returning structured book recommendation objects.

---

## License

Built for educational and demonstration purposes as **The Literary Haven — Every Book Opens a New World.**
