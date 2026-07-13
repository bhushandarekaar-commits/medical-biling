/* =========================================================
   MedBill — App Shell (auth, nav, routing, settings)
   Depends on: js/db.js  (must load first)
   ========================================================= */

var AUTH_KEY    = "mb_auth_session";
var PUBLIC_PAGES = ["login.html", "create-account.html"];
var currentPage  = window.location.pathname.split("/").pop() || "index.html";

/* ── Detect if running inside the shell iframe ── */
var IS_IFRAME = (window.self !== window.top);
if (IS_IFRAME) {
  /* Hide duplicated nav/header — the shell provides the sidebar */
  document.addEventListener("DOMContentLoaded", function() {
    document.body.classList.add("is-iframe");
  });
}

/* ── Session helpers ── */
function isLoggedIn() {
  return sessionStorage.getItem(AUTH_KEY) === "true";
}
function getUser() {
  try { return JSON.parse(sessionStorage.getItem("mb_auth_user") || "null"); }
  catch (e) { return null; }
}
function setSession(user) {
  sessionStorage.setItem(AUTH_KEY, "true");
  sessionStorage.setItem("mb_auth_user", JSON.stringify(user));
}
function logout() {
  sessionStorage.removeItem(AUTH_KEY);
  sessionStorage.removeItem("mb_auth_user");
  /* Always redirect the top-level window so the shell is also cleared */
  window.top.location.href = "login.html";
}

/* ── Routing guards ── */
if (!IS_IFRAME) {
  /* Standalone page visit: redirect to shell so sidebar is shown */
  if (PUBLIC_PAGES.indexOf(currentPage) === -1 && currentPage !== "index.html" && currentPage !== "") {
    if (!isLoggedIn()) {
      window.location.replace("login.html");
    } else {
      /* Redirect to shell, loading this page inside the iframe */
      window.location.replace("index.html?page=" + currentPage);
    }
  }
  if (PUBLIC_PAGES.indexOf(currentPage) !== -1 && isLoggedIn()) {
    window.location.replace("index.html?page=dashboard.html");
  }
}
if (IS_IFRAME) {
  /* Inside the iframe — apply auth checks locally */
  if (PUBLIC_PAGES.indexOf(currentPage) === -1) {
    if (!isLoggedIn()) window.top.location.href = "login.html";
  }
  if (currentPage === "admin.html" && isLoggedIn()) {
    var _u = getUser();
    if (!_u || _u.role !== "admin") {
      window.top.postMessage({ shellNavigate: "dashboard.html" }, "*");
    }
  }
}

/* ── Active nav highlighting (for sub-pages that still have a .nav-links, suppressed in iframe mode) ── */
(function setActiveNav() {
  if (IS_IFRAME) return; /* Shell handles active nav */
  var patientPages = [
    "patients.html","add-patient.html","patient-status.html",
    "patient-admission.html","patient-discharge.html","patient-records.html",
    "patient-insurance.html","patient-appointments.html","patient-history.html",
  ];
  document.querySelectorAll(".nav-links a").forEach(function(link) {
    var href = link.getAttribute("href");
    if (href === currentPage) {
      link.classList.add("active");
    } else if (href === "patients.html" && patientPages.indexOf(currentPage) !== -1) {
      link.classList.add("active");
    }
  });
})();

function initDashboardAiChat() {
  var chat = document.getElementById("dashboard-ai-chat");
  var input = document.getElementById("dashboard-ai-input");
  var send = document.getElementById("dashboard-ai-send");
  if (!chat || !input || !send) return;
  
  function handleSend() {
    var query = input.value.trim();
    if (!query) return;
    
    // Add user bubble
    var userBubble = document.createElement("div");
    userBubble.className = "chat-bubble user";
    userBubble.textContent = query;
    chat.appendChild(userBubble);
    input.value = "";
    chat.scrollTop = chat.scrollHeight;
    
    // Simulated AI response delay
    setTimeout(function() {
      var replies = [
        "I've analyzed the current database. Star Health has the highest payment clearance rate at 88% this month.",
        "Total pending amounts currently stand at ₹" + (getDashboardStats().pendingAmount || 0).toLocaleString('en-IN') + ". Recommendation: Follow up on PAT-004 (Deepak Verma) due to critical cardiac audit notes.",
        "Yes, the billing report for June 2026 is ready. You can generate and print it directly from the Reports page.",
        "Star Health claim CLM-001 (Aarav Mehta) is currently pending review. It was submitted on 2026-05-13.",
        "Claim validation successful. All ICD-10 codes in current queue match standard Indian billing guidelines."
      ];
      var replyText = replies[Math.floor(Math.random() * replies.length)];
      var aiBubble = document.createElement("div");
      aiBubble.className = "chat-bubble ai";
      aiBubble.textContent = replyText;
      chat.appendChild(aiBubble);
      chat.scrollTop = chat.scrollHeight;
    }, 600);
  }
  
  send.addEventListener("click", handleSend);
  input.addEventListener("keydown", function(e) {
    if (e.key === "Enter") handleSend();
  });
}

function updateAuthNav() {}

/* ── Dashboard: inject live welcome + stats ── */
function fillDashboard() {
  if (currentPage !== "dashboard.html" || !isLoggedIn()) return;
  var user = getUser();
  var sub = document.getElementById("dashboard-welcome");
  if (sub && user && user.name) {
    sub.textContent = "Welcome back, " + user.name + " — here's your billing overview";
  }

  /* Live stats */
  var stats = getDashboardStats();
  setText("dash-open-claims",   stats.openClaims);
  setText("dash-paid-month",    fmt(stats.paidThisMonth));
  setText("dash-pending-amt",   fmt(stats.pendingAmount));
  setText("dash-total-patients",stats.totalPatients);

  /* Recent claims table */
  var tbody = document.getElementById("dash-recent-tbody");
  if (tbody) {
    tbody.innerHTML = "";
    if (!stats.recentClaims.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="empty-state" style="text-align:center;padding:1.5rem;color:#64748b;">No claims yet.</td></tr>';
    } else {
      stats.recentClaims.forEach(function(c) {
        var tr = document.createElement("tr");
        tr.innerHTML =
          "<td>" + esc(c.id) + "</td>" +
          "<td>" + esc(c.patientName) + "</td>" +
          "<td>" + fmt(c.amount) + "</td>" +
          "<td>" + claimBadge(c.status) + "</td>";
        tbody.appendChild(tr);
      });
    }
  }

  /* Patient counts */
  var pc = stats.patientCounts;
  setText("dash-admitted",   pc.admitted);
  setText("dash-critical",   pc.critical);
  setText("dash-stable",     pc.stable);
  setText("dash-outpatient", pc.outpatient);
  setText("dash-discharged", pc.discharged);

  // Initialize interactive AI chat widget on the dashboard
  initDashboardAiChat();
}
window.fillDashboard = fillDashboard;
fillDashboard();

/* ── User profile page ── */
(function fillUserProfile() {
  if (currentPage !== "user.html" || !isLoggedIn()) return;
  var user = getUser();
  if (!user) return;
  setText("profile-name",  user.name);
  setText("profile-email", user.email);
  var roleEl = document.getElementById("profile-role");
  if (roleEl) roleEl.innerHTML = user.role === "admin"
    ? '<span class="badge badge--admin">Admin</span>'
    : '<span class="badge badge--user">User</span>';
  setText("profile-dept", user.department || "Billing");

  /* Live user stats from claims */
  var claims = loadClaims();
  setText("profile-claims-total",  claims.length);
  setText("profile-claims-paid",   claims.filter(function(c){return c.status==="paid";}).length);
  setText("profile-claims-pending",claims.filter(function(c){return c.status==="pending";}).length);

  /* Recent claims for this user's patients (show all for demo) */
  var myTbody = document.getElementById("my-claims-tbody");
  if (myTbody) {
    myTbody.innerHTML = "";
    var recent = claims.slice(-5).reverse();
    if (!recent.length) {
      myTbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#64748b;padding:1rem;">No claims yet.</td></tr>';
    } else {
      recent.forEach(function(c) {
        var tr = document.createElement("tr");
        tr.innerHTML = "<td>" + esc(c.id) + "</td><td>" + esc(c.patientName) + "</td><td>" + esc(c.serviceDate||"—") + "</td><td>" + claimBadge(c.status) + "</td>";
        myTbody.appendChild(tr);
      });
    }
  }
})();

/* ── Settings page ── */
(function initSettings() {
  if (currentPage !== "settings.html" || !isLoggedIn()) return;
  var user = getUser();
  if (!user) return;
  var dbUser = getUserById(user.id) || user;

  /* Pre-fill */
  var nameEl  = document.getElementById("settings-name");
  var emailEl = document.getElementById("settings-email");
  var deptEl  = document.getElementById("settings-dept");
  if (nameEl)  nameEl.value  = dbUser.name  || "";
  if (emailEl) emailEl.value = dbUser.email || "";
  if (deptEl)  deptEl.value  = dbUser.department || "Billing";

  /* Notifications */
  var notif = dbUser.notifications || {};
  setChecked("notif-approved", notif.claimApproved !== false);
  setChecked("notif-denied",   notif.claimDenied   !== false);
  setChecked("notif-weekly",   !!notif.weeklySummary);

  /* Save button */
  var saveBtn = document.getElementById("settings-save");
  var alertEl = document.getElementById("settings-alert");
  if (saveBtn) {
    saveBtn.addEventListener("click", function() {
      var newName  = (nameEl  ? nameEl.value.trim()  : dbUser.name);
      var newEmail = (emailEl ? emailEl.value.trim() : dbUser.email);
      var newDept  = (deptEl  ? deptEl.value.trim()  : dbUser.department);
      if (!newName || !newEmail) {
        showAlert(alertEl, "Name and email are required.", "danger"); return;
      }
      /* Check email uniqueness (allow same) */
      var existing = getUserByEmail(newEmail);
      if (existing && existing.id !== dbUser.id) {
        showAlert(alertEl, "That email is already used by another account.", "danger"); return;
      }
      var notifUpdate = {
        claimApproved: isChecked("notif-approved"),
        claimDenied:   isChecked("notif-denied"),
        weeklySummary: isChecked("notif-weekly"),
      };
      updateUser(dbUser.id, {
        name: newName, email: newEmail, department: newDept,
        notifications: notifUpdate,
      });
      /* Update session */
      var updatedUser = Object.assign({}, dbUser, { name: newName, email: newEmail, department: newDept });
      setSession(updatedUser);
      /* Update the parent shell header if running inside iframe */
      updateShellHeader(updatedUser);
      showAlert(alertEl, "Settings saved successfully.", "success");
    });
  }

  /* Change password */
  var pwBtn = document.getElementById("settings-pw-save");
  var pwAlert = document.getElementById("settings-pw-alert");
  if (pwBtn) {
    pwBtn.addEventListener("click", function() {
      var cur  = val("settings-pw-current");
      var nw   = val("settings-pw-new");
      var conf = val("settings-pw-confirm");
      if (!cur || !nw || !conf) {
        showAlert(pwAlert, "Please fill all password fields.", "danger"); return;
      }
      var fresh = getUserById(dbUser.id);
      if (!fresh || fresh.password !== cur) {
        showAlert(pwAlert, "Current password is incorrect.", "danger"); return;
      }
      if (nw.length < 6) {
        showAlert(pwAlert, "New password must be at least 6 characters.", "danger"); return;
      }
      if (nw !== conf) {
        showAlert(pwAlert, "Passwords do not match.", "danger"); return;
      }
      updateUser(dbUser.id, { password: nw });
      showAlert(pwAlert, "Password changed successfully.", "success");
      document.getElementById("settings-pw-current").value = "";
      document.getElementById("settings-pw-new").value = "";
      document.getElementById("settings-pw-confirm").value = "";
    });
  }
})();

/* ── Login form ── */
var loginForm = document.getElementById("login-form");
if (loginForm) {
  loginForm.addEventListener("submit", function(e) {
    e.preventDefault();
    var email    = val("login-email");
    var password = val("login-password");
    var alertEl  = document.getElementById("login-alert");

    if (!email || !password) {
      showAlert(alertEl, "Please enter your email and password.", "info"); return;
    }
    var user = getUserByEmail(email);
    if (!user) {
      showAlert(alertEl, "No account found with that email.", "danger"); return;
    }
    if (user.status === "inactive") {
      showAlert(alertEl, "This account has been deactivated. Contact an administrator.", "danger"); return;
    }
    if (user.password !== password) {
      showAlert(alertEl, "Incorrect password. Please try again.", "danger"); return;
    }
    setSession(user);
    window.location.href = "index.html?page=dashboard.html";
  });
}

/* ── Sign-up form ── */
var signupForm = document.getElementById("signup-form");
if (signupForm) {
  signupForm.addEventListener("submit", function(e) {
    e.preventDefault();
    var name    = val("signup-name");
    var email   = val("signup-email");
    var password = val("signup-password");
    var confirm = val("signup-confirm");
    var role    = val("signup-role");
    var alertEl = document.getElementById("signup-alert");

    if (!name || !email || !password) {
      showAlert(alertEl, "Please fill in all required fields.", "info"); return;
    }
    if (password.length < 6) {
      showAlert(alertEl, "Password must be at least 6 characters.", "danger"); return;
    }
    if (confirm && password !== confirm) {
      showAlert(alertEl, "Passwords do not match.", "danger"); return;
    }
    var result = addUser({ name: name, email: email, password: password, role: role || "user" });
    if (result.error) {
      showAlert(alertEl, result.error, "danger"); return;
    }
    setSession(result);
    showAlert(alertEl, "Account created! Redirecting…", "success");
    setTimeout(function() { window.location.href = "index.html?page=dashboard.html"; }, 700);
  });
}

/* ── Data logout links ── */
document.querySelectorAll("[data-logout]").forEach(function(el) {
  el.addEventListener("click", function(e) { e.preventDefault(); logout(); });
});

/* ── Patient subnav highlight ── */
(function patientSubnavActive() {
  document.querySelectorAll(".patient-subnav a").forEach(function(a) {
    if (a.getAttribute("href") === currentPage) a.classList.add("active");
  });
})();

/* ── Totals page ── */
function initTotals() {
  if (currentPage !== "totals.html") return;
  var claims = loadClaims();
  var t = getClaimTotals(claims);
  setText("calc-total",   fmt(t.total));
  setText("calc-paid",    fmt(t.paid));
  setText("calc-pending", fmt(t.pending));
  setText("calc-denied",  fmt(t.denied));

  var tbody = document.getElementById("totals-tbody");
  if (tbody) {
    tbody.innerHTML = "";
    if (!claims.length) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:1rem;">No claims yet.</td></tr>';
      return;
    }
    claims.slice().reverse().forEach(function(c) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + esc(c.id) + "</td>" +
        "<td>" + esc(c.patientName) + "</td>" +
        "<td>" + esc(c.serviceDate||"—") + "</td>" +
        "<td>" + fmt(c.amount) + "</td>" +
        "<td>" + claimBadge(c.status) + "</td>";
      tbody.appendChild(tr);
    });
  }
}
window.initTotals = initTotals;
initTotals();

/* ── Reports page ── */
function initReports() {
  if (currentPage !== "reports.html") return;
  var now = new Date();
  var monthSel    = document.getElementById("report-month");
  var yearSel     = document.getElementById("report-year");
  var tbody       = document.getElementById("report-tbody");
  var printBtn    = document.getElementById("report-print");
  var reportTitle = document.getElementById("report-title");

  /* Set selects to current month/year before first render */
  if (monthSel) monthSel.value = now.getMonth() + 1;
  if (yearSel) {
    /* Add current year if not already present */
    var curYear = now.getFullYear();
    var found = false;
    for (var i = 0; i < yearSel.options.length; i++) {
      if (parseInt(yearSel.options[i].value, 10) === curYear) { found = true; break; }
    }
    if (!found) {
      var opt = document.createElement("option");
      opt.value = curYear; opt.textContent = curYear;
      yearSel.appendChild(opt);
    }
    yearSel.value = curYear;
  }

  function render() {
    var month = parseInt(monthSel ? monthSel.value : now.getMonth() + 1, 10);
    var year  = parseInt(yearSel  ? yearSel.value  : now.getFullYear(), 10);
    var data  = getReportData(month, year);
    var months = ["","Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    if (reportTitle) reportTitle.textContent = months[month] + " " + year + " Summary";
    if (!tbody) return;
    tbody.innerHTML =
      row("Claims submitted", data.counts.submitted, fmt(data.amounts.submitted)) +
      row("Claims paid",      data.counts.paid,      fmt(data.amounts.paid)) +
      row("Claims pending",   data.counts.pending,   fmt(data.amounts.pending)) +
      row("Claims denied",    data.counts.denied,    fmt(data.amounts.denied));
  }
  function row(label, count, amount) {
    return "<tr><td>" + label + "</td><td>" + count + "</td><td>" + amount + "</td></tr>";
  }
  render();
  if (monthSel) monthSel.addEventListener("change", render);
  if (yearSel)  yearSel.addEventListener("change",  render);
  if (printBtn) printBtn.addEventListener("click", function() { window.print(); });
}
window.initReports = initReports;
initReports();

/* ── Shared helpers ── */
function setText(id, text) {
  var el = document.getElementById(id);
  if (el) el.textContent = text;
}
function val(id) {
  var el = document.getElementById(id);
  return el ? el.value.trim() : "";
}
function esc(text) {
  var d = document.createElement("div");
  d.textContent = text == null ? "" : String(text);
  return d.innerHTML;
}
function setChecked(id, checked) {
  var el = document.getElementById(id);
  if (el) el.checked = checked;
}
function isChecked(id) {
  var el = document.getElementById(id);
  return el ? el.checked : false;
}
function showAlert(el, msg, type) {
  if (!el) return;
  el.className = "alert alert--" + (type || "info");
  el.textContent = msg;
  el.style.display = "";
}
function claimBadge(status) {
  var map = { paid: "badge--paid", pending: "badge--pending", denied: "badge--denied" };
  var cls = map[status] || "badge--user";
  var label = status ? status.charAt(0).toUpperCase() + status.slice(1) : "—";
  return '<span class="badge ' + cls + '">' + label + "</span>";
}

/* ── Real-time Clinic Simulation Engine ── */
function showToastNotification(title, message, type) {
  var container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.setAttribute("style", "position: fixed; bottom: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px; max-width: 340px;");
    document.body.appendChild(container);
  }
  
  var toast = document.createElement("div");
  var typeClass = "alert--info";
  if (type === "success") typeClass = "alert--success";
  if (type === "warning") typeClass = "alert--warning";
  if (type === "danger") typeClass = "alert--danger";
  
  toast.className = "alert " + typeClass;
  toast.setAttribute("style", "box-shadow: 0 8px 30px rgba(19, 35, 23, 0.12); margin-bottom: 0; animation: fadeUp 0.3s ease; padding: 0.85rem 1rem; border-radius: 12px; border: 1px solid rgba(19, 35, 23, 0.08); background-color: #ffffff;");
  
  var borderColor = "#2b6cb0";
  if (type === "success") borderColor = "#0e6f3b";
  if (type === "warning") borderColor = "#d97706";
  if (type === "danger") borderColor = "#c53030";
  toast.style.borderLeft = "4px solid " + borderColor;
  
  toast.innerHTML = 
    '<div style="font-weight: 700; font-size: 0.82rem; color: var(--text); margin-bottom: 0.2rem; display:flex; align-items:center; gap:0.25rem;"><i data-lucide="sparkles" style="width: 1em; height: 1em; vertical-align: text-bottom;"></i> ' + title + '</div>' +
    '<div style="font-size: 0.76rem; color: var(--text-muted); line-height: 1.35;">' + message + '</div>';
  
  container.appendChild(toast);
  
  setTimeout(function() {
    toast.style.transition = "opacity 0.4s ease, transform 0.4s ease";
    toast.style.opacity = "0";
    toast.style.transform = "translateY(12px)";
    setTimeout(function() {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 400);
  }, 5500);
}

function refreshCurrentPageData() {
  if (currentPage === "dashboard.html" && typeof fillDashboard === "function") {
    fillDashboard();
  }
  if (currentPage === "claims.html" && typeof renderClaimsList === "function") {
    renderClaimsList();
  }
  if (currentPage === "patients.html" && typeof renderPatientsList === "function") {
    renderPatientsList();
  }
  if (currentPage === "totals.html" && typeof initTotals === "function") {
    initTotals();
  }
  if (currentPage === "reports.html" && typeof initReports === "function") {
    initReports();
  }
}

/* ── Real-time simulator runs in the parent shell only, not in sub-pages ── */
/* (Moved to index.html shell controller) */

/* ── Allow settings page to update shell header ── */
function updateShellHeader(user) {
  try {
    if (window.top && window.top.shellUpdateHeader) {
      window.top.shellUpdateHeader(user);
    }
  } catch(e) {}
}
