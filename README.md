# Cafe Restaurant Ordering System

A MERN-stack web application for managing dine-in orders in a cafe. The system has two role-based views:

- **Waiter View:** Waiters select a table, add menu items to an order, update quantities, and send orders to the kitchen.
- **Cook / Admin View:** Kitchen staff can see incoming orders grouped by table and update their preparation status. Admin users can manage menu items and review or manage table orders.

> **Project status:** Final, working version. The full source is in `client/` (React + Vite) and `server/` (Express + MongoDB).

## Demo Login Details

These accounts are created by `npm run seed` (run inside the `server` folder). They are intentionally **not shown in the app UI**.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@cafe.com` | `admin123` |
| Cook | `cook@cafe.com` | `cook123` |
| Waiter | `waiter@cafe.com` | `waiter123` |

**First step after login:** sign in as admin and open **Payments**. If you use Razorpay, add its keys in the server settings (see below). Otherwise add your own UPI ID, and the bill QR will pay to it.

> Before real use, sign in as admin, open **Staff**, and change these passwords (Edit, enter a new password, Save). Better still, add your own admin account and remove the demo ones. Do not re-run `npm run seed` on a live database: it wipes users, tables, menu items, orders, and payments.

## Run everything as one app

The server now serves the website too. From the `cafe-ordering-system` folder:

```bash
npm run install:all   # first time only: installs both parts and builds the website
npm start       # runs the website and API together at http://localhost:5000
```

- MongoDB must be running, and `server/.env` filled in (including the Razorpay keys for customer ordering).
- For phones on the same Wi-Fi, open the "Phones on the same Wi-Fi" address shown at startup, sign in as admin and print the table QR codes from there. If that address changes, print them again. Allow Node.js through the firewall if asked.
- After changing anything in `client/`, run `npm run build` again.
- Hosting as one service (for example Render): leave Root Directory empty, Build `npm run install:all`, Start `npm start`, and add the settings from `server/.env` as environment variables. Leave `VITE_API_URL` empty.

## Table of Contents

- [Demo Login Details](#demo-login-details)
- [Key Features](#key-features)
- [User Roles](#user-roles)
- [Technology Stack](#technology-stack)
- [How the System Works](#how-the-system-works)
- [Suggested Project Structure](#suggested-project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Suggested API Endpoints](#suggested-api-endpoints)
- [Core Data Models](#core-data-models)
- [Order Status Flow](#order-status-flow)
- [Security and Validation](#security-and-validation)
- [Future Enhancements](#future-enhancements)

## Key Features

### Waiter Panel
- Secure login for waiter accounts.
- View available cafe tables and their current order status.
- Start a new order for a selected table.
- Browse menu items by category.
- Add items, change quantities, and remove items before submitting.
- Add special instructions or notes for individual items.
- Submit an order to the kitchen.
- View order progress and the final bill for a table.

### Cook / Admin Panel
- View incoming orders in a kitchen-friendly layout.
- See each order grouped by table number.
- View item names, quantities, notes, and order time.
- Update order status, for example: Pending, Preparing, Ready, and Served.
- Admin can create, edit, enable/disable, and remove menu items.
- Admin can view and manage orders for each table.
- View order totals and basic order history.

### Shared Features
- Role-based access to the correct panel.
- Central menu and order data stored in MongoDB.
- Responsive interface for desktops, tablets, and mobile devices.
- Clear order status indicators.

## User Roles

| Role | Permissions |
|---|---|
| Waiter | View tables and menu, create orders, add/remove items before submission, and view order progress. |
| Cook | View kitchen orders and update preparation status. |
| Admin | Manage menu items, view all table orders, and manage order records. |

You can combine **Cook** and **Admin** into one account type if your cafe has a small team. Keeping them as separate roles is preferable if cooks should not be able to change the menu or delete orders.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js |
| UI / Styling | CSS, Bootstrap, Tailwind CSS, or Material UI |
| Backend | Node.js |
| API | Express.js |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | JSON Web Tokens (JWT) |
| Password Security | bcrypt |
| API Testing | Postman |
| Version Control | Git and GitHub |

## How the System Works

1. A waiter signs in and opens the waiter panel.
2. The waiter selects a table and adds products from the menu.
3. The waiter reviews the order and submits it.
4. The backend saves the order in MongoDB with a `Pending` status.
5. The kitchen panel displays the new order and its table number.
6. A cook changes the status to `Preparing`, then `Ready`.
7. The waiter can see that the order is ready and serve it.
8. The order can then be marked as `Served` or `Completed`.
9. An admin can manage menu items and review orders across all tables.

## Suggested Project Structure

```text
cafe-ordering-system/
├── client/                         # React frontend
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── pages/
│       │   ├── Login.jsx
│       │   ├── WaiterDashboard.jsx
│       │   ├── KitchenDashboard.jsx
│       │   ├── AdminDashboard.jsx
│       │   ├── MenuManagement.jsx
│       │   └── TableOrders.jsx
│       ├── context/
│       ├── services/                # API calls
│       ├── utils/
│       ├── App.jsx
│       └── main.jsx
│
├── server/                         # Express backend
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   └── roleMiddleware.js
│   ├── models/
│   │   ├── User.js
│   │   ├── MenuItem.js
│   │   ├── Table.js
│   │   └── Order.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── menuRoutes.js
│   │   ├── tableRoutes.js
│   │   └── orderRoutes.js
│   ├── app.js
│   └── server.js
│
├── .gitignore
└── README.md
```

This is a suggested structure; you can change it to match your preferred React and Express architecture.

## Getting Started

### Prerequisites

Install the following before running the project:

- Node.js (LTS version recommended)
- npm
- MongoDB Community Server or a MongoDB Atlas database
- Git

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd cafe-ordering-system
```

### 2. Install backend dependencies

```bash
cd server
npm install
```

Create a `.env` file inside the `server` folder (see [Environment Variables](#environment-variables)).

### 3. Install frontend dependencies

Open another terminal:

```bash
cd client
npm install
```

### 4. Start the backend

From the `server` folder, run the command configured in your `package.json`. For example:

```bash
npm run dev
```

### 5. Start the frontend

From the `client` folder, run:

```bash
npm run dev
```

Open the local URL printed by Vite in your terminal (commonly `http://localhost:5173`).

> The exact scripts depend on your `package.json`. If you use Create React App instead of Vite, the frontend start command may be `npm start`.

## Environment Variables

Example `server/.env`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/cafe_ordering
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
```

- Replace `MONGODB_URI` with your MongoDB Atlas connection string if you use Atlas.
- Use a long, random `JWT_SECRET`.
- Set `CLIENT_URL` to the deployed frontend URL in production.
- Never commit `.env` files or real credentials to GitHub.

Add this to `.gitignore`:

```gitignore
node_modules/
.env
.env.*
!.env.example
dist/
build/
```

You may commit a `.env.example` containing placeholder values only.

## Suggested API Endpoints

These are proposed REST API routes. Implement and protect them according to your application.

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/login` | Sign in a user |
| GET | `/api/auth/me` | Get the authenticated user's profile |

### Menu

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/menu` | Authenticated users | Get active menu items |
| POST | `/api/menu` | Admin | Add a menu item |
| PUT | `/api/menu/:id` | Admin | Update a menu item |
| PATCH | `/api/menu/:id/availability` | Admin | Mark an item available/unavailable |
| DELETE | `/api/menu/:id` | Admin | Remove a menu item |

### Tables

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/tables` | Authenticated users | Get cafe tables |
| GET | `/api/tables/:id/orders` | Waiter, Cook, Admin | Get orders for a table |

### Orders

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/orders` | Cook, Admin | Get all orders |
| GET | `/api/orders/:id` | Authorized users | Get one order |
| POST | `/api/orders` | Waiter | Create an order |
| PATCH | `/api/orders/:id/items` | Waiter, subject to order state | Update order items |
| PATCH | `/api/orders/:id/status` | Cook, Admin, or authorized waiter | Update order status |
| DELETE | `/api/orders/:id` | Admin, subject to business rules | Cancel or remove an order |

For real use, prefer a cancellation or void record over permanently deleting an order, so the cafe retains an audit trail.

## Core Data Models

A possible MongoDB design:

### User

```js
{
  name: String,
  email: String,
  password: String, // Store a bcrypt hash, never a plain-text password
  role: "waiter" | "cook" | "admin"
}
```

### MenuItem

```js
{
  name: String,
  description: String,
  price: Number,
  category: String,
  image: String,
  isAvailable: Boolean
}
```

### Table

```js
{
  tableNumber: Number,
  capacity: Number,
  isActive: Boolean
}
```

### Order

```js
{
  table: ObjectId,
  waiter: ObjectId,
  items: [
    {
      menuItem: ObjectId,
      name: String,
      quantity: Number,
      unitPrice: Number,
      notes: String
    }
  ],
  totalAmount: Number,
  status: "Pending" | "Preparing" | "Ready" | "Served" | "Cancelled",
  createdAt: Date,
  updatedAt: Date
}
```

Store the item name and unit price as a snapshot in each order. This helps preserve the original order details if an admin later changes a menu item's name or price. Calculate totals on the server rather than trusting totals sent by the browser.

## Order Status Flow

```text
Pending
   |
   v
Preparing
   |
   v
Ready
   |
   v
Served / Completed

Pending / Preparing
   |
   v
Cancelled (only when permitted)
```

Define allowed status transitions in the backend so users cannot skip or apply invalid transitions.

## Security and Validation

- Hash passwords with bcrypt before saving them.
- Use JWT authentication and verify tokens on protected routes.
- Enforce role permissions in backend middleware; hiding frontend buttons is not sufficient.
- Validate table IDs, menu item IDs, quantities, prices, and order status on the server.
- Calculate prices and totals using trusted database values.
- Prevent unavailable menu items from being added to new orders.
- Restrict order edits and cancellations based on the order's current status.
- Keep secrets in environment variables and use HTTPS in production.

## Future Enhancements

- Live kitchen updates using Socket.IO.
- QR-code table ordering for customers.
- Printable bills and receipts.
- GST/tax and service-charge calculation.
- Daily sales and popular-item reports.
- Order history and audit logs.
- Multiple cafe branches.
- Payment gateway integration.
- Low-stock alerts for ingredients.

## Contributing

1. Fork the repository.
2. Create a feature branch: `git checkout -b feature/your-feature`.
3. Commit your changes: `git commit -m "Add your feature"`.
4. Push the branch and open a pull request.

## License

Choose a license before publishing or distributing this project. If you do not intend to make the source code reusable by others, do not add an open-source license without considering your requirements.


## Payments and Bill QR

1. The waiter serves every order, then taps **Generate bill and QR**. The server adds up the bill from trusted database prices.
2. The app shows a UPI QR code for exactly that amount. Any UPI app (Google Pay, PhonePe, Paytm, BHIM) can scan it.
3. With Razorpay connected (see below), the QR **disappears by itself and the screen shows "Payment successful"** as soon as the money is received, and the table becomes free. Without Razorpay, staff tap **UPI payment received** after checking their UPI app. Cash and Card are always confirmed by staff.
4. **Admin > Payments:** add, edit, turn on/off, or remove payment methods (the UPI ID and payee name the QR pays to, plus Cash and Card), set the default UPI ID, and see every bill with today's totals by method.

### Automatic payment detection (Razorpay)

A plain UPI QR cannot report that it was paid, so the app uses Razorpay's UPI QR Codes. Each bill gets its own single-use QR for the exact amount, valid for 30 minutes. The waiter screen checks every 2 seconds, and also listens for Razorpay's webhook. Before a bill is marked paid, the server asks Razorpay's API for a captured payment of the exact amount on that QR.

1. Create a Razorpay account. UPI QR Codes is an on-demand feature, so ask Razorpay support to enable it for your account.
2. Copy your API keys into the server settings: `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (in `server/.env` locally, or Render's environment variables).
3. Optional but recommended, for faster updates: in the Razorpay Dashboard add a webhook with URL `https://<your-render-service>.onrender.com/api/payments/webhook`, choose the QR Code credited event (`qr_code.credited`), and set the webhook secret as `RAZORPAY_WEBHOOK_SECRET`. Without the webhook, the 2-second status check still detects payments, including when running on localhost.
4. Restart the server. Admin > Payments shows "Automatic payment detection is ON".

If Razorpay is unreachable when a bill is generated, the app falls back to the plain UPI QR with a warning, and staff confirm that payment by hand. Cash and Card are always confirmed by staff.

Adding a new order to a table cancels its open bill, so the QR amount is always correct.

### Live status

Table colours, order statuses, and the kitchen screen refresh every 3 seconds and when the browser tab regains focus. The "Live" badge shows the time of the last successful update, and turns red if the server cannot be reached. Table states: Free, In kitchen, Food ready, Awaiting payment.

### Payment endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/payments/methods` | Authenticated users | Active methods (admin sees all details) |
| POST/PUT/DELETE | `/api/payments/methods[/:id]` | Admin | Manage payment methods |
| POST | `/api/payments/bill/:tableId` | Waiter, Admin | Create or refresh the table's bill and UPI link |
| POST | `/api/payments/:id/confirm` | Waiter, Admin | Confirm money received, close the bill |
| POST | `/api/payments/bill/:tableId` | Waiter, Admin | Body `{ "mode": "online" or "offline" }`; returns the bill with GST and the printable receipt |
| GET/PUT | `/api/settings` | All / Admin | Cafe name, GST, paper width, footer |
| GET | `/api/payments/:id/status` | Waiter, Admin | Is this bill paid? (also checks Razorpay) |
| POST | `/api/payments/webhook` | Razorpay only | Signed payment notification |
| GET | `/api/payments` | Admin | All bills and today's totals |

## Billing: Online or Offline, GST, and Printing

When every order is served, the waiter taps **Generate bill** and chooses:

- **Online:** a QR code for the bill amount (see Payments above). With Razorpay connected, the screen shows "Payment successful" by itself.
- **Offline:** a printable bill with the cafe name, bill number, order time, bill time, table, items with quantity, rate and amount, the total, and the GST included in that total (taxable value, CGST, SGST). The waiter taps **Print bill**, then confirms how the customer paid (Cash, Card or UPI).

Menu prices are marked prices that already include GST (default 5%), so the bill total is exactly the sum of the marked prices and nothing extra is charged. The bill shows the GST inside that total as taxable value, CGST, and SGST (split equally). For example, items marked at Rs. 480 in total with 5% GST show Taxable value 457.14, CGST 11.43, SGST 11.43, and the customer pays Rs. 480. The same total is used for the online QR, so both ways of paying match. Bills are numbered B-0001, B-0002, and so on. If a table orders more food after a bill is generated, the old QR is closed and the same bill number is reused, so there are no gaps.

**Admin > Settings** sets the cafe name, address, phone, GSTIN, GST rate included in prices (0 hides the GST breakup), paper width (58 or 80 mm) and the footer line. Run `npm run seed` once on a new database to create the default settings, or just open the Settings tab and save.

### Printing straight to the bill printer

Web pages cannot silently pick a printer, for security reasons, so the browser shows a print dialog unless it is set up for silent printing. For one-click printing at the counter:

1. Install the thermal printer's driver and make it the computer's **default printer**.
2. Close all Chrome (or Edge) windows, then start the browser with the `--kiosk-printing` flag, for example on Windows: `"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk-printing https://your-app-url`. Put this in a desktop shortcut and use it for the cafe app.
3. In Admin > Settings choose the paper width that matches your roll.

With that shortcut, **Print bill** sends the bill straight to the printer with no dialog. This needs a computer at the counter. Phones and tablets cannot do silent printing from a browser.

## Admin: Manage Everything

Sign in as admin to get these tabs:

| Tab | What the admin can do |
|---|---|
| Kitchen | See all active orders, start, finish, or cancel them |
| Waiter | Take orders, serve, generate online or offline bills, and print, exactly like a waiter |
| Orders | See every order and cancel pending or preparing ones |
| Menu | Add, edit, show/hide, and remove menu items |
| Tables | Add tables, change seats, turn tables on or off, and remove tables |
| Payments | Add payment methods (UPI ID, Cash, Card), see all bills and today's totals |
| Staff | Add waiters, cooks, and admins, change roles, reset passwords, turn accounts off, and remove them |
| Settings | Cafe name, address, GSTIN, GST rate, paper width, bill footer |

Safety rules built in:

- A table with unpaid orders cannot be turned off or removed. A table that has past orders is hidden from waiters instead of deleted, so order and bill history keeps its table number. Turn it on again from the Tables tab.
- Staff who have taken orders are turned off instead of deleted, so old orders still show who served them. Turned-off staff cannot sign in, even with an old session.
- You cannot remove, turn off, or change the role of your own account, and the last active admin can never be removed or demoted.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST/PUT/DELETE | `/api/tables[/:id]` | Admin | Add, edit, turn on/off, remove tables |
| GET | `/api/tables?all=1` | Admin | Include turned-off tables |
| GET/POST/PUT/DELETE | `/api/users[/:id]` | Admin | Manage staff accounts |

## Quick Start (Final Version)

```bash
# Terminal 1 - backend
cd server && npm install && npm run seed && npm run dev

# Terminal 2 - frontend
cd client && npm install && npm run dev
```

Open `http://localhost:5173` and sign in with the [demo login details](#demo-login-details) above. Each role gets its own colour theme: waiter (teal), cook (orange), admin (indigo).

## Deployment

1. **Database:** create a free MongoDB Atlas cluster, allow `0.0.0.0/0` under Network Access, and copy the connection string. Put it in `server/.env` as `MONGODB_URI` and run `npm run seed` once.
2. **Backend (Render):** Web Service, Root Directory `server`, Build `npm install`, Start `npm start`. Set `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` (your Vercel URL, no trailing slash).
3. **Frontend (Vercel):** import the repo, Root Directory `client`, Framework Vite. Set `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
4. Redeploy the backend after setting `CLIENT_URL`, then test `/api/health`.

## Table QR ordering (customers order and pay themselves)

A customer scans the QR on their table, picks items, pays with Razorpay, and the order then appears on the Kitchen, Waiter and Orders screens marked **QR · Paid**. Nothing reaches the kitchen until Razorpay confirms the payment.

### Set up
1. In the Razorpay Dashboard, create API keys (start with **Test mode** keys). Put them in `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (in `server/.env` locally, or in Render's environment variables).
2. Add a webhook: URL `https://<your-render-service>.onrender.com/api/payments/webhook`, events `payment.captured` and `order.paid` (plus `qr_code.credited` if you use bill QRs). Put the same secret in `RAZORPAY_WEBHOOK_SECRET`.
3. Redeploy the server and the website.
4. Sign in as admin **at your live website address**, open **Tables**, and print the QR codes. Set `VITE_PUBLIC_URL` if customers should use a different address.
5. With test keys, scan a code, order, pay with Razorpay's test details and check the Kitchen screen. Then switch to live keys.

### Good to know
- If a customer's phone closes after paying, the server still places the order (webhook, plus a check every 20 seconds while the server is awake).
- Only the admin can cancel a paid order. Refund it in the Razorpay Dashboard; Admin > Payments shows **Refund due** (the label stays after you refund).
- **New QR** on the Tables screen stops an old printed code from working.
