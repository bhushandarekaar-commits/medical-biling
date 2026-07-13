/* =========================================================
   MedBill — Patients Module
   Depends on: js/db.js, js/app.js
   Uses localStorage via db.js (not sessionStorage)
   ========================================================= */

var PATIENT_STATUSES = [
  { value: "admitted",   label: "Admitted" },
  { value: "outpatient", label: "Outpatient" },
  { value: "stable",     label: "Stable" },
  { value: "critical",   label: "Critical" },
  { value: "discharged", label: "Discharged" },
];

/* ── Shared helpers ── */
function statusBadge(status) {
  var map = {
    admitted:   "badge--admitted",
    outpatient: "badge--outpatient",
    stable:     "badge--stable",
    critical:   "badge--critical",
    discharged: "badge--discharged",
  };
  var cls   = map[status] || "badge--user";
  var label = status ? status.charAt(0).toUpperCase() + status.slice(1) : "—";
  return '<span class="badge ' + cls + '">' + label + "</span>";
}

function escapeHtml(text) {
  var d = document.createElement("div");
  d.textContent = text == null ? "" : String(text);
  return d.innerHTML;
}

function fillPatientSelect(selectEl, filterFn) {
  if (!selectEl) return;
  var patients = loadPatients();
  if (filterFn) patients = patients.filter(filterFn);
  selectEl.innerHTML = '<option value="">— Select patient —</option>';
  patients.forEach(function(p) {
    var opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.id + " — " + p.name + " (" + p.status + ")";
    selectEl.appendChild(opt);
  });
}

function countByStatus() {
  var counts = { admitted: 0, outpatient: 0, stable: 0, critical: 0, discharged: 0 };
  loadPatients().forEach(function(p) {
    if (counts[p.status] !== undefined) counts[p.status]++;
  });
  return counts;
}

/* ══════════════════════════════════════════
   Page: Patients list
══════════════════════════════════════════ */
(function initPatientsList() {
  var tbody = document.getElementById("patients-tbody");
  if (!tbody) return;

  function render(filter) {
    var list = loadPatients();
    if (filter) {
      var q = filter.toLowerCase();
      list = list.filter(function(p) {
        return (p.name + " " + p.id + " " + p.mrn).toLowerCase().indexOf(q) !== -1;
      });
    }
    tbody.innerHTML = "";
    if (!list.length) {
      tbody.innerHTML =
        '<tr><td colspan="9"><div class="empty-state"><div class="icon"><i data-lucide="user" style="width: 1em; height: 1em; vertical-align: text-bottom;"></i></div>' +
        '<p>No patients found.</p></div></td></tr>';
      return;
    }
    list.forEach(function(p) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><strong>" + escapeHtml(p.id) + "</strong></td>" +
        "<td>" + escapeHtml(p.name) + "</td>" +
        "<td>" + escapeHtml(p.dob) + "</td>" +
        "<td>" + statusBadge(p.status) + "</td>" +
        "<td>" + escapeHtml(p.room) + "</td>" +
        "<td>" + escapeHtml(p.insurance) + "</td>" +
        "<td>" + (p.openClaims || 0) + "</td>" +
        '<td><a href="patient-records.html?id=' + encodeURIComponent(p.id) + '" class="btn btn-sm btn-outline">View</a></td>' +
        '<td><button class="btn btn-sm btn-danger" data-delete-patient="' + escapeHtml(p.id) + '">🗑</button></td>';
      tbody.appendChild(tr);
    });
  }

  render();
  window.renderPatientsList = render;
  var search = document.getElementById("patient-search");
  if (search) search.addEventListener("input", function() { render(search.value.trim()); });

  /* Delete patient */
  tbody.addEventListener("click", function(e) {
    var btn = e.target.closest("[data-delete-patient]");
    if (!btn) return;
    var id = btn.getAttribute("data-delete-patient");
    var p  = getPatientById(id);
    if (!confirm("Delete " + (p ? p.name : id) + "? This cannot be undone.")) return;
    deletePatient(id);
    render(search ? search.value.trim() : "");
  });

  /* Status counters */
  var counts = countByStatus();
  ["admitted","outpatient","stable","critical","discharged"].forEach(function(s) {
    var el = document.getElementById("count-" + s);
    if (el) el.textContent = counts[s];
  });
})();

/* ══════════════════════════════════════════
   Page: Add patient
══════════════════════════════════════════ */
(function initAddPatient() {
  var form = document.getElementById("add-patient-form");
  if (!form) return;
  form.addEventListener("submit", function(e) {
    e.preventDefault();
    var alertEl = document.getElementById("add-patient-alert");
    var name = document.getElementById("ap-name") ? document.getElementById("ap-name").value.trim() : "";
    var dob  = document.getElementById("ap-dob")  ? document.getElementById("ap-dob").value : "";
    if (!name || !dob) {
      showAlert(alertEl, "Name and date of birth are required.", "danger"); return;
    }
    var patient = addPatient({
      name:          name,
      dob:           dob,
      gender:        val2("ap-gender"),
      insurance:     val2("ap-insurance"),
      insuranceId:   val2("ap-insurance-id"),
      status:        val2("ap-status") || "outpatient",
      admissionDate: val2("ap-admission") || null,
      dischargeDate: null,
      room:          val2("ap-room") || "—",
      phone:         val2("ap-phone"),
      diagnosis:     val2("ap-diagnosis"),
      notes:         val2("ap-notes"),
    });
    showAlert(alertEl, "Patient " + patient.name + " registered (" + patient.id + ").", "success");
    setTimeout(function() { window.location.href = "patients.html"; }, 900);
  });
})();

/* ══════════════════════════════════════════
   Page: Patient status
══════════════════════════════════════════ */
(function initPatientStatus() {
  var tbody = document.getElementById("status-tbody");
  if (!tbody) return;

  function render() {
    var patients = loadPatients();
    tbody.innerHTML = "";
    patients.forEach(function(p) {
      var options = PATIENT_STATUSES.map(function(s) {
        return '<option value="' + s.value + '"' + (p.status === s.value ? " selected" : "") + ">" + s.label + "</option>";
      }).join("");
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><strong>" + escapeHtml(p.id) + "</strong></td>" +
        "<td>" + escapeHtml(p.name) + "</td>" +
        "<td>" + statusBadge(p.status) + "</td>" +
        '<td><select class="status-select" data-id="' + escapeHtml(p.id) + '">' + options + "</select></td>" +
        '<td><button type="button" class="btn btn-sm save-status" data-id="' + escapeHtml(p.id) + '">Update</button></td>';
      tbody.appendChild(tr);
    });
  }

  render();
  tbody.addEventListener("click", function(e) {
    if (!e.target.classList.contains("save-status")) return;
    var id  = e.target.getAttribute("data-id");
    var row = e.target.closest("tr");
    var sel = row.querySelector(".status-select");
    updatePatient(id, { status: sel.value });
    render();
    var msg = document.getElementById("status-msg");
    if (msg) showAlert(msg, "Status updated for " + id + ".", "success");
  });
})();

/* ══════════════════════════════════════════
   Page: Patient discharge
══════════════════════════════════════════ */
(function initPatientDischarge() {
  var form = document.getElementById("discharge-form");
  if (!form) return;

  fillPatientSelect(document.getElementById("dc-patient"), function(p) {
    return p.status !== "discharged";
  });

  form.addEventListener("submit", function(e) {
    e.preventDefault();
    var id    = val2("dc-patient");
    var date  = val2("dc-date");
    var notes = val2("dc-notes");
    var alertEl = document.getElementById("discharge-alert");
    if (!id || !date) {
      showAlert(alertEl, "Select a patient and discharge date.", "info"); return;
    }
    var p = getPatientById(id);
    updatePatient(id, {
      status: "discharged",
      dischargeDate: date,
      room: "—",
      notes: notes || (p ? p.notes : ""),
    });
    showAlert(alertEl, (p ? p.name : id) + " discharged on " + date + ".", "success");
    fillPatientSelect(document.getElementById("dc-patient"), function(px) {
      return px.status !== "discharged";
    });
    form.reset();
  });
})();

/* ══════════════════════════════════════════
   Page: Patient admission
══════════════════════════════════════════ */
(function initPatientAdmission() {
  var form = document.getElementById("admission-form");
  if (!form) return;
  fillPatientSelect(document.getElementById("ad-patient"));

  form.addEventListener("submit", function(e) {
    e.preventDefault();
    var id   = val2("ad-patient");
    var date = val2("ad-date");
    var room = val2("ad-room");
    var alertEl = document.getElementById("admission-alert");
    if (!id || !date) {
      showAlert(alertEl, "Select a patient and admission date.", "info"); return;
    }
    updatePatient(id, {
      status: "admitted",
      admissionDate: date,
      dischargeDate: null,
      room: room || "TBD",
    });
    var p = getPatientById(id);
    showAlert(alertEl, (p ? p.name : id) + " admitted on " + date + " (Room " + (room || "TBD") + ").", "success");
  });
})();

/* ══════════════════════════════════════════
   Page: Patient records (detail)
══════════════════════════════════════════ */
(function initPatientRecords() {
  var panel = document.getElementById("record-detail");
  if (!panel) return;

  var params = new URLSearchParams(window.location.search);
  var id     = params.get("id");
  var select = document.getElementById("rec-patient-select");
  fillPatientSelect(select);
  if (id && select) select.value = id;

  function showDetail(patientId) {
    var p = getPatientById(patientId);
    if (!p) {
      panel.innerHTML = "<p class='alert alert--info'>Patient not found.</p>"; return;
    }
    panel.innerHTML =
      "<h2>" + escapeHtml(p.name) +
      " <small style='font-weight:400;color:#64748b;font-size:.85rem'>" + escapeHtml(p.id) + " · " + escapeHtml(p.mrn) + "</small></h2>" +
      '<div class="profile-row"><span>Status</span><strong>' + statusBadge(p.status) + "</strong></div>" +
      pRow("Date of birth", p.dob) +
      pRow("Gender", p.gender || "—") +
      pRow("Room", p.room) +
      pRow("Admission", p.admissionDate || "—") +
      pRow("Discharge", p.dischargeDate || "—") +
      pRow("Insurance", p.insurance) +
      pRow("Insurance ID", p.insuranceId || "—") +
      pRow("Phone", p.phone || "—") +
      pRow("Diagnosis", p.diagnosis || "—") +
      pRow("Open claims", p.openClaims || 0) +
      pRow("Notes", p.notes || "—") +
      "<div style='margin-top:1rem;display:flex;gap:.5rem;flex-wrap:wrap;'>" +
      '<a href="patient-records.html?id=' + encodeURIComponent(p.id) + '&edit=1" class="btn btn-sm btn-outline">Edit patient</a>' +
      '<a href="claims.html" class="btn btn-sm">View claims</a>' +
      "</div>";

    /* Inline edit mode */
    if (params.get("edit") === "1") {
      openEditModal(p);
    }
  }

  function pRow(label, value) {
    return '<div class="profile-row"><span>' + escapeHtml(label) + "</span><strong>" + escapeHtml(String(value)) + "</strong></div>";
  }

  if (id) showDetail(id);
  if (select) {
    select.addEventListener("change", function() {
      if (select.value) {
        showDetail(select.value);
        history.replaceState(null, "", "patient-records.html?id=" + select.value);
      }
    });
  }

  /* Edit modal */
  function openEditModal(p) {
    var overlay = document.getElementById("edit-patient-modal");
    if (!overlay) return;
    overlay.classList.remove("hidden");
    document.getElementById("ep-name")      && (document.getElementById("ep-name").value      = p.name || "");
    document.getElementById("ep-dob")       && (document.getElementById("ep-dob").value       = p.dob  || "");
    document.getElementById("ep-gender")    && (document.getElementById("ep-gender").value    = p.gender || "");
    document.getElementById("ep-insurance") && (document.getElementById("ep-insurance").value = p.insurance || "");
    document.getElementById("ep-insurance-id") && (document.getElementById("ep-insurance-id").value = p.insuranceId || "");
    document.getElementById("ep-phone")     && (document.getElementById("ep-phone").value     = p.phone || "");
    document.getElementById("ep-diagnosis") && (document.getElementById("ep-diagnosis").value = p.diagnosis || "");
    document.getElementById("ep-room")      && (document.getElementById("ep-room").value      = p.room || "");
    document.getElementById("ep-notes")     && (document.getElementById("ep-notes").value     = p.notes || "");

    document.getElementById("ep-save") && document.getElementById("ep-save").addEventListener("click", function() {
      updatePatient(p.id, {
        name:        document.getElementById("ep-name")      ? document.getElementById("ep-name").value.trim()      : p.name,
        dob:         document.getElementById("ep-dob")       ? document.getElementById("ep-dob").value               : p.dob,
        gender:      document.getElementById("ep-gender")    ? document.getElementById("ep-gender").value            : p.gender,
        insurance:   document.getElementById("ep-insurance") ? document.getElementById("ep-insurance").value.trim()  : p.insurance,
        insuranceId: document.getElementById("ep-insurance-id") ? document.getElementById("ep-insurance-id").value.trim() : p.insuranceId,
        phone:       document.getElementById("ep-phone")     ? document.getElementById("ep-phone").value.trim()     : p.phone,
        diagnosis:   document.getElementById("ep-diagnosis") ? document.getElementById("ep-diagnosis").value.trim() : p.diagnosis,
        room:        document.getElementById("ep-room")      ? document.getElementById("ep-room").value.trim()      : p.room,
        notes:       document.getElementById("ep-notes")     ? document.getElementById("ep-notes").value.trim()     : p.notes,
      });
      overlay.classList.add("hidden");
      showDetail(p.id);
      history.replaceState(null, "", "patient-records.html?id=" + p.id);
    });
    document.getElementById("ep-cancel") && document.getElementById("ep-cancel").addEventListener("click", function() {
      overlay.classList.add("hidden");
      history.replaceState(null, "", "patient-records.html?id=" + p.id);
    });
    overlay.addEventListener("click", function(e) {
      if (e.target === overlay) overlay.classList.add("hidden");
    });
  }
})();

/* ══════════════════════════════════════════
   Page: Patient insurance
══════════════════════════════════════════ */
(function initPatientInsurance() {
  var tbody = document.getElementById("insurance-tbody");
  if (!tbody) return;

  function render() {
    var list = loadPatients();
    tbody.innerHTML = "";
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:1rem;">No patients yet.</td></tr>';
      return;
    }
    list.forEach(function(p) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><strong>" + escapeHtml(p.id) + "</strong></td>" +
        "<td>" + escapeHtml(p.name) + "</td>" +
        "<td>" + escapeHtml(p.insurance || "—") + "</td>" +
        "<td>" + escapeHtml(p.insuranceId || "—") + "</td>" +
        "<td>" + statusBadge(p.status) + "</td>" +
        '<td><button class="btn btn-sm btn-outline" data-edit-ins="' + escapeHtml(p.id) + '">Edit</button></td>';
      tbody.appendChild(tr);
    });
  }

  render();

  /* Edit insurance modal */
  tbody.addEventListener("click", function(e) {
    var btn = e.target.closest("[data-edit-ins]");
    if (!btn) return;
    var id = btn.getAttribute("data-edit-ins");
    var p  = getPatientById(id);
    if (!p) return;

    var overlay = document.getElementById("edit-insurance-modal");
    var nameEl  = document.getElementById("ins-patient-name");
    var provEl  = document.getElementById("ins-provider");
    var idEl    = document.getElementById("ins-id");
    if (!overlay) return;
    if (nameEl) nameEl.textContent = p.name + " (" + p.id + ")";
    if (provEl) provEl.value = p.insurance || "";
    if (idEl)   idEl.value   = p.insuranceId || "";
    overlay.classList.remove("hidden");

    function saveIns() {
      updatePatient(id, {
        insurance:   provEl ? provEl.value.trim() : p.insurance,
        insuranceId: idEl   ? idEl.value.trim()   : p.insuranceId,
      });
      overlay.classList.add("hidden");
      render();
    }
    var saveBtn   = document.getElementById("ins-save");
    var cancelBtn = document.getElementById("ins-cancel");
    if (saveBtn)   { var oldSave = saveBtn.cloneNode(true); saveBtn.parentNode.replaceChild(oldSave, saveBtn); oldSave.addEventListener("click", saveIns); }
    if (cancelBtn) { var oldCancel = cancelBtn.cloneNode(true); cancelBtn.parentNode.replaceChild(oldCancel, cancelBtn); oldCancel.addEventListener("click", function() { overlay.classList.add("hidden"); }); }
    overlay.onclick = function(e) { if (e.target === overlay) overlay.classList.add("hidden"); };
  });
})();

/* ══════════════════════════════════════════
   Page: Patient appointments
══════════════════════════════════════════ */
(function initPatientAppointments() {
  var tbody = document.getElementById("appointments-tbody");
  if (!tbody) return;

  var form = document.getElementById("apt-form");

  function render() {
    var apts = loadAppointments();
    tbody.innerHTML = "";
    if (!apts.length) {
      tbody.innerHTML =
        '<tr><td colspan="7"><div class="empty-state"><div class="icon">📅</div>' +
        '<p>No appointments scheduled.</p></div></td></tr>';
      return;
    }
    apts.slice().sort(function(a, b) { return (a.date + a.time).localeCompare(b.date + b.time); }).forEach(function(a) {
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><strong>" + escapeHtml(a.id) + "</strong></td>" +
        "<td>" + escapeHtml(a.patientName) + "</td>" +
        "<td>" + escapeHtml(a.type || "—") + "</td>" +
        "<td>" + escapeHtml(a.date) + "</td>" +
        "<td>" + escapeHtml(a.time || "—") + "</td>" +
        "<td><span class='badge badge--" + (a.priority === "urgent" ? "critical" : "stable") + "'>" +
          (a.priority === "urgent" ? "Urgent" : "Routine") + "</span></td>" +
        '<td><button class="btn btn-sm btn-danger" data-delete-apt="' + escapeHtml(a.id) + '">🗑</button></td>';
      tbody.appendChild(tr);
    });
  }

  render();

  /* Delete */
  tbody.addEventListener("click", function(e) {
    var btn = e.target.closest("[data-delete-apt]");
    if (!btn) return;
    if (!confirm("Remove this appointment?")) return;
    deleteAppointment(btn.getAttribute("data-delete-apt"));
    render();
  });

  /* Book appointment form */
  if (form) {
    fillPatientSelect(document.getElementById("apt-patient"));
    form.addEventListener("submit", function(e) {
      e.preventDefault();
      var patId = val2("apt-patient");
      var date  = val2("apt-date");
      var time  = val2("apt-time");
      var type  = val2("apt-type");
      var pri   = val2("apt-priority");
      var alertEl = document.getElementById("apt-alert");
      if (!patId || !date || !time) {
        showAlert(alertEl, "Select patient, date and time.", "info"); return;
      }
      var p = getPatientById(patId);
      addAppointment({
        patientId:   patId,
        patientName: p ? p.name : patId,
        date:        date,
        time:        time,
        type:        type || "Follow-up",
        priority:    pri || "routine",
      });
      showAlert(alertEl, "Appointment scheduled for " + (p ? p.name : patId) + " on " + date + ".", "success");
      form.reset();
      fillPatientSelect(document.getElementById("apt-patient"));
      render();
    });
  }
})();

/* ══════════════════════════════════════════
   Page: Patient history
══════════════════════════════════════════ */
(function initPatientHistory() {
  var tbody = document.getElementById("history-tbody");
  if (!tbody) return;
  var events = [];
  loadPatients().forEach(function(p) {
    if (p.admissionDate) events.push({ date: p.admissionDate, patient: p.name, id: p.id, type: "Admission",  detail: "Room " + p.room });
    if (p.dischargeDate) events.push({ date: p.dischargeDate, patient: p.name, id: p.id, type: "Discharge", detail: "Completed stay" });
  });
  events.sort(function(a, b) { return b.date.localeCompare(a.date); });
  tbody.innerHTML = "";
  if (!events.length) {
    tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state"><p>No admission/discharge history yet.</p></div></td></tr>';
    return;
  }
  events.forEach(function(ev) {
    var tr = document.createElement("tr");
    tr.innerHTML =
      "<td>" + escapeHtml(ev.date) + "</td>" +
      "<td><strong>" + escapeHtml(ev.id) + "</strong></td>" +
      "<td>" + escapeHtml(ev.patient) + "</td>" +
      "<td><span class='badge badge--" + (ev.type === "Admission" ? "admitted" : "discharged") + "'>" + ev.type + "</span></td>" +
      "<td>" + escapeHtml(ev.detail) + "</td>";
    tbody.appendChild(tr);
  });
})();

/* ── Sub-nav active ── */
(function patientSubnavActive() {
  document.querySelectorAll(".patient-subnav a").forEach(function(a) {
    if (a.getAttribute("href") === currentPage) a.classList.add("active");
  });
})();

/* ── Local helpers ── */
function val2(id) {
  var el = document.getElementById(id);
  return el ? el.value.trim() : "";
}
