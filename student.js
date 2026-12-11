const MAX_PER_SLOT = 15;
let me, menu = [], cart = {}, slot = null, counts = {}, cat = "All";

(async function init() {
  me = await requireRole("student"); if (!me) return;
  $("who").textContent = "Hi, " + me.full_name;
  await Promise.all([loadMenu(), loadSlots(), loadOrders()]);
  // Realtime: menu changes from staff and status changes of my orders
  sb.channel("student-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "menu_items" }, loadMenu)
    .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: "user_id=eq." + me.id }, () => { loadOrders(); loadSlots(); })
    .subscribe();
  setInterval(loadSlots, 15000);   // other students' orders change slot availability
})();

async function loadMenu() {
  const { data, error } = await sb.from("menu_items").select("*").order("category").order("name");
  if (error) return toast(error.message, "err");
  menu = data;
  for (const id in cart) { const m = menu.find(x => x.id == id); if (!m || !m.available) delete cart[id]; }
  renderMenu(); renderCart();
}
function renderMenu() {
  const cats = ["All", ...new Set(menu.map(m => m.category))];
  $("cats").innerHTML = cats.map(c => `<button class="chip ${c === cat ? "active" : ""}" onclick="cat='${esc(c)}';renderMenu()">${esc(c)}</button>`).join("");
  $("menu").innerHTML = menu.filter(m => cat === "All" || m.category === cat).map(m => `
    <article class="card ${m.available ? "" : "off"}">
      <div class="emoji">${esc(m.emoji)}</div>
      <h3>${esc(m.name)}</h3>
      <div class="row"><b>${money(m.price)}</b>
        <span class="badge ${m.available ? "ok" : "bad"}">${m.available ? "Available" : "Sold out"}</span></div>
      <button class="btn primary block" ${m.available ? "" : "disabled"} onclick="addItem(${m.id})">Add to cart</button>
    </article>`).join("") || '<p class="muted">No menu items yet.</p>';
}

function addItem(id) { cart[id] = Math.min((cart[id] || 0) + 1, 10); renderCart(); }
function changeQty(id, d) { cart[id] += d; if (cart[id] <= 0) delete cart[id]; renderCart(); }
function cartTotal() { return Object.entries(cart).reduce((s, [id, q]) => s + q * menu.find(m => m.id == id).price, 0); }
function renderCart() {
  const ids = Object.keys(cart);
  $("cartCount").textContent = ids.reduce((s, id) => s + cart[id], 0);
  $("cartItems").innerHTML = ids.length ? ids.map(id => { const m = menu.find(x => x.id == id); return `
    <div class="line"><span>${esc(m.emoji)} ${esc(m.name)}<br><small class="muted">${money(m.price)}</small></span>
      <span class="qty"><button onclick="changeQty(${id},-1)">−</button>${cart[id]}<button onclick="changeQty(${id},1)">+</button></span></div>`; }).join("")
    : '<p class="muted">Your cart is empty. Add something tasty.</p>';
  $("total").textContent = money(cartTotal());
}

// ---- Pickup slots: next 24 slots (2 hours), starting at least 10 minutes from now ----
function slotList() {
  const FIVE = 5 * 60000, start = Math.ceil((Date.now() + 10 * 60000) / FIVE) * FIVE;
  return Array.from({ length: 24 }, (_, i) => new Date(start + i * FIVE));
}
async function loadSlots() {
  const list = slotList();
  const { data } = await sb.rpc("get_slot_counts", { p_from: list[0].toISOString(), p_to: list[list.length - 1].toISOString() });
  counts = {}; (data || []).forEach(r => counts[new Date(r.slot).getTime()] = r.cnt);
  if (slot && !list.some(d => d.toISOString() === slot)) slot = null;
  $("slots").innerHTML = list.map(d => {
    const n = counts[d.getTime()] || 0, full = n >= MAX_PER_SLOT, iso = d.toISOString();
    return `<button class="slot ${iso === slot ? "sel" : ""} ${full ? "full" : ""}" ${full ? "disabled" : ""} onclick="slot='${iso}';loadSlots()">
      ${timeFmt(iso)}<small>${full ? "Full" : (MAX_PER_SLOT - n) + " left"}</small></button>`;
  }).join("");
}

// ---- Simulated payment, then save the order through the secure place_order() function ----
async function pay() {
  if (!Object.keys(cart).length) return toast("Your cart is empty.", "err");
  if (!slot) return toast("Please choose a pickup time.", "err");
  const btn = $("payBtn"); btn.disabled = true; btn.textContent = "Processing payment…";
  await new Promise(r => setTimeout(r, 1800));                       // fake payment gateway delay
  const ref = "SIM-" + Math.random().toString(36).slice(2, 10).toUpperCase();
  const items = Object.entries(cart).map(([id, qty]) => ({ id: Number(id), qty }));
  const { error } = await sb.rpc("place_order", { p_slot: slot, p_items: items, p_payment_ref: ref });
  btn.disabled = false; btn.textContent = "Pay now";
  if (error) { toast(error.message, "err"); loadSlots(); loadMenu(); return; }
  toast("Payment successful! Order placed. Ref " + ref, "ok");
  cart = {}; slot = null; renderCart(); loadSlots(); loadOrders();
  document.body.classList.remove("cart-open");
}

async function loadOrders() {
  const { data } = await sb.from("orders").select("*").order("created_at", { ascending: false }).limit(10);
  $("myOrders").innerHTML = (data || []).map(o => `
    <div class="order-card"><div class="row"><b>Order #${o.id}</b><span class="badge st-${o.status}">${o.status}</span></div>
      <p>${o.items.map(i => `${i.qty}× ${esc(i.name)}`).join(", ")}</p>
      <p class="muted small">Pickup ${timeFmt(o.pickup_slot)} · ${money(o.total)} · Ref ${esc(o.payment_ref)}</p></div>`).join("")
    || '<p class="muted">No orders yet.</p>';
}
