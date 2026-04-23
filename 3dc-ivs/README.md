# Inventory System Management — XAMPP Deployment

A complete HTML / CSS / JavaScript front-end with a PHP + MySQL back-end for
3D Container & Packaging Phils., Corp.

## Requirements

- XAMPP (Apache + MySQL + PHP 7.4 or later)

## Installation Steps

1. **Copy the folder into XAMPP**

   Copy this entire `xampp-deploy/` folder into your XAMPP `htdocs/` directory
   and rename it to something convenient, for example:

   ```
   C:\xampp\htdocs\inventory\
   ```

2. **Start XAMPP services**

   Open the XAMPP Control Panel and start **Apache** and **MySQL**.

3. **Verify the configuration**

   The default settings in `config.php` work with the standard XAMPP install
   (host `127.0.0.1`, user `root`, no password). Edit the file if your MySQL
   credentials differ.

4. **Run the installer**

   Open <http://localhost/inventory/install.php> in your browser. The installer
   automatically:
   - Creates the `inventory_db` database
   - Creates all tables from `db.sql`
   - Creates the default **superadmin** account:
     - Username: `admin`
     - Password: `42n36nc2pbkW`

   **After it succeeds, delete `install.php` from the server.**

5. **Open the app**

   Visit: <http://localhost/inventory/>

   Sign in as **admin** with the password above. From the **Users** page in
   the sidebar (visible only to superadmins) you can add more accounts,
   change roles, or reset passwords.
   After signing in, you'll see the **Orders** dashboard. Use the sidebar to navigate to:
   - **Customer Items** — master list of items per customer
   - **Process Status** — Summary tab + Box Making, Box Assy, Pallet Making
   - **Delivery Plan** — orders sorted by deadline

## Folder Structure

```
xampp-deploy/
├── index.html              # Orders (Home)
├── customer-items.html     # Customer Items
├── process-status.html     # Process Status (with Summary tab)
├── delivery-plan.html      # Delivery Plan
├── config.php              # MySQL credentials
├── db.sql                  # Database schema
├── assets/logo.jpg         # Company logo
├── css/styles.css
├── js/
│   ├── api.js              # API client
│   ├── common.js           # Shared helpers + sidebar
│   ├── orders.js
│   ├── customer-items.js
│   ├── process-status.js
│   └── delivery-plan.js
└── api/                    # PHP REST endpoints
    ├── _bootstrap.php
    ├── customer-items.php
    ├── customer-codes.php
    ├── orders.php
    ├── process-status.php
    ├── delivery-plan.php
    └── dashboard-summary.php
```

## Features

- **Orders (Home):** dashboard cards (totals by status), full CRUD with
  customer-filtered item dropdown and auto-filled category.
- **Customer Items:** parts dropdown that auto-assigns the department, paper
  size in inches, exact paper-combination list from the spec.
- **Process Status:** four tabs (Summary + Box Making, Box Assy, Pallet Making).
  Each department uses its own process steps:
  - Box Making — Creaser → Print → Slot → Gluing/Stitching
  - Box Assy   — Creaser → Die-Cut → Scrap → Assy
  - Pallet Making — Creaser → Laminating → Assy
  Inputs auto-save on blur. When the final step reaches the target qty, the
  related order is auto-marked as FG.
- **Summary tab:** all unfinished items across departments, sorted by deadline,
  with overdue/urgent highlighting, progress bar, and a CSV export button.
- **Delivery Plan:** orders sorted by deadline with days-left badges and
  process completion status.

## Notes

- Process items finished more than 1 month ago are automatically hidden from
  Process Status views.
- Deleting an order also deletes its order parts and process status rows
  (cascade).
- Default MySQL user `root` with no password matches the stock XAMPP install.
  **Change this before exposing the app on a network.**
