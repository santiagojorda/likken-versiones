(() => {
  if (window.WebMockEditor) return;

  const script = document.currentScript;
  const options = script?.dataset ?? {};

  const LIBRARY_VERSION = "2.7.0";
  const VERSION = 1;
  const PAGE = options.page || `${location.host}${location.pathname}`;
  const STORAGE_KEY = `web-mock-editor:${PAGE}`;
  const LAYOUT_STORAGE_KEY = `${STORAGE_KEY}:layouts`;
  const FONT_STORAGE_KEY = `${STORAGE_KEY}:font`;
  const STYLE_STORAGE_KEY = `${STORAGE_KEY}:styles`;
  const GOOGLE_FONTS_URL = "https://fonts.googleapis.com/css2";
  const HEADING_SELECTOR = "h1, h2, h3, h4, h5, h6";
  const DISPLAY_ROLE_ATTRIBUTE = "data-wme-font-display";
  const FONT_ROLES = { headings: "Títulos", text: "Texto" };
  const FONT_QUERY_SUFFIXES = [":wght@100..900", ":wght@400;700", ""];
  const DEFAULT_FONT_FALLBACK = "system-ui, sans-serif";
  const FONT_FALLBACKS = {
    "Roboto Flex": "system-ui, sans-serif",
    "Roboto Mono": "ui-monospace, monospace",
    "Courier Prime": '"Courier New", monospace',
    "Special Elite": '"Courier New", monospace',
  };
  const FONT_CHOICES = splitList(options.fonts, ",") ?? Object.keys(FONT_FALLBACKS);
  const FONT_WEIGHTS = { 300: "Fino", 400: "Normal", 500: "Medio", 600: "Semi negrita", 700: "Negrita", 800: "Extra negrita", 900: "Black" };
  const MIN_FONT_SIZE = 8;
  const MAX_FONT_SIZE = 240;
  const FONT_SIZE_STEP = 2;
  const LEGACY_FONTS = {
    "roboto-flex": { text: "Roboto Flex", headings: "Roboto Flex" },
    "roboto-mono": { text: "Roboto Mono", headings: "Roboto Mono" },
    "courier-prime": { text: "Courier Prime", headings: "Courier Prime" },
    "special-elite": { text: "Special Elite", headings: "Special Elite" },
    "roboto-pair": { text: "Roboto Flex", headings: "Roboto Mono" },
    "typewriter-pair": { text: "Courier Prime", headings: "Special Elite" },
  };
  const PALETTE = splitList(options.colors, /\s+/) ?? [];
  const STYLE_PROPERTIES = {
    color: { label: "Texto", property: "color", fallback: "#000000" },
    background: { label: "Fondo", property: "background-color", fallback: "#ffffff" },
    border: { label: "Borde", property: "border-color", fallback: "#000000" },
  };
  const ADDED_BORDER = { "border-style": "solid", "border-width": "2px" };
  const UNSAFE_ELEMENTS = "script, style, iframe, object, embed, link, meta";
  const UNSAFE_URL = /^\s*javascript:/i;
  const PATH_SEPARATOR = "::";
  const MAX_STYLE_LABEL = 24;
  const DB_NAME = "web-mock-editor";
  const STORE = "files";
  const ACCENT = options.accent || "#898989";
  const EXCLUDE = [options.exclude, "[data-no-edit]", ".wme-ui"].filter(Boolean).join(", ");
  const CONFIG_URL = options.config;
  const INLINE_CONFIG_ID = "web-mock-editor-config";
  const MIN_SIZE = 48;
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 3;
  const ZOOM_STEP = 0.05;
  const KEY_STEP = 2;
  const REFRESH_MS = 400;
  const SCAN_DEBOUNCE_MS = 100;
  const CENTER = { x: 50, y: 50, zoom: 1, rotate: 0 };
  const QUARTER_TURN = 90;
  const HALF_TURN = 180;
  const FULL_TURN = 360;
  const PRECISION = 1000;
  const FULL_CLIP = { start: 0, end: null };
  const NO_DIM = { dim: 0, tint: "black" };
  const NO_GRAIN = { grain: 0 };
  const NOT_FROZEN = { frozenAt: null };
  const MAX_DIM = 0.8;
  const MAX_GRAIN = 1;
  const GRAIN_STEP = 0.05;
  const ACCEPTED_FILES = "image/*,video/*,.heic,.heif";
  const HEIC_CONVERTER_URL = "https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js";
  const HEIC_EXTENSION = /\.(heic|heif)$/i;
  const HEIC_TYPE = /^image\/hei[cf]/;
  const HEIC_JPEG_QUALITY = 0.9;
  const HEIC_ERROR = "No se pudo convertir la foto HEIC. Revisá la conexión a internet o convertila a JPG.";
  const DIM_STEP = 0.05;
  const TINTS = {
    black: { label: "Negro", next: "gray", filter: (amount) => `brightness(${round(1 - amount)})` },
    gray: { label: "Gris", next: "white", filter: (amount) => `contrast(${round(1 - amount)})` },
    white: {
      label: "Blanco",
      next: "black",
      filter: (amount) => `contrast(${round(1 - amount)}) brightness(${round(1 + amount * 1.5)})`,
    },
  };
  const TIME_STEP = 0.1;
  const MIN_CLIP_SECONDS = 0.5;
  const END_PREVIEW_SECONDS = 1;
  const END_TOLERANCE_SECONDS = 0.05;
  const SECONDS_PER_MINUTE = 60;
  const LAYOUTS = {
    entera: "Entera",
    carrusel: "Carrusel",
    tira: "Tira",
    columnas: "2 columnas",
    grilla: "Grilla",
    mosaico: "Mosaico",
    lista: "Lista",
  };
  const DOTS_LAYOUT = "carrusel";
  const ARROWS_LAYOUT = "tira";
  const INVERTIBLE_LAYOUT = "columnas";
  const MOSAIC_LAYOUT = "mosaico";
  const SCROLLABLE_LAYOUTS = [DOTS_LAYOUT, ARROWS_LAYOUT];
  const MOSAIC_CYCLE = 6;
  const MOSAIC_SPANS = { 0: "big", 3: "wide", 4: "wide", 5: "wide" };
  const ADDED_PREFIX = "n";
  const BAR_OFFSET = 8;
  const ITEM_SELECTOR = "[data-wme-item]";

  const records = [];
  const blocks = [];
  let layoutSettings = readJson(LAYOUT_STORAGE_KEY);
  const blobUrls = new Map();
  const boundVideos = new WeakSet();
  const appliedStyles = new WeakMap();
  let preset = {};
  let layoutPreset = {};
  let settings = readJson(STORAGE_KEY);
  let editing = false;
  let refreshTimer = null;
  let layoutQueued = false;
  let scanTimer = null;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const current = (key) => ({ ...CENTER, ...FULL_CLIP, ...NO_DIM, ...NO_GRAIN, ...NOT_FROZEN, ...preset[key], ...settings[key] });
  const isFrozen = (record) => isVideo(record.el) && current(record.key).frozenAt !== null;
  const isVideo = (el) => el.tagName === "VIDEO";
  const acceptsGrain = (record) => !isVideo(record.el) || isFrozen(record);

  function formatTime(seconds) {
    const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
    const rest = (seconds % SECONDS_PER_MINUTE).toFixed(1).padStart(4, "0");
    return `${minutes}:${rest}`;
  }
  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  function splitList(value, separator) {
    const items = (value ?? "").split(separator).map((item) => item.trim()).filter(Boolean);
    return items.length ? items : null;
  }

  function readJson(storageKey) {
    try {
      return JSON.parse(localStorage.getItem(storageKey)) ?? {};
    } catch {
      return {};
    }
  }

  function writeJson(storageKey, value) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {}
  }

  function saveSettings() {
    writeJson(STORAGE_KEY, settings);
  }

  const database = new Promise((resolve, reject) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    } catch (error) {
      reject(error);
    }
  });

  async function files(mode, action) {
    const db = await database;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = () => reject(transaction.error);
    });
  }

  const fileId = (key) => `${STORAGE_KEY}:${key}`;

  function originalSource(el) {
    return el.getAttribute("src") || el.querySelector("source")?.getAttribute("src") || el.getAttribute("poster") || "media";
  }

  function keyFor(el, taken) {
    if (el.dataset.editId) return el.dataset.editId;
    if (el.dataset.wmeKey) return el.dataset.wmeKey;
    const base = originalSource(el);
    let index = 0;
    while (taken.has(`${base}#${index}`)) index += 1;
    return `${base}#${index}`;
  }

  function setStyle(el, property, value) {
    const applied = appliedStyles.get(el) ?? {};
    const previous = applied[property];
    if (previous && previous.value === value && el.style[property] === previous.serialized) return;
    if (!previous && el.style[property] === value) return;
    el.style[property] = value;
    applied[property] = { value, serialized: el.style[property] };
    appliedStyles.set(el, applied);
  }

  const round = (value) => Math.round(value * PRECISION) / PRECISION;

  function unrotate(a, b, degrees) {
    const radians = (degrees * Math.PI) / HALF_TURN;
    const cos = Math.round(Math.cos(radians));
    const sin = Math.round(Math.sin(radians));
    return { a: a * cos + b * sin, b: -a * sin + b * cos };
  }

  function rotatedGeometry(record) {
    const { el } = record;
    const { x, y, zoom, rotate } = current(record.key);
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    if (!width || !height) return null;
    const sideways = rotate % HALF_TURN === QUARTER_TURN;
    const cover = sideways ? Math.max(width / height, height / width) : 1;
    const scale = cover * zoom;
    const visualWidth = (sideways ? height : width) * scale;
    const visualHeight = (sideways ? width : height) * scale;
    const tx = ((CENTER.x - x) / CENTER.x) * ((visualWidth - width) / 2);
    const ty = ((CENTER.y - y) / CENTER.y) * ((visualHeight - height) / 2);
    return { width, height, rotate, sideways, scale, tx, ty };
  }

  function straightStyles(record, radius) {
    const { x, y, zoom } = current(record.key);
    const centered = x === CENTER.x && y === CENTER.y && zoom === CENTER.zoom;
    const crop = 1 - 1 / zoom;
    return {
      objectPosition: centered ? "" : `${x}% ${y}%`,
      transformOrigin: centered ? "" : `${x}% ${y}%`,
      transform: zoom === 1 ? "" : `scale(${zoom})`,
      clipPath: zoom === 1 ? "" : `inset(${y * crop}% ${(100 - x) * crop}% ${(100 - y) * crop}% ${x * crop}% round ${radius / zoom}px)`,
    };
  }

  function rotatedStyles(record, radius) {
    const geometry = rotatedGeometry(record);
    if (!geometry) return null;
    const { width, height, rotate, sideways, scale, tx, ty } = geometry;
    const center = unrotate(-tx, -ty, rotate);
    const localWidth = (sideways ? height : width) / scale;
    const localHeight = (sideways ? width : height) / scale;
    const cx = center.a / scale;
    const cy = center.b / scale;
    const left = width / 2 + cx - localWidth / 2;
    const right = width / 2 - cx - localWidth / 2;
    const top = height / 2 + cy - localHeight / 2;
    const bottom = height / 2 - cy - localHeight / 2;
    return {
      objectPosition: "",
      transformOrigin: "50% 50%",
      transform: `translate(${round(tx)}px, ${round(ty)}px) rotate(${rotate}deg) scale(${round(scale)})`,
      clipPath: `inset(${round(top)}px ${round(right)}px ${round(bottom)}px ${round(left)}px round ${round(radius / scale)}px)`,
    };
  }

  function pageFilter(record) {
    const { el } = record;
    if (record.pageFilterFor !== el) {
      const inline = el.style.filter;
      el.style.filter = "";
      const computed = getComputedStyle(el).filter;
      el.style.filter = inline;
      record.pageFilter = computed === "none" ? "" : computed;
      record.pageFilterFor = el;
    }
    return record.pageFilter;
  }

  let svgFilterContainer = null;

  function ensureSvgFilters() {
    if (svgFilterContainer && svgFilterContainer.isConnected) return svgFilterContainer;
    svgFilterContainer = document.getElementById("wme-svg-filters");
    if (!svgFilterContainer) {
      svgFilterContainer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svgFilterContainer.id = "wme-svg-filters";
      svgFilterContainer.setAttribute("class", "wme-ui");
      svgFilterContainer.style.cssText = "position:absolute;width:0;height:0;pointer-events:none;";
      svgFilterContainer.setAttribute("aria-hidden", "true");
      document.body.append(svgFilterContainer);
    }
    return svgFilterContainer;
  }

  function filterIdFor(key) {
    return `wme-grain-${encodeURIComponent(key).replace(/[^a-zA-Z0-9_-]/g, "_")}`;
  }

  function updateGrainFilter(record) {
    const { key } = record;
    const { grain } = current(key);
    const filterId = filterIdFor(key);
    const svg = ensureSvgFilters();
    let filter = svg.querySelector(`#${filterId}`);
    if (!acceptsGrain(record) || !grain) {
      if (filter) filter.remove();
      return "";
    }
    if (!filter) {
      filter = document.createElementNS("http://www.w3.org/2000/svg", "filter");
      filter.id = filterId;
      svg.append(filter);
    }
    const scale = round(grain * 0.75);
    const offset = round(0.5 * (1 - scale));
    filter.innerHTML = `
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" result="noise" />
      <feColorMatrix type="matrix" values="${scale} 0 0 0 ${offset}  ${scale} 0 0 0 ${offset}  ${scale} 0 0 0 ${offset}  0 0 0 1 0" in="noise" result="coloredNoise" />
      <feBlend mode="overlay" in="SourceGraphic" in2="coloredNoise" result="blend" />
      <feComposite in="blend" in2="SourceGraphic" operator="in" />
    `;
    return `url(#${filterId})`;
  }

  function combinedFilter(record) {
    const grainUrl = updateGrainFilter(record);
    const { dim, tint } = current(record.key);
    const base = pageFilter(record);
    const dimRule = dim ? (TINTS[tint] ?? TINTS[NO_DIM.tint]).filter(dim) : "";
    return [base, dimRule, grainUrl].filter(Boolean).join(" ");
  }

  function apply(record) {
    const { el, key } = record;
    holdFrozenFrame(record, el);
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const styles = current(key).rotate ? rotatedStyles(record, radius) : straightStyles(record, radius);
    if (styles) for (const [property, value] of Object.entries(styles)) setStyle(el, property, value);
    setStyle(el, "filter", combinedFilter(record));
    refreshBar(record);
    if (el.id) {
      document.querySelectorAll(`[data-video-toggle="${el.id}"]`).forEach((btn) => {
        btn.hidden = !isVideo(el) || isFrozen(record);
      });
    }
  }

  function refreshBar(record) {
    const { el, frame } = record;
    const controls = frame.wmeControls;
    if (!controls) return;
    const { zoom, start, end, dim, tint, grain } = current(record.key);
    if (controls.zoom.value !== String(zoom)) controls.zoom.value = String(zoom);
    if (controls.dim.value !== String(dim)) controls.dim.value = String(dim);
    if (controls.grain && controls.grain.value !== String(grain)) controls.grain.value = String(grain);
    const tintLabel = (TINTS[tint] ?? TINTS[NO_DIM.tint]).label;
    controls.tint.textContent = tintLabel;
    controls.tint.setAttribute("aria-label", `Color del atenuado: ${tintLabel}`);
    const video = isVideo(el);
    const frozen = isFrozen(record);
    controls.freeze.hidden = !video;
    controls.freeze.textContent = frozen ? "Descongelar" : "Congelar";
    controls.freeze.setAttribute("aria-pressed", String(frozen));
    controls.trim.hidden = !video || frozen;
    if (controls.grainLabel) {
      controls.grainLabel.hidden = video && !frozen;
    }
    if (!video || frozen) return;
    const duration = el.duration;
    const known = Number.isFinite(duration);
    controls.start.disabled = !known;
    controls.end.disabled = !known;
    if (!known) return;
    const stop = end ?? duration;
    for (const input of [controls.start, controls.end]) input.max = String(duration);
    controls.start.value = String(start);
    controls.end.value = String(stop);
    controls.startOut.textContent = formatTime(start);
    controls.endOut.textContent = formatTime(stop);
  }

  function holdFrozenFrame(record, el) {
    if (record.el !== el || !isFrozen(record)) return;
    if (!el.paused) el.pause();
    const { frozenAt } = current(record.key);
    if (Number.isFinite(el.duration) && Math.abs(el.currentTime - frozenAt) > END_TOLERANCE_SECONDS) el.currentTime = frozenAt;
  }

  function toggleFreeze(record) {
    const el = record.el;
    if (isFrozen(record)) {
      update(record, NOT_FROZEN);
      if (!reducedMotion()) el.play().catch(() => {});
      return;
    }
    el.pause();
    update(record, { frozenAt: round(el.currentTime) });
  }

  function keepInClip(record, el) {
    if (record.el !== el || !Number.isFinite(el.duration) || isFrozen(record)) return;
    const { start, end } = current(record.key);
    const stop = end ?? el.duration;
    if (el.currentTime < start - END_TOLERANCE_SECONDS || el.currentTime >= stop) el.currentTime = start;
  }

  function bindVideo(record) {
    const el = record.el;
    if (!isVideo(el) || boundVideos.has(el)) return;
    boundVideos.add(el);
    if (el.preload === "none") el.preload = "metadata";
    const check = () => keepInClip(record, el);
    const refresh = () => record.el === el && refreshBar(record);
    el.addEventListener("timeupdate", check);
    const hold = () => holdFrozenFrame(record, el);
    el.addEventListener("loadedmetadata", () => {
      check();
      hold();
      refresh();
    });
    el.addEventListener("play", () => {
      hold();
      refresh();
    });
    el.addEventListener("pause", refresh);
    if ("requestVideoFrameCallback" in el) {
      const tick = () => {
        check();
        if (el.isConnected) el.requestVideoFrameCallback(tick);
      };
      el.requestVideoFrameCallback(tick);
    }
  }

  function setClip(record, edge, value) {
    const el = record.el;
    const duration = el.duration;
    if (!Number.isFinite(duration)) return;
    const { start, end } = current(record.key);
    const stop = end ?? duration;
    if (edge === "start") {
      const nextStart = clamp(value, 0, stop - MIN_CLIP_SECONDS);
      update(record, { start: nextStart });
      el.currentTime = nextStart;
    } else {
      const nextStop = clamp(value, start + MIN_CLIP_SECONDS, duration);
      update(record, { end: nextStop >= duration - END_TOLERANCE_SECONDS ? null : nextStop });
      el.currentTime = Math.max(start, nextStop - END_PREVIEW_SECONDS);
    }
  }

  function update(record, patch) {
    const original = { ...CENTER, ...FULL_CLIP, ...NO_DIM, ...NO_GRAIN, ...NOT_FROZEN, ...preset[record.key] };
    const next = { ...current(record.key), ...patch };
    if (Object.entries(next).every(([name, value]) => original[name] === value)) delete settings[record.key];
    else settings[record.key] = next;
    apply(record);
    saveSettings();
    refreshToggle();
  }

  function isVideoSource(value) {
    return /^data:video\//.test(value) || /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(value);
  }

  function swapElement(record, toVideo) {
    const { el } = record;
    const next = document.createElement(toVideo ? "video" : "img");
    for (const name of ["class", "id", "style", "data-wme-media", "data-edit-id"]) if (el.hasAttribute(name)) next.setAttribute(name, el.getAttribute(name));
    next.dataset.wmeKey = record.key;
    if (!toVideo) next.alt = "";
    el.replaceWith(next);
    record.el = next;
    bindVideo(record);
    return next;
  }

  function setSource(record, url, isVideo) {
    let target = record.el;
    if (isVideo !== (target.tagName === "VIDEO")) target = swapElement(record, isVideo);
    record.override = url;
    if (isVideo) {
      target.querySelectorAll("source").forEach((source) => source.remove());
      target.removeAttribute("poster");
      target.muted = true;
      target.loop = true;
      target.playsInline = true;
      target.setAttribute("muted", "");
      target.setAttribute("playsinline", "");
      if (target.getAttribute("src") !== url) target.src = url;
      if (!reducedMotion()) target.play().catch(() => {});
    } else {
      target.removeAttribute("srcset");
      target.removeAttribute("sizes");
      target.loading = "eager";
      if (target.getAttribute("src") !== url) target.src = url;
    }
    apply(record);
  }

  function useBlob(record, blob) {
    const previous = blobUrls.get(record.key);
    if (previous) URL.revokeObjectURL(previous);
    const url = URL.createObjectURL(blob);
    blobUrls.set(record.key, url);
    setSource(record, url, blob.type.startsWith("video/"));
    refreshToggle();
  }

  let heicConverter = null;

  function loadHeicConverter() {
    heicConverter ??= new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = HEIC_CONVERTER_URL;
      script.onload = () => (window.heic2any ? resolve(window.heic2any) : reject(new Error(HEIC_ERROR)));
      script.onerror = () => reject(new Error(HEIC_ERROR));
      document.head.append(script);
    }).catch((error) => {
      heicConverter = null;
      throw error;
    });
    return heicConverter;
  }

  const isHeic = (file) => HEIC_TYPE.test(file.type) || HEIC_EXTENSION.test(file.name);

  async function displayable(file) {
    if (!isHeic(file)) return file;
    const convert = await loadHeicConverter();
    const converted = await convert({ blob: file, toType: "image/jpeg", quality: HEIC_JPEG_QUALITY });
    const jpeg = Array.isArray(converted) ? converted[0] : converted;
    return new File([jpeg], file.name.replace(HEIC_EXTENSION, ".jpg"), { type: "image/jpeg" });
  }

  function withDisplayableFile(file, action) {
    displayable(file)
      .then(action)
      .catch(() => alert(HEIC_ERROR));
  }

  async function replace(record, file) {
    useBlob(record, file);
    update(record, { ...CENTER, ...FULL_CLIP, ...NOT_FROZEN });
    try {
      await files("readwrite", (store) => store.put(file, fileId(record.key)));
    } catch {}
  }

  function restoreSource(record) {
    const presetSource = preset[record.key]?.src;
    files("readonly", (store) => store.get(fileId(record.key)))
      .then((blob) => {
        if (blob) useBlob(record, blob);
        else if (presetSource) setSource(record, presetSource, isVideoSource(presetSource));
      })
      .catch(() => presetSource && setSource(record, presetSource, isVideoSource(presetSource)));
  }

  function boxOf(record) {
    const rect = record.el.getBoundingClientRect();
    const { x, y, zoom, rotate } = current(record.key);
    const geometry = rotate ? rotatedGeometry(record) : null;
    if (geometry) {
      const { width, height, tx, ty } = geometry;
      return {
        left: rect.left + rect.width / 2 - tx - width / 2,
        top: rect.top + rect.height / 2 - ty - height / 2,
        width,
        height,
      };
    }
    const width = rect.width / zoom;
    const height = rect.height / zoom;
    return {
      left: rect.left + width * (x / 100) * (zoom - 1),
      top: rect.top + height * (y / 100) * (zoom - 1),
      width,
      height,
    };
  }

  function insideBlock(el, box) {
    const block = el.closest("[data-wme-layout]");
    if (!block) return true;
    const area = block.getBoundingClientRect();
    return box.left + box.width / 2 > area.left && box.left + box.width / 2 < area.right;
  }

  function layout() {
    layoutQueued = false;
    for (const record of records) {
      const box = boxOf(record);
      const visible =
        editing &&
        record.el.isConnected &&
        record.el.getClientRects().length > 0 &&
        box.width >= MIN_SIZE &&
        box.height >= MIN_SIZE &&
        box.top + box.height > 0 &&
        box.top < innerHeight &&
        box.left + box.width > 0 &&
        box.left < innerWidth &&
        insideBlock(record.el, box);
      record.frame.hidden = !visible;
      if (visible) {
        record.frame.style.left = `${box.left}px`;
        record.frame.style.top = `${box.top}px`;
        record.frame.style.width = `${box.width}px`;
        record.frame.style.height = `${box.height}px`;
      }
    }
    layoutBlocks();
    positionStyleBoxes();
  }

  function queueLayout() {
    if (!editing || layoutQueued) return;
    layoutQueued = true;
    requestAnimationFrame(layout);
  }

  function buildFrame(record) {
    const frame = document.createElement("div");
    frame.className = "wme-frame wme-ui";
    frame.tabIndex = 0;
    frame.hidden = true;
    frame.title = "Arrastrá para mover · flechas y +/− con el teclado";
    frame.setAttribute("aria-label", "Imagen editable: arrastrá o usá las flechas para mover, más y menos para zoom");
    frame.innerHTML = `
      <div class="wme-bar">
        <button type="button" data-role="change">Cambiar</button>
        <button type="button" data-role="freeze" aria-pressed="false" hidden>Congelar</button>
        <label>Zoom <input type="range" data-role="zoom" min="${MIN_ZOOM}" max="${MAX_ZOOM}" step="${ZOOM_STEP}" value="1" /></label>
        <button type="button" data-role="rotate" aria-label="Rotar 90 grados"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="margin-right:2px"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><polyline points="21 3 21 8 16 8"/></svg>90°</button>
        <label>Atenuar <input type="range" data-role="dim" min="0" max="${MAX_DIM}" step="${DIM_STEP}" value="0" /></label>
        <button type="button" data-role="tint">Negro</button>
        <label data-role="grain-label">Grano <input type="range" data-role="grain" min="0" max="${MAX_GRAIN}" step="${GRAIN_STEP}" value="0" /></label>
        <button type="button" data-role="reset" aria-label="Restablecer"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><polyline points="3 3 3 8 8 8"/></svg></button>
        <div class="wme-trim" data-role="trim" hidden>
          <label>Inicio <input type="range" data-role="start" min="0" step="${TIME_STEP}" value="0" aria-label="Inicio del video" /> <output data-role="start-out">0:00.0</output></label>
          <label>Fin <input type="range" data-role="end" min="0" step="${TIME_STEP}" value="0" aria-label="Fin del video" /> <output data-role="end-out">0:00.0</output></label>
        </div>
        <input type="file" data-role="file" accept="${ACCEPTED_FILES}" hidden />
      </div>`;

    const part = (role) => frame.querySelector(`[data-role="${role}"]`);
    const controls = {
      change: part("change"),
      freeze: part("freeze"),
      zoom: part("zoom"),
      dim: part("dim"),
      tint: part("tint"),
      grainLabel: frame.querySelector('[data-role="grain-label"]'),
      grain: part("grain"),
      reset: part("reset"),
      rotate: part("rotate"),
      trim: part("trim"),
      start: part("start"),
      end: part("end"),
      startOut: part("start-out"),
      endOut: part("end-out"),
      file: part("file"),
    };
    frame.wmeControls = controls;
    const bar = frame.querySelector(".wme-bar");

    controls.change.addEventListener("click", () => controls.file.click());
    controls.file.addEventListener("change", () => {
      if (controls.file.files[0]) withDisplayableFile(controls.file.files[0], (file) => replace(record, file));
      controls.file.value = "";
    });
    controls.freeze.addEventListener("click", () => toggleFreeze(record));
    controls.reset.addEventListener("click", () => update(record, { ...CENTER, ...FULL_CLIP, ...NO_DIM, ...NO_GRAIN, ...NOT_FROZEN }));
    controls.dim.addEventListener("input", () => update(record, { dim: Number(controls.dim.value) }));
    controls.tint.addEventListener("click", () => {
      const { tint } = current(record.key);
      update(record, { tint: (TINTS[tint] ?? TINTS[NO_DIM.tint]).next });
    });
    controls.grain.addEventListener("input", () => update(record, { grain: Number(controls.grain.value) }));
    controls.rotate.addEventListener("click", () =>
      update(record, { rotate: (current(record.key).rotate + QUARTER_TURN) % FULL_TURN }),
    );
    controls.zoom.addEventListener("input", () => update(record, { zoom: Number(controls.zoom.value) }));
    controls.start.addEventListener("input", () => setClip(record, "start", Number(controls.start.value)));
    controls.end.addEventListener("input", () => setClip(record, "end", Number(controls.end.value)));

    frame.addEventListener("pointerdown", (event) => {
      if (bar.contains(event.target)) return;
      event.preventDefault();
      frame.setPointerCapture(event.pointerId);
      const start = { px: event.clientX, py: event.clientY, ...current(record.key) };
      const { width, height } = boxOf(record);
      const move = (moveEvent) => {
        const dx = ((moveEvent.clientX - start.px) / width) * 100;
        const dy = ((moveEvent.clientY - start.py) / height) * 100;
        update(record, { x: clamp(start.x - dx, 0, 100), y: clamp(start.y - dy, 0, 100) });
      };
      const end = () => {
        frame.removeEventListener("pointermove", move);
        frame.removeEventListener("pointerup", end);
        frame.removeEventListener("pointercancel", end);
      };
      frame.addEventListener("pointermove", move);
      frame.addEventListener("pointerup", end);
      frame.addEventListener("pointercancel", end);
    });

    frame.addEventListener("keydown", (event) => {
      if (event.target !== frame) return;
      const { x, y, zoom } = current(record.key);
      const moves = {
        ArrowLeft: { x: clamp(x + KEY_STEP, 0, 100) },
        ArrowRight: { x: clamp(x - KEY_STEP, 0, 100) },
        ArrowUp: { y: clamp(y + KEY_STEP, 0, 100) },
        ArrowDown: { y: clamp(y - KEY_STEP, 0, 100) },
        "+": { zoom: clamp(zoom + ZOOM_STEP * 2, MIN_ZOOM, MAX_ZOOM) },
        "-": { zoom: clamp(zoom - ZOOM_STEP * 2, MIN_ZOOM, MAX_ZOOM) },
      };
      if (!moves[event.key]) return;
      event.preventDefault();
      update(record, moves[event.key]);
    });

    document.body.append(frame);
    return frame;
  }

  function scan() {
    scanTimer = null;
    syncBlocks();
    const elements = [...document.querySelectorAll("img, video")].filter((el) => !el.closest(EXCLUDE));
    const taken = new Set();

    for (let i = records.length - 1; i >= 0; i -= 1) {
      if (!records[i].el.isConnected) {
        const replacement = elements.find((el) => !el.dataset.wmeKey && keyFor(el, new Set()) === records[i].key);
        if (replacement) {
          replacement.dataset.wmeKey = records[i].key;
          records[i].el = replacement;
          bindVideo(records[i]);
          restoreSource(records[i]);
          continue;
        }
        records[i].frame.remove();
        const staleFilter = document.getElementById(filterIdFor(records[i].key));
        if (staleFilter) staleFilter.remove();
        records.splice(i, 1);
      }
    }
    records.forEach((record) => taken.add(record.key));

    for (const el of elements) {
      const known = records.find((record) => record.el === el);
      if (known) {
        if (known.override && el.getAttribute("src") !== known.override) setSource(known, known.override, el.tagName === "VIDEO");
        apply(known);
        continue;
      }
      const key = keyFor(el, taken);
      taken.add(key);
      el.dataset.wmeKey = key;
      const record = { el, key, override: null, frame: null };
      record.frame = buildFrame(record);
      records.push(record);
      bindVideo(record);
      apply(record);
      restoreSource(record);
    }
    applyStyles();
    refreshToggle();
    queueLayout();
  }

  function queueScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(scan, SCAN_DEBOUNCE_MS);
  }

  const itemsOf = (block) => [...block.el.children].filter((child) => child.matches(ITEM_SELECTOR));
  const isRemoved = (item) => item.hasAttribute("data-wme-removed");
  const isShown = (item) => !isRemoved(item) && !item.hidden;
  const itemId = (item) => item.dataset.wmeItemId;
  const mediaKey = (block, id) => `${block.id}:${id}`;

  function layoutState(block) {
    return {
      layout: block.initial,
      inverted: false,
      order: null,
      removed: [],
      added: [],
      ...layoutPreset[block.id],
      ...layoutSettings[block.id],
    };
  }

  function updateLayout(block, patch) {
    layoutSettings[block.id] = { ...layoutState(block), ...patch };
    writeJson(LAYOUT_STORAGE_KEY, layoutSettings);
    refreshToggle();
    decorate(block);
    records.forEach(apply);
    queueLayout();
  }

  function mediaElementOf(item) {
    const media = item.querySelector("[data-wme-media]");
    if (!media) return null;
    return media.matches("img, video") ? media : media.querySelector("img, video");
  }

  function cloneItem(block, template, id) {
    const clone = template.cloneNode(true);
    clone.dataset.wmeItemId = id;
    clone.removeAttribute("data-wme-removed");
    clone.removeAttribute("id");
    clone.hidden = false;
    clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    clone.querySelectorAll("img, video").forEach((node) => {
      node.removeAttribute("data-wme-key");
      node.removeAttribute("data-edit-id");
      node.removeAttribute("style");
    });
    const media = mediaElementOf(clone);
    if (media) media.dataset.editId = mediaKey(block, id);
    return clone;
  }

  function nextAddedId(block) {
    const used = layoutState(block).added.map((entry) => Number(entry.id.slice(ADDED_PREFIX.length)));
    return `${ADDED_PREFIX}${Math.max(0, ...used) + 1}`;
  }

  function restoreAdded(block, added) {
    for (const entry of added) {
      const items = itemsOf(block);
      const template = items.find((item) => itemId(item) === entry.from) ?? items[0];
      if (template) block.el.append(cloneItem(block, template, entry.id));
    }
  }

  function restoreOrder(block, order) {
    if (!order) return;
    const items = itemsOf(block);
    const listed = order.map((id) => items.find((item) => itemId(item) === id)).filter(Boolean);
    const rest = items.filter((item) => !listed.includes(item));
    [...listed, ...rest].forEach((item) => block.el.append(item));
  }

  const saveOrder = (block) => updateLayout(block, { order: itemsOf(block).map(itemId) });

  async function addItem(block, file) {
    const template = itemsOf(block).filter(isShown).at(-1);
    if (!template) return;
    const id = nextAddedId(block);
    const key = mediaKey(block, id);
    try {
      await files("readwrite", (store) => store.put(file, fileId(key)));
    } catch {}
    block.el.append(cloneItem(block, template, id));
    const { added } = layoutState(block);
    updateLayout(block, { added: [...added, { id, from: itemId(template) }], order: itemsOf(block).map(itemId) });
    scan();
    const record = records.find((entry) => entry.key === key);
    if (record) useBlob(record, file);
  }

  function removeItem(block, item) {
    if (itemsOf(block).filter(isShown).length <= 1) return;
    const id = itemId(item);
    const { added, removed } = layoutState(block);
    if (!added.some((entry) => entry.id === id)) {
      updateLayout(block, { removed: [...removed, id] });
      return;
    }
    item.remove();
    files("readwrite", (store) => store.delete(fileId(mediaKey(block, id)))).catch(() => {});
    updateLayout(block, { added: added.filter((entry) => entry.id !== id), order: itemsOf(block).map(itemId) });
  }

  function moveItem(block, item, step) {
    const kept = itemsOf(block).filter((entry) => !isRemoved(entry));
    const neighbor = kept[kept.indexOf(item) + step];
    if (!neighbor) return;
    if (step < 0) neighbor.before(item);
    else neighbor.after(item);
    saveOrder(block);
  }

  function scrollBehavior() {
    return reducedMotion() ? "auto" : "smooth";
  }

  function buildNav(block) {
    const nav = document.createElement("nav");
    nav.className = "wme-nav wme-ui";
    nav.innerHTML = `
      <div class="wme-dots" hidden></div>
      <div class="wme-arrows" hidden>
        <button type="button" data-step="-1" aria-label="Anterior"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg></button>
        <button type="button" data-step="1" aria-label="Siguiente"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg></button>
      </div>`;
    const dots = nav.querySelector(".wme-dots");
    const arrows = nav.querySelector(".wme-arrows");
    dots.addEventListener("click", (event) => {
      const dot = event.target.closest("button");
      if (!dot) return;
      block.el.scrollTo({ left: block.el.clientWidth * Number(dot.dataset.index), behavior: scrollBehavior() });
    });
    arrows.addEventListener("click", (event) => {
      const arrow = event.target.closest("button");
      const first = itemsOf(block).find(isShown);
      if (!arrow || !first) return;
      const gap = parseFloat(getComputedStyle(block.el).columnGap) || 0;
      block.el.scrollBy({ left: Number(arrow.dataset.step) * (first.offsetWidth + gap), behavior: scrollBehavior() });
    });
    block.el.addEventListener("scroll", () => markDot(block), { passive: true });
    block.el.after(nav);
    return { nav, dots, arrows };
  }

  function markDot(block) {
    if (block.nav.dots.hidden) return;
    const index = Math.round(block.el.scrollLeft / (block.el.clientWidth || 1));
    block.nav.dots.querySelectorAll("button").forEach((dot, position) => dot.setAttribute("aria-current", String(position === index)));
  }

  function decorateNav(block, layout, shown) {
    const { dots, arrows } = block.nav;
    dots.hidden = layout !== DOTS_LAYOUT;
    arrows.hidden = layout !== ARROWS_LAYOUT;
    if (!dots.hidden && dots.childElementCount !== shown.length) {
      dots.innerHTML = shown
        .map((_, index) => `<button type="button" data-index="${index}" aria-label="Ir a la diapositiva ${index + 1}"></button>`)
        .join("");
    }
    markDot(block);
    const scrollable = SCROLLABLE_LAYOUTS.includes(layout);
    if (scrollable && !block.el.hasAttribute("tabindex")) {
      block.el.tabIndex = 0;
      block.ownsTabIndex = true;
    }
    if (!scrollable && block.ownsTabIndex) {
      block.el.removeAttribute("tabindex");
      block.ownsTabIndex = false;
    }
  }

  function decorate(block) {
    const { layout, inverted, removed } = layoutState(block);
    block.el.dataset.wmeLayout = layout;
    block.el.toggleAttribute("data-wme-inverted", Boolean(inverted));
    for (const item of itemsOf(block)) item.toggleAttribute("data-wme-removed", removed.includes(itemId(item)));
    const shown = itemsOf(block).filter(isShown);
    itemsOf(block).forEach((item) => item.removeAttribute("data-wme-span"));
    if (layout === MOSAIC_LAYOUT) {
      shown.forEach((item, index) => {
        const span = MOSAIC_SPANS[index % MOSAIC_CYCLE];
        if (span) item.dataset.wmeSpan = span;
      });
    }
    decorateNav(block, layout, shown);
    refreshBlockBar(block);
  }

  function buildBlockBar(block) {
    const bar = document.createElement("div");
    bar.className = "wme-block-bar wme-ui";
    bar.hidden = true;
    const allowed = (block.el.dataset.wmeLayouts ?? "").split(/\s+/).filter((id) => LAYOUTS[id]);
    const offered = allowed.length ? allowed : Object.keys(LAYOUTS);
    bar.innerHTML = `
      <label>Distribución
        <select data-role="layout">${offered.map((id) => `<option value="${id}">${LAYOUTS[id]}</option>`).join("")}</select>
      </label>
      <button type="button" data-role="invert" aria-pressed="false">Invertir</button>
      <button type="button" data-role="add">+ Agregar</button>
      <input type="file" data-role="file" accept="${ACCEPTED_FILES}" hidden />`;
    const part = (role) => bar.querySelector(`[data-role="${role}"]`);
    const controls = { layout: part("layout"), invert: part("invert"), add: part("add"), file: part("file") };
    controls.layout.addEventListener("change", () => updateLayout(block, { layout: controls.layout.value }));
    controls.invert.addEventListener("click", () => updateLayout(block, { inverted: !layoutState(block).inverted }));
    controls.add.addEventListener("click", () => controls.file.click());
    controls.file.addEventListener("change", () => {
      if (controls.file.files[0]) withDisplayableFile(controls.file.files[0], (file) => addItem(block, file));
      controls.file.value = "";
    });
    bar.wmeControls = controls;
    document.body.append(bar);
    return bar;
  }

  function refreshBlockBar(block) {
    const controls = block.bar.wmeControls;
    const { layout, inverted } = layoutState(block);
    controls.layout.value = layout;
    controls.invert.hidden = layout !== INVERTIBLE_LAYOUT;
    controls.invert.setAttribute("aria-pressed", String(Boolean(inverted)));
  }

  function buildItemBar(block, item) {
    const bar = document.createElement("div");
    bar.className = "wme-item-bar wme-ui";
    bar.hidden = true;
    bar.innerHTML = `
      <button type="button" data-step="-1" aria-label="Mover antes"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg></button>
      <button type="button" data-step="1" aria-label="Mover después"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg></button>
      <button type="button" data-role="remove">Quitar</button>`;
    bar.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.dataset.role === "remove") removeItem(block, item);
      else moveItem(block, item, Number(button.dataset.step));
    });
    document.body.append(bar);
    return bar;
  }

  function initBlock(el, index) {
    const block = {
      el,
      id: el.dataset.wmeLayoutId || `layout#${index}`,
      initial: el.dataset.wmeLayout,
      itemBars: new Map(),
      ownsTabIndex: false,
    };
    itemsOf(block).forEach((item, position) => {
      if (!itemId(item)) item.dataset.wmeItemId = String(position);
    });
    const { added, order } = layoutState(block);
    restoreAdded(block, added);
    restoreOrder(block, order);
    block.nav = buildNav(block);
    block.bar = buildBlockBar(block);
    blocks.push(block);
    return block;
  }

  function syncBlocks() {
    for (let i = blocks.length - 1; i >= 0; i -= 1) {
      const block = blocks[i];
      if (block.el.isConnected) continue;
      block.bar.remove();
      block.nav.nav.remove();
      block.itemBars.forEach((bar) => bar.remove());
      blocks.splice(i, 1);
    }
    const found = [...document.querySelectorAll("[data-wme-layout]")].filter((el) => !el.closest(".wme-ui"));
    found.forEach((el, index) => {
      if (!blocks.some((block) => block.el === el)) initBlock(el, index);
    });
    for (const block of blocks) {
      for (const [item, bar] of block.itemBars) {
        if (item.parentElement === block.el) continue;
        bar.remove();
        block.itemBars.delete(item);
      }
      for (const item of itemsOf(block)) if (!block.itemBars.has(item)) block.itemBars.set(item, buildItemBar(block, item));
      decorate(block);
    }
  }

  const onScreen = (rect) =>
    rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;

  function layoutBlocks() {
    for (const block of blocks) {
      const area = block.el.getBoundingClientRect();
      const blockVisible = editing && block.el.isConnected && onScreen(area);
      block.bar.hidden = !blockVisible;
      if (blockVisible) {
        block.bar.style.left = `${Math.max(0, area.left)}px`;
        block.bar.style.top = `${clamp(area.top - block.bar.offsetHeight - BAR_OFFSET, 0, area.bottom)}px`;
      }
      for (const [item, bar] of block.itemBars) {
        const rect = item.getBoundingClientRect();
        const inside = rect.right > area.left && rect.left < area.right;
        bar.hidden = !(blockVisible && isShown(item) && inside && onScreen(rect));
        if (bar.hidden) continue;
        const height = bar.offsetHeight + BAR_OFFSET * 2;
        const visibleTop = Math.max(rect.top, 0);
        const visibleBottom = Math.min(rect.bottom, innerHeight);
        bar.hidden = visibleBottom - visibleTop < height;
        if (bar.hidden) continue;
        bar.style.left = `${Math.max(0, Math.min(rect.right, area.right) - bar.offsetWidth - BAR_OFFSET)}px`;
        bar.style.top = `${visibleBottom - height + BAR_OFFSET}px`;
      }
    }
  }

  function setEditing(value) {
    editing = value;
    refreshToggle();
    toggle.setAttribute("aria-pressed", String(editing));
    resetButton.hidden = !editing;
    fontPickers.forEach((picker) => (picker.hidden = !editing));
    styleToggle.hidden = !editing;
    if (!editing) setStyling(false);
    clearInterval(refreshTimer);
    layout();
    if (editing) refreshTimer = setInterval(queueLayout, REFRESH_MS);
  }

  async function resetEverything() {
    if (!confirm("¿Volver todas las fotos, videos, distribuciones, textos y colores de esta página a su versión original?")) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LAYOUT_STORAGE_KEY);
      localStorage.removeItem(FONT_STORAGE_KEY);
      localStorage.removeItem(STYLE_STORAGE_KEY);
      await files("readwrite", (store) => records.forEach((record) => store.delete(fileId(record.key))));
    } catch {}
    location.reload();
  }

  async function loadConfig() {
    const inline = document.getElementById(INLINE_CONFIG_ID);
    try {
      if (inline) return JSON.parse(inline.textContent);
      if (CONFIG_URL) return await (await fetch(CONFIG_URL)).json();
    } catch {
      console.warn("web-mock-editor: no se pudo cargar la configuración inicial.");
    }
    return {};
  }

  const style = document.createElement("style");
  style.textContent = `
    .wme-frame {
      position: fixed;
      z-index: 2147483000;
      outline: 2px dashed ${ACCENT};
      outline-offset: -2px;
      cursor: grab;
      touch-action: none;
    }
    .wme-frame:active { cursor: grabbing; }
    .wme-frame:focus-visible { outline-style: solid; }
    .wme-bar {
      position: absolute;
      top: 0.5rem;
      left: 0.5rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.4rem;
      max-width: calc(100% - 1rem);
      padding: 0.35rem;
      border-radius: 1rem;
      background: rgba(30, 30, 30, 0.88);
      color: #fff;
      font: 12px/1 ui-monospace, "Roboto Mono", monospace;
      cursor: default;
    }
    .wme-bar button, .wme-controls button {
      border: 0;
      border-radius: 999px;
      font: inherit;
      cursor: pointer;
    }
    .wme-bar button { display: inline-flex; align-items: center; justify-content: center; gap: 0.25rem; padding: 0.4rem 0.7rem; background: #fff; color: #1e1e1e; }
    .wme-bar button:hover, .wme-bar button[aria-pressed="true"] { background: ${ACCENT}; }
    .wme-bar label { display: flex; align-items: center; gap: 0.35rem; padding-inline: 0.2rem; }
    .wme-bar [hidden] { display: none !important; }
    .wme-bar input[type="range"] { width: 5.5rem; accent-color: ${ACCENT}; }
    .wme-bar input[type="range"]:disabled { opacity: 0.4; }
    .wme-trim { display: flex; flex-wrap: wrap; flex-basis: 100%; gap: 0.4rem 0.8rem; padding: 0.15rem 0.2rem; }
    .wme-trim[hidden] { display: none; }
    .wme-trim output { min-width: 3.4em; font-variant-numeric: tabular-nums; }
    .wme-controls {
      position: fixed;
      left: 1rem;
      bottom: 1rem;
      z-index: 2147483002;
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      font: 700 13px/1 ui-monospace, "Roboto Mono", monospace;
    }
    .wme-controls button {
      padding: 0.7rem 1.1rem;
      border: 1px solid #fff;
      background: #1e1e1e;
      color: #fff;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
    }
    .wme-controls button[aria-pressed="true"] { background: ${ACCENT}; color: #1e1e1e; }
    .wme-font {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.35rem 0.4rem 0.35rem 1.1rem;
      border: 1px solid #fff;
      border-radius: 999px;
      background: #1e1e1e;
      color: #fff;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
    }
    .wme-font[hidden] { display: none; }
    .wme-font select { max-width: 14rem; padding: 0.35rem 0.5rem; border: 0; border-radius: 999px; font: inherit; }
    .wme-font select:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
    .wme-controls button:focus-visible, .wme-bar button:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
    .wme-block-bar, .wme-item-bar {
      position: fixed;
      z-index: 2147483001;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.4rem;
      padding: 0.35rem;
      border-radius: 1rem;
      background: rgba(30, 30, 30, 0.92);
      color: #fff;
      font: 12px/1 ui-monospace, "Roboto Mono", monospace;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
    }
    .wme-block-bar { outline: 2px solid ${ACCENT}; }
    .wme-block-bar[hidden], .wme-item-bar[hidden], .wme-block-bar button[hidden] { display: none; }
    .wme-block-bar label { display: flex; align-items: center; gap: 0.35rem; padding-inline: 0.2rem; }
    .wme-block-bar select { padding: 0.3rem 0.4rem; border: 0; border-radius: 999px; font: inherit; }
    .wme-block-bar button, .wme-item-bar button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.25rem;
      padding: 0.4rem 0.7rem;
      border: 0;
      border-radius: 999px;
      background: #fff;
      color: #1e1e1e;
      font: inherit;
      cursor: pointer;
    }
    .wme-block-bar button:hover, .wme-item-bar button:hover, .wme-block-bar button[aria-pressed="true"] { background: ${ACCENT}; }
    .wme-block-bar :focus-visible, .wme-item-bar button:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
    .wme-style-box {
      position: fixed;
      z-index: 2147482999;
      pointer-events: none;
      outline: 2px dashed ${ACCENT};
      outline-offset: 1px;
    }
    .wme-style-box[data-role="selected"] { outline-style: solid; box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.08); }
    .wme-style-box[hidden] { display: none; }
    .wme-styling, .wme-styling :not(.wme-ui, .wme-ui *) { cursor: crosshair; }
    .wme-styling [contenteditable], .wme-styling [contenteditable] * { cursor: text; }
    .wme-style-panel {
      position: fixed;
      right: 1rem;
      bottom: 1rem;
      z-index: 2147483002;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 0.6rem;
      box-sizing: border-box;
      width: min(21rem, calc(100vw - 2rem));
      max-height: calc(100vh - 6rem);
      overflow-y: auto;
      padding: 0.8rem;
      border: 1px solid #fff;
      border-radius: 1rem;
      background: rgba(30, 30, 30, 0.95);
      color: #fff;
      font: 12px/1.2 ui-monospace, "Roboto Mono", monospace;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
      cursor: default;
    }
    .wme-style-panel[hidden] { display: none; }
    .wme-style-panel * { cursor: auto; }
    .wme-style-head { display: flex; align-items: center; gap: 0.4rem; }
    .wme-style-head strong { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .wme-style-panel button, .wme-style-panel select {
      padding: 0.4rem 0.7rem;
      border: 0;
      border-radius: 999px;
      background: #fff;
      color: #1e1e1e;
      font: inherit;
      cursor: pointer;
    }
    .wme-style-panel button:hover, .wme-style-panel button[aria-pressed="true"] { background: ${ACCENT}; }
    .wme-style-panel button:disabled { opacity: 0.4; cursor: default; }
    .wme-style-panel label { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
    .wme-style-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; }
    .wme-style-row > span { width: 3.5rem; }
    .wme-style-panel .wme-swatch {
      width: 1.6rem;
      height: 1.6rem;
      padding: 0;
      border: 2px solid #fff;
      border-radius: 50%;
    }
    .wme-style-panel .wme-swatch[aria-pressed="true"] { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
    .wme-style-panel input[type="number"] { width: 3.8rem; padding: 0.4rem 0.5rem; border: 0; border-radius: 999px; font: inherit; }
    .wme-style-panel input[type="color"] { width: 1.9rem; height: 1.9rem; padding: 0; border: 0; background: none; cursor: pointer; }
    .wme-style-panel :focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
    @media (max-width: 40rem) {
      .wme-style-panel { top: 0.5rem; right: 0.5rem; bottom: auto; max-height: 45vh; }
    }

    :where([data-wme-layout]) {
      --wme-gap: 1rem;
      --wme-radius: 0;
      --wme-aspect: 4 / 3;
      --wme-scrim: linear-gradient(to top, rgba(0, 0, 0, 0.75), rgba(0, 0, 0, 0.1) 65%);
      --wme-full-height: 70svh;
      --wme-row: 9rem;
    }
    [data-wme-layout] { list-style: none; }
    [data-wme-layout] > [data-wme-item] { position: relative; min-width: 0; margin: 0; }
    [data-wme-layout] > [data-wme-item][data-wme-removed] { display: none !important; }
    [data-wme-layout] > [data-wme-item] > [data-wme-media] {
      position: relative;
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: var(--wme-aspect);
      overflow: hidden;
      border-radius: var(--wme-radius);
      object-fit: cover;
      order: -1;
    }
    [data-wme-layout] [data-wme-media] > :is(img, video) {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    :is([data-wme-layout="entera"], [data-wme-layout="carrusel"], [data-wme-layout="mosaico"]) > [data-wme-item] {
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      overflow: hidden;
      isolation: isolate;
      border-radius: var(--wme-radius);
    }
    :is([data-wme-layout="entera"], [data-wme-layout="carrusel"]) > [data-wme-item] { min-height: var(--wme-full-height); }
    :is([data-wme-layout="entera"], [data-wme-layout="carrusel"], [data-wme-layout="mosaico"]) > [data-wme-item] > [data-wme-media] {
      position: absolute;
      inset: 0;
      z-index: -1;
      height: 100%;
      aspect-ratio: auto;
      border-radius: 0;
    }
    :is([data-wme-layout="entera"], [data-wme-layout="carrusel"], [data-wme-layout="mosaico"]) > [data-wme-item]::after {
      content: "";
      position: absolute;
      inset: 0;
      z-index: -1;
      background: var(--wme-scrim);
      pointer-events: none;
    }
    :is([data-wme-layout="entera"], [data-wme-layout="carrusel"], [data-wme-layout="mosaico"]) > [data-wme-item] > [data-wme-text] {
      position: relative;
      padding: clamp(1rem, 4vw, 3rem);
      background: none;
    }
    [data-wme-layout="carrusel"] > [data-wme-item] > [data-wme-text] { padding-bottom: calc(clamp(1rem, 4vw, 3rem) + 2rem); }
    :where([data-wme-layout="entera"], [data-wme-layout="carrusel"], [data-wme-layout="mosaico"]) > :where([data-wme-item]) {
      color: #fff;
    }

    [data-wme-layout="entera"] { display: grid; gap: var(--wme-gap); }

    [data-wme-layout="carrusel"], [data-wme-layout="tira"] {
      display: grid;
      grid-auto-flow: column;
      grid-template-columns: none;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scroll-snap-type: x mandatory;
      scrollbar-width: none;
    }
    :is([data-wme-layout="carrusel"], [data-wme-layout="tira"])::-webkit-scrollbar { display: none; }
    :is([data-wme-layout="carrusel"], [data-wme-layout="tira"]) > [data-wme-item] { scroll-snap-align: start; }
    [data-wme-layout="carrusel"] { grid-auto-columns: 100%; gap: 0; }

    [data-wme-layout="tira"] { grid-auto-columns: 80%; gap: var(--wme-gap); }
    [data-wme-layout="tira"] > [data-wme-item], [data-wme-layout="grilla"] > [data-wme-item] { display: flex; flex-direction: column; }

    [data-wme-layout="columnas"] { display: grid; gap: calc(var(--wme-gap) * 2); }
    [data-wme-layout="columnas"] > [data-wme-item] { display: grid; gap: var(--wme-gap); align-items: center; }

    [data-wme-layout="grilla"] { display: grid; grid-template-columns: 1fr; gap: var(--wme-gap); }

    [data-wme-layout="mosaico"] {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      grid-auto-rows: var(--wme-row);
      grid-auto-flow: dense;
      gap: var(--wme-gap);
    }
    [data-wme-layout="mosaico"] > [data-wme-item] > [data-wme-text] { padding: 0.75rem; }
    [data-wme-layout="mosaico"] > [data-wme-span="big"] { grid-column: span 2; grid-row: span 2; }
    [data-wme-layout="mosaico"] > [data-wme-span="wide"] { grid-column: span 2; }

    [data-wme-layout="lista"] { display: grid; gap: var(--wme-gap); }
    [data-wme-layout="lista"] > [data-wme-item] {
      display: grid;
      grid-template-columns: 6rem minmax(0, 1fr);
      gap: var(--wme-gap);
      align-items: start;
    }
    [data-wme-layout="lista"] > [data-wme-item] > [data-wme-media] { aspect-ratio: 1; }

    .wme-dots {
      position: relative;
      z-index: 2;
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 0.25rem;
      height: 3rem;
      margin-top: -3rem;
      pointer-events: none;
    }
    .wme-dots button {
      display: grid;
      place-items: center;
      width: 1.5rem;
      height: 1.5rem;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
      pointer-events: auto;
    }
    .wme-dots button::before {
      content: "";
      width: 0.6rem;
      height: 0.6rem;
      border: 1px solid #fff;
      border-radius: 50%;
      box-shadow: 0 0 4px rgba(0, 0, 0, 0.5);
    }
    .wme-dots button[aria-current="true"]::before { background: #fff; }
    .wme-arrows { display: none; justify-content: flex-end; gap: 0.5rem; margin-top: 1rem; }
    .wme-arrows button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.75rem;
      height: 2.75rem;
      border: 1px solid currentColor;
      border-radius: 50%;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .wme-dots button:focus-visible, .wme-arrows button:focus-visible, [data-wme-layout]:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
    .wme-dots[hidden], .wme-arrows[hidden] { display: none !important; }

    @media (min-width: 48rem) {
      :where([data-wme-layout]) { --wme-row: 12rem; }
      [data-wme-layout="tira"] { grid-auto-columns: calc((100% - 2 * var(--wme-gap)) / 3); }
      .wme-arrows { display: flex; }
      [data-wme-layout="columnas"] > [data-wme-item] { grid-template-columns: 1fr 1fr; gap: calc(var(--wme-gap) * 2); }
      [data-wme-layout="columnas"][data-wme-inverted] > [data-wme-item] > [data-wme-media] { order: 1; }
      [data-wme-layout="grilla"] { grid-template-columns: repeat(2, 1fr); }
      [data-wme-layout="mosaico"] { grid-template-columns: repeat(4, 1fr); }
      [data-wme-layout="lista"] > [data-wme-item] { grid-template-columns: 10rem minmax(0, 1fr); }
    }
    @media (min-width: 64rem) {
      [data-wme-layout="grilla"] { grid-template-columns: repeat(3, 1fr); }
    }
  `;

  const escapeHtml = (value) => String(value).replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
  const fontOptionsHtml = () =>
    ['<option value="">Original</option>', ...FONT_CHOICES.map((family) => `<option value="${escapeHtml(family)}">${escapeHtml(family)}</option>`)].join("");

  const controls = document.createElement("div");
  controls.className = "wme-controls wme-ui";
  controls.innerHTML = `
    <button type="button" aria-pressed="false">Editar</button>
    <button type="button" hidden>Restablecer todo</button>
    <button type="button" aria-pressed="false" hidden title="Tocá un texto o un bloque para cambiar su texto, su fuente y sus colores">Texto y color</button>
    ${Object.entries(FONT_ROLES)
      .map(([role, label]) => `<label class="wme-font" data-role="${role}" hidden>${label} <select>${fontOptionsHtml()}</select></label>`)
      .join("")}`;
  const [toggle, resetButton, styleToggle] = controls.querySelectorAll("button");
  const fontPickers = [...controls.querySelectorAll(".wme-font")];
  const fontStyle = document.createElement("style");
  const loadedFamilies = new Set();
  let pageFont = {};

  const plainQuery = (family) => family.trim().replace(/\s+/g, "+");
  const fontStack = (family) => `"${family}", ${FONT_FALLBACKS[family] ?? DEFAULT_FONT_FALLBACK}`;

  function loadFamily(family, attempt = 0) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `${GOOGLE_FONTS_URL}?family=${plainQuery(family)}${FONT_QUERY_SUFFIXES[attempt]}&display=swap`;
    link.addEventListener(
      "error",
      () => {
        link.remove();
        if (attempt + 1 < FONT_QUERY_SUFFIXES.length) loadFamily(family, attempt + 1);
      },
      { once: true },
    );
    document.head.append(link);
  }

  function loadFamilies(families) {
    for (const family of families) {
      if (!family || loadedFamilies.has(family)) continue;
      loadedFamilies.add(family);
      loadFamily(family);
    }
  }

  const firstFamily = (el) => getComputedStyle(el).fontFamily.split(",")[0].trim();

  function markDisplayElements() {
    document.querySelectorAll(`[${DISPLAY_ROLE_ATTRIBUTE}]`).forEach((el) => el.removeAttribute(DISPLAY_ROLE_ATTRIBUTE));
    const heading = document.querySelector(HEADING_SELECTOR);
    const displayFamily = heading && firstFamily(heading);
    const pageTargets = [...document.body.querySelectorAll("*")].filter((el) => !el.closest(".wme-ui"));
    const displayTargets =
      displayFamily && displayFamily !== firstFamily(document.body)
        ? pageTargets.filter((el) => firstFamily(el) === displayFamily)
        : pageTargets.filter((el) => el.matches(HEADING_SELECTOR));
    displayTargets.forEach((el) => el.setAttribute(DISPLAY_ROLE_ATTRIBUTE, ""));
  }

  function normalizeFont(value) {
    if (typeof value === "string") return { ...LEGACY_FONTS[value] };
    return value && typeof value === "object" ? { headings: value.headings || undefined, text: value.text || undefined } : {};
  }

  function applyFont(value) {
    pageFont = normalizeFont(value);
    const { headings, text } = pageFont;
    fontPickers.forEach((picker) => (picker.querySelector("select").value = pageFont[picker.dataset.role] ?? ""));
    fontStyle.textContent = "";
    if (headings || text) {
      markDisplayElements();
      const rules = [];
      if (text) rules.push(`body, body :not(:where(.wme-ui, .wme-ui *, [${DISPLAY_ROLE_ATTRIBUTE}])) { font-family: ${fontStack(text)} !important; }`);
      if (headings) rules.push(`body [${DISPLAY_ROLE_ATTRIBUTE}]:not(:where(.wme-ui *)) { font-family: ${fontStack(headings)} !important; }`);
      fontStyle.textContent = rules.join("\n");
      loadFamilies([headings, text]);
    }
    queueLayout();
  }

  function savedFont() {
    try {
      const raw = localStorage.getItem(FONT_STORAGE_KEY);
      if (!raw) return null;
      return LEGACY_FONTS[raw] ? raw : JSON.parse(raw);
    } catch {
      return null;
    }
  }

  fontPickers.forEach((picker) =>
    picker.querySelector("select").addEventListener("change", (event) => {
      applyFont({ ...pageFont, [picker.dataset.role]: event.target.value });
      try {
        if (pageFont.headings || pageFont.text) localStorage.setItem(FONT_STORAGE_KEY, JSON.stringify(pageFont));
        else localStorage.removeItem(FONT_STORAGE_KEY);
      } catch {}
      refreshToggle();
    }),
  );

  const styleSettings = Object.fromEntries(Object.entries(readJson(STYLE_STORAGE_KEY)).filter(([key]) => key.includes(PATH_SEPARATOR)));
  const styledElements = new Set();
  let stylePreset = {};
  let styling = false;
  let selected = null;
  let hovered = null;
  let textTarget = null;
  let textEditableOriginal = null;
  const inlineOriginals = new WeakMap();
  const inlineApplied = new WeakMap();
  const htmlOriginals = new WeakMap();
  const htmlApplied = new WeakMap();
  const bordered = new WeakSet();

  const currentStyle = (key) => ({ ...stylePreset[key], ...styleSettings[key] });
  const isEditorUi = (el) => Boolean(el.closest(".wme-ui"));

  function styleKeyFor(el) {
    if (el.dataset.editId) return `[data-edit-id="${CSS.escape(el.dataset.editId)}"]`;
    const steps = [];
    for (let node = el; node !== document.body && node.parentElement; node = node.parentElement) {
      const sameTag = [...node.parentElement.children].filter((sibling) => sibling.localName === node.localName);
      steps.unshift(`${node.localName}:nth-of-type(${sameTag.indexOf(node) + 1})`);
    }
    return ["body", ...steps].join(" > ");
  }

  function findStyled(key) {
    try {
      return document.querySelector(key);
    } catch {
      return null;
    }
  }

  function setInline(el, property, value) {
    const applied = inlineApplied.get(el) ?? {};
    if (value) {
      const previous = applied[property];
      if (previous && previous.value === value && el.style.getPropertyValue(property) === previous.serialized) return;
      const originals = inlineOriginals.get(el) ?? {};
      if (!(property in originals)) originals[property] = [el.style.getPropertyValue(property), el.style.getPropertyPriority(property)];
      inlineOriginals.set(el, originals);
      el.style.setProperty(property, value, "important");
      applied[property] = { value, serialized: el.style.getPropertyValue(property) };
    } else {
      if (!applied[property]) return;
      delete applied[property];
      const [original, priority] = inlineOriginals.get(el)[property];
      if (original) el.style.setProperty(property, original, priority);
      else el.style.removeProperty(property);
    }
    inlineApplied.set(el, applied);
  }

  function safeHtml(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    template.content.querySelectorAll(UNSAFE_ELEMENTS).forEach((node) => node.remove());
    for (const node of template.content.querySelectorAll("*")) {
      for (const { name, value } of [...node.attributes]) {
        if (name.startsWith("on") || UNSAFE_URL.test(value)) node.removeAttribute(name);
      }
    }
    return template.innerHTML;
  }

  function applyHtml(el, html) {
    if (html === undefined) {
      if (!htmlOriginals.has(el)) return;
      el.innerHTML = htmlOriginals.get(el);
      htmlOriginals.delete(el);
      htmlApplied.delete(el);
      return;
    }
    if (el === textTarget) return;
    const clean = safeHtml(html);
    const applied = htmlApplied.get(el);
    if (el.innerHTML === clean || (applied?.html === clean && el.innerHTML === applied.serialized)) return;
    if (!htmlOriginals.has(el)) htmlOriginals.set(el, el.innerHTML);
    el.innerHTML = clean;
    htmlApplied.set(el, { html: clean, serialized: el.innerHTML });
  }

  function applyStyle(el, style) {
    applyHtml(el, style.html);
    setInline(el, "font-family", style.font ? fontStack(style.font) : null);
    setInline(el, "font-weight", style.weight);
    setInline(el, "font-style", style.italic);
    setInline(el, "font-size", style.size);
    loadFamilies([style.font]);
    for (const [name, { property }] of Object.entries(STYLE_PROPERTIES)) setInline(el, property, style[name]);
    const addBorder = Boolean(style.border) && (bordered.has(el) || getComputedStyle(el).borderTopStyle === "none");
    if (addBorder) bordered.add(el);
    else bordered.delete(el);
    for (const [property, value] of Object.entries(ADDED_BORDER)) setInline(el, property, addBorder ? value : null);
  }

  const scopedKey = (selector) => `${location.pathname}${PATH_SEPARATOR}${selector}`;

  function selectorOnThisPage(key) {
    const separator = key.indexOf(PATH_SEPARATOR);
    if (separator === -1) return key;
    return key.slice(0, separator) === location.pathname ? key.slice(separator + PATH_SEPARATOR.length) : null;
  }

  function applyStyles() {
    const styledNow = new Set();
    for (const key of new Set([...Object.keys(stylePreset), ...Object.keys(styleSettings)])) {
      const selector = selectorOnThisPage(key);
      const el = selector && findStyled(selector);
      if (!el || isEditorUi(el)) continue;
      applyStyle(el, currentStyle(key));
      styledNow.add(el);
    }
    for (const el of styledElements) if (!styledNow.has(el) && el.isConnected) applyStyle(el, {});
    styledElements.clear();
    styledNow.forEach((el) => styledElements.add(el));
  }

  const hoverBox = document.createElement("div");
  hoverBox.className = "wme-style-box wme-ui";
  hoverBox.hidden = true;
  const selectedBox = document.createElement("div");
  selectedBox.className = "wme-style-box wme-ui";
  selectedBox.dataset.role = "selected";
  selectedBox.hidden = true;
  const stylePanel = document.createElement("div");
  stylePanel.className = "wme-style-panel wme-ui";
  stylePanel.hidden = true;
  stylePanel.setAttribute("role", "dialog");
  stylePanel.setAttribute("aria-label", "Texto y color del elemento elegido");
  stylePanel.innerHTML = `
    <div class="wme-style-head">
      <strong data-part="target"></strong>
      <button type="button" data-part="parent" title="Elegir el bloque que lo contiene">Contenedor</button>
      <button type="button" data-part="close">Cerrar</button>
    </div>
    <button type="button" data-part="text" aria-pressed="false">Editar texto</button>
    <label>Fuente <select data-part="font">${fontOptionsHtml()}</select></label>
    <div class="wme-style-row">
      <span>Peso</span>
      <select data-part="weight">
        <option value="">Original</option>
        ${Object.entries(FONT_WEIGHTS).map(([weight, label]) => `<option value="${weight}">${label}</option>`).join("")}
      </select>
      <button type="button" data-part="italic" aria-pressed="false">Cursiva</button>
    </div>
    <div class="wme-style-row">
      <span>Tamaño</span>
      <button type="button" data-part="smaller" aria-label="Achicar">−</button>
      <input type="number" data-part="size" min="${MIN_FONT_SIZE}" max="${MAX_FONT_SIZE}" step="1" aria-label="Tamaño en píxeles" />
      <button type="button" data-part="bigger" aria-label="Agrandar">+</button>
      <button type="button" data-part="size-clear">Original</button>
    </div>
    ${Object.entries(STYLE_PROPERTIES)
      .map(
        ([name, { label }]) => `
      <div class="wme-style-row" data-property="${name}">
        <span>${label}</span>
        ${PALETTE.map(
          (color) =>
            `<button type="button" class="wme-swatch" data-color="${escapeHtml(color)}" style="background: ${escapeHtml(color)}" aria-label="${label}: ${escapeHtml(color)}" aria-pressed="false"></button>`,
        ).join("")}
        <input type="color" aria-label="${label}: otro color" />
        <button type="button" data-clear>Original</button>
      </div>`,
      )
      .join("")}
    <button type="button" data-part="reset">Restablecer este elemento</button>`;
  const panelPart = (part) => stylePanel.querySelector(`[data-part="${part}"]`);
  const styleRows = [...stylePanel.querySelectorAll(".wme-style-row[data-property]")];

  function describe(el) {
    const classes = [...el.classList].filter((name) => !name.startsWith("wme-")).slice(0, 2).map((name) => `.${name}`).join("");
    const text = el.textContent.trim().replace(/\s+/g, " ");
    const preview = text ? ` "${text.slice(0, MAX_STYLE_LABEL)}${text.length > MAX_STYLE_LABEL ? "…" : ""}"` : "";
    return `${el.localName}${classes}${preview}`;
  }

  function toHex(color, fallback) {
    const channels = color.match(/[\d.]+/g)?.map(Number);
    if (!color.startsWith("rgb") || !channels || channels.length < 3 || channels[3] === 0) return fallback;
    return `#${channels.slice(0, 3).map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
  }

  function refreshStylePanel() {
    if (!selected) return;
    const { el, key } = selected;
    const style = currentStyle(key);
    const computed = getComputedStyle(el);
    panelPart("target").textContent = describe(el);
    panelPart("parent").disabled = el === document.body;
    panelPart("text").disabled = !el.textContent.trim();
    panelPart("text").setAttribute("aria-pressed", String(textTarget === el));
    panelPart("font").value = style.font ?? "";
    panelPart("weight").value = style.weight ?? "";
    panelPart("italic").setAttribute("aria-pressed", String(computed.fontStyle === "italic"));
    panelPart("size").value = String(Math.round(parseFloat(computed.fontSize)));
    panelPart("size-clear").disabled = !style.size;
    for (const row of styleRows) {
      const name = row.dataset.property;
      const { property, fallback } = STYLE_PROPERTIES[name];
      const value = style[name];
      row.querySelector('input[type="color"]').value = toHex(computed.getPropertyValue(property), fallback);
      row.querySelectorAll(".wme-swatch").forEach((swatch) =>
        swatch.setAttribute("aria-pressed", String(swatch.dataset.color.toLowerCase() === value?.toLowerCase())),
      );
      row.querySelector("[data-clear]").disabled = !value;
    }
    panelPart("reset").disabled = !styleSettings[key];
  }

  function placeBox(box, el) {
    const visible = styling && Boolean(el?.isConnected) && el.getClientRects().length > 0;
    box.hidden = !visible;
    if (!visible) return;
    const rect = el.getBoundingClientRect();
    box.style.left = `${rect.left}px`;
    box.style.top = `${rect.top}px`;
    box.style.width = `${rect.width}px`;
    box.style.height = `${rect.height}px`;
  }

  function positionStyleBoxes() {
    placeBox(hoverBox, hovered === selected?.el ? null : hovered);
    placeBox(selectedBox, selected?.el);
  }

  function startTextEditing(el) {
    textTarget = el;
    textEditableOriginal = el.getAttribute("contenteditable");
    el.setAttribute("contenteditable", "plaintext-only");
    if (el.contentEditable !== "plaintext-only") el.setAttribute("contenteditable", "true");
    el.focus();
  }

  function stopTextEditing() {
    if (!textTarget) return;
    if (textEditableOriginal === null) textTarget.removeAttribute("contenteditable");
    else textTarget.setAttribute("contenteditable", textEditableOriginal);
    textTarget = null;
  }

  function select(el) {
    stopTextEditing();
    selected = el ? { el, key: scopedKey(styleKeyFor(el)) } : null;
    stylePanel.hidden = !selected;
    refreshStylePanel();
    positionStyleBoxes();
  }

  function setStyling(value) {
    styling = value;
    styleToggle.setAttribute("aria-pressed", String(styling));
    document.documentElement.classList.toggle("wme-styling", styling);
    if (!styling) hovered = null;
    select(null);
  }

  function updateStyle(patch) {
    if (!selected) return;
    const { el, key } = selected;
    const next = { ...styleSettings[key], ...patch };
    for (const [name, value] of Object.entries(next)) if (value === null || value === undefined) delete next[name];
    if (Object.keys(next).length) styleSettings[key] = next;
    else delete styleSettings[key];
    writeJson(STYLE_STORAGE_KEY, styleSettings);
    refreshToggle();
    applyStyle(el, currentStyle(key));
    styledElements.add(el);
    refreshStylePanel();
    queueLayout();
  }

  function pickable(target) {
    if (!(target instanceof Element) || target.closest(EXCLUDE)) return null;
    return target === document.documentElement ? document.body : target;
  }

  styleToggle.addEventListener("click", () => setStyling(!styling));
  panelPart("close").addEventListener("click", () => select(null));
  panelPart("parent").addEventListener("click", () => {
    if (selected && selected.el !== document.body) select(selected.el.parentElement);
  });
  panelPart("text").addEventListener("click", () => {
    if (!selected) return;
    const wasEditing = textTarget === selected.el;
    stopTextEditing();
    if (!wasEditing) startTextEditing(selected.el);
    refreshStylePanel();
  });
  panelPart("font").addEventListener("change", (event) => updateStyle({ font: event.target.value || null }));
  panelPart("weight").addEventListener("change", (event) => updateStyle({ weight: event.target.value || null }));
  panelPart("italic").addEventListener("click", () =>
    updateStyle({ italic: getComputedStyle(selected.el).fontStyle === "italic" ? "normal" : "italic" }),
  );
  const setFontSize = (pixels) => updateStyle({ size: `${clamp(Math.round(pixels), MIN_FONT_SIZE, MAX_FONT_SIZE)}px` });
  const currentFontSize = () => parseFloat(getComputedStyle(selected.el).fontSize);
  panelPart("smaller").addEventListener("click", () => setFontSize(currentFontSize() - FONT_SIZE_STEP));
  panelPart("bigger").addEventListener("click", () => setFontSize(currentFontSize() + FONT_SIZE_STEP));
  panelPart("size").addEventListener("change", (event) => {
    const pixels = Number(event.target.value);
    if (Number.isFinite(pixels) && pixels > 0) setFontSize(pixels);
    else refreshStylePanel();
  });
  panelPart("size-clear").addEventListener("click", () => updateStyle({ size: null }));
  for (const row of styleRows) {
    const name = row.dataset.property;
    row.querySelectorAll(".wme-swatch").forEach((swatch) => swatch.addEventListener("click", () => updateStyle({ [name]: swatch.dataset.color })));
    row.querySelector('input[type="color"]').addEventListener("input", (event) => updateStyle({ [name]: event.target.value }));
    row.querySelector("[data-clear]").addEventListener("click", () => updateStyle({ [name]: null }));
  }
  panelPart("reset").addEventListener("click", () => {
    if (!selected) return;
    stopTextEditing();
    delete styleSettings[selected.key];
    writeJson(STYLE_STORAGE_KEY, styleSettings);
    refreshToggle();
    applyStyle(selected.el, currentStyle(selected.key));
    refreshStylePanel();
    queueLayout();
  });

  addEventListener(
    "pointerover",
    (event) => {
      if (!styling || (event.target instanceof Element && isEditorUi(event.target))) return;
      hovered = pickable(event.target);
      positionStyleBoxes();
    },
    true,
  );
  addEventListener(
    "click",
    (event) => {
      if (!styling || !(event.target instanceof Element) || isEditorUi(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      if (textTarget?.contains(event.target)) return;
      const el = pickable(event.target);
      if (el) select(el);
    },
    true,
  );
  addEventListener("input", (event) => {
    if (textTarget && event.target === textTarget) updateStyle({ html: textTarget.innerHTML });
  });

  function onEscape() {
    if (textTarget) {
      stopTextEditing();
      refreshStylePanel();
    } else if (selected) select(null);
    else if (editing) setEditing(false);
  }

  function savedChangeCount() {
    const pagePrefix = `${location.pathname}${PATH_SEPARATOR}`;
    return (
      records.filter((record) => settings[record.key] || blobUrls.has(record.key)).length +
      blocks.filter((block) => layoutSettings[block.id]).length +
      (savedFont() ? 1 : 0) +
      Object.keys(styleSettings).filter((key) => key.startsWith(pagePrefix)).length
    );
  }

  function refreshToggle() {
    const count = editing ? 0 : savedChangeCount();
    toggle.textContent = editing ? "Listo" : count ? `Editar · ${count} ${count === 1 ? "cambio" : "cambios"}` : "Editar";
    toggle.title = count ? "Hay cambios guardados en este navegador que se aplican sobre la página. Restablecer todo los borra." : "";
  }

  toggle.addEventListener("click", () => setEditing(!editing));
  resetButton.addEventListener("click", resetEverything);

  async function start() {
    document.head.append(style, fontStyle);
    document.body.append(controls, hoverBox, selectedBox, stylePanel);
    const config = await loadConfig();
    preset = config.items ?? {};
    layoutPreset = config.layouts ?? {};
    stylePreset = config.styles ?? {};
    applyFont(savedFont() ?? config.font ?? null);
    scan();
    new MutationObserver((mutations) => {
      const relevant = mutations.some((mutation) => !(mutation.target instanceof Element && mutation.target.closest(".wme-ui")));
      if (relevant) queueScan();
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcset", "style", "hidden"] });
    addEventListener("scroll", queueLayout, { capture: true, passive: true });
    addEventListener("resize", () => {
      records.forEach(apply);
      queueLayout();
    });
    addEventListener(
      "load",
      (event) => {
        const record = records.find((item) => item.el === event.target);
        if (record) apply(record);
      },
      true,
    );
    addEventListener("keydown", (event) => {
      if (event.key === "Escape") onEscape();
    });
  }

  window.WebMockEditor = { version: LIBRARY_VERSION, open: () => setEditing(true), close: () => setEditing(false), rescan: scan };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
