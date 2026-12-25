/* global window, document, location, CSS, URL, Promise, Map, Set */
// Compatibility layer for older WebKit engines (Safari 15.2 / macOS 12.1, WebKit 612).
// It is a classic script so it runs before boot.js and the module bundle, and it is
// guarded feature by feature: engines that support a feature natively pay no cost.
(function () {
  "use strict";

  var global = typeof globalThis !== "undefined" ? globalThis : window;
  var doc = document;

  function define(target, name, value) {
    if (!target || typeof target[name] === "function") return;
    try {
      Object.defineProperty(target, name, { value: value, configurable: true, writable: true, enumerable: false });
    } catch {
      try {
        target[name] = value;
      } catch {
        // ignore
      }
    }
  }

  // ---- ES / Web APIs added after Safari 15.2 --------------------------------------------

  define(Object, "hasOwn", function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  });

  define(Array.prototype, "at", function at(index) {
    var n = Math.trunc(Number(index)) || 0;
    if (n < 0) n += this.length;
    return n < 0 || n >= this.length ? undefined : this[n];
  });

  define(String.prototype, "at", function at(index) {
    var n = Math.trunc(Number(index)) || 0;
    if (n < 0) n += this.length;
    return n < 0 || n >= this.length ? undefined : this.charAt(n);
  });

  function findLastImpl(predicate, thisArg) {
    for (var i = this.length - 1; i >= 0; i--) {
      var value = this[i];
      if (predicate.call(thisArg, value, i, this)) return value;
    }
    return undefined;
  }

  function findLastIndexImpl(predicate, thisArg) {
    for (var i = this.length - 1; i >= 0; i--) {
      if (predicate.call(thisArg, this[i], i, this)) return i;
    }
    return -1;
  }

  define(Array.prototype, "findLast", findLastImpl);
  define(Array.prototype, "findLastIndex", findLastIndexImpl);

  var typedArrayProto = typeof Uint8Array !== "undefined" ? Object.getPrototypeOf(Uint8Array.prototype) : null;
  if (typedArrayProto) {
    define(typedArrayProto, "at", Array.prototype.at);
    define(typedArrayProto, "findLast", findLastImpl);
    define(typedArrayProto, "findLastIndex", findLastIndexImpl);
  }

  define(Array.prototype, "toSorted", function toSorted(compareFn) {
    return Array.prototype.slice.call(this).sort(compareFn);
  });

  define(Array.prototype, "toReversed", function toReversed() {
    return Array.prototype.slice.call(this).reverse();
  });

  define(Array.prototype, "toSpliced", function toSpliced() {
    var copy = Array.prototype.slice.call(this);
    copy.splice.apply(copy, arguments);
    return copy;
  });

  define(Object, "groupBy", function groupBy(items, callback) {
    var result = Object.create(null);
    var list = items && typeof items.length === "number" ? items : Array.from(items);
    for (var i = 0; i < list.length; i++) {
      var key = callback(list[i], i);
      if (!Object.prototype.hasOwnProperty.call(result, key)) result[key] = [];
      result[key].push(list[i]);
    }
    return result;
  });

  define(Map, "groupBy", function groupBy(items, callback) {
    var result = new Map();
    var list = items && typeof items.length === "number" ? items : Array.from(items);
    for (var i = 0; i < list.length; i++) {
      var key = callback(list[i], i);
      var bucket = result.get(key);
      if (!bucket) result.set(key, (bucket = []));
      bucket.push(list[i]);
    }
    return result;
  });

  define(Promise, "withResolvers", function withResolvers() {
    var resolve;
    var reject;
    var promise = new Promise(function (res, rej) {
      resolve = res;
      reject = rej;
    });
    return { promise: promise, resolve: resolve, reject: reject };
  });

  function structuredCloneFallback(value, seen) {
    if (value === null || typeof value !== "object") return value;
    if (seen.has(value)) return seen.get(value);
    var tag = Object.prototype.toString.call(value);
    if (tag === "[object Date]") return new Date(value.getTime());
    if (tag === "[object RegExp]") return new RegExp(value.source, value.flags);
    if (tag === "[object ArrayBuffer]") return value.slice(0);
    if (typeof ArrayBuffer !== "undefined" && ArrayBuffer.isView && ArrayBuffer.isView(value)) {
      if (typeof DataView !== "undefined" && value instanceof DataView) {
        var buffer = structuredCloneFallback(value.buffer, seen);
        return new DataView(buffer, value.byteOffset, value.byteLength);
      }
      var view = new value.constructor(value.length);
      view.set(value);
      return view;
    }
    if (typeof Map !== "undefined" && value instanceof Map) {
      var map = new Map();
      seen.set(value, map);
      value.forEach(function (v, k) {
        map.set(structuredCloneFallback(k, seen), structuredCloneFallback(v, seen));
      });
      return map;
    }
    if (typeof Set !== "undefined" && value instanceof Set) {
      var set = new Set();
      seen.set(value, set);
      value.forEach(function (v) {
        set.add(structuredCloneFallback(v, seen));
      });
      return set;
    }
    if (Array.isArray(value)) {
      var array = [];
      seen.set(value, array);
      for (var i = 0; i < value.length; i++) array.push(structuredCloneFallback(value[i], seen));
      return array;
    }
    if (tag === "[object Error]") {
      var error = new Error(value.message);
      error.name = value.name;
      error.stack = value.stack;
      if (value.cause !== undefined) error.cause = structuredCloneFallback(value.cause, seen);
      return error;
    }
    var clone = {};
    seen.set(value, clone);
    Object.keys(value).forEach(function (key) {
      clone[key] = structuredCloneFallback(value[key], seen);
    });
    return clone;
  }

  define(global, "structuredClone", function structuredClone(value) {
    return structuredCloneFallback(value, new Map());
  });

  if (global.crypto && typeof global.crypto.randomUUID !== "function") {
    define(global.crypto, "randomUUID", function randomUUID() {
      var bytes = new Uint8Array(16);
      if (typeof global.crypto.getRandomValues === "function") {
        global.crypto.getRandomValues(bytes);
      } else {
        for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
      }
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      var hex = "";
      for (var j = 0; j < bytes.length; j++) {
        hex += (bytes[j] + 0x100).toString(16).slice(1);
        if (j === 3 || j === 5 || j === 7 || j === 9) hex += "-";
      }
      return hex;
    });
  }

  if (typeof URL !== "undefined") {
    define(URL, "canParse", function canParse(url, base) {
      try {
        if (base === undefined) new URL(url);
        else new URL(url, base);
        return true;
      } catch {
        return false;
      }
    });
    define(URL, "parse", function parse(url, base) {
      try {
        return base === undefined ? new URL(url) : new URL(url, base);
      } catch {
        return null;
      }
    });
  }

  if (typeof global.requestIdleCallback !== "function") {
    global.requestIdleCallback = function requestIdleCallback(callback, options) {
      var start = Date.now();
      return setTimeout(function () {
        callback({
          didTimeout: false,
          timeRemaining: function () {
            var budget = options && typeof options.timeout === "number" ? options.timeout : 50;
            return Math.max(0, budget - (Date.now() - start));
          },
        });
      }, 1);
    };
    global.cancelIdleCallback = function cancelIdleCallback(id) {
      clearTimeout(id);
    };
  }

  define(global, "reportError", function reportError(error) {
    setTimeout(function () {
      throw error;
    }, 0);
  });

  if (typeof global.queueMicrotask !== "function") {
    global.queueMicrotask = function queueMicrotask(callback) {
      Promise.resolve().then(callback);
    };
  }

  if (typeof Set !== "undefined") {
    define(Set.prototype, "union", function union(other) {
      var out = new Set(this);
      other.forEach(function (v) {
        out.add(v);
      });
      return out;
    });
    define(Set.prototype, "intersection", function intersection(other) {
      var out = new Set();
      this.forEach(function (v) {
        if (other.has(v)) out.add(v);
      });
      return out;
    });
    define(Set.prototype, "difference", function difference(other) {
      var out = new Set();
      this.forEach(function (v) {
        if (!other.has(v)) out.add(v);
      });
      return out;
    });
    define(Set.prototype, "symmetricDifference", function symmetricDifference(other) {
      var out = new Set(this);
      other.forEach(function (v) {
        if (out.has(v)) out.delete(v);
        else out.add(v);
      });
      return out;
    });
    define(Set.prototype, "isSubsetOf", function isSubsetOf(other) {
      var ok = true;
      this.forEach(function (v) {
        if (!other.has(v)) ok = false;
      });
      return ok;
    });
    define(Set.prototype, "isSupersetOf", function isSupersetOf(other) {
      var ok = true;
      other.forEach(function (v) {
        if (!this.has(v)) ok = false;
      }, this);
      return ok;
    });
    define(Set.prototype, "isDisjointFrom", function isDisjointFrom(other) {
      var ok = true;
      this.forEach(function (v) {
        if (other.has(v)) ok = false;
      });
      return ok;
    });
  }

  // ---- Feature detection -----------------------------------------------------------------

  function supportsValue(property, value) {
    try {
      if (global.CSS && typeof global.CSS.supports === "function") return global.CSS.supports(property, value);
    } catch {
      // ignore
    }
    return false;
  }

  function supportsSelector(selector) {
    try {
      var probe = doc.createElement("div");
      probe.matches(selector);
      return true;
    } catch {
      return false;
    }
  }

  var hasColorMix = supportsValue("color", "color-mix(in srgb, red 50%, blue)");
  var hasFocusVisible = supportsSelector(":focus-visible");
  var hasHas = supportsSelector(":has(*)");

  // ---- :focus-visible --------------------------------------------------------------------

  var FOCUS_VISIBLE_CLASS = "openidea-fv";

  function isTextEntry(element) {
    if (!element || !element.tagName) return false;
    var tag = element.tagName.toUpperCase();
    if (tag === "TEXTAREA") return true;
    if (element.isContentEditable) return true;
    if (tag !== "INPUT") return false;
    var type = (element.getAttribute("type") || "text").toLowerCase();
    return (
      type !== "button" &&
      type !== "checkbox" &&
      type !== "color" &&
      type !== "file" &&
      type !== "hidden" &&
      type !== "image" &&
      type !== "radio" &&
      type !== "range" &&
      type !== "reset" &&
      type !== "submit"
    );
  }

  function installFocusVisiblePolyfill() {
    var keyboard = false;
    function pointerDown() {
      keyboard = false;
      var active = doc.activeElement;
      if (active && active.classList && !isTextEntry(active)) active.classList.remove(FOCUS_VISIBLE_CLASS);
    }
    function keyDown(event) {
      var key = event.key;
      if (key === "Shift" || key === "Control" || key === "Alt" || key === "Meta" || key === "CapsLock") return;
      keyboard = true;
    }
    function focusIn(event) {
      var target = event.target;
      if (!target || !target.classList) return;
      if (keyboard || isTextEntry(target)) target.classList.add(FOCUS_VISIBLE_CLASS);
      else target.classList.remove(FOCUS_VISIBLE_CLASS);
    }
    function focusOut(event) {
      var target = event.target;
      if (target && target.classList) target.classList.remove(FOCUS_VISIBLE_CLASS);
    }
    doc.addEventListener("pointerdown", pointerDown, true);
    doc.addEventListener("mousedown", pointerDown, true);
    doc.addEventListener("touchstart", pointerDown, true);
    doc.addEventListener("keydown", keyDown, true);
    doc.addEventListener("focusin", focusIn, true);
    doc.addEventListener("focusout", focusOut, true);
  }

  if (!hasFocusVisible) installFocusVisiblePolyfill();

  // ---- :has() ----------------------------------------------------------------------------

  var hasSelectorIds = Object.create(null);
  var hasSelectorList = [];

  function registerHasSelector(inner) {
    var existing = hasSelectorIds[inner];
    if (existing !== undefined) return existing;
    var id = hasSelectorList.length;
    hasSelectorIds[inner] = id;
    hasSelectorList.push(inner);
    return id;
  }

  function splitTopLevel(text, separator) {
    var parts = [];
    var depth = 0;
    var quote = "";
    var start = 0;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (quote) {
        if (ch === "\\") i++;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        continue;
      }
      if (ch === "(" || ch === "[") depth++;
      else if (ch === ")" || ch === "]") depth--;
      else if (ch === separator && depth === 0) {
        parts.push(text.slice(start, i));
        start = i + 1;
      }
    }
    parts.push(text.slice(start));
    return parts;
  }

  function findMatchingParen(text, openIndex) {
    var depth = 0;
    var quote = "";
    for (var i = openIndex; i < text.length; i++) {
      var ch = text.charAt(i);
      if (quote) {
        if (ch === "\\") i++;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        continue;
      }
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === "(") depth++;
      else if (ch === ")") {
        depth--;
        if (depth === 0) return i;
      }
    }
    return -1;
  }

  function replaceOutsideCommentsAndStrings(text, finder) {
    var out = "";
    var i = 0;
    var n = text.length;
    while (i < n) {
      var ch = text.charAt(i);
      if (ch === "/" && text.charAt(i + 1) === "*") {
        var end = text.indexOf("*/", i + 2);
        end = end === -1 ? n : end + 2;
        out += text.slice(i, end);
        i = end;
        continue;
      }
      if (ch === '"' || ch === "'") {
        var quote = ch;
        var j = i + 1;
        while (j < n) {
          if (text.charAt(j) === "\\") j += 2;
          else if (text.charAt(j) === quote) {
            j++;
            break;
          } else j++;
        }
        out += text.slice(i, j);
        i = j;
        continue;
      }
      var replacement = finder(text, i);
      if (replacement !== null && replacement !== undefined) {
        out += replacement.text;
        i = replacement.next;
        continue;
      }
      out += ch;
      i++;
    }
    return out;
  }

  function replaceFocusVisibleInText(text) {
    if (text.indexOf(":focus-visible") === -1) return text;
    return replaceOutsideCommentsAndStrings(text, function (source, index) {
      if (source.substr(index, 14) !== ":focus-visible") return null;
      return { text: "." + FOCUS_VISIBLE_CLASS, next: index + 14 };
    });
  }

  function replaceHasInText(text) {
    if (text.indexOf(":has(") === -1) return text;
    return replaceOutsideCommentsAndStrings(text, function (source, index) {
      if (source.substr(index, 5) !== ":has(") return null;
      var close = findMatchingParen(source, index + 4);
      if (close === -1) return null;
      var inner = source.slice(index + 5, close).trim();
      var id = registerHasSelector(inner);
      return { text: ".openidea-has-" + id, next: close + 1 };
    });
  }

  var hasMarkedSets = [];
  var hasEvaluateTimer = 0;

  function addAncestors(element, set) {
    var node = element.parentElement;
    while (node) {
      set.add(node);
      node = node.parentElement;
    }
  }

  function firstTopLevelCombinator(selector) {
    var depth = 0;
    var quote = "";
    for (var i = 0; i < selector.length; i++) {
      var ch = selector.charAt(i);
      if (quote) {
        if (ch === "\\") i++;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        continue;
      }
      if (ch === "(" || ch === "[") {
        depth++;
        continue;
      }
      if (ch === ")" || ch === "]") {
        depth--;
        continue;
      }
      if (depth === 0 && (ch === ">" || ch === "+" || ch === "~" || /\s/.test(ch))) return i;
    }
    return -1;
  }

  function marksForHasInner(inner, set) {
    var parts = splitTopLevel(inner, ",");
    for (var p = 0; p < parts.length; p++) {
      var selector = parts[p].trim();
      if (!selector) continue;
      var mode = "descendant";
      var first = selector.charAt(0);
      if (first === ">" || first === "+" || first === "~") {
        mode = first === ">" ? "child" : first === "+" ? "next" : "later";
        selector = selector.slice(1).trim();
      }
      if (!selector) continue;
      var split = firstTopLevelCombinator(selector);
      var left = split === -1 ? selector : selector.slice(0, split).trim();
      var rest = split === -1 ? "" : selector.slice(split).trim();
      if (!left) continue;
      // A sibling chain after the anchor compound is rare; skipping it is safer than a wrong mark.
      if (rest && (rest.charAt(0) === "+" || rest.charAt(0) === "~")) continue;
      var nodes;
      try {
        nodes = doc.querySelectorAll(left);
      } catch {
        continue;
      }
      for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        if (rest) {
          var matched = false;
          try {
            matched = node.querySelector(":scope " + rest) !== null;
          } catch {
            matched = false;
          }
          if (!matched) continue;
        }
        if (mode === "child") {
          if (node.parentElement) set.add(node.parentElement);
        } else if (mode === "next") {
          if (node.previousElementSibling) set.add(node.previousElementSibling);
        } else if (mode === "later") {
          var sibling = node.previousElementSibling;
          while (sibling) {
            set.add(sibling);
            sibling = sibling.previousElementSibling;
          }
        } else {
          addAncestors(node, set);
        }
      }
    }
  }

  function evaluateHasSelectors() {
    if (doc.hidden) return;
    for (var id = 0; id < hasSelectorList.length; id++) {
      var inner = hasSelectorList[id];
      if (!inner) continue;
      var next = new Set();
      marksForHasInner(inner, next);
      var previous = hasMarkedSets[id];
      var className = "openidea-has-" + id;
      if (previous) {
        previous.forEach(function (element) {
          if (!next.has(element)) element.classList.remove(className);
        });
        next.forEach(function (element) {
          if (!previous.has(element)) element.classList.add(className);
        });
      } else {
        next.forEach(function (element) {
          element.classList.add(className);
        });
      }
      hasMarkedSets[id] = next;
    }
  }

  function scheduleHasEvaluation() {
    if (hasEvaluateTimer) return;
    hasEvaluateTimer = setTimeout(function () {
      hasEvaluateTimer = 0;
      try {
        evaluateHasSelectors();
      } catch {
        // ignore
      }
    }, 50);
  }

  function installHasPolyfill() {
    var markerPattern = /\bopenidea-has-\d+\b/g;
    function stripMarkers(value) {
      return (value || "").replace(markerPattern, "");
    }
    var attributeFilter = [
      "class",
      "id",
      "style",
      "hidden",
      "open",
      "checked",
      "disabled",
      "tabindex",
      "aria-invalid",
      "aria-expanded",
      "aria-checked",
      "aria-selected",
      "aria-hidden",
      "data-streaming",
      "data-mermaid-state",
      "data-separator",
      "data-toolbar-label",
      "data-swipe",
    ];
    var seenAttrs = Object.create(null);
    function addAttrsFromSelector(inner) {
      var re = /\[\s*([a-zA-Z0-9_-]+)/g;
      var match;
      while ((match = re.exec(inner))) {
        var name = match[1].toLowerCase();
        if (!seenAttrs[name]) {
          seenAttrs[name] = true;
          attributeFilter.push(name);
        }
      }
    }
    var observer = new MutationObserver(function (records) {
      var relevant = false;
      for (var i = 0; i < records.length; i++) {
        var record = records[i];
        if (record.type === "childList") {
          relevant = true;
        } else if (record.type === "attributes") {
          if (
            record.attributeName === "class" &&
            stripMarkers(record.oldValue) === stripMarkers(record.target.getAttribute("class"))
          ) {
            continue;
          }
          relevant = true;
        }
        if (relevant) break;
      }
      if (relevant) scheduleHasEvaluation();
    });
    doc.addEventListener("change", scheduleHasEvaluation, true);
    doc.addEventListener("input", scheduleHasEvaluation, true);
    doc.addEventListener("focusin", scheduleHasEvaluation, true);
    doc.addEventListener("focusout", scheduleHasEvaluation, true);
    function start() {
      for (var i = 0; i < hasSelectorList.length; i++) addAttrsFromSelector(hasSelectorList[i]);
      observer.observe(doc.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: attributeFilter,
      });
      evaluateHasSelectors();
      scheduleHasEvaluation();
    }
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start, { once: true });
    else start();
  }

  if (!hasHas) installHasPolyfill();

  // ---- color-mix() -----------------------------------------------------------------------

  var colorVarCache = Object.create(null);
  var probeElement = null;

  function clearColorCache() {
    colorVarCache = Object.create(null);
  }

  function rawVar(name) {
    if (Object.prototype.hasOwnProperty.call(colorVarCache, name)) return colorVarCache[name];
    var value = "";
    try {
      value = getComputedStyle(doc.documentElement).getPropertyValue(name).trim();
    } catch {
      value = "";
    }
    colorVarCache[name] = value;
    return value;
  }

  function expandVars(text, depth) {
    if (depth > 12) return null;
    var out = "";
    var cursor = 0;
    while (true) {
      var index = text.indexOf("var(", cursor);
      if (index === -1) {
        out += text.slice(cursor);
        break;
      }
      out += text.slice(cursor, index);
      var close = findMatchingParen(text, index + 3);
      if (close === -1) return null;
      var content = text.slice(index + 4, close);
      var parts = splitTopLevel(content, ",");
      var name = parts[0].trim();
      var fallback = parts.length > 1 ? parts.slice(1).join(",").trim() : null;
      var value = rawVar(name);
      if (!value) {
        if (fallback === null || fallback === "") return null;
        value = fallback;
      }
      var expanded = expandVars(value, depth + 1);
      if (expanded === null) return null;
      out += expanded;
      cursor = close + 1;
    }
    return out;
  }

  function parseHexColor(hex) {
    var h = hex;
    if (!/^[0-9a-f]+$/i.test(h)) return null;
    if (h.length === 3 || h.length === 4) {
      var r = parseInt(h.charAt(0) + h.charAt(0), 16);
      var g = parseInt(h.charAt(1) + h.charAt(1), 16);
      var b = parseInt(h.charAt(2) + h.charAt(2), 16);
      var a = h.length === 4 ? parseInt(h.charAt(3) + h.charAt(3), 16) / 255 : 1;
      return [r, g, b, a];
    }
    if (h.length === 6 || h.length === 8) {
      var rr = parseInt(h.slice(0, 2), 16);
      var gg = parseInt(h.slice(2, 4), 16);
      var bb = parseInt(h.slice(4, 6), 16);
      var aa = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
      return [rr, gg, bb, aa];
    }
    return null;
  }

  function hueToRgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  function parseHslColor(parts) {
    var h = parseFloat(parts[0]);
    var s = parseFloat(parts[1]) / 100;
    var l = parseFloat(parts[2]) / 100;
    var a = parts.length > 3 ? parseFloat(parts[3]) / (parts[3].indexOf("%") !== -1 ? 100 : 1) : 1;
    if (isNaN(h) || isNaN(s) || isNaN(l) || isNaN(a)) return null;
    h = (((h % 360) + 360) % 360) / 360;
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return [
      Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
      Math.round(hueToRgb(p, q, h) * 255),
      Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
      Math.max(0, Math.min(1, a)),
    ];
  }

  function parseRgbParts(inner) {
    var clean = inner.replace(/\//g, " ").replace(/,/g, " ").trim();
    var parts = clean.split(/\s+/);
    if (parts.length < 3) return null;
    function channel(token) {
      if (token.indexOf("%") !== -1) return (parseFloat(token) / 100) * 255;
      return parseFloat(token);
    }
    var r = channel(parts[0]);
    var g = channel(parts[1]);
    var b = channel(parts[2]);
    var a = 1;
    if (parts.length > 3) {
      var alphaToken = parts[3];
      a = alphaToken.indexOf("%") !== -1 ? parseFloat(alphaToken) / 100 : parseFloat(alphaToken);
    }
    if (isNaN(r) || isNaN(g) || isNaN(b) || isNaN(a)) return null;
    return [r, g, b, Math.max(0, Math.min(1, a))];
  }

  function colorViaProbe(value) {
    try {
      if (!probeElement) {
        probeElement = doc.createElement("span");
        probeElement.setAttribute("aria-hidden", "true");
        probeElement.style.cssText =
          "position:absolute;left:-9999px;top:-9999px;visibility:hidden;pointer-events:none;";
        (doc.body || doc.documentElement).appendChild(probeElement);
      }
      probeElement.style.color = "rgb(1, 2, 3)";
      probeElement.style.color = value;
      var computed = getComputedStyle(probeElement).color;
      var match = /^rgba?\(([^)]+)\)$/.exec(computed);
      if (!match) return null;
      var parsed = parseRgbParts(match[1]);
      if (!parsed) return null;
      if (parsed[0] === 1 && parsed[1] === 2 && parsed[2] === 3 && value.toLowerCase().indexOf("rgb(1") !== 0)
        return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function parseCssColor(text) {
    var s = String(text).trim().toLowerCase();
    if (!s) return null;
    if (s === "transparent") return [0, 0, 0, 0];
    if (s === "currentcolor") return null;
    if (s.charAt(0) === "#") return parseHexColor(s.slice(1));
    var rgbMatch = /^rgba?\(([^)]*)\)$/.exec(s);
    if (rgbMatch) return parseRgbParts(rgbMatch[1]);
    var hslMatch = /^hsla?\(([^)]*)\)$/.exec(s);
    if (hslMatch) {
      var hslParts = hslMatch[1].replace(/\//g, " ").replace(/,/g, " ").trim().split(/\s+/);
      if (hslParts.length >= 3) return parseHslColor(hslParts);
    }
    if (/^[a-z]+$/.test(s)) return colorViaProbe(s);
    return null;
  }

  function tokenizeStop(text) {
    var tokens = [];
    var current = "";
    var depth = 0;
    var quote = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (quote) {
        current += ch;
        if (ch === "\\") {
          current += text.charAt(i + 1);
          i++;
        } else if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        current += ch;
        continue;
      }
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
      if (/\s/.test(ch) && depth === 0) {
        if (current) tokens.push(current);
        current = "";
        continue;
      }
      current += ch;
    }
    if (current) tokens.push(current);
    return tokens;
  }

  function parseStop(stopText) {
    var expanded = expandVars(stopText, 0);
    if (expanded === null) return null;
    var tokens = tokenizeStop(expanded);
    if (!tokens.length) return null;
    var pct = null;
    if (tokens.length > 1) {
      var last = tokens[tokens.length - 1];
      var pctMatch = /^([0-9]*\.?[0-9]+)%$/.exec(last);
      if (pctMatch) {
        pct = parseFloat(pctMatch[1]);
        tokens.pop();
      } else if (/^[0-9]*\.?[0-9]+$/.test(last)) {
        pct = parseFloat(last) * 100;
        tokens.pop();
      }
    }
    if (tokens.length !== 1) return null;
    var color = resolveColorExpression(tokens[0]);
    if (!color) return null;
    return { color: color, pct: pct };
  }

  function mixColors(first, second) {
    var c1 = first.color;
    var c2 = second.color;
    var p1 = first.pct;
    var p2 = second.pct;
    if (p1 === null && p2 === null) {
      p1 = 50;
      p2 = 50;
    } else if (p1 === null) {
      p1 = 100 - p2;
    } else if (p2 === null) {
      p2 = 100 - p1;
    }
    if (p1 < 0) p1 = 0;
    if (p2 < 0) p2 = 0;
    var sum = p1 + p2;
    if (sum <= 0) return null;
    var w1 = p1 / sum;
    var w2 = p2 / sum;
    var alphaMultiplier = sum < 100 ? sum / 100 : 1;
    var alpha1 = c1[3] * w1;
    var alpha2 = c2[3] * w2;
    var alpha = alpha1 + alpha2;
    if (alpha <= 0) return [0, 0, 0, 0];
    var r = (c1[0] * alpha1 + c2[0] * alpha2) / alpha;
    var g = (c1[1] * alpha1 + c2[1] * alpha2) / alpha;
    var b = (c1[2] * alpha1 + c2[2] * alpha2) / alpha;
    return [r, g, b, Math.max(0, Math.min(1, alpha * alphaMultiplier))];
  }

  function resolveColorMix(expression) {
    var inner = expression.slice("color-mix(".length, -1);
    var args = splitTopLevel(inner, ",");
    if (args.length < 3) return null;
    var space = args[0].trim().toLowerCase().replace(/\s+/g, " ");
    if (space !== "in srgb") return null;
    var first = parseStop(args[1]);
    var second = parseStop(args[2]);
    if (!first || !second) return null;
    return mixColors(first, second);
  }

  function resolveColorExpression(expression) {
    var expr = String(expression).trim();
    if (!expr) return null;
    if (expr.indexOf("var(") !== -1) {
      var expanded = expandVars(expr, 0);
      if (expanded === null) return null;
      return resolveColorExpression(expanded);
    }
    if (/^color-mix\(/i.test(expr)) {
      var body = expr.slice("color-mix(".length, -1);
      // Resolve nested color-mix() calls before parsing the outer one.
      if (body.toLowerCase().indexOf("color-mix(") !== -1) {
        var nested = replaceColorMixOccurrences(expr);
        if (nested.failed) return null;
        return resolveColorExpression(nested.text);
      }
      return resolveColorMix(expr);
    }
    return parseCssColor(expr);
  }

  function formatColor(color) {
    var r = Math.round(Math.max(0, Math.min(255, color[0])));
    var g = Math.round(Math.max(0, Math.min(255, color[1])));
    var b = Math.round(Math.max(0, Math.min(255, color[2])));
    var a = Math.round(Math.max(0, Math.min(1, color[3])) * 1000) / 1000;
    if (a >= 0.999) return "rgb(" + r + ", " + g + ", " + b + ")";
    return "rgba(" + r + ", " + g + ", " + b + ", " + a + ")";
  }

  function findOutsideStrings(text, needle, from) {
    var quote = "";
    for (var i = from; i < text.length; i++) {
      var ch = text.charAt(i);
      if (quote) {
        if (ch === "\\") i++;
        else if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        continue;
      }
      if (text.substr(i, needle.length) === needle) return i;
    }
    return -1;
  }

  function replaceColorMixOccurrences(text) {
    var out = "";
    var cursor = 0;
    var failed = false;
    while (true) {
      var index = findOutsideStrings(text, "color-mix(", cursor);
      if (index === -1) {
        out += text.slice(cursor);
        break;
      }
      out += text.slice(cursor, index);
      var close = findMatchingParen(text, index + "color-mix".length);
      if (close === -1) {
        out += text.slice(index);
        failed = true;
        break;
      }
      var expression = text.slice(index, close + 1);
      var color = resolveColorExpression(expression);
      if (!color) {
        out += expression;
        failed = true;
      } else {
        out += formatColor(color);
      }
      cursor = close + 1;
    }
    return { text: out, failed: failed };
  }

  function replaceColorMixVars(text) {
    var out = "";
    var cursor = 0;
    var failed = false;
    var changed = false;
    while (true) {
      var index = findOutsideStrings(text, "var(", cursor);
      if (index === -1) {
        out += text.slice(cursor);
        break;
      }
      out += text.slice(cursor, index);
      var close = findMatchingParen(text, index + 3);
      if (close === -1) {
        out += text.slice(index);
        break;
      }
      var token = text.slice(index, close + 1);
      var content = text.slice(index + 4, close);
      var parts = splitTopLevel(content, ",");
      var name = parts[0].trim();
      var raw = rawVar(name);
      if (!raw && parts.length > 1) raw = parts.slice(1).join(",").trim();
      var expanded = raw ? expandVars(raw, 0) : null;
      if (expanded && expanded.toLowerCase().indexOf("color-mix(") !== -1) {
        var color = resolveColorExpression(token);
        if (color) {
          out += formatColor(color);
          changed = true;
          cursor = close + 1;
          continue;
        }
        failed = true;
      }
      out += token;
      cursor = close + 1;
    }
    return { text: out, failed: failed, changed: changed };
  }

  var PREFIXED_PROPERTIES = {
    "user-select": true,
    "backdrop-filter": true,
    appearance: true,
    mask: true,
    "mask-image": true,
    "mask-size": true,
    "mask-repeat": true,
    "mask-position": true,
    "mask-origin": true,
    "mask-clip": true,
    "mask-composite": true,
    "mask-mode": true,
  };

  function transformDeclaration(segment) {
    var colon = segment.indexOf(":");
    if (colon === -1) return null;
    var leadMatch = /^\s*/.exec(segment);
    var lead = leadMatch ? leadMatch[0] : "";
    var prop = segment.slice(lead.length, colon).trim();
    if (!prop || prop.charAt(0) === "@" || prop.indexOf("{") !== -1 || prop.indexOf("}") !== -1) return null;
    var isCustomProperty = prop.indexOf("--") === 0;
    var value = segment.slice(colon + 1);
    var newValue = value;
    var usesColorMix = false;
    var changed = false;
    if (!hasColorMix) {
      if (newValue.indexOf("color-mix(") !== -1) {
        var mixed = replaceColorMixOccurrences(newValue);
        if (mixed.failed) {
          // Leave the whole declaration as it was: a leftover color-mix() still invalidates it.
        } else {
          newValue = mixed.text;
          usesColorMix = true;
          changed = true;
        }
      }
      if (newValue.indexOf("var(") !== -1) {
        var vars = replaceColorMixVars(newValue);
        if (vars.failed) {
          newValue = value;
          changed = false;
          usesColorMix = false;
        } else if (vars.changed) {
          newValue = vars.text;
          changed = true;
          usesColorMix = true;
        }
      }
    }
    var lowerProp = prop.toLowerCase();
    var prefixed = !isCustomProperty && PREFIXED_PROPERTIES[lowerProp] === true && value.trim() !== "";
    if (!changed && !prefixed) return null;
    if (changed) {
      segment = lead + prop + ":" + newValue;
    }
    if (prefixed) {
      var prefixedValue = newValue.replace(/!important\s*$/i, "").trim();
      var important = /!important\s*$/i.test(newValue) ? " !important" : "";
      segment = lead + "-webkit-" + prop + ": " + prefixedValue + important + ";\n" + lead + prop + ":" + newValue;
    }
    return { text: segment, usesColorMix: usesColorMix };
  }

  function transformDeclarations(text) {
    var out = "";
    var cursor = 0;
    var stmtStart = 0;
    var braceDepth = 0;
    var parenDepth = 0;
    var usesColorMix = false;
    var i = 0;
    var n = text.length;
    while (i < n) {
      var ch = text.charAt(i);
      if (ch === "/" && text.charAt(i + 1) === "*") {
        var commentEnd = text.indexOf("*/", i + 2);
        i = commentEnd === -1 ? n : commentEnd + 2;
        continue;
      }
      if (ch === '"' || ch === "'") {
        var quote = ch;
        i++;
        while (i < n) {
          if (text.charAt(i) === "\\") i += 2;
          else if (text.charAt(i) === quote) {
            i++;
            break;
          } else i++;
        }
        continue;
      }
      if (ch === "(") {
        parenDepth++;
        i++;
        continue;
      }
      if (ch === ")") {
        if (parenDepth > 0) parenDepth--;
        i++;
        continue;
      }
      if (ch === "{" && parenDepth === 0) {
        braceDepth++;
        stmtStart = i + 1;
        i++;
        continue;
      }
      if ((ch === ";" && parenDepth === 0) || (ch === "}" && parenDepth === 0)) {
        if (braceDepth > 0 && i > stmtStart) {
          var segment = text.slice(stmtStart, i);
          var processed = transformDeclaration(segment);
          if (processed) {
            out += text.slice(cursor, stmtStart) + processed.text;
            cursor = i;
            if (processed.usesColorMix) usesColorMix = true;
          }
        }
        if (ch === "}") {
          if (braceDepth > 0) braceDepth--;
        }
        stmtStart = i + 1;
        i++;
        continue;
      }
      i++;
    }
    out += text.slice(cursor);
    return { text: out, usesColorMix: usesColorMix };
  }

  function transformCssText(text) {
    var out = text;
    if (!hasFocusVisible) out = replaceFocusVisibleInText(out);
    if (!hasHas) out = replaceHasInText(out);
    var usesColorMix = false;
    if (!hasColorMix || out.indexOf(":") !== -1) {
      var transformed = transformDeclarations(out);
      out = transformed.text;
      usesColorMix = transformed.usesColorMix;
    }
    return { text: out, usesColorMix: usesColorMix };
  }

  // ---- stylesheet processing -------------------------------------------------------------

  var needsCssCompat = !hasColorMix || !hasFocusVisible || !hasHas;
  var styleRecords = [];
  var styleRecordByNode = new Map();
  var stylesheetObserver = null;
  var cssMapReady = typeof global.__OPENIDEA_COMPAT_CSS__ === "object" && global.__OPENIDEA_COMPAT_CSS__ !== null;
  var pendingLinks = [];

  function recordStyle(node, original, transformed, usesColorMix) {
    var record = styleRecordByNode.get(node);
    if (!record) {
      record = { node: node, original: original, transformed: transformed };
      styleRecordByNode.set(node, record);
      if (usesColorMix) styleRecords.push(record);
    } else {
      record.original = original;
      record.transformed = transformed;
      if (usesColorMix && styleRecords.indexOf(record) === -1) styleRecords.push(record);
    }
  }

  function processStyleElement(style) {
    if (!style || !style.isConnected || style.getAttribute("data-openidea-compat-ignore")) return;
    var text = style.textContent || "";
    var record = styleRecordByNode.get(style);
    if (record && record.transformed === text) return;
    if (!text) return;
    var result = transformCssText(text);
    if (result.text !== text) {
      recordStyle(style, text, result.text, result.usesColorMix);
      style.textContent = result.text;
    } else if (record) {
      record.original = text;
      record.transformed = text;
    }
  }

  function cssMapForLink(link) {
    var map = global.__OPENIDEA_COMPAT_CSS__;
    if (!map) return null;
    var href = link.getAttribute("href") || "";
    if (!href) return null;
    var path = href;
    try {
      var url = new URL(href, doc.baseURI || location.href);
      path = url.pathname || href;
    } catch {
      // keep href
    }
    path = path.replace(/^\.?\//, "");
    if (Object.prototype.hasOwnProperty.call(map, path)) return map[path];
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (path === key || path.slice(-key.length) === key || key.slice(-path.length) === path) return map[key];
    }
    return null;
  }

  function replaceLinkWithStyle(link, original) {
    // Put the original text in a style first: transforming needs the stylesheet's own
    // custom properties (the tokens), which only a connected stylesheet exposes to
    // getComputedStyle.
    var style = doc.createElement("style");
    style.setAttribute("data-openidea-compat", "");
    var media = link.getAttribute("media");
    if (media) style.setAttribute("media", media);
    style.textContent = original;
    if (link.parentNode) link.parentNode.insertBefore(style, link);
    else (doc.head || doc.documentElement).appendChild(style);
    var result = transformCssText(original);
    if (result.text === original) {
      if (style.parentNode) style.parentNode.removeChild(style);
      return false;
    }
    recordStyle(style, original, result.text, result.usesColorMix);
    style.textContent = result.text;
    if (link.parentNode) link.parentNode.removeChild(link);
    return true;
  }

  function processLinkElement(link) {
    if (!link || link.getAttribute("data-openidea-compat-ignore")) return;
    var rel = (link.getAttribute("rel") || "").toLowerCase();
    if (rel.indexOf("stylesheet") === -1) return;
    if (link.getAttribute("data-openidea-compat-done")) return;
    if (!cssMapReady) {
      if (pendingLinks.indexOf(link) === -1) pendingLinks.push(link);
      return;
    }
    link.setAttribute("data-openidea-compat-done", "");
    var original = cssMapForLink(link);
    if (original != null) {
      replaceLinkWithStyle(link, original);
      return;
    }
    var href = link.getAttribute("href");
    if (href && typeof fetch === "function" && /^https?:$/.test(location.protocol)) {
      fetch(href, { credentials: "same-origin" })
        .then(function (response) {
          return response.ok ? response.text() : null;
        })
        .then(function (text) {
          if (text != null && link.parentNode) replaceLinkWithStyle(link, text);
        })
        .catch(function () {});
    }
  }

  function processNode(node) {
    if (!node || node.nodeType !== 1) return;
    var tag = node.tagName;
    if (tag === "STYLE") processStyleElement(node);
    else if (tag === "LINK") processLinkElement(node);
  }

  function processNodeTree(node) {
    if (!node) return;
    if (node.nodeType === 1) processNode(node);
    if (!node.querySelectorAll) return;
    var nodes;
    try {
      nodes = node.querySelectorAll("style, link[rel~='stylesheet']");
    } catch {
      return;
    }
    for (var i = 0; i < nodes.length; i++) processNode(nodes[i]);
  }

  function scanExisting() {
    processNodeTree(doc);
  }

  function recomputeStyles() {
    clearColorCache();
    for (var i = 0; i < styleRecords.length; i++) {
      var record = styleRecords[i];
      if (!record.node.isConnected) continue;
      var result = transformCssText(record.original);
      if (result.text !== record.transformed) {
        record.transformed = result.text;
        record.node.textContent = result.text;
      }
    }
  }

  function installStylesheetCompat() {
    scanExisting();
    var observer = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var record = records[i];
        if (record.type === "childList") {
          if (record.target && record.target.nodeName === "STYLE") {
            processStyleElement(record.target);
            continue;
          }
          for (var j = 0; j < record.addedNodes.length; j++) processNodeTree(record.addedNodes[j]);
        }
      }
    });
    observer.observe(doc.documentElement, { childList: true, subtree: true });
    stylesheetObserver = observer;
    if (doc.readyState === "loading") {
      doc.addEventListener("DOMContentLoaded", scanExisting, { once: true });
    }
    var themeObserver = new MutationObserver(function () {
      recomputeStyles();
    });
    var themeOptions = {
      attributes: true,
      attributeFilter: ["data-theme", "data-color-theme", "data-contrast", "data-plugin-theme", "style", "class"],
    };
    themeObserver.observe(doc.documentElement, themeOptions);
    if (doc.body) themeObserver.observe(doc.body, themeOptions);
    else
      doc.addEventListener(
        "DOMContentLoaded",
        function () {
          if (doc.body) themeObserver.observe(doc.body, themeOptions);
        },
        { once: true },
      );
    // Shadow roots (Mermaid drawings, the terminal) hold styles the document observer cannot see.
    var nativeAttachShadow = Element.prototype.attachShadow;
    if (typeof nativeAttachShadow === "function") {
      Element.prototype.attachShadow = function (init) {
        var root = nativeAttachShadow.call(this, init);
        try {
          processNodeTree(root);
          if (stylesheetObserver) stylesheetObserver.observe(root, { childList: true, subtree: true });
        } catch {
          // ignore
        }
        return root;
      };
    }
  }

  function onCssMapReady() {
    if (!global.__OPENIDEA_COMPAT_CSS__ || typeof global.__OPENIDEA_COMPAT_CSS__ !== "object") {
      global.__OPENIDEA_COMPAT_CSS__ = {};
    }
    if (cssMapReady) return;
    cssMapReady = true;
    var links = pendingLinks;
    pendingLinks = [];
    for (var i = 0; i < links.length; i++) {
      if (links[i] && links[i].isConnected) processLinkElement(links[i]);
    }
  }

  if (needsCssCompat) {
    installStylesheetCompat();
    define(global, "__openideaCompatCssReady", onCssMapReady);
    if (!cssMapReady) {
      // Loaded only when this engine lacks one of the features the stylesheets use.
      var compatCssScript = doc.createElement("script");
      compatCssScript.src = "./compat-css.js";
      compatCssScript.async = false;
      compatCssScript.onload = onCssMapReady;
      compatCssScript.onerror = onCssMapReady;
      (doc.head || doc.documentElement).appendChild(compatCssScript);
    } else {
      onCssMapReady();
    }
  }

  // ---- inert attribute -------------------------------------------------------------------

  if (!("inert" in HTMLElement.prototype)) {
    try {
      var inertStyle = doc.createElement("style");
      inertStyle.setAttribute("data-openidea-compat-ignore", "");
      inertStyle.textContent = "[inert]{pointer-events:none !important;-webkit-user-select:none !important;}";
      (doc.head || doc.documentElement).appendChild(inertStyle);
      doc.addEventListener(
        "focusin",
        function (event) {
          var target = event.target;
          if (target && target.closest && target.closest("[inert]")) {
            try {
              target.blur();
            } catch {
              // ignore
            }
          }
        },
        true,
      );
    } catch {
      // ignore
    }
  }

  // ---- helpers for app code --------------------------------------------------------------

  define(global, "__openideaCompat", {
    focusVisibleClass: FOCUS_VISIBLE_CLASS,
    supportsColorMix: hasColorMix,
    supportsFocusVisible: hasFocusVisible,
    supportsHas: hasHas,
  });
})();
