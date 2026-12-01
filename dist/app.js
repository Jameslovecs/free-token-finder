import {
  filterOffers,
  matchOffers,
  freeModels,
  filterModels,
  requestBody,
  codeExample,
  apiError,
} from "./core.js";
const $ = (s) => document.querySelector(s);
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const safeUrl = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.href : "#";
  } catch {
    return "#";
  }
};
const external = (url, label) =>
  `<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${label}</a>`;
const kindLabel = {
  "free-tier": "Free tier",
  trial: "Trial / evaluation",
  startup: "Application required",
};
const kindClass = { "free-tier": "green", trial: "amber", startup: "blue" };
const paymentLabel = {
  no: "No credit card required",
  yes: "Payment method required",
  varies: "Payment requirements vary",
};
const marks = {
  openrouter: "O",
  groq: "groq",
  gemini: "✦",
  cloudflare: "☁",
  cohere: "co",
  cerebras: "C",
  "google-startups": "G",
};
let offers = [],
  models = [],
  compare = [],
  controller = null,
  modelsLoaded = false,
  modelLoading = false,
  toastTimer;
let saved = [],
  checklist = {};
try {
  const v = JSON.parse(localStorage.getItem("tokentrail-saved") || "[]");
  if (Array.isArray(v)) saved = v.filter((x) => typeof x === "string");
  const c = JSON.parse(localStorage.getItem("tokentrail-checklist") || "{}");
  if (c && typeof c === "object" && !Array.isArray(c)) checklist = c;
} catch {}
const params = new URLSearchParams(location.search);
const state = {
  query: params.get("q") || "",
  kind: ["free-tier", "trial", "startup"].includes(params.get("kind"))
    ? params.get("kind")
    : "all",
  capability: ["chat", "code", "vision", "audio", "embeddings"].includes(
    params.get("cap"),
  )
    ? params.get("cap")
    : "all",
  noCard: params.get("card") === "no",
};
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 3500);
}
function persist() {
  try {
    localStorage.setItem("tokentrail-saved", JSON.stringify(saved));
    localStorage.setItem("tokentrail-checklist", JSON.stringify(checklist));
  } catch {
    toast(
      "Browser storage is unavailable. Changes will last only for this visit.",
    );
  }
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied to clipboard");
  } catch {
    toast("Clipboard unavailable. Select and copy the text manually.");
  }
}
function card(o) {
  return `<article class="offer-card"><div class="card-top"><div class="provider-logo logo-${esc(o.id)}" aria-hidden="true">${marks[o.id] || esc(o.name[0])}</div><button class="bookmark" data-save="${esc(o.id)}" aria-label="${saved.includes(o.id) ? "Unsave" : "Save"} ${esc(o.name)}" aria-pressed="${saved.includes(o.id)}">${saved.includes(o.id) ? "♥" : "♡"}</button></div><h3>${esc(o.name)}</h3><p class="tagline">${esc(o.tagline)}</p><div><span class="badge ${kindClass[o.kind]}">${kindLabel[o.kind]}</span></div><p class="quota">${esc(o.quota)}</p><div class="payment">${esc(paymentLabel[o.cardRequired])}</div><div class="capabilities">${o.capabilities.map((c) => `<span>${esc(c)}</span>`).join("")}</div><div class="card-bottom"><button class="text-button" data-detail="${esc(o.id)}" aria-label="View ${esc(o.name)} offer">View offer</button><label class="checkbox"><input type="checkbox" data-compare="${esc(o.id)}" ${compare.includes(o.id) ? "checked" : ""}>Compare</label></div></article>`;
}
function renderOffers() {
  const list = filterOffers(offers, state);
  $("#offers-grid").innerHTML = list.length
    ? list.map(card).join("")
    : '<div class="empty"><h3>No offers match these filters.</h3><p>Try another capability or include offers with payment requirements.</p><button class="button secondary" data-reset>Reset filters</button></div>';
  $("#result-count").textContent =
    `${list.length} offer${list.length === 1 ? "" : "s"}`;
  const shortlist = offers.filter((o) => saved.includes(o.id));
  $("#saved-grid").innerHTML = shortlist.length
    ? shortlist.map(card).join("")
    : '<div class="empty"><h3>Your next idea starts with a shortlist.</h3><p>Tap the heart on an offer to save it here.</p><button class="button primary" data-view="offers">Discover offers</button></div>';
  $("#saved-count").textContent = shortlist.length;
  $("#export-saved").disabled = !shortlist.length;
}
function syncFilters() {
  const url = new URL(location.href);
  for (const k of ["q", "kind", "cap", "card"]) url.searchParams.delete(k);
  if (state.query) url.searchParams.set("q", state.query);
  if (state.kind !== "all") url.searchParams.set("kind", state.kind);
  if (state.capability !== "all") url.searchParams.set("cap", state.capability);
  if (state.noCard) url.searchParams.set("card", "no");
  history.replaceState(null, "", url);
  renderOffers();
}
function selectView(name, updateHash = true) {
  if (!["offers", "models", "match", "playground", "saved"].includes(name))
    name = "offers";
  document
    .querySelectorAll(".view")
    .forEach((el) => (el.hidden = el.id !== `view-${name}`));
  document.querySelectorAll(".nav-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.view === name);
    if (el.dataset.view === name) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
  const title = {
    offers: "Discover offers",
    models: "Free models",
    match: "Find my match",
    playground: "Playground",
    saved: "Saved offers",
  }[name];
  $("#breadcrumb").innerHTML = `Workspace <span>/</span> ${title}`;
  if (updateHash)
    history.replaceState(
      null,
      "",
      `${location.pathname}${location.search}#${name}`,
    );
  if (name === "models" || name === "playground") loadModels();
  if (name === "match") renderMatches();
}
function updateCompare() {
  renderOffers();
  $("#compare-bar").hidden = !compare.length;
  $("#compare-label").textContent = `${compare.length} of 3 offers selected`;
  $("#open-compare").disabled = compare.length < 2;
}
function detail(id) {
  const o = offers.find((o) => o.id === id);
  if (!o) return;
  $("#detail-content").innerHTML =
    `<div class="detail-header"><div class="provider-logo logo-${esc(o.id)}" aria-hidden="true">${marks[o.id] || ""}</div><div><h2>${esc(o.name)}</h2><span class="badge ${kindClass[o.kind]}">${kindLabel[o.kind]}</span></div></div><p>${esc(o.tagline)}</p><div class="detail-quota"><span class="muted">Published allowance</span><strong>${esc(o.quota)}</strong><span class="muted">${esc(paymentLabel[o.cardRequired])}</span></div><h3>Know the limits</h3><p>${esc(o.limitations)}</p><h3>Your setup checklist</h3><p>Progress is saved on this browser. It does not connect to your provider account.</p><ul class="checklist">${o.steps.map((step, i) => `<li><label><input type="checkbox" data-step="${esc(o.id)}:${i}" ${checklist[`${o.id}:${i}`] === true ? "checked" : ""}><span>${esc(step)}</span></label></li>`).join("")}</ul><h3>Data & privacy</h3><p>${esc(o.privacy)}</p><p class="muted">Research checked ${esc(o.checkedAt)} · ${external(o.sourceUrl, "Official source & current terms")}</p><div class="button-row"><a class="button primary" href="${esc(safeUrl(o.signupUrl))}" target="_blank" rel="noopener noreferrer">${o.kind === "startup" ? "Review & apply" : "Get started with provider"}</a>${o.id === "openrouter" ? '<button class="button secondary" data-start-play>Open playground</button>' : ""}<button class="text-button" data-save="${esc(o.id)}">${saved.includes(o.id) ? "Remove from saved" : "Save offer"}</button></div>`;
  if (!$("#detail-dialog").open) $("#detail-dialog").showModal();
}
function renderMatches() {
  const prefs = {
    capability: $("#match-capability").value,
    noCard: $("#match-card").checked,
    recurringOnly: $("#match-recurring").checked,
  };
  const results = matchOffers(offers, prefs);
  $("#match-summary").textContent =
    `${results.length} offer${results.length === 1 ? "" : "s"} fit your filters. Ranked by recurring access, then card requirements.`;
  $("#match-results").innerHTML = results.length
    ? results
        .map(
          (o, i) =>
            `<article class="match-card"><span class="badge ${i === 0 ? "green" : ""}">${i === 0 ? "Suggested starting point" : kindLabel[o.kind]}</span><h3>${esc(o.name)}</h3><p>${esc(o.quota)}</p><div class="reason-list">${o.reasons.map((r) => `<span>✓ ${esc(r)}</span>`).join("")}</div><button class="text-button" data-detail="${esc(o.id)}">View limits & setup</button></article>`,
        )
        .join("")
    : '<div class="empty"><h3>No exact match yet.</h3><p>Try including trials or offers with payment requirements.</p></div>';
}
function renderModels() {
  const list = filterModels(
    models,
    $("#model-search").value,
    $("#tools-filter").checked,
  );
  $("#models-grid").innerHTML = list.length
    ? list
        .map(
          (m) =>
            `<article class="model-card"><span class="badge green">$0 input · $0 output</span><h3>${esc(m.name || m.id)}</h3><div class="model-id">${esc(m.id)}</div><div class="model-stats"><div><strong>${Number(m.context_length || 0).toLocaleString()}</strong>Context tokens</div><div><strong>${m.supported_parameters?.includes("tools") ? "Yes" : "Not listed"}</strong>Tool calling</div></div><div class="capabilities">${(m.architecture?.input_modalities || ["text"]).map((c) => `<span>${esc(c)} input</span>`).join("")}</div><div class="model-bottom"><button class="text-button" data-try-model="${esc(m.id)}">Try this model</button>${external("https://openrouter.ai/" + m.id, "Model details")}</div></article>`,
        )
        .join("")
    : '<div class="empty"><h3>No free models match.</h3><p>Clear the search or turn off the tool-calling filter.</p></div>';
}
async function loadModels(force = false) {
  if (modelLoading || (modelsLoaded && !force)) return;
  modelLoading = true;
  $("#models-status").textContent = "Loading the live catalog from OpenRouter…";
  $("#refresh-models").disabled = true;
  try {
    const response = await fetch("https://openrouter.ai/api/v1/models", {
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error("Catalog unavailable");
    const result = await response.json();
    models = freeModels(result.data);
    modelsLoaded = true;
    $("#models-status").textContent =
      `${models.length} free variants loaded · ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · Source: OpenRouter`;
    const selected = $("#play-model").value;
    const chat = models.filter(
      (m) =>
        !m.architecture?.output_modalities ||
        m.architecture.output_modalities.includes("text"),
    );
    $("#play-model").innerHTML =
      '<option value="openrouter/free">Auto-select a free model</option>' +
      chat
        .map(
          (m) => `<option value="${esc(m.id)}">${esc(m.name || m.id)}</option>`,
        )
        .join("");
    if ([...$("#play-model").options].some((o) => o.value === selected))
      $("#play-model").value = selected;
    updateCode();
    renderModels();
  } catch {
    $("#models-status").textContent =
      "The live catalog could not be reached. Refresh to retry. You can still browse verified offers or use the free router in the playground.";
    if (!modelsLoaded)
      $("#models-grid").innerHTML =
        '<div class="empty"><h3>Live catalog unavailable</h3><p>Check your connection, or visit the official catalog.</p>' +
        external(
          "https://openrouter.ai/collections/free-models/",
          "Browse OpenRouter free models",
        ) +
        "</div>";
  } finally {
    modelLoading = false;
    $("#refresh-models").disabled = false;
  }
}
function updateCode() {
  $("#code-output").textContent = codeExample(
    $("#code-language").value,
    $("#play-model").value,
  );
}
async function runRequest(e) {
  e.preventDefault();
  if (controller) return;
  const key = $("#api-key").value.trim();
  if (!key) {
    toast("Add your OpenRouter API key first.");
    return;
  }
  let body;
  try {
    body = requestBody($("#play-model").value, $("#prompt").value);
  } catch (e) {
    toast(e.message);
    return;
  }
  controller = new AbortController();
  const current = controller;
  const timeout = setTimeout(() => current.abort("timeout"), 60000);
  const start = performance.now();
  $("#run-button").disabled = true;
  $("#cancel-button").hidden = false;
  $("#response-placeholder").hidden = true;
  $("#response-output").hidden = false;
  $("#response-output").textContent = "Waiting for the provider…";
  $("#response-state").textContent = "Running";
  $("#response-meta").textContent = "";
  $("#copy-response").hidden = true;
  $(".response-panel").classList.remove("error");
  try {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: current.signal,
    });
    if (!r.ok) throw new Error(apiError(r.status));
    const data = await r.json();
    if (data.error) throw new Error(apiError(Number(data.error.code)));
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim())
      throw new Error(
        "The model returned no text. Try a different free model or a simpler prompt.",
      );
    $("#response-output").textContent = content;
    $("#response-state").textContent = "Complete";
    $("#response-meta").textContent =
      `${data.model || body.model} · ${((performance.now() - start) / 1000).toFixed(1)}s${data.usage?.total_tokens ? " · " + data.usage.total_tokens + " tokens reported" : ""}`;
    $("#copy-response").hidden = false;
  } catch (error) {
    $(".response-panel").classList.add("error");
    $("#response-state").textContent = current.signal.aborted
      ? "Stopped"
      : "Request failed";
    $("#response-output").textContent = current.signal.aborted
      ? current.signal.reason === "timeout"
        ? "The request timed out after 60 seconds. Try a different free model."
        : "Request canceled. The provider may already have counted it toward your allowance."
      : error instanceof TypeError
        ? "Connection failed. Check your network and browser access to OpenRouter."
        : error.message;
    $("#response-meta").textContent = "No paid fallback was attempted.";
  } finally {
    clearTimeout(timeout);
    controller = null;
    $("#run-button").disabled = false;
    $("#cancel-button").hidden = true;
  }
}
// Events delegate only to known actions; provider responses are always rendered as text.
document.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  if (button.dataset.view) selectView(button.dataset.view);
  if (button.dataset.close) $("#" + button.dataset.close).close();
  if (button.dataset.detail) detail(button.dataset.detail);
  if (button.hasAttribute("data-reset")) {
    Object.assign(state, {
      query: "",
      kind: "all",
      capability: "all",
      noCard: false,
    });
    initFilterInputs();
    syncFilters();
  }
  if (button.dataset.save) {
    const id = button.dataset.save;
    saved = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    persist();
    renderOffers();
    if ($("#detail-dialog").open) detail(id);
  }
  if (button.dataset.kind) {
    state.kind = button.dataset.kind;
    initFilterInputs();
    syncFilters();
  }
  if (button.hasAttribute("data-start-play")) {
    $("#detail-dialog").close();
    selectView("playground");
  }
  if (button.dataset.prompt) $("#prompt").value = button.dataset.prompt;
  if (button.dataset.tryModel) {
    const m = models.find((m) => m.id === button.dataset.tryModel);
    if (
      m?.architecture?.output_modalities &&
      !m.architecture.output_modalities.includes("text")
    ) {
      toast(
        "This model uses another endpoint. Open Model details for its API guide.",
      );
      return;
    }
    $("#play-model").value = button.dataset.tryModel;
    selectView("playground");
    updateCode();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.dataset.compare) {
    const id = e.target.dataset.compare;
    if (e.target.checked && compare.length >= 3) {
      e.target.checked = false;
      toast("Choose up to three offers to compare.");
      return;
    }
    compare = e.target.checked
      ? [...compare, id]
      : compare.filter((x) => x !== id);
    updateCompare();
  }
  if (e.target.dataset.step) {
    checklist[e.target.dataset.step] = e.target.checked;
    persist();
  }
});
function initFilterInputs() {
  $("#offer-search").value = state.query;
  $("#capability-filter").value = state.capability;
  $("#no-card").checked = state.noCard;
  document.querySelectorAll("[data-kind]").forEach((b) => {
    b.classList.toggle("selected", b.dataset.kind === state.kind);
    b.setAttribute("aria-pressed", b.dataset.kind === state.kind);
  });
}
$("#offer-search").addEventListener("input", (e) => {
  state.query = e.target.value;
  syncFilters();
});
$("#capability-filter").addEventListener("change", (e) => {
  state.capability = e.target.value;
  syncFilters();
});
$("#no-card").addEventListener("change", (e) => {
  state.noCard = e.target.checked;
  syncFilters();
});
$("#share-filters").onclick = () => copy(location.href);
$("#model-search").oninput = renderModels;
$("#tools-filter").onchange = renderModels;
$("#refresh-models").onclick = () => loadModels(true);
$("#match-form").onsubmit = (e) => {
  e.preventDefault();
  renderMatches();
};
$("#clear-compare").onclick = () => {
  compare = [];
  updateCompare();
};
$("#open-compare").onclick = () => {
  const selection = offers.filter((o) => compare.includes(o.id));
  $("#compare-content").innerHTML =
    `<table><thead><tr><th>Offer</th>${selection.map((o) => `<th>${esc(o.name)}</th>`).join("")}</tr></thead><tbody>${[
      ["Type", (o) => kindLabel[o.kind]],
      ["Allowance", (o) => o.quota],
      ["Payment", (o) => paymentLabel[o.cardRequired]],
      ["Capabilities", (o) => o.capabilities.join(", ")],
      ["Limits", (o) => o.limitations],
      ["Privacy", (o) => o.privacy],
    ]
      .map(
        ([label, fn]) =>
          `<tr><td>${label}</td>${selection.map((o) => `<td>${esc(fn(o))}</td>`).join("")}</tr>`,
      )
      .join(
        "",
      )}<tr><td>Source</td>${selection.map((o) => `<td>${external(o.sourceUrl, "Official terms")}</td>`).join("")}</tr></tbody></table>`;
  $("#compare-dialog").showModal();
};
$("#play-form").onsubmit = runRequest;
$("#cancel-button").onclick = () => controller?.abort("user");
$("#clear-key").onclick = () => {
  $("#api-key").value = "";
  toast("API key cleared from the input.");
};
$("#play-model").onchange = updateCode;
$("#code-language").onchange = updateCode;
$("#copy-code").onclick = () => copy($("#code-output").textContent);
$("#copy-response").onclick = () => copy($("#response-output").textContent);
$("#about-button").onclick = $("#footer-about").onclick = () =>
  $("#about-dialog").showModal();
$("#clear-data").onclick = () => {
  saved = [];
  checklist = {};
  persist();
  renderOffers();
  toast("Saved offers and checklist progress cleared.");
};
$("#export-saved").onclick = () => {
  const data = {
    exportedAt: new Date().toISOString(),
    offers: offers
      .filter((o) => saved.includes(o.id))
      .map((o) => ({
        ...o,
        setupProgress: o.steps.map((step, i) => ({
          step,
          done: checklist[`${o.id}:${i}`] === true,
        })),
      })),
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "tokentrail-shortlist.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
window.addEventListener("hashchange", () =>
  selectView(location.hash.slice(1), false),
);
window.addEventListener("pagehide", () => {
  $("#api-key").value = "";
  controller?.abort("user");
});
initFilterInputs();
updateCode();
try {
  const r = await fetch("./offers.json");
  if (!r.ok) throw new Error("Offers unavailable");
  offers = await r.json();
  $("#offer-count").textContent = $("#stat-offers").textContent = offers.length;
  $("#stat-free").textContent = offers.filter(
    (o) => o.kind === "free-tier",
  ).length;
  renderOffers();
  selectView(location.hash.slice(1) || "offers", false);
} catch {
  $("#offers-grid").innerHTML =
    '<div class="empty"><h3>Offers could not be loaded.</h3><p>Reload this page to try again.</p></div>';
}
