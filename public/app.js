const state = {
  token: localStorage.getItem("quiniela_token") || "",
  user: null,
  jornadas: [],
  selectedJornadaId: null,
  partidos: [],
};

const authView = document.getElementById("authView");
const appView = document.getElementById("appView");
const sessionInfo = document.getElementById("sessionInfo");
const userName = document.getElementById("userName");
const userRole = document.getElementById("userRole");
const logoutBtn = document.getElementById("logoutBtn");
const toast = document.getElementById("toast");

const tabLogin = document.getElementById("tabLogin");
const tabRegister = document.getElementById("tabRegister");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

const refreshBtn = document.getElementById("refreshBtn");
const jornadaSelect = document.getElementById("jornadaSelect");
const loadJornadaBtn = document.getElementById("loadJornadaBtn");
const jornadasList = document.getElementById("jornadasList");
const partidosList = document.getElementById("partidosList");
const resultadoPartidoSelect = document.getElementById("resultadoPartidoSelect");
const misPronosticos = document.getElementById("misPronosticos");
const rankingGlobal = document.getElementById("rankingGlobal");
const rankingJornada = document.getElementById("rankingJornada");
const adminPanel = document.getElementById("adminPanel");
const adminResultPanel = document.getElementById("adminResultPanel");

const createJornadaForm = document.getElementById("createJornadaForm");
const createPartidoForm = document.getElementById("createPartidoForm");
const jornadaPartidoSelect = document.getElementById("jornadaPartidoSelect");
const loadResultadoForm = document.getElementById("loadResultadoForm");

function openToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.remove("hidden");
  toast.style.background = isError ? "#7b1d1d" : "#0f2028";
  setTimeout(() => {
    toast.classList.add("hidden");
  }, 2600);
}

function authHeaders() {
  return state.token ? { Authorization: `Bearer ${state.token}` } : {};
}

async function api(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...authHeaders(),
    ...(options.headers || {}),
  };

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const message = data && data.error ? data.error : response.statusText;
    throw new Error(message);
  }

  return data;
}

function toLocalDateTime(input) {
  if (!input) return "-";
  const d = new Date(input);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleString();
}

function toISOFromLocal(input) {
  if (!input) return null;
  const dt = new Date(input);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

function setAuthTab(mode) {
  const loginMode = mode === "login";
  loginForm.classList.toggle("hidden", !loginMode);
  registerForm.classList.toggle("hidden", loginMode);
  tabLogin.classList.toggle("active", loginMode);
  tabRegister.classList.toggle("active", !loginMode);
}

function mountSession() {
  const logged = Boolean(state.user);
  authView.classList.toggle("hidden", logged);
  appView.classList.toggle("hidden", !logged);
  sessionInfo.classList.toggle("hidden", !logged);

  if (!logged) return;

  userName.textContent = state.user.name;
  userRole.textContent = state.user.role;

  const isAdmin = state.user.role === "admin";
  adminPanel.classList.toggle("hidden", !isAdmin);
  adminResultPanel.classList.toggle("hidden", !isAdmin);
}

async function loadSession() {
  if (!state.token) {
    mountSession();
    return;
  }

  try {
    const me = await api("/auth/me");
    state.user = me;
    mountSession();
    await refreshAll();
  } catch {
    localStorage.removeItem("quiniela_token");
    state.token = "";
    state.user = null;
    mountSession();
  }
}

function renderJornadas() {
  jornadaSelect.innerHTML = "";
  jornadaPartidoSelect.innerHTML = "";
  jornadasList.innerHTML = "";

  if (state.jornadas.length === 0) {
    jornadasList.innerHTML = '<div class="item muted">No hay jornadas.</div>';
    return;
  }

  state.jornadas.forEach((jornada) => {
    const optionA = document.createElement("option");
    optionA.value = String(jornada.id);
    optionA.textContent = `${jornada.id} - ${jornada.nombre}`;
    jornadaSelect.appendChild(optionA);

    const optionB = document.createElement("option");
    optionB.value = String(jornada.id);
    optionB.textContent = `${jornada.id} - ${jornada.nombre}`;
    jornadaPartidoSelect.appendChild(optionB);

    const div = document.createElement("div");
    div.className = "item";
    div.innerHTML = `
      <strong>${jornada.nombre}</strong>
      <span class="muted">ID ${jornada.id} - ${jornada.estatus}</span><br />
      <span class="muted">Inicio: ${toLocalDateTime(jornada.fecha_inicio)}</span><br />
      <span class="muted">Cierre: ${toLocalDateTime(jornada.fecha_cierre)}</span>
    `;
    jornadasList.appendChild(div);
  });

  if (state.selectedJornadaId == null) {
    state.selectedJornadaId = state.jornadas[0].id;
  }

  jornadaSelect.value = String(state.selectedJornadaId);
  jornadaPartidoSelect.value = String(state.selectedJornadaId);
}

function buildPredictionItem(partido) {
  const div = document.createElement("div");
  div.className = "item";
  const local = `local_${partido.id}`;
  const visita = `visita_${partido.id}`;

  div.innerHTML = `
    <strong>${partido.local_equipo} vs ${partido.visita_equipo}</strong>
    <span class="muted">Fecha: ${toLocalDateTime(partido.fecha_partido)}</span><br />
    <span class="muted">Resultado cargado: ${partido.resultado_cargado ? "Si" : "No"}</span>
    <div class="pred-row">
      <input id="${local}" type="number" min="0" placeholder="Goles local" />
      <input id="${visita}" type="number" min="0" placeholder="Goles visita" />
      <button class="btn btn-primary" data-partido-id="${partido.id}" type="button">Guardar</button>
    </div>
  `;

  const btn = div.querySelector("button");
  btn.addEventListener("click", async () => {
    const localGoals = Number(document.getElementById(local).value);
    const visitaGoals = Number(document.getElementById(visita).value);
    try {
      await api("/pronosticos", {
        method: "POST",
        body: JSON.stringify({
          partidoId: partido.id,
          localGolesPick: localGoals,
          visitaGolesPick: visitaGoals,
        }),
      });
      openToast("Pronostico guardado");
      await loadMisPronosticos();
    } catch (error) {
      openToast(error.message, true);
    }
  });

  return div;
}

function renderPartidos() {
  partidosList.innerHTML = "";
  resultadoPartidoSelect.innerHTML = "";

  if (state.partidos.length === 0) {
    partidosList.innerHTML = '<div class="item muted">No hay partidos para esta jornada.</div>';
    return;
  }

  state.partidos.forEach((partido) => {
    partidosList.appendChild(buildPredictionItem(partido));
    const option = document.createElement("option");
    option.value = String(partido.id);
    option.textContent = `${partido.id} - ${partido.local_equipo} vs ${partido.visita_equipo}`;
    resultadoPartidoSelect.appendChild(option);
  });
}

function renderSimpleList(target, rows, formatter) {
  target.innerHTML = "";
  if (!rows || rows.length === 0) {
    target.innerHTML = '<div class="item muted">Sin datos.</div>';
    return;
  }
  rows.forEach((row) => {
    const item = document.createElement("div");
    item.className = "item";
    item.innerHTML = formatter(row);
    target.appendChild(item);
  });
}

async function loadJornadas() {
  state.jornadas = await api("/jornadas");
  if (state.jornadas.length > 0 && !state.jornadas.some((j) => j.id === state.selectedJornadaId)) {
    state.selectedJornadaId = state.jornadas[0].id;
  }
  renderJornadas();
}

async function loadPartidos() {
  if (!state.selectedJornadaId) {
    state.partidos = [];
    renderPartidos();
    return;
  }
  state.partidos = await api(`/partidos/jornada/${state.selectedJornadaId}`);
  renderPartidos();
}

async function loadMisPronosticos() {
  if (!state.selectedJornadaId) return;
  const rows = await api(`/pronosticos/mis-pronosticos/${state.selectedJornadaId}`);
  renderSimpleList(
    misPronosticos,
    rows,
    (row) => `
      <strong>${row.local_equipo} vs ${row.visita_equipo}</strong>
      <span class="muted">Pick: ${row.local_goles_pick}-${row.visita_goles_pick} (${row.pick_1x2})</span><br />
      <span class="muted">Puntos: ${row.puntos_obtenidos}</span>
    `
  );
}

async function loadRanking() {
  const global = await api("/ranking/global");
  renderSimpleList(
    rankingGlobal,
    global,
    (row) => `
      <strong>${row.name}</strong>
      <span class="muted">${row.email}</span><br />
      <span>Puntos globales: <strong>${row.puntos_globales}</strong></span>
    `
  );

  if (!state.selectedJornadaId) return;
  const byJornada = await api(`/ranking/jornada/${state.selectedJornadaId}`);
  renderSimpleList(
    rankingJornada,
    byJornada,
    (row) => `
      <strong>${row.name}</strong>
      <span class="muted">${row.email}</span><br />
      <span>Puntos jornada: <strong>${row.puntos_jornada}</strong></span>
    `
  );
}

async function refreshAll() {
  try {
    await loadJornadas();
    await loadPartidos();
    await loadMisPronosticos();
    await loadRanking();
  } catch (error) {
    openToast(error.message, true);
  }
}

tabLogin.addEventListener("click", () => setAuthTab("login"));
tabRegister.addEventListener("click", () => setAuthTab("register"));

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(loginForm);
  try {
    const response = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: formData.get("email"),
        password: formData.get("password"),
      }),
    });
    state.token = response.token;
    state.user = response.user;
    localStorage.setItem("quiniela_token", state.token);
    mountSession();
    openToast("Bienvenido");
    await refreshAll();
  } catch (error) {
    openToast(error.message, true);
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(registerForm);
  try {
    await api("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: formData.get("name"),
        email: formData.get("email"),
        password: formData.get("password"),
      }),
    });
    openToast("Usuario creado. Ahora inicia sesion.");
    registerForm.reset();
    setAuthTab("login");
  } catch (error) {
    openToast(error.message, true);
  }
});

logoutBtn.addEventListener("click", () => {
  state.token = "";
  state.user = null;
  state.jornadas = [];
  state.partidos = [];
  state.selectedJornadaId = null;
  localStorage.removeItem("quiniela_token");
  mountSession();
  openToast("Sesion cerrada");
});

refreshBtn.addEventListener("click", refreshAll);

loadJornadaBtn.addEventListener("click", async () => {
  state.selectedJornadaId = Number(jornadaSelect.value);
  await loadPartidos();
  await loadMisPronosticos();
  await loadRanking();
  openToast("Jornada cargada");
});

createJornadaForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fd = new FormData(createJornadaForm);
  try {
    await api("/jornadas", {
      method: "POST",
      body: JSON.stringify({
        nombre: fd.get("nombre"),
        fechaInicio: toISOFromLocal(fd.get("fechaInicio")),
        fechaCierre: toISOFromLocal(fd.get("fechaCierre")),
      }),
    });
    createJornadaForm.reset();
    openToast("Jornada creada");
    await refreshAll();
  } catch (error) {
    openToast(error.message, true);
  }
});

createPartidoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fd = new FormData(createPartidoForm);
  try {
    await api("/partidos", {
      method: "POST",
      body: JSON.stringify({
        jornadaId: Number(fd.get("jornadaId")),
        localEquipo: fd.get("localEquipo"),
        visitaEquipo: fd.get("visitaEquipo"),
        fechaPartido: toISOFromLocal(fd.get("fechaPartido")),
      }),
    });
    createPartidoForm.reset();
    openToast("Partido creado");
    await loadPartidos();
  } catch (error) {
    openToast(error.message, true);
  }
});

loadResultadoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fd = new FormData(loadResultadoForm);
  try {
    await api(`/partidos/${Number(fd.get("partidoId"))}/resultado`, {
      method: "PATCH",
      body: JSON.stringify({
        localGoles: Number(fd.get("localGoles")),
        visitaGoles: Number(fd.get("visitaGoles")),
      }),
    });
    loadResultadoForm.reset();
    openToast("Resultado actualizado");
    await refreshAll();
  } catch (error) {
    openToast(error.message, true);
  }
});

setAuthTab("login");
mountSession();
loadSession();
