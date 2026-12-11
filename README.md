# QuickBite – College Canteen Pre-Ordering

Plain HTML + CSS + JavaScript with Supabase (Auth, Database, Realtime). No build step, no Node.js.

## Features
- Student registration/login and separate staff login (roles stored in the database)
- Menu with prices, categories, live availability, shopping cart
- Pickup slots every 5 minutes, max **15 orders per slot**; full slots are shown crossed out and disabled
- "Pay now" with simulated payment (no real money); the order is saved only after payment succeeds
- Staff dashboard: new orders appear instantly with a beep (Realtime), status buttons, add/edit/delete menu items, availability toggles
- Students see order status change live

## Setup (about 10 minutes)
1. Create a free project at https://supabase.com.
2. **SQL Editor** > New query > paste `sql/01_schema.sql` > Run.
3. **Authentication > Providers > Email**: for easy testing, turn **off** "Confirm email".
4. **Project Settings > API**: copy the *Project URL* and *anon public key* into `js/config.js`.
5. **Create the staff account**: Authentication > Users > Add user (tick Auto Confirm), e.g. `staff@college.edu`. Then edit the email in `sql/02_make_staff.sql` and run it.
6. Run the site: open `index.html`, or better serve the folder (e.g. VS Code "Live Server", or `python -m http.server 8000` then visit http://localhost:8000). Deploy anywhere static: Netlify, GitHub Pages, Vercel.

## Try it
1. Register a student, add items, pick a slot, press **Pay now**.
2. In another browser/window log in as staff (Canteen staff tab). The order appears instantly.
3. Change status or mark an item "sold out"; the student view updates live.

## Security
- Row Level Security on every table. Students read only their own orders; only staff can edit the menu or update order status.
- Nobody can insert orders directly. Orders go through `place_order()`, which checks login, availability, recalculates the price on the server and enforces the 15-per-slot limit (with a lock against simultaneous bookings).
- New sign-ups are always `student`; only SQL run by the project owner can create staff.
- The anon key in `config.js` is meant to be public. Never put the `service_role` key in this project.

## Files
`index.html` login/register · `student.html` + `js/student.js` · `staff.html` + `js/staff.js` · `js/common.js` shared helpers · `css/style.css` · `sql/` database scripts

## Notes
- Payment is simulated for learning. For real payments you would add a gateway (Razorpay, Stripe) and verify it on a server.
- Slot times use the browser's clock; the server rejects past or non-5-minute times.
- Troubleshooting: "Profile not found" means the SQL was not run before registering. Blank menu means the config keys are wrong.
