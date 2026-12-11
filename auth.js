let role = "student", mode = "login";

function render() {
  const reg = mode === "register";
  $("nameRow").hidden = !reg; $("fullName").required = reg;
  $("formTitle").textContent = reg ? "Create student account" : (role === "staff" ? "Staff login" : "Welcome back");
  $("submitBtn").textContent = reg ? "Register" : "Log in";
  $("switchRow").innerHTML = role === "staff" ? "Staff accounts are created by the canteen admin."
    : reg ? 'Have an account? <a href="#" onclick="toggleMode();return false">Log in</a>'
          : 'New here? <a href="#" onclick="toggleMode();return false">Create a student account</a>';
}
function setRole(r) {
  role = r; mode = "login";
  $("tabStudent").classList.toggle("active", r === "student");
  $("tabStaff").classList.toggle("active", r === "staff");
  render();
}
function toggleMode() { mode = mode === "login" ? "register" : "login"; render(); }

async function goToDashboard(userId) {
  const { data: p } = await sb.from("profiles").select("role").eq("id", userId).single();
  if (!p) return toast("Profile not found. Run the SQL setup first.", "err");
  if (p.role !== role) {
    await sb.auth.signOut();
    return toast(role === "staff" ? "This account is not a staff account." : "Staff must use the Canteen staff tab.", "err");
  }
  location.href = role === "staff" ? "staff.html" : "student.html";
}

$("authForm").addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("email").value.trim(), password = $("password").value;
  $("submitBtn").disabled = true;
  if (mode === "register") {
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: $("fullName").value.trim() } } });
    if (error) toast(error.message, "err");
    else if (!data.session) toast("Account created. Check your email to confirm, then log in.", "ok");
    else await goToDashboard(data.user.id);
  } else {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) toast(error.message, "err"); else await goToDashboard(data.user.id);
  }
  $("submitBtn").disabled = false;
});

// Already logged in? Skip the form.
sb.auth.getSession().then(({ data: { session } }) => { if (session) goToDashboard(session.user.id); });
render();
