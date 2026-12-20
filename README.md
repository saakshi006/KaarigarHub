

# Kaarigar Hub

Kaarigar Hub is a full-stack marketplace demo connecting artisans and buyers. It features a static HTML/JS frontend backed by a Node.js/Express REST API and a PostgreSQL database located in `kaarigar-hub-backend/`. Demo checkout supports Cash on Delivery; online payments are not processed.

## Features

- **Artisan Dashboard:** Register as an artisan, manage your profile, and publish products.
- **Buyer Experience:** Browse products, view artisan profiles, manage a shopping cart, and place Cash on Delivery orders.
- **Messaging:** Direct messaging between buyers and artisans.
- **Authentication:** User registration and login powered by JWT.

## Tech Stack

- **Frontend:** HTML, CSS, JavaScript (`api-config.js`, `api.js`)
- **Backend:** Node.js, Express (`kaarigar-hub-backend/`)
- **Database:** PostgreSQL

## Project Structure

- `/` — Static HTML pages (`index.html`, `products.html`, `product-details.html`, `checkout.html`, `dashboard.html`, `login.html`, `messages.html`, `artisan-profile.html`) and API client scripts.
- `kaarigar-hub-backend/` — Node.js API server, routes, controllers, middleware, database configuration, and setup SQL.

## Run Locally

1. Create a PostgreSQL database.
2. Copy `kaarigar-hub-backend/.env.example` to `kaarigar-hub-backend/.env` and fill in your database credentials and a private `JWT_SECRET`. *(Never commit `.env` files or real credentials.)*
3. On a fresh database only, initialize the schema by running `kaarigar-hub-backend/setup/database.sql`. **Note: This script drops existing tables before recreating them.**
4. From the project root, install dependencies and start the API:

   ```powershell
   cd kaarigar-hub-backend
   npm ci
   npm start
