let orders = [], menu = [], filter = "active";

(async function init() {
  const me = await requireRole("staff"); if (!me) return;
  $("who").textContent = me.full_name || "Staff";
  await Promise.all([loadOrders(), loadMenu()]);
  sb.channel("staff-live")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, p => {
      toast(`New order #${p.new.id} from ${p.new.student_name}`, "ok"); beep(); loadOrders(); })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" }, loadOrders)
    .on("postgres_changes", { event: "*", schema: "public", table: "menu_items" }, loadMenu)
    .subscribe();
})();

function beep() { try { const c = new AudioContext(), o = c.createOscillator(); o.connect(c.destination); o.frequency.value = 880; o.start(); o.stop(c.currentTime + 0.2); } catch (e) {} }
function setFilter(f) { filter = f; document.querySelectorAll("[data-f]").forEach(b => b.classList.toggle("active", b.dataset.f === f)); renderOrders(); }

async function loadOrders() {
  const { data, error } = await sb.from("orders").select("*").order("pickup_slot").order("created_at");
  if (error) return toast(error.message, "err");
  orders = data; renderOrders();
}
const NEXT = { placed: ["preparing", "Start preparing"], preparing: ["ready", "Mark ready"], ready: ["completed", "Hand over"] };
function renderOrders() {
  const n = s => orders.filter(o => o.status === s).length;
  $("sNew").textContent = n("placed"); $("sPrep").textContent = n("preparing"); $("sReady").textContent = n("ready");
  const show = orders.filter(o => filter === "active" ? ["placed", "preparing", "ready"].includes(o.status) : o.status === filter);
  $("orders").innerHTML = show.map(o => `
    <div class="order-card"><div class="row"><b>#${o.id} · ${esc(o.student_name)}</b><span class="badge st-${o.status}">${o.status}</span></div>
      <p class="pickup">Pickup ${timeFmt(o.pickup_slot)}</p>
      <ul>${o.items.map(i => `<li>${i.qty}× ${esc(i.name)}</li>`).join("")}</ul>
      <p class="muted small">${money(o.total)} paid · ${esc(o.payment_ref)}</p>
      <div class="row">${NEXT[o.status] ? `<button class="btn primary" onclick="setStatus(${o.id},'${NEXT[o.status][0]}')">${NEXT[o.status][1]}</button>` : ""}
        ${["placed", "preparing"].includes(o.status) ? `<button class="btn ghost" onclick="setStatus(${o.id},'cancelled')">Cancel</button>` : ""}</div></div>`).join("")
    || '<p class="muted">No orders here.</p>';
}
async function setStatus(id, status) {
  const { error } = await sb.from("orders").update({ status }).eq("id", id);
  if (error) toast(error.message, "err");
}

async function loadMenu() {
  const { data } = await sb.from("menu_items").select("*").order("category").order("name");
  menu = data || [];
  $("menuList").innerHTML = menu.map(m => `
    <div class="menu-row"><span>${esc(m.emoji)} <b>${esc(m.name)}</b> <small class="muted">${esc(m.category)}</small></span>
      <span class="row">₹<input class="price" type="number" min="0" value="${m.price}" onchange="setPrice(${m.id},this.value)">
        <label class="switch"><input type="checkbox" ${m.available ? "checked" : ""} onchange="setAvail(${m.id},this.checked)"><span></span></label>
        <button class="btn ghost" onclick="delItem(${m.id})">Delete</button></span></div>`).join("");
}
async function setAvail(id, v) { const { error } = await sb.from("menu_items").update({ available: v }).eq("id", id); if (error) toast(error.message, "err"); }
async function setPrice(id, v) { const { error } = await sb.from("menu_items").update({ price: v }).eq("id", id); toast(error ? error.message : "Price updated", error ? "err" : "ok"); }
async function delItem(id) { if (confirm("Delete this item?")) { const { error } = await sb.from("menu_items").delete().eq("id", id); if (error) toast(error.message, "err"); } }
$("addForm").addEventListener("submit", async e => {
  e.preventDefault();
  const { error } = await sb.from("menu_items").insert({ name: $("nName").value.trim(), category: $("nCat").value.trim(), price: $("nPrice").value, emoji: $("nEmoji").value || "🍽️" });
  if (error) return toast(error.message, "err");
  e.target.reset(); $("nEmoji").value = "🍽️"; toast("Item added", "ok");
});
