# VELORA
Core release: catalogue (30 demo products), search, category filter, sort, pagination, product page, browser cart, accounts, Cash on Delivery checkout with transactional stock, order history.

## Run (Node 20.6+)
1. Create a MongoDB Atlas cluster (transactions need a replica set) and allow your IP.
2. `cp .env.example .env` and fill it in.
3. `npm run setup && npm run seed`
4. In two terminals: `npm run server` and `npm run client`, then open http://localhost:5173

## API
POST /api/auth/register, login, logout; GET /api/auth/me
GET /api/products, /api/products/:id
POST /api/orders; GET /api/orders/my-orders

## Deploy
Render: root `server`, build `npm i`, start `npm start`, set the env vars and NODE_ENV=production.
Vercel: root `client`. Add `client/vercel.json` rewrites, in this order: `/api/:path*` to `https://YOUR-API.onrender.com/api/:path*`, then `/(.*)` to `/index.html`.

## Not built yet
Admin dashboard and admin APIs, wishlist, reviews, database cart sync, password reset and profile editing, size/color/price filters, related products, collection and info pages, newsletter, image uploads, email, automated tests.
