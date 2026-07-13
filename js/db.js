/* =========================================================
   MedBill — Central Data Layer (localStorage)
   All data persists across browser sessions.
   ========================================================= */

var DB_KEYS = {
  users:        "mb_users",
  patients:     "mb_patients",
  claims:       "mb_claims",
  appointments: "mb_appointments",
};

// Auto-migrate database to Indian localization (Rupees & Indian names)
var CURRENT_DB_VERSION = "IN-1.0";
if (localStorage.getItem("mb_db_version") !== CURRENT_DB_VERSION) {
  localStorage.removeItem(DB_KEYS.users);
  localStorage.removeItem(DB_KEYS.patients);
  localStorage.removeItem(DB_KEYS.claims);
  localStorage.removeItem(DB_KEYS.appointments);
  localStorage.setItem("mb_db_version", CURRENT_DB_VERSION);
}

/* ── Utility ── */
function dbRead(key) {
  try { return JSON.parse(localStorage.getItem(key) || "null"); }
  catch (e) { return null; }
}
function dbWrite(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
function nextId(prefix, list, field) {
  field = field || "id";
  var max = 0;
  (list || []).forEach(function(item) {
    var n = parseInt(String(item[field] || "").replace(prefix + "-", ""), 10);
    if (!isNaN(n) && n > max) max = n;
  });
  return prefix + "-" + String(max + 1).padStart(3, "0");
}
function fmt(n) {
  return "₹" + (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function today() {
  return new Date().toISOString().slice(0, 10);
}

/* ── Users ── */
var DEFAULT_USERS = [
  {
    id: "USR-001", name: "Admin User", email: "admin@medbill.com",
    password: "Admin123", role: "admin", status: "active",
    department: "Management", createdAt: "2026-01-01",
    notifications: { claimApproved: true, claimDenied: true, weeklySummary: false }
  },
  {
    id: "USR-002", name: "Jane Billing", email: "user@medbill.com",
    password: "User123", role: "user", status: "active",
    department: "Billing", createdAt: "2026-01-15",
    notifications: { claimApproved: true, claimDenied: true, weeklySummary: false }
  },
  {
    id: "USR-003", name: "Tom Coder", email: "tom@clinic.com",
    password: "Tom123", role: "user", status: "active",
    department: "Coding", createdAt: "2026-02-10",
    notifications: { claimApproved: false, claimDenied: true, weeklySummary: true }
  },
];

function loadUsers() {
  var data = dbRead(DB_KEYS.users);
  if (!data) { dbWrite(DB_KEYS.users, DEFAULT_USERS); return DEFAULT_USERS.slice(); }
  return data;
}
function saveUsers(list) { dbWrite(DB_KEYS.users, list); }

function getUserByEmail(email) {
  return loadUsers().filter(function(u) {
    return u.email.toLowerCase() === (email || "").toLowerCase();
  })[0] || null;
}
function getUserById(id) {
  return loadUsers().filter(function(u) { return u.id === id; })[0] || null;
}
function addUser(data) {
  var list = loadUsers();
  if (getUserByEmail(data.email)) return { error: "Email already registered." };
  var user = {
    id: nextId("USR", list),
    name: data.name,
    email: data.email,
    password: data.password,
    role: data.role || "user",
    status: "active",
    department: data.department || "Billing",
    createdAt: today(),
    notifications: { claimApproved: true, claimDenied: true, weeklySummary: false }
  };
  list.push(user);
  saveUsers(list);
  return user;
}
function updateUser(id, updates) {
  var list = loadUsers();
  var found = false;
  list = list.map(function(u) {
    if (u.id === id) { found = true; return Object.assign({}, u, updates); }
    return u;
  });
  if (found) saveUsers(list);
  return found;
}
function deleteUser(id) {
  var list = loadUsers().filter(function(u) { return u.id !== id; });
  saveUsers(list);
}

/* ── Patients ── */
var DEFAULT_PATIENTS = [
  {
    id: "PAT-001", name: "Aarav Mehta", dob: "1985-03-14", gender: "Male",
    insurance: "Star Health", insuranceId: "SH-100123",
    status: "admitted", admissionDate: "2026-05-28", dischargeDate: null,
    room: "204A", mrn: "MRN-10001", phone: "+91 98765 43210",
    diagnosis: "Routine follow-up", openClaims: 1, notes: "",
  },
  {
    id: "PAT-002", name: "Priya Sharma", dob: "1972-11-02", gender: "Female",
    insurance: "LIC India", insuranceId: "LIC-200456",
    status: "outpatient", admissionDate: null, dischargeDate: null,
    room: "—", mrn: "MRN-10002", phone: "+91 98765 43211",
    diagnosis: "Annual physical", openClaims: 0, notes: "",
  },
  {
    id: "PAT-003", name: "Amit Patel", dob: "1990-07-22", gender: "Male",
    insurance: "ICICI Lombard", insuranceId: "IC-300789",
    status: "stable", admissionDate: "2026-05-20", dischargeDate: null,
    room: "118B", mrn: "MRN-10003", phone: "+91 98765 43212",
    diagnosis: "Post-surgery recovery", openClaims: 0, notes: "",
  },
  {
    id: "PAT-004", name: "Deepak Verma", dob: "1968-01-30", gender: "Male",
    insurance: "HDFC ERGO", insuranceId: "HE-401234",
    status: "critical", admissionDate: "2026-06-01", dischargeDate: null,
    room: "ICU-3", mrn: "MRN-10004", phone: "+91 98765 43213",
    diagnosis: "Cardiac monitoring", openClaims: 1, notes: "High priority billing review",
  },
  {
    id: "PAT-005", name: "Sunita Rao", dob: "1995-09-08", gender: "Female",
    insurance: "Niva Bupa", insuranceId: "NB-502567",
    status: "discharged", admissionDate: "2026-04-10", dischargeDate: "2026-05-15",
    room: "—", mrn: "MRN-10005", phone: "+91 98765 43214",
    diagnosis: "Completed treatment", openClaims: 1, notes: "Final claim pending",
  },
];

function loadPatients() {
  var data = dbRead(DB_KEYS.patients);
  if (!data) { dbWrite(DB_KEYS.patients, DEFAULT_PATIENTS); return DEFAULT_PATIENTS.slice(); }
  return data;
}
function savePatients(list) { dbWrite(DB_KEYS.patients, list); }
function getPatientById(id) {
  return loadPatients().filter(function(p) { return p.id === id; })[0] || null;
}
function addPatient(data) {
  var list = loadPatients();
  var patient = Object.assign({
    id: nextId("PAT", list),
    openClaims: 0,
    notes: "",
    createdAt: today(),
  }, data);
  if (!patient.mrn) patient.mrn = "MRN-" + Date.now().toString().slice(-5);
  list.push(patient);
  savePatients(list);
  return patient;
}
function updatePatient(id, updates) {
  var list = loadPatients();
  var found = false;
  list = list.map(function(p) {
    if (p.id === id) { found = true; return Object.assign({}, p, updates); }
    return p;
  });
  if (found) savePatients(list);
  return found;
}
function deletePatient(id) {
  savePatients(loadPatients().filter(function(p) { return p.id !== id; }));
}

/* ── Claims ── */
var DEFAULT_CLAIMS = [
  {
    id: "CLM-001", patientId: "PAT-001", patientName: "Aarav Mehta",
    serviceDate: "2026-05-12", submittedDate: "2026-05-13",
    amount: 12500.00, service: "Office visit", icdCode: "Z00.00",
    insurance: "Star Health", status: "pending",
  },
  {
    id: "CLM-002", patientId: "PAT-002", patientName: "Priya Sharma",
    serviceDate: "2026-05-10", submittedDate: "2026-05-11",
    amount: 7000.00, service: "Annual physical", icdCode: "Z00.00",
    insurance: "LIC India", status: "paid",
  },
  {
    id: "CLM-003", patientId: "PAT-003", patientName: "Amit Patel",
    serviceDate: "2026-05-08", submittedDate: "2026-05-09",
    amount: 26500.00, service: "Post-surgery follow-up", icdCode: "Z09",
    insurance: "ICICI Lombard", status: "paid",
  },
  {
    id: "CLM-004", patientId: "PAT-004", patientName: "Deepak Verma",
    serviceDate: "2026-05-05", submittedDate: "2026-05-06",
    amount: 17500.00, service: "Cardiac monitoring", icdCode: "I25.10",
    insurance: "HDFC ERGO", status: "denied",
  },
  {
    id: "CLM-005", patientId: "PAT-005", patientName: "Sunita Rao",
    serviceDate: "2026-05-02", submittedDate: "2026-05-03",
    amount: 8000.00, service: "Follow-up consultation", icdCode: "Z09",
    insurance: "Niva Bupa", status: "pending",
  },
  {
    id: "CLM-006", patientId: "PAT-001", patientName: "Aarav Mehta",
    serviceDate: "2026-04-20", submittedDate: "2026-04-21",
    amount: 22800.00, service: "Lab work", icdCode: "Z01.89",
    insurance: "Star Health", status: "paid",
  },
  {
    id: "CLM-007", patientId: "PAT-003", patientName: "Amit Patel",
    serviceDate: "2026-04-15", submittedDate: "2026-04-16",
    amount: 39800.00, service: "Surgery prep", icdCode: "Z01.818",
    insurance: "ICICI Lombard", status: "paid",
  },
  {
    id: "CLM-008", patientId: "PAT-004", patientName: "Deepak Verma",
    serviceDate: "2026-06-01", submittedDate: "2026-06-02",
    amount: 100000.00, service: "ICU admission", icdCode: "I25.10",
    insurance: "HDFC ERGO", status: "pending",
  },
];

function loadClaims() {
  var data = dbRead(DB_KEYS.claims);
  if (!data) { dbWrite(DB_KEYS.claims, DEFAULT_CLAIMS); return DEFAULT_CLAIMS.slice(); }
  return data;
}
function saveClaims(list) { dbWrite(DB_KEYS.claims, list); }
function getClaimById(id) {
  return loadClaims().filter(function(c) { return c.id === id; })[0] || null;
}
function addClaim(data) {
  var list = loadClaims();
  var claim = Object.assign({
    id: nextId("CLM", list),
    submittedDate: today(),
    status: "pending",
  }, data);
  list.push(claim);
  saveClaims(list);
  // update patient open claims count
  var p = getPatientById(claim.patientId);
  if (p) updatePatient(claim.patientId, { openClaims: (p.openClaims || 0) + 1 });
  return claim;
}
function updateClaim(id, updates) {
  var list = loadClaims();
  var found = false;
  list = list.map(function(c) {
    if (c.id === id) { found = true; return Object.assign({}, c, updates); }
    return c;
  });
  if (found) saveClaims(list);
  return found;
}
function deleteClaim(id) {
  saveClaims(loadClaims().filter(function(c) { return c.id !== id; }));
}

/* ── Appointments ── */
var DEFAULT_APPOINTMENTS = [
  {
    id: "APT-001", patientId: "PAT-001", patientName: "Aarav Mehta",
    date: "2026-06-10", time: "10:00", type: "Billing review",
    priority: "routine", status: "scheduled",
  },
  {
    id: "APT-002", patientId: "PAT-004", patientName: "Deepak Verma",
    date: "2026-06-09", time: "09:00", type: "Cardiac follow-up",
    priority: "urgent", status: "scheduled",
  },
  {
    id: "APT-003", patientId: "PAT-002", patientName: "Priya Sharma",
    date: "2026-06-11", time: "14:00", type: "Annual physical follow-up",
    priority: "routine", status: "scheduled",
  },
];

function loadAppointments() {
  var data = dbRead(DB_KEYS.appointments);
  if (!data) { dbWrite(DB_KEYS.appointments, DEFAULT_APPOINTMENTS); return DEFAULT_APPOINTMENTS.slice(); }
  return data;
}
function saveAppointments(list) { dbWrite(DB_KEYS.appointments, list); }
function addAppointment(data) {
  var list = loadAppointments();
  var apt = Object.assign({ id: nextId("APT", list), status: "scheduled" }, data);
  list.push(apt);
  saveAppointments(list);
  return apt;
}
function deleteAppointment(id) {
  saveAppointments(loadAppointments().filter(function(a) { return a.id !== id; }));
}
function updateAppointment(id, updates) {
  var list = loadAppointments();
  list = list.map(function(a) {
    if (a.id === id) return Object.assign({}, a, updates);
    return a;
  });
  saveAppointments(list);
}

/* ── Dashboard Stats ── */
function getDashboardStats() {
  var claims = loadClaims();
  var patients = loadPatients();
  var now = new Date();
  var thisMonth = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");

  var openClaims = claims.filter(function(c) { return c.status === "pending"; }).length;
  var paidThisMonth = claims
    .filter(function(c) { return c.status === "paid" && (c.submittedDate || "").startsWith(thisMonth); })
    .reduce(function(sum, c) { return sum + (c.amount || 0); }, 0);
  var pendingAmount = claims
    .filter(function(c) { return c.status === "pending"; })
    .reduce(function(sum, c) { return sum + (c.amount || 0); }, 0);

  var patientCounts = { admitted: 0, outpatient: 0, stable: 0, critical: 0, discharged: 0 };
  patients.forEach(function(p) { if (patientCounts[p.status] !== undefined) patientCounts[p.status]++; });

  return {
    openClaims: openClaims,
    paidThisMonth: paidThisMonth,
    pendingAmount: pendingAmount,
    totalPatients: patients.length,
    patientCounts: patientCounts,
    recentClaims: claims.slice(-5).reverse(),
  };
}

/* ── Claim Totals ── */
function getClaimTotals(claimsList) {
  claimsList = claimsList || loadClaims();
  var total = 0, paid = 0, pending = 0, denied = 0;
  claimsList.forEach(function(c) {
    var amt = c.amount || 0;
    total += amt;
    if (c.status === "paid") paid += amt;
    if (c.status === "pending") pending += amt;
    if (c.status === "denied") denied += amt;
  });
  return { total: total, paid: paid, pending: pending, denied: denied };
}

/* ── Report Generator ── */
function getReportData(month, year) {
  var prefix = year + "-" + String(month).padStart(2, "0");
  var claims = loadClaims().filter(function(c) {
    return (c.submittedDate || c.serviceDate || "").startsWith(prefix);
  });
  var counts = { submitted: claims.length, paid: 0, pending: 0, denied: 0 };
  var amounts = { submitted: 0, paid: 0, pending: 0, denied: 0 };
  claims.forEach(function(c) {
    var amt = c.amount || 0;
    amounts.submitted += amt;
    counts[c.status]++;
    amounts[c.status] += amt;
  });
  return { counts: counts, amounts: amounts, claims: claims };
}
