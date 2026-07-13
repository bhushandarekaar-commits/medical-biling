/* =========================================================
   MedBill — Claims Module
   Depends on: js/db.js, js/app.js
   ========================================================= */

/* ── Claims list page ── */
(function initClaimsList() {
  var tbody    = document.getElementById("claims-tbody");
  if (!tbody) return;

  var filterStatus = document.getElementById("filter-status");
  var searchInput  = document.getElementById("claims-search");

  function render() {
    var list = loadClaims();
    var q    = searchInput ? searchInput.value.trim().toLowerCase() : "";
    var st   = filterStatus ? filterStatus.value : "";

    if (st) list = list.filter(function(c) { return c.status === st; });
    if (q)  list = list.filter(function(c) {
      return (c.id + " " + c.patientName + " " + c.service).toLowerCase().indexOf(q) !== -1;
    });

    tbody.innerHTML = "";
    if (!list.length) {
      tbody.innerHTML =
        '<tr><td colspan="7"><div class="empty-state"><div class="icon"><i data-lucide="clipboard-list" style="width: 1em; height: 1em; vertical-align: text-bottom;"></i></div>' +
        '<p>No claims found.</p></div></td></tr>';
      return;
    }

    list.slice().reverse().forEach(function(c) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><strong>" + esc(c.id) + "</strong></td>" +
        "<td>" + esc(c.patientName) + "</td>" +
        "<td>" + esc(c.serviceDate || "—") + "</td>" +
        "<td>" + esc(c.service || "—") + "</td>" +
        "<td><strong>" + fmt(c.amount) + "</strong></td>" +
        "<td>" + claimBadge(c.status) + "</td>" +
        "<td>" +
          '<div style="display:flex;gap:.4rem;flex-wrap:wrap;">' +
          (c.status !== "paid"    ? '<button class="btn btn-sm btn-success" data-id="'+esc(c.id)+'" data-action="paid"><i data-lucide="check" style="width: 1em; height: 1em; vertical-align: text-bottom;"></i> Paid</button>' : "") +
          (c.status !== "denied"  ? '<button class="btn btn-sm btn-danger"  data-id="'+esc(c.id)+'" data-action="denied">✗ Deny</button>' : "") +
          (c.status !== "pending" ? '<button class="btn btn-sm btn-outline"  data-id="'+esc(c.id)+'" data-action="pending">↺ Pend</button>' : "") +
          '<button class="btn btn-sm btn-secondary" data-id="'+esc(c.id)+'" data-action="delete">🗑</button>' +
          "</div>" +
        "</td>";
      tbody.appendChild(tr);
    });
  }

  render();
  window.renderClaimsList = render;
  if (filterStatus) filterStatus.addEventListener("change", render);
  if (searchInput)  searchInput.addEventListener("input",   render);

  /* Action buttons delegate */
  tbody.addEventListener("click", function(e) {
    var btn = e.target.closest("[data-action]");
    if (!btn) return;
    var id     = btn.getAttribute("data-id");
    var action = btn.getAttribute("data-action");
    if (action === "delete") {
      if (!confirm("Delete claim " + id + "? This cannot be undone.")) return;
      deleteClaim(id);
    } else {
      updateClaim(id, { status: action });
    }
    render();
    /* Refresh dashboard stats line if visible */
    var msg = document.getElementById("claims-msg");
    if (msg) {
      showAlert(msg, action === "delete" ? "Claim deleted." : "Claim status updated to "" + action + "".", "success");
    }
  });
})();

/* ── New claim form ── */
(function initNewClaimForm() {
  var form = document.getElementById("new-claim-form");
  if (!form) return;

  /* Populate patient select */
  var patSel = document.getElementById("claim-patient-id");
  if (patSel) {
    fillPatientSelectFromDb(patSel);
    patSel.addEventListener("change", function() {
      var p = getPatientById(patSel.value);
      if (p) {
        setText("claim-insurance-auto", p.insurance);
        var nameEl = document.getElementById("claim-patient-name-hidden");
        if (nameEl) nameEl.value = p.name;
        var insEl = document.getElementById("claim-insurance");
        if (insEl) insEl.value = p.insurance;
      }
    });
  }

  form.addEventListener("submit", function(e) {
    e.preventDefault();
    var alertEl = document.getElementById("claim-alert");
    var patId   = val("claim-patient-id");
    var amount  = parseFloat(val("claim-amount"));
    var service = val("claim-service");
    var svcDate = val("claim-service-date");

    if (!patId)   { showAlert(alertEl, "Please select a patient.", "danger"); return; }
    if (!service) { showAlert(alertEl, "Please enter a service description.", "danger"); return; }
    if (!amount || amount <= 0) { showAlert(alertEl, "Please enter a valid amount.", "danger"); return; }
    if (!svcDate) { showAlert(alertEl, "Please enter the service date.", "danger"); return; }

    var p = getPatientById(patId);
    var claim = addClaim({
      patientId:   patId,
      patientName: p ? p.name : patId,
      serviceDate: svcDate,
      amount:      amount,
      service:     service,
      icdCode:     val("claim-icd") || "",
      insurance:   p ? p.insurance : val("claim-insurance"),
    });

    showAlert(alertEl, "Claim " + claim.id + " submitted for " + (p ? p.name : patId) + ".", "success");
    form.reset();
    /* Re-fill patient select */
    if (patSel) fillPatientSelectFromDb(patSel);
    /* Re-render list */
    var tbody = document.getElementById("claims-tbody");
    if (tbody) {
      var ev = new Event("renderClaims");
      document.dispatchEvent(ev);
    }
    /* Trigger re-render by reloading the list */
    reRenderClaimsList();
  });
})();

function reRenderClaimsList() {
  var tbody = document.getElementById("claims-tbody");
  if (!tbody) return;
  var list = loadClaims();
  tbody.innerHTML = "";
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>No claims yet.</p></div></td></tr>';
    return;
  }
  list.slice().reverse().forEach(function(c) {
    var tr = document.createElement("tr");
    tr.innerHTML =
      "<td><strong>" + esc(c.id) + "</strong></td>" +
      "<td>" + esc(c.patientName) + "</td>" +
      "<td>" + esc(c.serviceDate || "—") + "</td>" +
      "<td>" + esc(c.service || "—") + "</td>" +
      "<td><strong>" + fmt(c.amount) + "</strong></td>" +
      "<td>" + claimBadge(c.status) + "</td>" +
      "<td>" +
        '<div style="display:flex;gap:.4rem;flex-wrap:wrap;">' +
        (c.status !== "paid"    ? '<button class="btn btn-sm btn-success" data-id="'+esc(c.id)+'" data-action="paid"><i data-lucide="check" style="width: 1em; height: 1em; vertical-align: text-bottom;"></i> Paid</button>' : "") +
        (c.status !== "denied"  ? '<button class="btn btn-sm btn-danger"  data-id="'+esc(c.id)+'" data-action="denied">✗ Deny</button>' : "") +
        (c.status !== "pending" ? '<button class="btn btn-sm btn-outline"  data-id="'+esc(c.id)+'" data-action="pending">↺ Pend</button>' : "") +
        '<button class="btn btn-sm btn-secondary" data-id="'+esc(c.id)+'" data-action="delete">🗑</button>' +
        "</div>" +
      "</td>";
    tbody.appendChild(tr);
  });
}

function fillPatientSelectFromDb(sel) {
  if (!sel) return;
  var patients = loadPatients();
  sel.innerHTML = '<option value="">— Select patient —</option>';
  patients.forEach(function(p) {
    var opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.id + " — " + p.name + " (" + p.status + ")";
    sel.appendChild(opt);
  });
}
