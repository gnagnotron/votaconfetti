const STORAGE_KEY = "votaconfetti-data-v1";

const state = loadState();

const flavorForm = document.getElementById("flavor-form");
const personForm = document.getElementById("person-form");
const flavorInput = document.getElementById("flavor-name");
const personInput = document.getElementById("person-name");
const flavorList = document.getElementById("flavor-list");
const personList = document.getElementById("person-list");
const ratingHead = document.querySelector("#rating-table thead");
const ratingBody = document.querySelector("#rating-table tbody");
const rankingList = document.getElementById("ranking-list");
const pillTemplate = document.getElementById("pill-template");
const resetRatingsButton = document.getElementById("reset-ratings");

flavorForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = sanitizeName(flavorInput.value);
  if (!name) return;

  if (state.flavors.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
    alert("Questo gusto e gia presente.");
    return;
  }

  state.flavors.push({ id: crypto.randomUUID(), name });
  saveAndRender();
  flavorForm.reset();
  flavorInput.focus();
});

personForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = sanitizeName(personInput.value);
  if (!name) return;

  if (state.people.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    alert("Questa persona e gia presente.");
    return;
  }

  state.people.push({ id: crypto.randomUUID(), name });
  saveAndRender();
  personForm.reset();
  personInput.focus();
});

resetRatingsButton.addEventListener("click", () => {
  if (!state.people.length || !state.flavors.length) return;

  const confirmed = confirm("Vuoi davvero azzerare tutti i voti?");
  if (!confirmed) return;

  state.ratings = {};
  saveAndRender();
});

function render() {
  renderPills(flavorList, state.flavors, "flavor");
  renderPills(personList, state.people, "person");
  renderRatingTable();
  renderRanking();
}

function renderPills(target, items, type) {
  target.innerHTML = "";

  items.forEach((item) => {
    const pillNode = pillTemplate.content.firstElementChild.cloneNode(true);
    const text = pillNode.querySelector("span");
    const deleteButton = pillNode.querySelector("button");

    text.textContent = item.name;
    deleteButton.addEventListener("click", () => {
      if (type === "flavor") {
        removeFlavor(item.id);
      } else {
        removePerson(item.id);
      }
    });

    target.appendChild(pillNode);
  });
}

function renderRatingTable() {
  ratingHead.innerHTML = "";
  ratingBody.innerHTML = "";

  if (!state.flavors.length || !state.people.length) {
    const missing = !state.flavors.length && !state.people.length
      ? "Aggiungi almeno un gusto e una persona per iniziare la degustazione."
      : !state.flavors.length
        ? "Aggiungi almeno un gusto per inserire i voti."
        : "Aggiungi almeno una persona per inserire i voti.";

    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 1;
    cell.textContent = missing;
    row.appendChild(cell);
    ratingBody.appendChild(row);
    return;
  }

  const headRow = document.createElement("tr");
  const personTh = document.createElement("th");
  personTh.textContent = "Persona";
  headRow.appendChild(personTh);

  state.flavors.forEach((flavor) => {
    const th = document.createElement("th");
    th.textContent = flavor.name;
    headRow.appendChild(th);
  });
  ratingHead.appendChild(headRow);

  state.people.forEach((person) => {
    const row = document.createElement("tr");
    const personCell = document.createElement("td");
    personCell.textContent = person.name;
    row.appendChild(personCell);

    state.flavors.forEach((flavor) => {
      const td = document.createElement("td");
      const input = document.createElement("input");
      input.type = "number";
      input.min = "1";
      input.max = "10";
      input.step = "0.5";
      input.placeholder = "-";

      const currentValue = getRating(person.id, flavor.id);
      input.value = currentValue ?? "";

      input.addEventListener("change", () => {
        const value = input.value.trim();
        setRating(person.id, flavor.id, value);
      });

      td.appendChild(input);
      row.appendChild(td);
    });

    ratingBody.appendChild(row);
  });
}

function renderRanking() {
  rankingList.innerHTML = "";

  if (!state.flavors.length) {
    rankingList.innerHTML = '<li class="empty">Aggiungi dei gusti per vedere la classifica.</li>';
    return;
  }

  const rows = state.flavors
    .map((flavor) => {
      const votes = state.people
        .map((person) => getRating(person.id, flavor.id))
        .filter((value) => typeof value === "number");

      const average = votes.length
        ? votes.reduce((sum, value) => sum + value, 0) / votes.length
        : null;

      return { flavor, votes, average };
    })
    .sort((a, b) => {
      if (a.average === null && b.average === null) return 0;
      if (a.average === null) return 1;
      if (b.average === null) return -1;
      return b.average - a.average;
    });

  rows.forEach((entry, index) => {
    const li = document.createElement("li");

    if (entry.average === null) {
      li.textContent = `${index + 1}. ${entry.flavor.name} - nessun voto`;
    } else {
      const avgText = entry.average.toFixed(2).replace(".", ",");
      li.textContent = `${index + 1}. ${entry.flavor.name} - media ${avgText} (${entry.votes.length} voti)`;
    }

    rankingList.appendChild(li);
  });
}

function removeFlavor(flavorId) {
  state.flavors = state.flavors.filter((item) => item.id !== flavorId);

  Object.keys(state.ratings).forEach((personId) => {
    if (state.ratings[personId] && state.ratings[personId][flavorId] !== undefined) {
      delete state.ratings[personId][flavorId];
    }
  });

  saveAndRender();
}

function removePerson(personId) {
  state.people = state.people.filter((item) => item.id !== personId);
  delete state.ratings[personId];
  saveAndRender();
}

function setRating(personId, flavorId, rawValue) {
  if (!state.ratings[personId]) {
    state.ratings[personId] = {};
  }

  if (rawValue === "") {
    delete state.ratings[personId][flavorId];
    saveAndRender();
    return;
  }

  const value = Number(rawValue);
  const isInvalid = Number.isNaN(value) || value < 1 || value > 10;
  if (isInvalid) {
    alert("Inserisci un numero da 1 a 10.");
    saveAndRender();
    return;
  }

  state.ratings[personId][flavorId] = value;
  saveAndRender();
}

function getRating(personId, flavorId) {
  const personRatings = state.ratings[personId];
  if (!personRatings) return null;
  return personRatings[flavorId] ?? null;
}

function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function loadState() {
  const fallback = { flavors: [], people: [], ratings: {} };
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return fallback;

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.flavors) || !Array.isArray(parsed.people) || typeof parsed.ratings !== "object") {
      return fallback;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function sanitizeName(value) {
  return value.trim().replace(/\s+/g, " ");
}

render();
