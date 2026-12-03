/* Violence District Perks — логика каталога */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const TIER_ORDER = { S: 0, A: 1, B: 2, C: 3, D: 4 };
  const TIER_LABELS = ["Жёлтый", "Зелёный", "Красный"];
  const CHANGE_LABELS = {
    buff: "↑ Бафф",
    nerf: "↓ Нерф",
    new: "+ Добавлено",
    fix: "≈ Правка",
    info: "· Инфо"
  };
  const FAV_KEY = "vd-perks-favorites-v1";
  const BUILDER_KEY = "vd-perks-builds-v1";

  const ICONS = {
    bolt: '<path d="M13 2 4.5 13.5H11l-1 8.5 8.5-12H12l1-8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
    heal: '<path d="M12 7v10M7 12h10" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.7"/>',
    star: '<path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.4l-1.9-5.6L4.5 11 10.1 9 12 3.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    drop: '<path d="M12 3.2s6 6.3 6 10.1a6 6 0 0 1-12 0C6 9.5 12 3.2 12 3.2Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
    target: '<circle cx="12" cy="12" r="8.2" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="3.4" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    hook: '<path d="M12 3v9a4 4 0 0 0 8 0V9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8 6h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 3a2 2 0 1 0 0-.1" stroke="currentColor" stroke-width="1.8"/>'
  };

  const icon = (name) =>
    `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${ICONS[name] || ICONS.star}</svg>`;

  const esc = (value) =>
    String(value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));

  const plural = (n, one, few, many) => {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  };

  const byId = new Map(PERKS.map((p) => [p.id, p]));
  const killerById = new Map(KILLERS.map((k) => [k.id, k]));
  const buildRoleById = new Map(BUILD_ROLES.map((r) => [r.id, r]));
  const personalPerks = PERKS.filter((p) => p.owner);

  const perkImg = (p) => {
    const src = PERK_IMAGES[p.id] || (p.owner && KILLER_IMAGES[p.owner]);
    const portrait = p.owner && !PERK_IMAGES[p.id];
    return src
      ? `<img src="${src}" alt="" loading="lazy" decoding="async"${portrait ? ' class="is-portrait"' : ""} />`
      : icon(CATEGORIES[p.cat].icon);
  };
  const ownerName = (p) => (p.owner && killerById.has(p.owner) ? killerById.get(p.owner).ru : "");

  const state = {
    side: "all",
    owner: "all",
    cat: "all",
    tier: "all",
    query: "",
    sort: "tier",
    favOnly: false,
    focus: 2,
    buildRole: "all",
    aiQuery: "",
    aiOffset: 0
  };

  const builder = {
    side: "survivor",
    name: "",
    item: Object.keys(ITEMS)[0],
    killer: KILLERS[0].id,
    role: BUILD_ROLES[0].id,
    slots: ["", "", ""]
  };

  let favorites = new Set();
  const FAV_NAME_PREFIX = "vdperks:";
  try {
    const saved = JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
    if (Array.isArray(saved)) favorites = new Set(saved.filter((id) => byId.has(id)));
  } catch (_) { /* ignore */ }
  if (!favorites.size && typeof window.name === "string" && window.name.startsWith(FAV_NAME_PREFIX)) {
    try {
      const saved = JSON.parse(window.name.slice(FAV_NAME_PREFIX.length));
      if (Array.isArray(saved)) favorites = new Set(saved.filter((id) => byId.has(id)));
    } catch (_) { /* ignore */ }
  }

  const saveFavs = () => {
    const raw = JSON.stringify([...favorites]);
    try { localStorage.setItem(FAV_KEY, raw); } catch (_) { /* ignore */ }
    try { window.name = FAV_NAME_PREFIX + raw; } catch (_) { /* ignore */ }
  };

  /* ── DOM ─────────────────────────────────────────────── */
  const grid = $("#perkGrid");
  const emptyState = $("#emptyState");
  const resultsText = $("#resultsText");
  const searchInput = $("#searchInput");
  const searchClear = $("#searchClear");
  const catChips = $("#catChips");
  const tierChips = $("#tierChips");
  const tierFocus = $("#tierFocus");
  const sideFilter = $("#sideFilter");
  const ownerRow = $("#ownerRow");
  const ownerChips = $("#ownerChips");
  const sortSelect = $("#sortSelect");
  const resetFilters = $("#resetFilters");
  const tierListEl = $("#tierList");
  const buildGrid = $("#buildGrid");
  const killerBuildGrid = $("#killerBuildGrid");
  const buildRoleTabs = $("#buildRoleTabs");
  const killerBody = $("#killerBody");
  const changelogList = $("#changelogList");
  const modal = $("#perkModal");
  const modalCard = $(".modal-card", modal);
  const modalBody = $("#modalBody");
  const modalClose = $("#modalClose");
  const favJump = $("#favJump");
  const favJumpCount = $("#favJumpCount");

  /* ── Filters ─────────────────────────────────────────── */
  const perksForSide = () =>
    PERKS.filter((p) => state.side === "all" || p.side === state.side);

  const perksForOwner = () => {
    const base = perksForSide();
    return state.owner === "all" ? base : base.filter((p) => p.owner === state.owner);
  };

  const perksForSideCat = () => {
    const base = perksForOwner();
    return state.cat === "all" ? base : base.filter((p) => p.cat === state.cat);
  };

  const matchesQuery = (p, q) => {
    if (!q) return true;
    const owner = ownerName(p);
    const hay = `${p.ru} ${p.en} ${p.desc} ${CATEGORIES[p.cat].label} ${owner}`.toLowerCase();
    return hay.includes(q);
  };

  const getFiltered = () => {
    const q = state.query.trim().toLowerCase();
    let list = perksForSideCat().filter((p) => matchesQuery(p, q));
    if (state.tier !== "all") list = list.filter((p) => p.tier === state.tier);
    if (state.favOnly) list = list.filter((p) => favorites.has(p.id));

    const sorters = {
      tier: (a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.ru.localeCompare(b.ru, "ru"),
      name: (a, b) => a.ru.localeCompare(b.ru, "ru"),
      category: (a, b) =>
        (a.side + CATEGORIES[a.cat].label).localeCompare(b.side + CATEGORIES[b.cat].label, "ru") ||
        a.ru.localeCompare(b.ru, "ru"),
      side: (a, b) => a.side.localeCompare(b.side) || TIER_ORDER[a.tier] - TIER_ORDER[b.tier]
    };
    return list.sort(sorters[state.sort] || sorters.tier);
  };

  /* ── Render filters ──────────────────────────────────── */
  function renderCatChips() {
    const base = perksForOwner();
    const cats = Object.entries(CATEGORIES).filter(([, c]) =>
      state.side === "all" ? true : c.side === state.side
    );
    catChips.innerHTML =
      `<button class="chip ${state.cat === "all" ? "is-active" : ""}" data-cat="all" type="button">Все <small>${base.length}</small></button>` +
      cats.map(([key, c]) => {
        const count = base.filter((p) => p.cat === key).length;
        return `<button class="chip ${state.cat === key ? "is-active" : ""}" data-cat="${key}" type="button">${c.label} <small>${count}</small></button>`;
      }).join("");
  }

  function renderOwnerChips() {
    const show = state.side === "killer";
    ownerRow.hidden = !show;
    if (!show) return;
    const base = perksForSide().filter((p) => p.side === "killer");
    ownerChips.innerHTML =
      `<button class="chip ${state.owner === "all" ? "is-active" : ""}" data-owner="all" type="button">Все <small>${base.length}</small></button>` +
      KILLERS.map((k) => {
        const count = personalPerks.filter((p) => p.owner === k.id).length;
        return `<button class="chip owner-chip ${state.owner === k.id ? "is-active" : ""}" data-owner="${k.id}" type="button">
          <img src="${KILLER_IMAGES[k.id]}" alt="" loading="lazy" />${esc(k.ru)} <small>${count}</small>
        </button>`;
      }).join("");
  }

  function renderTierChips() {
    const base = perksForSideCat();
    tierChips.innerHTML =
      `<button class="chip ${state.tier === "all" ? "is-active" : ""}" data-tier="all" type="button">Все <small>${base.length}</small></button>` +
      TIERS.map((t) => {
        const count = base.filter((p) => p.tier === t.key).length;
        return `<button class="chip tier-chip tier-${t.key.toLowerCase()} ${state.tier === t.key ? "is-active" : ""}" data-tier="${t.key}" type="button">${t.key} <small>${count}</small></button>`;
      }).join("");
  }

  function renderSideButtons() {
    $$(".seg-btn", sideFilter).forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.side === state.side);
    });
  }

  function renderFocus() {
    $$(".tf-btn", tierFocus).forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.focus) === state.focus);
    });
  }

  /* ── Render grid ─────────────────────────────────────── */
  const cardObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        cardObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -40px 0px", threshold: 0.05 });

  function perkCard(p, index) {
    const cat = CATEGORIES[p.cat];
    const tier = p.tier.toLowerCase();
    const values = p.values.map((v, i) => `
      <div class="pv ${i === state.focus ? "is-focus" : ""}" data-tier="${i}">
        <span class="pv-label">${TIER_LABELS[i]}</span>
        <b>${p.countdown ? "↓ " : ""}${esc(v)}</b>
      </div>`).join("");

    return `
      <article class="perk-card tier-${tier} reveal" data-open="${p.id}" tabindex="0"
               style="transition-delay:${(index % 8) * 30}ms" aria-label="${esc(p.ru)} — подробнее">
        <div class="pc-top">
          <span class="pc-icon">${perkImg(p)}</span>
          <span class="pc-tier">${p.tier}</span>
        </div>
        <div class="pc-head">
          <h3 class="pc-name">${esc(p.ru)}</h3>
          <p class="pc-en">${esc(p.en)}</p>
        </div>
        <div class="pc-meta">
          <span class="pc-side ${p.side}">${p.side === "survivor" ? "Выживший" : "Убийца"}</span>
          <span class="pc-cat">${cat.label}</span>
          ${p.owner ? `<span class="pc-owner">${esc(ownerName(p))}</span>` : ""}
        </div>
        <div class="pc-values" title="${p.countdown ? "Меньшее значение — лучше (перезарядка)" : "Жёлтый / зелёный / красный тир"}">
          ${values}
        </div>
        <p class="pc-desc">${esc(p.desc)}</p>
        <div class="pc-actions">
          <button class="pc-more" type="button" data-open="${p.id}">
            Подробнее
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m0 0-6-6m6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <button class="fav-btn ${favorites.has(p.id) ? "is-fav" : ""}" type="button"
                  data-fav="${p.id}" aria-pressed="${favorites.has(p.id)}"
                  aria-label="Добавить в избранное">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 20.5S3.5 15.4 3.5 9.4A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.5c0 6-8.5 11.1-8.5 11.1Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
          </button>
        </div>
      </article>`;
  }

  function renderGrid() {
    const list = getFiltered();
    grid.innerHTML = list.map(perkCard).join("");
    emptyState.hidden = list.length > 0;

    if (!list.length) {
      $(".empty-state h3").textContent = state.favOnly ? "В избранном пока пусто" : "Ничего не найдено";
      $(".empty-state p").textContent = state.favOnly
        ? "Нажми на сердечко на карточке перка, чтобы сохранить его здесь."
        : "Попробуй другой запрос или сбрось фильтры.";
    }

    const suffix = state.favOnly ? " в избранном" : "";
    resultsText.textContent = `Найдено ${list.length} ${plural(list.length, "перк", "перка", "перков")}${suffix}`;

    resetFilters.hidden = !isFiltered();
    $$(".perk-card", grid).forEach((card) => cardObserver.observe(card));
    updateFavUI();
  }

  const isFiltered = () =>
    state.side !== "all" || state.owner !== "all" || state.cat !== "all" || state.tier !== "all" ||
    state.query.trim() !== "" || state.favOnly;

  /* ── Render tier list ────────────────────────────────── */
  function renderTierList() {
    const base = perksForSideCat();
    tierListEl.innerHTML = TIERS.map((t) => {
      const perks = base
        .filter((p) => p.tier === t.key)
        .sort((a, b) => a.side.localeCompare(b.side) || a.ru.localeCompare(b.ru, "ru"));
      return `
        <div class="tier-row tier-${t.key.toLowerCase()}">
          <div class="tier-badge-wrap">
            <span class="tier-letter">${t.key}</span>
            <span class="tier-meta">${t.label}</span>
          </div>
          <div class="tier-body">
            <span class="tier-desc">${t.desc}</span>
            <div class="tier-chips">
              ${perks.length
                ? perks.map((p) => `<button class="tier-perk side-${p.side}" type="button" data-open="${p.id}" title="${esc(p.en)}">${esc(p.ru)}<span class="tier-perk-en">${esc(p.en)}</span></button>`).join("")
                : '<span class="tier-empty">В этой категории пока пусто</span>'}
            </div>
          </div>
        </div>`;
    }).join("");
  }

  /* ── Render builds & killers ─────────────────────────── */
  function buildPerks(build) {
    return build.perks.map((id) => {
      const p = byId.get(id);
      if (!p) return "";
      return `<button class="build-perk tier-${p.tier.toLowerCase()}" type="button" data-open="${p.id}">
        <span class="build-perk-icon">${perkImg(p)}</span>
        <span class="build-perk-name">${esc(p.ru)}<span class="build-perk-en">${esc(p.en)}</span></span>
        <span class="build-perk-tier">${p.tier}</span>
      </button>`;
    }).join("");
  }

  function rankBadge(rank, label = "") {
    if (!rank) return "";
    const prefix = label ? `${label} · ` : "";
    return `<span class="ai-rank${rank === 1 ? " is-best" : ""}">${prefix}№${rank}${rank === 1 ? " · лучший" : ""}</span>`;
  }

  function survivorCard(build, rank = 0, rankLabel = "") {
    const item = ITEMS[build.item];
    const details = build.synergy
      ? `<details class="build-details">
          <summary>Синергия и тактика</summary>
          <p class="build-synergy"><b>Синергия.</b> ${esc(build.synergy)}</p>
          <ol class="build-steps">
            <li><b>Старт</b><span>${esc(build.tactics.start)}</span></li>
            <li><b>Погоня / сейв</b><span>${esc(build.tactics.chase)}</span></li>
            <li><b>Финал</b><span>${esc(build.tactics.final)}</span></li>
          </ol>
        </details>`
      : "";
    return `<article class="build-card">
      ${rankBadge(rank, rankLabel)}
      <span class="build-tag">${esc(build.tag)}</span>
      <h3>${esc(build.title)}</h3>
      <p>${esc(build.text)}</p>
      ${item ? `<div class="build-loadout">
        <span class="build-loadout-label">Предмет</span>
        <span class="build-loadout-name"><b>${esc(item.ru)}</b><em>${esc(item.en)}</em></span>
        <p class="build-loadout-desc">${esc(item.desc)}</p>
      </div>` : ""}
      <div class="build-perks">${buildPerks(build)}</div>
      ${details}
    </article>`;
  }

  function killerCard(build, rank = 0, rankLabel = "") {
    const killer = killerById.get(build.killer);
    const role = buildRoleById.get(build.role);
    if (!killer || !role) return "";
    const details = role.tactics
      ? `<details class="build-details">
          <summary>Тактика</summary>
          <ol class="build-steps">
            <li><b>Старт</b><span>${esc(role.tactics.start)}</span></li>
            <li><b>Погоня</b><span>${esc(role.tactics.chase)}</span></li>
            <li><b>Финал</b><span>${esc(role.tactics.final)}</span></li>
          </ol>
        </details>`
      : "";
    return `<article class="build-card build-card-killer">
      ${rankBadge(rank, rankLabel)}
      <div class="build-card-top">
        <span class="build-killer">
          <img src="${KILLER_IMAGES[killer.id]}" alt="" loading="lazy" decoding="async" />
          <span class="build-killer-name"><b>${esc(killer.ru)}</b><em>${esc(killer.en)}</em></span>
        </span>
        <span class="build-tag build-tag-${role.id}">${esc(role.ru)}<em>${esc(role.en)}</em></span>
      </div>
      <h3>${esc(build.title)}</h3>
      <p>${esc(build.text)}</p>
      <div class="build-perks">${buildPerks(build)}</div>
      ${details}
    </article>`;
  }

  function renderBuilds() {
    buildGrid.innerHTML = BUILDS.map((build) => survivorCard(build)).join("");
  }

  function renderKillerBuilds() {
    const roleCount = (id) =>
      id === "all" ? KILLER_BUILDS.length : KILLER_BUILDS.filter((b) => b.role === id).length;

    buildRoleTabs.innerHTML = [{ id: "all", ru: "Все", en: "All" }, ...BUILD_ROLES]
      .map((role) => {
        const active = state.buildRole === role.id;
        return `<button class="build-role-tab${active ? " is-active" : ""}" type="button"
          data-role="${role.id}" aria-pressed="${active}">${esc(role.ru)}<span>${roleCount(role.id)}</span></button>`;
      }).join("");

    const list = state.buildRole === "all"
      ? KILLER_BUILDS
      : KILLER_BUILDS.filter((b) => b.role === state.buildRole);

    killerBuildGrid.innerHTML = list.map((build) => killerCard(build)).join("");
  }

  function renderKillers() {
    killerBody.innerHTML = KILLERS.map((k) => {
      const radiusClass = Number(k.radius) <= 45 ? "quiet" : Number(k.radius) >= 90 ? "" : "danger";
      const perks = personalPerks.filter((p) => p.owner === k.id);
      return `<tr>
        <td>
          <div class="killer-cell">
            <img class="killer-avatar" src="${KILLER_IMAGES[k.id]}" alt="${esc(k.en)}" loading="lazy" />
            <span class="killer-name"><b>${esc(k.ru)}</b><span>${esc(k.en)}</span></span>
          </div>
        </td>
        <td>${esc(k.cost)}${k.cost === "Бесплатно" ? "" : " 🔩"}</td>
        <td>${esc(k.speed)} ст/с</td>
        <td><span class="radius-pill ${radiusClass}">${esc(k.radius)} студов</span></td>
        <td>${esc(k.skills)}</td>
        <td>
          <div class="killer-perks">
            ${perks.map((p) => `<button class="killer-perk tier-${p.tier.toLowerCase()}" type="button" data-open="${p.id}">
              <span class="killer-perk-name">${esc(p.ru)}<span class="killer-perk-en">${esc(p.en)}</span></span><span class="kp-tier">${p.tier}</span>
            </button>`).join("")}
          </div>
        </td>
      </tr>`;
    }).join("");
  }

  /* ── Changelog ───────────────────────────────────────── */
  function formatChangeDate(value) {
    const parts = String(value).split("-");
    if (parts.length === 3 && parts.every((part) => /^\d+$/.test(part))) {
      return `${parts[2]}.${parts[1]}.${parts[0]}`;
    }
    return String(value);
  }

  function renderChangelog() {
    const changes = [...(typeof CHANGES !== "undefined" && Array.isArray(CHANGES) ? CHANGES : [])]
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));

    const lastUpdate = $("#lastUpdate");
    if (lastUpdate) {
      lastUpdate.textContent = changes.length && changes[0].date
        ? `патч от ${formatChangeDate(changes[0].date)}`
        : "обновлено в 2026";
    }

    if (!changes.length) {
      changelogList.innerHTML = `<div class="changelog-empty">
        <b>Пока без подтверждённых изменений</b>
        <span>Когда в патчноутах появятся новые цифры, здесь будут записи с пометкой «бафф» или «нерф».</span>
      </div>`;
      return;
    }

    changelogList.innerHTML = changes.map((change) => {
      const type = change.type || "info";
      const badge = CHANGE_LABELS[type] || CHANGE_LABELS.info;
      const diff = (change.before || change.after)
        ? `<div class="change-diff">
            <div><span>Было</span><b>${esc(change.before || "—")}</b></div>
            <span class="change-arrow" aria-hidden="true">→</span>
            <div><span>Стало</span><b>${esc(change.after || "—")}</b></div>
          </div>`
        : "";
      const target = change.target && byId.has(change.target)
        ? `<button class="change-target" type="button" data-open="${esc(change.target)}">Открыть перк →</button>`
        : "";
      const source = change.url
        ? `<a class="change-source" href="${esc(change.url)}" target="_blank" rel="noopener">${esc(change.source || "Источник")} ↗</a>`
        : (change.source ? `<span class="change-source">${esc(change.source)}</span>` : "");

      return `<article class="change-card change-${esc(type)}">
        <div class="change-head">
          <span class="change-badge">${esc(badge)}</span>
          ${change.version ? `<span class="change-version">${esc(change.version)}</span>` : ""}
          ${change.date ? `<time datetime="${esc(change.date)}">${esc(formatChangeDate(change.date))}</time>` : ""}
        </div>
        <h3>${esc(change.title || "Обновление")}</h3>
        ${change.text ? `<p>${esc(change.text)}</p>` : ""}
        ${diff}
        <div class="change-foot">${target}${source}</div>
      </article>`;
    }).join("");
  }

  /* ── AI build generator ──────────────────────────────── */
  const aiForm = $("#aiForm");
  const aiQuery = $("#aiQuery");
  const aiChips = $("#aiChips");
  const aiStatus = $("#aiStatus");
  const aiResults = $("#aiResults");

  const norm = (value) => String(value)
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[’']/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const hasWord = (haystack, word) => {
    const safe = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-zа-я0-9])${safe}([^a-zа-я0-9]|$)`, "i").test(haystack);
  };

  const matchAny = (haystack, words) => words.some((word) =>
    /[a-z]/i.test(word) ? hasWord(haystack, word) : haystack.includes(word));

  const WINDED = new Set([
    "quick-recovery", "great-collapse", "perfect-landing",
    "break-free", "evasive-manoeuvre", "heads-up"
  ]);

  const SURVIVOR_STYLES = {
    loop: { ru: "лупинг", words: ["луп", "манс", "петл", "круж", "chase", "loop"], titles: ["Парирующий лупер"] },
    stun: { ru: "стан и блайнд", words: ["стан", "блайнд", "агресс", "flash", "stun"], titles: ["Фонарный агрессор"] },
    gen: { ru: "генраш", words: ["генраш", "ремонт", "механ", "чини", "генератор", "genrush", "repair"], titles: ["Генрашер"] },
    heal: { ru: "лечение", words: ["медик", "леч", "хил", "спасател", "heal", "altru"], titles: ["Боевой медик"] },
    stealth: { ru: "стелс", words: ["стелс", "скрыт", "присед", "trick", "stealth"], titles: ["Стелс-трикстер"] },
    info: { ru: "разведка", words: ["развед", "информ", "аура", "аур", "aura", "info"], titles: ["Информатор"] },
    solo: { ru: "соло", words: ["соло", "клатч", "solo", "clutch"], titles: ["Соло-клатч"] },
    tank: { ru: "пати-танк", words: ["танк", "пати", "групп", "party", "tank"], titles: ["Щитоносец"] },
    anti: { ru: "анти-тоннель", words: ["антитоннел", "анти-тоннел", "тоннел", "самопод", "второй шанс", "anti", "tunnel"], titles: ["Анти-тоннель"] },
    final: { ru: "финальный побег", words: ["финал", "побег", "ворот", "рывок", "escape", "final", "gate"], titles: ["Финальный рывок"] }
  };

  const KILLER_ROLE_WORDS = {
    chase: ["спид", "скорост", "погон", "догон", "chase", "speed"],
    gen: ["ген", "регресс", "контрол", "gen", "control", "repair"],
    stealth: ["стелс", "скрыт", "невидим", "засад", "ambush", "stealth"],
    ranged: ["снайп", "дальн", "дистанц", "зон", "аура", "аур", "ranged", "zoning"],
    antiheal: ["антихил", "анти-хил", "хил", "лечен", "уязвим", "добив", "slug", "antiheal"]
  };

  const KILLER_ALIASES = {
    slasher: ["слэшер", "slasher"],
    stalker: ["сталкер", "stalker"],
    masked: ["маскирован", "маска", "masked"],
    hidden: ["скрытый", "скрытого", "скрытым", "скрытом", "hidden"],
    abysswalker: ["абисуокер", "абис", "abyss", "abysswalker"],
    killer: ["убийца", "убийцу", "убийцей", "убийце"],
    veil: ["вуаль", "вуали", "вуалью", "veil"],
    cure: ["лекарь", "лекаря", "лекарем", "cure"],
    butcher: ["мясник", "мясника", "мясником", "butcher"]
  };

  const ITEM_WORDS = {
    "parrying-dagger": ["кинжал", "парир", "dagger", "parry"],
    flashlight: ["фонар", "слеп", "flashlight", "flash"],
    "motion-tracker": ["трекер", "датчик", "tracker", "motion"],
    bandage: ["бинт", "bandage", "аптечк"],
    "shadow-clone": ["клон", "shadow clone"],
    "waxbound-candle": ["свеч", "candle", "восков"],
    gate: ["портал", "gate", "гейт"],
    "riot-shield": ["щит", "riot", "shield"],
    "adrenaline-shot": ["адренал", "шприц", "adrenaline", "stim"],
    "holy-water": ["свят", "holy water", "святая вода"]
  };

  const NUM_WORDS = {
    один: 1, одна: 1, два: 2, две: 2, три: 3, четыре: 4,
    пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10
  };

  const DEFAULT_SURVIVOR_ORDER = [
    "Парирующий лупер", "Генрашер", "Боевой медик", "Информатор", "Соло-клатч",
    "Щитоносец", "Стелс-трикстер", "Анти-тоннель", "Финальный рывок", "Фонарный агрессор"
  ];

  const KILLER_DEFAULT_ROLES = ["chase", "gen", "antiheal", "stealth", "ranged"];

  const CURATED_KILLER_PAIRS = [
    ["slasher", "chase"], ["masked", "gen"], ["butcher", "antiheal"],
    ["stalker", "stealth"], ["veil", "ranged"], ["hidden", "chase"],
    ["killer", "gen"], ["abysswalker", "antiheal"], ["cure", "ranged"]
  ];

  const CAT_TO_KILLER_ROLE = {
    k_chase: "chase",
    k_aura: "ranged",
    k_debuff: "antiheal",
    k_utility: "gen"
  };

  const detectCount = (query) => {
    const digit = query.match(/(?:^|\s)(\d{1,2})(?:\s|$)/);
    if (digit) return Math.max(1, Math.min(10, Number(digit[1])));
    for (const [word, value] of Object.entries(NUM_WORDS)) {
      if (hasWord(query, word)) return value;
    }
    return 0;
  };

  const detectPerks = (query) => PERKS.filter((perk) => {
    const en = norm(perk.en);
    const ru = norm(perk.ru);
    return (en.length > 3 && query.includes(en)) || (ru.length > 3 && query.includes(ru));
  }).slice(0, 3);

  const detectItem = (query) => Object.keys(ITEM_WORDS)
    .find((id) => matchAny(query, ITEM_WORDS[id])) || null;

  const perkQuality = (ids) => ids.reduce((sum, id) => {
    const perk = byId.get(id);
    return sum + (perk ? 4 - (TIER_ORDER[perk.tier] ?? 4) : 0);
  }, 0);

  const survivorContext = ({ styles, itemId, perkIds }) => ({
    styleTitles: new Set(styles.flatMap((id) => SURVIVOR_STYLES[id].titles)),
    itemId,
    perkIds
  });

  const scoreSurvivorBuild = (build, ctx) => {
    const matchedPerks = ctx.perkIds.filter((id) => build.perks.includes(id));
    if (ctx.perkIds.length && !matchedPerks.length) return 0;
    const relevance = matchedPerks.length * 100
      + (ctx.styleTitles.has(build.styleTitle || build.title) ? 60 : 0)
      + (ctx.itemId && build.item === ctx.itemId ? 50 : 0);
    if (relevance <= 0) return 0;
    return relevance + (build.generated ? 0 : 10);
  };

  function sortSurvivorPool(pool, ctx) {
    const bySignature = new Map();
    pool.forEach((build, index) => {
      const signature = `${build.item}|${[...build.perks].sort().join(",")}`;
      const entry = { build, index, score: scoreSurvivorBuild(build, ctx) };
      const previous = bySignature.get(signature);
      if (!previous || entry.score > previous.score) bySignature.set(signature, entry);
    });
    return [...bySignature.values()]
      .filter((entry) => entry.score > 0)
      .sort((a, b) =>
        b.score - a.score
        || perkQuality(b.build.perks) - perkQuality(a.build.perks)
        || a.index - b.index)
      .map((entry) => entry.build);
  }

  // Кастомный вариант вокруг запрошенного перка: гарантирует, что перк
  // попадёт в сборку, и не выдаёт чужие перки.
  function composeSurvivorVariant({ template, itemId, perkIds }) {
    const picked = [];
    const add = (id) => {
      const perk = byId.get(id);
      if (!perk || perk.side !== "survivor" || picked.includes(id)) return;
      if (WINDED.has(id) && picked.some((pid) => WINDED.has(pid))) return;
      picked.push(id);
    };

    perkIds.forEach(add);
    [
      ...template.perks,
      ...PERKS.filter((perk) => perk.side === "survivor")
        .sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier])
        .map((perk) => perk.id)
    ].forEach(add);

    const item = ITEMS[itemId || template.item];
    const perks = picked.slice(0, 3).map((id) => byId.get(id));
    const names = perks.map((perk) => `«${perk.en}»`).join(", ");
    const plainNames = perks.map((perk) => perk.en).join(" + ");
    const itemName = item ? item.ru : "предмет";
    const sameAsTemplate = perks.every((perk) => template.perks.includes(perk.id));

    return {
      title: `Кастом: ${perks[0].en}${item ? ` · ${item.ru}` : ""}`,
      tag: "Custom · AI",
      item: itemId || template.item,
      styleTitle: template.title,
      generated: true,
      text: `Сборка вокруг ${names}. ${item ? item.desc : template.text}`,
      synergy: sameAsTemplate
        ? template.synergy
        : `${plainNames}. ${perks.map((perk) => perk.desc).join(" ")}`,
      tactics: {
        start: `Возьми ${itemName} и займи позицию рядом с генератором или петлёй.`,
        chase: `Держи ${itemName} для разрыва дистанции и используй ${plainNames} по ситуации.`,
        final: `Сохрани ${itemName} на финал: ворота, сейв или последний рывок.`
      },
      perks: picked.slice(0, 3)
    };
  }

  function buildSurvivorVariants({ itemId, perkIds }) {
    if (!perkIds.length) return [];
    const templates = itemId
      ? BUILDS.filter((build) => build.item === itemId)
      : BUILDS;
    return templates.map((template) =>
      composeSurvivorVariant({ template, itemId: itemId || template.item, perkIds }));
  }

  // Ранжирует сборки выживших: сначала полное совпадение по перкам,
  // затем частичное, затем совпадение по стилю и предмету.
  function rankSurvivorBuilds({ styles, itemId, perkIds, extras = [] }) {
    return sortSurvivorPool(
      [...BUILDS, ...extras],
      survivorContext({ styles, itemId, perkIds })
    );
  }

  function composeSurvivorBuild({ styles, itemId, perkIds }) {
    const seedPerks = perkIds.map((id) => byId.get(id))
      .filter((p) => p && p.side === "survivor");
    const styleTitles = styles.flatMap((id) => SURVIVOR_STYLES[id].titles);
    const styleNames = styles.map((id) => SURVIVOR_STYLES[id].ru);

    let template = BUILDS.find((build) =>
      styleTitles.includes(build.title) && (!itemId || build.item === itemId));
    if (!template && itemId) template = BUILDS.find((build) => build.item === itemId);
    if (!template && styleTitles.length) {
      template = BUILDS.find((build) => styleTitles.includes(build.title));
    }
    if (!template && seedPerks.length) {
      const catStyle = { speed: "loop", heal: "heal", aura: "info", utility: "gen" }[seedPerks[0].cat] || "chase";
      template = BUILDS.find((build) => SURVIVOR_STYLES[catStyle]?.titles.includes(build.title));
    }
    template = template || BUILDS[0];

    const itemConflict = Boolean(itemId && template.item === itemId
      && styleTitles.length && !styleTitles.includes(template.title));
    const baseTitle = itemConflict
      ? `Кастом: ${ITEMS[itemId]?.ru || styleNames.join(", ")}`
      : template.title;

    const picked = [];
    const add = (id) => {
      const perk = byId.get(id);
      if (!perk || perk.side !== "survivor" || picked.includes(id)) return;
      if (WINDED.has(id) && picked.some((pid) => WINDED.has(pid))) return;
      picked.push(id);
    };

    seedPerks.forEach((perk) => add(perk.id));
    const fillPool = [
      ...template.perks,
      ...PERKS.filter((p) => p.side === "survivor")
        .sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier])
        .map((p) => p.id)
    ];
    fillPool.forEach(add);

    const names = seedPerks.map((perk) => perk.en);
    return {
      title: names.length ? `Кастом: ${names[0]}` : baseTitle,
      tag: names.length ? "Custom · AI" : template.tag,
      item: itemId || template.item,
      text: names.length
        ? `Сборка вокруг ${names.map((name) => `«${name}»`).join(", ")}. ${template.text}`
        : template.text,
      synergy: names.length
        ? `${names.join(" + ")} — ядро запроса. ${template.synergy}`
        : template.synergy,
      tactics: template.tactics,
      perks: picked.slice(0, 3)
    };
  }

  const killerContext = ({ killerId, roles, perkIds }) => ({ killerId, roles, perkIds });

  const scoreKillerBuild = (build, ctx) => {
    if (ctx.killerId && build.killer !== ctx.killerId) return 0;
    if (ctx.roles.length && !ctx.roles.includes(build.role)) return 0;

    const matchedPerks = ctx.perkIds.filter((id) => build.perks.includes(id));
    if (ctx.perkIds.length && !matchedPerks.length) return 0;
    const roleRank = KILLER_DEFAULT_ROLES.indexOf(build.role);
    const roleBonus = roleRank >= 0 ? 5 - roleRank : 0;
    const curatedBonus = build.generated ? 0 : 10;

    if (!ctx.killerId && !ctx.roles.length && !ctx.perkIds.length) {
      const pairIndex = CURATED_KILLER_PAIRS.findIndex(
        ([killer, role]) => killer === build.killer && role === build.role
      );
      return pairIndex >= 0 ? 100 - pairIndex * 5 : 0;
    }
    return matchedPerks.length * 100 + roleBonus + curatedBonus;
  };

  function sortKillerPool(pool, ctx) {
    const bySignature = new Map();
    pool.forEach((build, index) => {
      const signature = `${build.killer}|${[...build.perks].sort().join(",")}`;
      const entry = { build, index, score: scoreKillerBuild(build, ctx) };
      const previous = bySignature.get(signature);
      if (!previous || entry.score > previous.score) bySignature.set(signature, entry);
    });
    return [...bySignature.values()]
      .filter((entry) => entry.score > 0)
      .sort((a, b) =>
        b.score - a.score
        || perkQuality(b.build.perks) - perkQuality(a.build.perks)
        || a.index - b.index)
      .map((entry) => entry.build);
  }

  // Кастомные варианты под запрошенный перк: если готового билда с ним нет,
  // собираем билды разных ролей (и маньяков для общих перков).
  function buildKillerVariants({ killerId, roles, perkIds }) {
    if (!perkIds.length) return [];
    const firstPerk = byId.get(perkIds[0]);
    const roleIds = roles.length
      ? roles
      : (killerId
        ? KILLER_DEFAULT_ROLES
        : [CAT_TO_KILLER_ROLE[firstPerk?.cat] || "chase"]);
    const owners = perkIds
      .map((id) => byId.get(id)?.owner)
      .filter(Boolean)
      .filter((id, index, arr) => arr.indexOf(id) === index);
    const killerIds = killerId ? [killerId] : owners;
    const targets = killerIds.length ? killerIds : KILLERS.map((killer) => killer.id);
    const variants = [];

    targets.forEach((targetKiller) => {
      roleIds.forEach((roleId) => {
        const variant = composeKillerBuild({
          killerId: targetKiller, roles: [roleId], perkIds
        });
        variants.push({
          ...variant,
          title: `Кастом: ${variant.title}`,
          generated: true
        });
      });
    });
    return variants;
  }

  // Ранжирует билды маньяков: сверху — сборки с максимальным числом
  // запрошенных перков, ниже — частичные совпадения и близкие роли.
  function rankKillerBuilds({ killerId, roles, perkIds, extras = [] }) {
    return sortKillerPool(
      [...KILLER_BUILDS, ...extras],
      killerContext({ killerId, roles, perkIds })
    );
  }

  function composeKillerBuild({ killerId, roles, perkIds }) {
    const killer = killerById.get(killerId) || KILLERS[0];
    const seedPerks = perkIds.map((id) => byId.get(id))
      .filter((perk) => perk && perk.side === "killer" && (!perk.owner || perk.owner === killer.id));

    const roleId = roles[0]
      || CAT_TO_KILLER_ROLE[seedPerks[0]?.cat]
      || "chase";
    const role = buildRoleById.get(roleId) || BUILD_ROLES[0];
    const perks = [];
    const add = (id) => {
      if (byId.has(id) && !perks.includes(id)) perks.push(id);
    };

    seedPerks.forEach((perk) => add(perk.id));
    (KILLER_BUILD_PLAN[killer.id]?.[role.id] || []).forEach(add);
    KILLER_DEFAULT_ROLES.forEach((defaultRole) => {
      (KILLER_BUILD_PLAN[killer.id]?.[defaultRole] || []).forEach(add);
    });

    const seedNames = seedPerks.map((perk) => perk.en);
    return {
      role: role.id,
      killer: killer.id,
      title: `${killer.ru} · ${role.ru}`,
      text: `${role.text} ${KILLER_STYLE[killer.id]}${seedNames.length ? ` Собрано вокруг ${seedNames.join(", ")}.` : ""}`,
      perks: perks.slice(0, 3)
    };
  }

  function parseAiQuery(raw) {
    const query = norm(raw);
    const count = detectCount(query);
    const itemId = detectItem(query);
    const perks = detectPerks(query);

    const specificKiller = Object.entries(KILLER_ALIASES)
      .find(([, words]) => matchAny(query, words))?.[0] || null;

    const styles = Object.keys(SURVIVOR_STYLES).filter(
      (id) => matchAny(query, SURVIVOR_STYLES[id].words)
    );
    const roles = Object.keys(KILLER_ROLE_WORDS).filter(
      (id) => matchAny(query, KILLER_ROLE_WORDS[id])
    );

    const explicitSurvivor = /выжив|сурв|survivor/.test(query)
      || /генраш|генрашер|genrush/.test(query);
    const controlKiller = /ген[-\s]?контрол|контрол карты/.test(query);
    const explicitKiller = /маньяк|маньяч|килл|killer|убийц/.test(query)
      || Boolean(specificKiller)
      || controlKiller;

    let wantsSurvivor = explicitSurvivor;
    let wantsKiller = explicitKiller;

    if (!wantsSurvivor && !wantsKiller) {
      if (styles.length && !roles.length) wantsSurvivor = true;
      else if (roles.length && !styles.length) wantsKiller = true;
      else {
        wantsSurvivor = true;
        wantsKiller = true;
      }
    }

    // Стиль и предмет однозначно указывают на выживших, если маньяк не назван.
    if ((styles.length || itemId) && !specificKiller && !explicitKiller) {
      wantsSurvivor = true;
      wantsKiller = false;
    }

    if (specificKiller && !explicitSurvivor) wantsKiller = true;
    if (wantsSurvivor && wantsKiller && specificKiller) wantsSurvivor = false;
    if (/анти-?хил/.test(query)) {
      wantsSurvivor = false;
      wantsKiller = true;
    }

    return { query, count, itemId, perks, specificKiller, styles, roles, wantsSurvivor, wantsKiller };
  }

  function aiStatusMarkup(parsed, resultCount, notes, isDemo, canMore, poolCount = 0) {
    const {
      specificKiller, styles, roles, itemId, perks, survivorPerks = [], killerPerks = [],
      wantsSurvivor, wantsKiller, ranked
    } = parsed;
    const parts = [];
    if (wantsSurvivor && wantsKiller) parts.push("обе стороны");
    else if (wantsSurvivor) parts.push("выжившие");
    else if (wantsKiller) parts.push("маньяки");

    if (specificKiller) parts.push(`маньяк <b>${esc(killerById.get(specificKiller).ru)}</b>`);
    if (styles.length) parts.push(`стиль <b>${styles.map((id) => esc(SURVIVOR_STYLES[id].ru)).join(", ")}</b>`);
    if (roles.length) parts.push(`роль <b>${roles.map((id) => esc(buildRoleById.get(id).ru)).join(", ")}</b>`);
    if (itemId) parts.push(`предмет <b>${esc(ITEMS[itemId].ru)}</b>`);
    if (survivorPerks.length) {
      parts.push(`перки выживших <b>${survivorPerks.map((perk) => esc(perk.en)).join(", ")}</b>`);
    }
    if (killerPerks.length) {
      parts.push(`перки маньяков <b>${killerPerks.map((perk) => esc(perk.en)).join(", ")}</b>`);
    }
    if (!survivorPerks.length && !killerPerks.length && perks.length) {
      parts.push(`перки <b>${perks.map((perk) => esc(perk.en)).join(", ")}</b>`);
    }

    const lead = isDemo ? "Пример запроса. " : "";
    const order = ranked ? " Сверху — лучшие совпадения с запросом." : "";
    const found = resultCount
      ? (poolCount > resultCount
        ? `Показано сборок: <b>${resultCount}</b> из <b>${poolCount}</b>.${order}`
        : `Подобрано сборок: <b>${resultCount}</b>.${order}`)
      : "Подходящих сборок не нашлось — попробуй другой запрос.";

    return `<span class="ai-status-badge">ИИ</span>
      <div class="ai-status-body">
        <p>${lead}Понял: ${parts.join(" · ")}. ${found}</p>
        ${notes.length ? `<ul class="ai-status-notes">${notes.map((note) => `<li>${esc(note)}</li>`).join("")}</ul>` : ""}
      </div>
      ${canMore ? `<button class="ai-more" type="button" data-ai-more>Другие варианты</button>` : ""}`;
  }

  function runAi(rawQuery, offset = 0, isDemo = false) {
    const query = String(rawQuery || "").trim();
    if (!query) {
      aiStatus.innerHTML = `<span class="ai-status-badge">ИИ</span>
        <div class="ai-status-body"><p>Введи запрос: маньяка, роль, предмет или перк. Например, «билд на Мясника анти-хил».</p></div>`;
      aiStatus.classList.add("is-visible");
      aiResults.innerHTML = "";
      state.aiQuery = "";
      state.aiOffset = 0;
      return;
    }

    aiQuery.value = query;
    const parsed = parseAiQuery(query);
    const notes = [];
    let { count, specificKiller, styles, roles, itemId, perks, wantsSurvivor, wantsKiller } = parsed;

    const survivorPerks = perks.filter((perk) => perk.side === "survivor");
    const killerPerks = perks.filter((perk) => perk.side === "killer");

    const windedRequested = survivorPerks.filter((perk) => WINDED.has(perk.id));
    if (windedRequested.length > 1) {
      notes.push(`${windedRequested.map((perk) => `«${perk.en}»`).join(", ")} дают Winded — в одной сборке оставляю только один такой перк.`);
    }

    // Перки одной стороны не должны тянуть за собой сборки другой.
    if (perks.length) {
      const survivorNames = survivorPerks.map((perk) => `«${perk.en}»`).join(", ");
      const killerNames = killerPerks.map((perk) => `«${perk.en}»`).join(", ");

      if (wantsSurvivor && wantsKiller) {
        if (survivorPerks.length && !killerPerks.length) {
          wantsKiller = false;
          const word = survivorPerks.length > 1 ? "перки" : "перк";
          notes.push(`${survivorNames} — ${word} выживших, поэтому собрал только для выживших.`);
        } else if (killerPerks.length && !survivorPerks.length) {
          wantsSurvivor = false;
          const word = killerPerks.length > 1 ? "перки" : "перк";
          notes.push(`${killerNames} — ${word} убийц, поэтому собрал только для маньяков.`);
        } else if (survivorPerks.length && killerPerks.length) {
          notes.push("Перки выживших и маньяков разделены: каждая сторона получает только свои перки.");
        }
      } else if (wantsSurvivor && killerPerks.length) {
        notes.push(`${killerNames} — перки убийц: в сборках выживших их нет.`);
      } else if (wantsKiller && survivorPerks.length) {
        notes.push(`${survivorNames} — перки выживших: в билдах маньяков их нет.`);
      }
    }

    // Личный перк может подсказать маньяка, если он не назван явно.
    if (wantsKiller && !specificKiller) {
      const owned = killerPerks.find((perk) => perk.owner);
      if (owned) {
        specificKiller = owned.owner;
        notes.push(`«${owned.en}» — личный перк ${killerById.get(owned.owner).ru}, поэтому выбрал его.`);
      }
    }

    let allowedKillerPerks = killerPerks;
    if (specificKiller) {
      const blocked = killerPerks.filter((perk) => perk.owner && perk.owner !== specificKiller);
      blocked.forEach((perk) => {
        notes.push(`«${perk.en}» доступен только ${killerById.get(perk.owner).ru} — в этой сборке его нет.`);
      });
      allowedKillerPerks = killerPerks.filter((perk) => !perk.owner || perk.owner === specificKiller);
    }

    // Стили выживших и роли маньяков не смешиваем в одном запросе.
    if (wantsSurvivor && !wantsKiller) roles = [];
    if (wantsKiller && !wantsSurvivor) styles = [];

    if (itemId && wantsKiller) {
      if (wantsSurvivor) {
        notes.push("У маньяков нет предметов: предмет учтён только в сборках выживших.");
      } else {
        notes.push("У маньяков нет предметов: предмет из запроса пропущен.");
        itemId = null;
      }
    }

    const survivorPerkIds = survivorPerks.map((perk) => perk.id);
    const killerPerkIds = allowedKillerPerks.map((perk) => perk.id);
    // Если перки запрошены, но ни один не подходит стороне, не показываем
    // сборки этой стороны без запрошенного перка.
    const survivorPerkMismatch = Boolean(perks.length && !survivorPerkIds.length);
    const killerPerkMismatch = Boolean(perks.length && !killerPerkIds.length);
    const survivorConstraints = Boolean(styles.length || itemId || survivorPerkIds.length);
    const killerConstraints = Boolean(specificKiller || roles.length || killerPerkIds.length);

    const hasSideWord = /выжив|сурв|маньяк|маньяч|убийц|килл|killer/.test(query);
    if (!survivorConstraints && !killerConstraints && !count && !hasSideWord) {
      notes.push("Не распознал конкретику — показываю популярные сборки.");
    }

    const bothSides = wantsSurvivor && wantsKiller;
    const survivorTarget = bothSides && count
      ? Math.max(1, Math.ceil(count / 2))
      : (count || 3);
    const killerTarget = bothSides && count
      ? Math.max(1, Math.floor(count / 2))
      : (count || (specificKiller && roles.length ? 1 : 3));

    let survivorBuilds = [];
    let killerBuilds = [];
    let survivorOrder = [];
    let killerOrder = [];
    let survivorPool = 0;
    let killerPool = 0;

    if (wantsSurvivor && !survivorPerkMismatch) {
      if (survivorConstraints) {
        const styleTitles = new Set(styles.flatMap((id) => SURVIVOR_STYLES[id].titles));
        const extras = buildSurvivorVariants({ itemId, perkIds: survivorPerkIds });
        const exactStyleItem = BUILDS.some((build) =>
          (!styles.length || styleTitles.has(build.title))
          && (!itemId || build.item === itemId));
        if (!survivorPerkIds.length && styles.length && itemId && !exactStyleItem) {
          extras.push({
            ...composeSurvivorBuild({ styles, itemId, perkIds: [] }),
            tag: "Custom · AI",
            styleTitle: [...styleTitles][0] || "",
            generated: true
          });
          notes.push("Готовой сборки «стиль + предмет» нет — собрал вариант вокруг предмета.");
        }
        const matches = rankSurvivorBuilds({
          styles, itemId, perkIds: survivorPerkIds, extras
        });
        survivorPool = matches.length;
        survivorOrder = matches;
        const exact = matches.some((build) =>
          (!styles.length || styleTitles.has(build.styleTitle || build.title))
          && (!itemId || build.item === itemId)
          && (!survivorPerkIds.length || survivorPerkIds.every((id) => build.perks.includes(id))));
        if (matches.length && !exact) {
          notes.push("Полного совпадения со всеми условиями нет — показываю ближайшие сборки от лучшей к худшей.");
        }
        if (matches.length) {
          const start = offset * survivorTarget;
          survivorBuilds = matches.slice(start, start + survivorTarget);
        } else {
          survivorBuilds = [composeSurvivorBuild({ styles, itemId, perkIds: survivorPerkIds })];
          survivorOrder = survivorBuilds;
          survivorPool = 1;
          notes.push(styles.length && itemId
            ? "Готовой сборки «стиль + предмет» нет — собрал вокруг предмета, чтобы описание и тактика совпадали."
            : "Готового шаблона под все условия не было — собрал кастомную сборку из подходящих перков.");
        }
      } else {
        const ordered = DEFAULT_SURVIVOR_ORDER
          .map((title) => BUILDS.find((build) => build.title === title))
          .filter(Boolean);
        survivorPool = ordered.length;
        survivorOrder = ordered;
        const start = offset * survivorTarget;
        survivorBuilds = ordered.slice(start, start + survivorTarget);
      }
    }

    if (wantsKiller && !killerPerkMismatch) {
      const extras = buildKillerVariants({
        killerId: specificKiller, roles, perkIds: killerPerkIds
      });
      let ranked = rankKillerBuilds({
        killerId: specificKiller, roles, perkIds: killerPerkIds, extras
      });
      killerPool = ranked.length;
      killerOrder = ranked;

      if (!ranked.length) {
        const fallback = KILLER_BUILDS.find((build) =>
          killerPerkIds.length && killerPerkIds.every((id) => build.perks.includes(id)))
          || KILLER_BUILDS.find((build) =>
            killerPerkIds.some((id) => build.perks.includes(id)));
        const killerId = specificKiller
          || fallback?.killer
          || allowedKillerPerks.find((perk) => perk.owner)?.owner
          || KILLERS[0].id;
        killerBuilds = [composeKillerBuild({ killerId, roles, perkIds: killerPerkIds })]
          .map((build) => ({ ...build, title: `Кастом: ${build.title}`, generated: true }));
        killerOrder = killerBuilds;
        killerPool = 1;
        notes.push("Точного шаблона не было — собрал кастомную сборку под этого маньяка.");
      } else {
        const start = offset * killerTarget;
        killerBuilds = ranked.slice(start, start + killerTarget);
      }
    }

    const total = survivorBuilds.length + killerBuilds.length;
    if (count && offset === 0 && total < count) {
      notes.push(`Подходящих вариантов меньше запроса: ${total} из ${count}.`);
    }
    const canMore = (wantsSurvivor && offset * survivorTarget + survivorTarget < survivorPool)
      || (wantsKiller && offset * killerTarget + killerTarget < killerPool);
    const poolTotal = (wantsSurvivor ? survivorPool : 0)
      + (wantsKiller ? killerPool : 0);

    const cards = [];
    survivorBuilds.forEach((build) => {
      const rank = survivorOrder.indexOf(build) + 1;
      const card = survivorCard(build, rank, bothSides ? "Выжившие" : "");
      if (card) cards.push(card);
    });
    killerBuilds.forEach((build) => {
      const rank = killerOrder.indexOf(build) + 1;
      const card = killerCard(build, rank, bothSides ? "Маньяки" : "");
      if (card) cards.push(card);
    });

    aiResults.innerHTML = cards.length
      ? cards.join("")
      : `<div class="ai-empty"><b>Ничего не нашлось</b><span>Попробуй назвать маньяка, роль, предмет или перк иначе.</span></div>`;
    aiStatus.innerHTML = aiStatusMarkup(
      {
        ...parsed,
        specificKiller, itemId, perks, styles, roles,
        wantsSurvivor, wantsKiller, survivorPerks, killerPerks,
        ranked: Boolean(
          (wantsSurvivor && survivorPerkIds.length)
          || (wantsKiller && killerPerkIds.length)
        )
      },
      total,
      notes,
      isDemo,
      canMore,
      poolTotal
    );
    aiStatus.classList.add("is-visible");

    state.aiQuery = query;
    state.aiOffset = offset;
  }

  /* ── Build builder ───────────────────────────────────── */
  const builderSide = $("#builderSide");
  const builderRandom = $("#builderRandom");
  const builderForm = $("#builderForm");
  const builderName = $("#builderName");
  const builderItem = $("#builderItem");
  const builderSurvivorFields = $("#builderSurvivorFields");
  const builderKillerFields = $("#builderKillerFields");
  const builderKiller = $("#builderKiller");
  const builderRole = $("#builderRole");
  const builderSlots = $("#builderSlots");
  const builderStatus = $("#builderStatus");
  const builderSave = $("#builderSave");
  const builderShare = $("#builderShare");
  const builderReset = $("#builderReset");
  const builderPreview = $("#builderPreview");
  const builderSavedList = $("#builderSavedList");
  const builderSavedCount = $("#builderSavedCount");
  const builderClearSaved = $("#builderClearSaved");

  let savedBuilds = [];
  try {
    const raw = JSON.parse(localStorage.getItem(BUILDER_KEY) || "[]");
    if (Array.isArray(raw)) {
      savedBuilds = raw.filter((build) => build && typeof build === "object"
        && (build.side === "survivor" || build.side === "killer")
        && Array.isArray(build.perks));
    }
  } catch (_) { /* ignore */ }

  const persistBuilds = () => {
    try { localStorage.setItem(BUILDER_KEY, JSON.stringify(savedBuilds)); } catch (_) { /* ignore */ }
  };

  const builderPerkPool = () => PERKS.filter((perk) => {
    if (perk.side !== builder.side) return false;
    if (builder.side === "killer" && perk.owner) return perk.owner === builder.killer;
    return true;
  }).sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.ru.localeCompare(b.ru, "ru"));

  const sanitizeBuilderSlots = () => {
    const allowed = new Set(builderPerkPool().map((perk) => perk.id));
    const used = new Set();
    builder.slots = builder.slots.map((id) => {
      if (!allowed.has(id) || used.has(id)) return "";
      used.add(id);
      return id;
    });
    while (builder.slots.length < 3) builder.slots.push("");
    builder.slots = builder.slots.slice(0, 3);
  };

  function initBuilderControls() {
    builderItem.innerHTML = Object.entries(ITEMS)
      .map(([id, item]) => `<option value="${id}">${esc(item.ru)}</option>`)
      .join("");
    builderKiller.innerHTML = KILLERS
      .map((killer) => `<option value="${killer.id}">${esc(killer.ru)}</option>`)
      .join("");
    builderRole.innerHTML = BUILD_ROLES
      .map((role) => `<option value="${role.id}">${esc(role.ru)}</option>`)
      .join("");
  }

  function renderBuilderSlots() {
    const pool = builderPerkPool();
    builderSlots.innerHTML = builder.slots.map((value, index) => {
      const options = pool.map((perk) => {
        const usedElsewhere = builder.slots.some((id, slotIndex) => slotIndex !== index && id === perk.id);
        const selected = perk.id === value ? " selected" : "";
        const disabled = usedElsewhere ? " disabled" : "";
        const owner = perk.owner ? ` · ${ownerName(perk)}` : "";
        return `<option value="${perk.id}"${selected}${disabled}>${perk.tier} · ${esc(perk.ru)}${esc(owner)}</option>`;
      }).join("");
      return `<div class="builder-slot${value ? " is-filled" : ""}">
        <span class="builder-slot-index">${index + 1}</span>
        <select data-builder-slot="${index}" aria-label="Перк ${index + 1}">
          <option value="">— выбери перк —</option>${options}
        </select>
      </div>`;
    }).join("");
  }

  function validateBuilder() {
    const errors = [];
    const perks = builder.slots.map((id) => byId.get(id)).filter(Boolean);
    const filled = builder.slots.filter(Boolean);

    if (filled.length !== 3) errors.push("Выбери ровно три перка.");
    if (new Set(filled).size !== filled.length) errors.push("Перки не должны повторяться.");

    if (builder.side === "survivor") {
      if (!ITEMS[builder.item]) errors.push("Выбери предмет из магазина.");
    } else {
      if (!killerById.has(builder.killer)) errors.push("Выбери маньяка.");
      if (!buildRoleById.has(builder.role)) errors.push("Выбери роль билда.");
    }

    const wrongSide = perks.find((perk) => perk.side !== builder.side);
    if (wrongSide) errors.push(`«${wrongSide.ru}» — перк другой стороны.`);

    const foreign = perks.find((perk) =>
      perk.owner && (builder.side !== "killer" || perk.owner !== builder.killer));
    if (foreign) {
      errors.push(`«${foreign.ru}» — личный перк ${ownerName(foreign) || "другого маньяка"}, доступен только владельцу.`);
    }

    if (builder.side === "survivor") {
      const winded = perks.filter((perk) => WINDED.has(perk.id));
      if (winded.length > 1) {
        errors.push(`Нельзя брать больше одного Winded-перка: ${winded.map((perk) => `«${perk.ru}»`).join(", ")}.`);
      }
    }

    return { ok: errors.length === 0, errors, perks };
  }

  function builderWeaknesses(perks) {
    const list = [];
    const cats = new Set(perks.map((perk) => perk.cat));

    if (builder.side === "survivor") {
      if (!cats.has("speed")) list.push("нет прямого ускорения или петлевого перка");
      if (!cats.has("heal") && builder.item !== "bandage") list.push("нет самолечения");
      if (!cats.has("aura") && !["motion-tracker", "waxbound-candle"].includes(builder.item)) {
        list.push("мало информации о позиции маньяка");
      }
      if (perks.some((perk) => WINDED.has(perk.id))) list.push("Winded ограничивает повторные ускорения");
      if (builder.item === "gate") list.push("порталом может воспользоваться и маньяк");
    } else {
      if (builder.role === "chase" && !cats.has("k_chase")) list.push("спидстер без прямого усиления погони");
      if (builder.role === "gen" && !cats.has("k_utility") && !cats.has("k_debuff")) list.push("мало контроля ремонта");
      if (builder.role === "antiheal" && !cats.has("k_debuff")) list.push("нет анти-хила или дебаффов");
      if (builder.role === "ranged" && !cats.has("k_aura")) list.push("нет дальней разведки и давления");
      if (builder.role === "stealth" && !cats.has("k_aura") && !cats.has("k_chase")) {
        list.push("мало инструментов для скрытного сближения");
      }
      if (!perks.some((perk) => perk.owner)) list.push("нет личного перка маньяка");
      if (!cats.has("k_utility")) list.push("нет утилиты под генераторы и тотемы");
    }

    return list.length ? list : ["явных дыр нет — билд ровный под свою задачу"];
  }

  function defaultBuilderName(perks) {
    if (builder.side === "killer") {
      return `${killerById.get(builder.killer)?.ru || "Маньяк"} · ${buildRoleById.get(builder.role)?.ru || "Билд"}`;
    }
    const item = ITEMS[builder.item]?.ru || "Билд";
    return `${item} · ${perks[0]?.ru || "свой набор"}`;
  }

  function survivorBuilderBuild(perks) {
    const item = ITEMS[builder.item];
    const focus = [...new Set(perks.map((perk) => CATEGORIES[perk.cat].label.toLowerCase()))].join(", ");
    const title = builder.name.trim() || defaultBuilderName(perks);
    const perkNames = perks.map((perk) => `«${perk.ru}»`).join(", ");
    return {
      title,
      tag: "Мой билд",
      item: builder.item,
      text: `${item.ru} и ${perkNames}. ${item.desc}`,
      synergy: `Предмет задаёт основной инструмент, а перки усиливают ${focus}. `
        + perks.map((perk) => `${perk.ru}: ${perk.desc}`).join(" "),
      tactics: {
        start: `Начни с ремонта и подготовь ${item.ru}: ${item.desc}`,
        chase: `В погоне опирайся на «${perks[0].ru}» и не трать ${item.ru} без гарантии. Держи петлю и уходи к окну, когда маньяк теряет дистанцию.`,
        final: `На финале сохрани ${item.ru} для ворот или сейва и играй от последнего безопасного лупа.`
      },
      perks: perks.map((perk) => perk.id)
    };
  }

  function killerBuilderBuild(perks) {
    const killer = killerById.get(builder.killer) || KILLERS[0];
    const role = buildRoleById.get(builder.role) || BUILD_ROLES[0];
    const title = builder.name.trim() || defaultBuilderName(perks);
    const perkNames = perks.map((perk) => `«${perk.ru}»`).join(", ");
    return {
      killer: killer.id,
      role: role.id,
      title,
      tag: "Мой билд",
      text: `${role.text} ${KILLER_STYLE[killer.id]}`,
      synergy: `${KILLER_STYLE[killer.id]} Роль «${role.ru}» задаёт план, а ${perkNames} закрывают его сильные стороны.`,
      perks: perks.map((perk) => perk.id)
    };
  }

  function builderInsightMarkup(perks, withSynergy) {
    const weak = builderWeaknesses(perks);
    const title = builder.name.trim() || defaultBuilderName(perks);
    return `<div class="builder-insight">
      ${withSynergy ? `<h4>Синергия</h4><p>${esc(
        builder.side === "survivor"
          ? survivorBuilderBuild(perks).synergy
          : killerBuilderBuild(perks).synergy
      )}</p>` : ""}
      <h4>Слабые места</h4>
      <ul>${weak.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>
      <p class="builder-insight-name">Сохранённое название: <b>${esc(title)}</b></p>
    </div>`;
  }

  function renderBuilderStatus() {
    const { ok, errors, perks } = validateBuilder();
    builderStatus.classList.toggle("is-ok", ok);
    builderStatus.classList.toggle("is-error", !ok);
    if (!ok) {
      builderStatus.innerHTML = `<b>Пока не готово.</b> ${esc(errors[0])}`
        + (errors.length > 1 ? ` <span>${esc(errors.slice(1).join(" "))}</span>` : "");
      return;
    }
    const weak = builderWeaknesses(perks);
    builderStatus.innerHTML = `<b>Билд готов.</b> Можно сохранить его на устройстве или скопировать ссылку. `
      + `<span>Слабые места: ${esc(weak.join("; "))}.</span>`;
  }

  function renderBuilderPreview() {
    const { ok, perks } = validateBuilder();
    if (!ok) {
      builderPreview.innerHTML = `<div class="builder-preview-empty">
        <b>Собери три перка</b>
        <span>Выбери предмет или маньяка и ровно три перка — здесь появится карточка с синергией, тактикой и слабыми местами.</span>
      </div>`;
      return;
    }
    if (builder.side === "survivor") {
      builderPreview.innerHTML = survivorCard(survivorBuilderBuild(perks))
        + builderInsightMarkup(perks, false);
    } else {
      builderPreview.innerHTML = killerCard(killerBuilderBuild(perks))
        + builderInsightMarkup(perks, true);
    }
  }

  function renderBuilder() {
    $$(".seg-btn", builderSide).forEach((btn) => {
      const active = btn.dataset.builderSide === builder.side;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    builderSurvivorFields.hidden = builder.side !== "survivor";
    builderKillerFields.hidden = builder.side !== "killer";
    builderItem.value = builder.item;
    builderKiller.value = builder.killer;
    builderRole.value = builder.role;
    renderBuilderSlots();
    renderBuilderStatus();
    renderBuilderPreview();
  }

  function savedBuildSignature(build) {
    return [
      build.side,
      build.side === "survivor" ? build.item : build.killer,
      build.side === "killer" ? build.role : "",
      [...build.perks].sort().join(",")
    ].join("|");
  }

  function savedBuildTitle(build) {
    if (build.name) return build.name;
    if (build.side === "killer") {
      return `${killerById.get(build.killer)?.ru || "Маньяк"} · ${buildRoleById.get(build.role)?.ru || "Билд"}`;
    }
    return `${ITEMS[build.item]?.ru || "Билд"} · ${byId.get(build.perks[0])?.ru || "свой набор"}`;
  }

  function renderSavedBuilds() {
    builderSavedCount.textContent = savedBuilds.length;
    builderClearSaved.hidden = savedBuilds.length === 0;

    if (!savedBuilds.length) {
      builderSavedList.innerHTML = `<div class="builder-saved-empty">
        Сохранённых билдов пока нет. Собери набор и нажми «Сохранить» — он останется в этом браузере.
      </div>`;
      return;
    }

    builderSavedList.innerHTML = savedBuilds.map((build, index) => {
      const perks = build.perks.map((id) => byId.get(id)).filter(Boolean);
      const meta = build.side === "survivor"
        ? `${ITEMS[build.item]?.ru || "Предмет не найден"} · ${perks.length} ${plural(perks.length, "перк", "перка", "перков")}`
        : `${killerById.get(build.killer)?.ru || "Маньяк"} · ${buildRoleById.get(build.role)?.ru || "Билд"}`;
      return `<article class="saved-build">
        <div class="saved-build-head">
          <span class="saved-side ${build.side}">${build.side === "survivor" ? "Выживший" : "Маньяк"}</span>
          ${perks.map((perk) => `<span class="saved-perk tier-${perk.tier.toLowerCase()}">
            ${esc(perk.ru)}<em>${perk.tier}</em>
          </span>`).join("")}
        </div>
        <h4>${esc(savedBuildTitle(build))}</h4>
        <p class="saved-meta">${esc(meta)}</p>
        <div class="saved-actions">
          <button class="saved-action" type="button" data-saved-action="load" data-saved-index="${index}">Открыть</button>
          <button class="saved-action" type="button" data-saved-action="share" data-saved-index="${index}">Ссылка</button>
          <button class="saved-action" type="button" data-saved-action="delete" data-saved-index="${index}">Удалить</button>
        </div>
      </article>`;
    }).join("");
  }

  function applyBuilderData(data) {
    if (!data || typeof data !== "object") return false;
    builder.side = data.y === "killer" ? "killer" : "survivor";
    builder.name = typeof data.n === "string" ? data.n.slice(0, 48) : "";
    builderName.value = builder.name;
    builder.item = ITEMS[data.i] ? data.i : Object.keys(ITEMS)[0];
    builder.killer = killerById.has(data.k) ? data.k : KILLERS[0].id;
    builder.role = buildRoleById.has(data.r) ? data.r : BUILD_ROLES[0].id;
    builder.slots = Array.isArray(data.p) ? data.p.slice(0, 3).map((id) => (byId.has(id) ? id : "")) : ["", "", ""];
    sanitizeBuilderSlots();
    renderBuilder();
    return true;
  }

  const encodeBuildCode = (build) => {
    const data = JSON.stringify({
      y: build.side, n: build.name, i: build.item, k: build.killer, r: build.role, p: build.perks
    });
    const bytes = new TextEncoder().encode(data);
    let binary = "";
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };

  const decodeBuildCode = (code) => {
    try {
      const base64 = code.replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (_) {
      return null;
    }
  };

  const buildShareUrl = (build) =>
    `${location.href.split("#")[0].split("?")[0]}?build=${encodeBuildCode(build)}`;

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    } catch (_) {
      return false;
    }
  }

  function shareBuilder(current) {
    const build = current || {
      side: builder.side, name: builder.name.trim(), item: builder.item,
      killer: builder.killer, role: builder.role, perks: [...builder.slots]
    };
    const url = buildShareUrl(build);
    copyText(url).then((copied) => {
      if (copied) {
        toast("Ссылка на билд скопирована");
      } else {
        window.prompt("Скопируй ссылку на билд:", url);
      }
    });
    try {
      history.replaceState(null, "", `?build=${encodeBuildCode(build)}`);
    } catch (_) { /* file:// может запрещать replaceState */ }
  }

  function randomBuilderBuild() {
    if (builder.side === "survivor") {
      const items = Object.keys(ITEMS);
      builder.item = items[Math.floor(Math.random() * items.length)];
    } else {
      builder.killer = KILLERS[Math.floor(Math.random() * KILLERS.length)].id;
      builder.role = BUILD_ROLES[Math.floor(Math.random() * BUILD_ROLES.length)].id;
    }

    const pool = [...builderPerkPool()].sort(() => Math.random() - 0.5);
    const picked = [];
    let winded = false;
    for (const perk of pool) {
      if (picked.length === 3) break;
      if (builder.side === "survivor" && WINDED.has(perk.id)) {
        if (winded) continue;
        winded = true;
      }
      picked.push(perk.id);
    }
    builder.slots = picked;
    builder.name = "";
    builderName.value = "";
    sanitizeBuilderSlots();
    renderBuilder();
    toast("Случайный билд собран");
  }

  builderSide.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-builder-side]");
    if (!btn || btn.dataset.builderSide === builder.side) return;
    builder.side = btn.dataset.builderSide;
    sanitizeBuilderSlots();
    renderBuilder();
  });

  builderItem.addEventListener("change", () => {
    builder.item = builderItem.value;
    renderBuilderStatus();
    renderBuilderPreview();
  });

  builderKiller.addEventListener("change", () => {
    builder.killer = builderKiller.value;
    sanitizeBuilderSlots();
    renderBuilder();
  });

  builderRole.addEventListener("change", () => {
    builder.role = builderRole.value;
    renderBuilderStatus();
    renderBuilderPreview();
  });

  builderName.addEventListener("input", () => {
    builder.name = builderName.value;
    renderBuilderStatus();
    renderBuilderPreview();
  });

  builderSlots.addEventListener("change", (e) => {
    const select = e.target.closest("[data-builder-slot]");
    if (!select) return;
    const index = Number(select.dataset.builderSlot);
    if (!Number.isInteger(index) || index < 0 || index > 2) return;
    builder.slots[index] = select.value;
    sanitizeBuilderSlots();
    renderBuilder();
  });

  builderRandom.addEventListener("click", randomBuilderBuild);

  builderReset.addEventListener("click", () => {
    builder.side = "survivor";
    builder.name = "";
    builder.item = Object.keys(ITEMS)[0];
    builder.killer = KILLERS[0].id;
    builder.role = BUILD_ROLES[0].id;
    builder.slots = ["", "", ""];
    builderName.value = "";
    renderBuilder();
    toast("Конструктор сброшен");
  });

  builderForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const { ok, errors, perks } = validateBuilder();
    if (!ok) {
      renderBuilderStatus();
      toast(errors[0] || "Проверь билд");
      return;
    }

    const name = builder.name.trim() || defaultBuilderName(perks);
    const build = {
      id: `b_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      side: builder.side,
      name,
      item: builder.side === "survivor" ? builder.item : "",
      killer: builder.side === "killer" ? builder.killer : "",
      role: builder.side === "killer" ? builder.role : "",
      perks: [...builder.slots],
      createdAt: Date.now()
    };
    const signature = savedBuildSignature(build);
    const existing = savedBuilds.findIndex((item) => savedBuildSignature(item) === signature);
    if (existing >= 0) {
      build.id = savedBuilds[existing].id;
      build.createdAt = savedBuilds[existing].createdAt;
      savedBuilds[existing] = build;
      toast("Билд обновлён в сохранённых");
    } else {
      savedBuilds.unshift(build);
      toast("Билд сохранён");
    }
    persistBuilds();
    renderSavedBuilds();
    renderBuilderStatus();
  });

  builderShare.addEventListener("click", () => {
    const { ok, errors } = validateBuilder();
    if (!ok) {
      toast(errors[0] || "Сначала собери корректный билд");
      return;
    }
    shareBuilder();
  });

  builderClearSaved.addEventListener("click", () => {
    if (!savedBuilds.length) return;
    if (!window.confirm("Удалить все сохранённые билды из этого браузера?")) return;
    savedBuilds = [];
    persistBuilds();
    renderSavedBuilds();
    toast("Сохранённые билды очищены");
  });

  builderSavedList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-saved-action]");
    if (!btn) return;
    const index = Number(btn.dataset.savedIndex);
    const build = savedBuilds[index];
    if (!build) return;

    if (btn.dataset.savedAction === "load") {
      applyBuilderData({
        y: build.side, n: build.name, i: build.item, k: build.killer, r: build.role, p: build.perks
      });
      builderForm.scrollIntoView({ behavior: "smooth", block: "start" });
      toast("Билд открыт в конструкторе");
      return;
    }

    if (btn.dataset.savedAction === "share") {
      shareBuilder(build);
      return;
    }

    if (btn.dataset.savedAction === "delete") {
      savedBuilds.splice(index, 1);
      persistBuilds();
      renderSavedBuilds();
      toast("Билд удалён");
    }
  });

  /* ── Favorites ───────────────────────────────────────── */
  function updateFavUI() {
    favJumpCount.textContent = favorites.size;
    favJump.classList.toggle("has-favs", favorites.size > 0);
    favJump.setAttribute("aria-pressed", String(state.favOnly));
    favJump.title = state.favOnly ? "Показать все перки" : "Показать избранные перки";
    $$(".fav-btn", grid).forEach((btn) => {
      const on = favorites.has(btn.dataset.fav);
      btn.classList.toggle("is-fav", on);
      btn.setAttribute("aria-pressed", String(on));
    });
  }

  function toggleFav(id) {
    if (!byId.has(id)) return;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    saveFavs();
    updateFavUI();
    if (state.favOnly) renderGrid();
    const modalFav = $(".modal-fav", modalBody);
    if (modalFav && modalFav.dataset.fav === id) syncModalFav(modalFav);
    toast(favorites.has(id) ? "Добавлено в избранное" : "Убрано из избранного");
  }

  function syncModalFav(btn) {
    const on = favorites.has(btn.dataset.fav);
    btn.classList.toggle("is-fav", on);
    btn.setAttribute("aria-pressed", String(on));
    btn.querySelector("span").textContent = on ? "В избранном" : "В избранное";
  }

  /* ── Modal ───────────────────────────────────────────── */
  let lastFocused = null;

  function openModal(id) {
    const p = byId.get(id);
    if (!p) return;
    const cat = CATEGORIES[p.cat];
    const tier = p.tier.toLowerCase();
    lastFocused = document.activeElement;

    modalCard.className = `modal-card tier-${tier}`;
    modalBody.innerHTML = `
      <div class="modal-head">
        <span class="modal-icon">${perkImg(p)}</span>
        <div class="modal-heading">
          <div class="modal-kicker">
            <span class="pc-side ${p.side}">${p.side === "survivor" ? "Выживший" : "Убийца"}</span>
            <span class="pc-cat">${cat.label}</span>
            ${p.owner ? `<span class="pc-owner">${esc(ownerName(p))}</span>` : ""}
            <span class="pc-tier">${p.tier} тир</span>
          </div>
          <h3 class="modal-title" id="modalTitle">${esc(p.ru)}</h3>
          <p class="modal-sub">${esc(p.en)}</p>
        </div>
      </div>
      <div class="modal-body-inner">
        <p class="modal-desc">${esc(p.desc)}</p>
        <div class="modal-tier-table">
          ${p.values.map((v, i) => `
            <div class="mtt ${i === state.focus ? "is-focus" : ""}" data-tier="${i}">
              <span>${TIER_LABELS[i]}</span>
              <b>${p.countdown ? "↓ " : ""}${esc(v)}</b>
            </div>`).join("")}
        </div>
        ${p.countdown ? '<p class="table-note">↓ У этого перка значение — перезарядка: чем меньше, тем лучше. Красный тир самый сильный.</p>' : ""}
        ${p.noValues ? '<p class="table-note">Точные значения по тирам в игре не указаны.</p>' : ""}
        ${p.quote ? `<blockquote class="modal-quote">${esc(p.quote)}</blockquote>` : ""}
        <div class="modal-actions">
          <button class="btn btn-ghost modal-fav ${favorites.has(p.id) ? "is-fav" : ""}" type="button"
                  data-fav="${p.id}" aria-pressed="${favorites.has(p.id)}">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" style="width:17px;height:17px"><path d="M12 20.5S3.5 15.4 3.5 9.4A4.6 4.6 0 0 1 12 6.9a4.6 4.6 0 0 1 8.5 2.5c0 6-8.5 11.1-8.5 11.1Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>
            <span>${favorites.has(p.id) ? "В избранном" : "В избранное"}</span>
          </button>
          <button class="btn btn-ghost" type="button" data-close>Закрыть</button>
        </div>
      </div>`;

    modal.hidden = false;
    document.body.classList.add("no-scroll");
    modalClose.focus();
  }

  function closeModal() {
    modal.hidden = true;
    document.body.classList.remove("no-scroll");
    if (lastFocused && document.contains(lastFocused)) lastFocused.focus();
  }

  /* ── Toast ───────────────────────────────────────────── */
  let toastTimer = null;
  function toast(message) {
    let el = $(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 1800);
  }

  /* ── Events ──────────────────────────────────────────── */
  sideFilter.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.side = btn.dataset.side;
    state.owner = "all";
    state.cat = "all";
    renderSideButtons();
    renderOwnerChips();
    renderCatChips();
    renderTierChips();
    renderGrid();
    renderTierList();
  });

  ownerChips.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.owner = btn.dataset.owner;
    state.cat = "all";
    renderOwnerChips();
    renderCatChips();
    renderTierChips();
    renderGrid();
    renderTierList();
  });

  catChips.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.cat = btn.dataset.cat;
    renderCatChips();
    renderTierChips();
    renderGrid();
    renderTierList();
  });

  tierChips.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.tier = btn.dataset.tier;
    renderTierChips();
    renderGrid();
  });

  tierFocus.addEventListener("click", (e) => {
    const btn = e.target.closest(".tf-btn");
    if (!btn) return;
    state.focus = Number(btn.dataset.focus);
    renderFocus();
    renderGrid();
  });

  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    renderGrid();
  });

  let searchTimer = null;
  searchInput.addEventListener("input", () => {
    state.query = searchInput.value;
    searchClear.hidden = !state.query;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderGrid, 90);
  });

  searchClear.addEventListener("click", () => {
    searchInput.value = "";
    state.query = "";
    searchClear.hidden = true;
    renderGrid();
    searchInput.focus();
  });

  resetFilters.addEventListener("click", resetAll);
  $("#emptyReset").addEventListener("click", resetAll);

  function resetAll() {
    state.side = "all";
    state.owner = "all";
    state.cat = "all";
    state.tier = "all";
    state.query = "";
    state.sort = "tier";
    state.favOnly = false;
    state.focus = 2;
    searchInput.value = "";
    searchClear.hidden = true;
    sortSelect.value = "tier";
    renderSideButtons();
    renderOwnerChips();
    renderCatChips();
    renderTierChips();
    renderFocus();
    renderGrid();
    renderTierList();
  }

  favJump.addEventListener("click", () => {
    if (!favorites.size) {
      toast("Сначала добавь перки в избранное — жми на сердечко");
      return;
    }
    state.favOnly = !state.favOnly;
    if (state.favOnly) {
      state.side = "all";
      state.owner = "all";
      state.cat = "all";
      state.tier = "all";
      state.query = "";
      searchInput.value = "";
      searchClear.hidden = true;
      renderSideButtons();
      renderOwnerChips();
      renderCatChips();
      renderTierChips();
      $("#perks").scrollIntoView({ behavior: "smooth" });
    }
    renderGrid();
    toast(state.favOnly ? "Показаны только избранные" : "Показаны все перки");
  });

  $("#randomPerk").addEventListener("click", () => {
    const pool = getFiltered();
    const list = pool.length ? pool : PERKS;
    openModal(list[Math.floor(Math.random() * list.length)].id);
  });

  grid.addEventListener("click", (e) => {
    const fav = e.target.closest("[data-fav]");
    if (fav) {
      e.stopPropagation();
      toggleFav(fav.dataset.fav);
      return;
    }
    const opener = e.target.closest("[data-open]");
    if (opener) openModal(opener.dataset.open);
  });

  grid.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = e.target.closest(".perk-card");
    if (card) {
      e.preventDefault();
      openModal(card.dataset.open);
    }
  });

  tierListEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open]");
    if (btn) openModal(btn.dataset.open);
  });

  buildGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open]");
    if (btn) openModal(btn.dataset.open);
  });

  buildRoleTabs.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-role]");
    if (!btn || btn.dataset.role === state.buildRole) return;
    state.buildRole = btn.dataset.role;
    renderKillerBuilds();
  });

  killerBuildGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open]");
    if (btn) openModal(btn.dataset.open);
  });

  changelogList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open]");
    if (btn) openModal(btn.dataset.open);
  });

  aiForm.addEventListener("submit", (e) => {
    e.preventDefault();
    runAi(aiQuery.value, 0);
  });

  aiChips.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-query]");
    if (!chip) return;
    runAi(chip.dataset.query, 0);
    aiResults.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  aiStatus.addEventListener("click", (e) => {
    if (!e.target.closest("[data-ai-more]")) return;
    runAi(state.aiQuery || aiQuery.value, state.aiOffset + 1);
  });

  aiResults.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open]");
    if (btn) openModal(btn.dataset.open);
  });

  killerBody.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open]");
    if (btn) openModal(btn.dataset.open);
  });

  modal.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) {
      closeModal();
      return;
    }
    const fav = e.target.closest("[data-fav]");
    if (fav) toggleFav(fav.dataset.fav);
  });

  modalClose.addEventListener("click", closeModal);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeModal();
    if (e.key === "/" && modal.hidden) {
      const tag = (e.target.tagName || "").toLowerCase();
      if (["input", "textarea", "select"].includes(tag)) return;
      e.preventDefault();
      searchInput.focus();
    }
  });

  /* ── Scroll UI ───────────────────────────────────────── */
  const header = $("#siteHeader");
  const progress = $("#scrollProgress");

  function onScroll() {
    const top = window.scrollY;
    header.classList.toggle("is-scrolled", top > 12);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = `${max > 0 ? Math.min(100, (top / max) * 100) : 0}%`;
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ── Reveal sections ─────────────────────────────────── */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  $$(".reveal").forEach((el) => revealObserver.observe(el));

  /* ── Count up ────────────────────────────────────────── */
  function countUp(el) {
    const target = Number(el.dataset.count) || 0;
    const duration = 1100;
    const start = performance.now();
    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased);
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  const statStrip = $("#statStrip");
  const statObserver = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      $$("b[data-count]", statStrip).forEach(countUp);
      statObserver.disconnect();
    }
  }, { threshold: 0.4 });
  statObserver.observe(statStrip);

  /* ── Init ────────────────────────────────────────────── */
  initBuilderControls();
  const initialBuildCode = new URLSearchParams(location.search).get("build");
  if (initialBuildCode) {
    const initialBuildData = decodeBuildCode(initialBuildCode);
    if (initialBuildData && applyBuilderData(initialBuildData)) {
      toast("Билд загружен по ссылке");
    }
  }
  renderSideButtons();
  renderOwnerChips();
  renderCatChips();
  renderTierChips();
  renderFocus();
  renderGrid();
  renderTierList();
  renderBuilds();
  renderKillerBuilds();
  renderKillers();
  renderChangelog();
  updateFavUI();
  renderBuilder();
  renderSavedBuilds();
  runAi("3 билда для выживших", 0, true);
})();
