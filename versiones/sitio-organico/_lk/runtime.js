(() => {
  const ROOT = new URL("../", document.currentScript.src).href;
  const PAGE_FILE = "index.html";
  const RSC_PAYLOAD_FILE = /index\.txt$/;
  const RSC_QUERY = "_rsc";
  const DRIVE_PREFIX = /^\/[A-Za-z]:(?=\/)/;
  const FILE_EXTENSION = /\.[a-z0-9]+$/i;
  const URL_IN_STYLE = /url\((["']?)\/(?!\/)/g;
  const SOURCE_ATTRIBUTES = ["src", "href", "poster"];
  const SRCSET_ATTRIBUTES = ["srcset"];
  const STYLE_ATTRIBUTE = "style";
  const WATCHED_ATTRIBUTES = [...SOURCE_ATTRIBUTES, ...SRCSET_ATTRIBUTES, STYLE_ATTRIBUTE];
  const PARSE_BASE = "http://likken.local";
  const PRIMARY_BUTTON = 0;

  const SITE_RELATIVE = /^(media|vendor)\//;
  const isRootRelative = (value) =>
    typeof value === "string" && ((value.startsWith("/") && !value.startsWith("//")) || SITE_RELATIVE.test(value));

  function fromSitePath(path) {
    const url = new URL(path, PARSE_BASE);
    url.searchParams.delete(RSC_QUERY);
    let file = url.pathname.replace(/^\/+/, "").replace(RSC_PAYLOAD_FILE, PAGE_FILE);
    if (!FILE_EXTENSION.test(file)) file = file ? `${file.endsWith("/") ? file : `${file}/`}${PAGE_FILE}` : PAGE_FILE;
    return ROOT + file + url.search + url.hash;
  }

  const isLocal = (url) => url.protocol === location.protocol && url.host === location.host;

  function resolve(href) {
    if (isRootRelative(href)) return fromSitePath(href.startsWith("/") ? href : `/${href}`);
    let url;
    try {
      url = new URL(href, location.href);
    } catch {
      return href;
    }
    if (!isLocal(url)) return url.href;
    if (url.href.startsWith(ROOT)) return fromSitePath(`/${url.href.slice(ROOT.length)}`);
    return fromSitePath(url.pathname.replace(DRIVE_PREFIX, "") + url.search + url.hash);
  }

  const resolveSrcset = (value) =>
    value
      .split(",")
      .map((entry) => entry.trim().replace(/^\S+/, (candidate) => (isRootRelative(candidate) ? resolve(candidate) : candidate)))
      .join(", ");

  function fixElement(el) {
    if (el.nodeType !== Node.ELEMENT_NODE) return;
    for (const name of SOURCE_ATTRIBUTES) {
      const value = el.getAttribute(name);
      if (isRootRelative(value)) el.setAttribute(name, resolve(value));
    }
    for (const name of SRCSET_ATTRIBUTES) {
      const value = el.getAttribute(name);
      if (value && /(^|,\s*)\/(?!\/)/.test(value)) el.setAttribute(name, resolveSrcset(value));
    }
    const style = el.getAttribute(STYLE_ATTRIBUTE);
    if (style && URL_IN_STYLE.test(style)) el.setAttribute(STYLE_ATTRIBUTE, style.replace(URL_IN_STYLE, (_, quote) => `url(${quote}${ROOT}`));
    URL_IN_STYLE.lastIndex = 0;
  }

  function fixTree(node) {
    fixElement(node);
    if (node.querySelectorAll) node.querySelectorAll("*").forEach(fixElement);
  }

  const fixValue = (name, value) => {
    if (SRCSET_ATTRIBUTES.includes(name.toLowerCase())) return typeof value === "string" ? resolveSrcset(value) : value;
    return SOURCE_ATTRIBUTES.includes(name.toLowerCase()) && isRootRelative(value) ? resolve(value) : value;
  };

  const nativeSetAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function setAttribute(name, value) {
    return nativeSetAttribute.call(this, name, fixValue(String(name), value));
  };

  const URL_PROPERTIES = [
    [HTMLScriptElement, "src"],
    [HTMLImageElement, "src"],
    [HTMLSourceElement, "src"],
    [HTMLMediaElement, "src"],
    [HTMLLinkElement, "href"],
  ];
  for (const [type, property] of URL_PROPERTIES) {
    const native = Object.getOwnPropertyDescriptor(type.prototype, property);
    Object.defineProperty(type.prototype, property, {
      ...native,
      set(value) {
        native.set.call(this, fixValue(property, value));
      },
    });
  }

  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "attributes") fixElement(mutation.target);
      else mutation.addedNodes.forEach(fixTree);
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: WATCHED_ATTRIBUTES });

  const isSamePageJump = (target) => {
    const here = new URL(location.href);
    return target.hash && target.href.replace(target.hash, "") === here.href.replace(here.hash, "");
  };

  addEventListener(
    "click",
    (event) => {
      if (event.defaultPrevented || event.button !== PRIMARY_BUTTON || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target.closest?.("a[href]");
      if (!anchor || (anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
      const raw = anchor.getAttribute("href");
      if (raw.startsWith("#")) return;
      const target = new URL(resolve(raw));
      if (!isLocal(target) || isSamePageJump(target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      location.href = target.href;
    },
    true,
  );

  self.__LK_ROOT = ROOT;
  self.__lkUrl = resolve;
})();
