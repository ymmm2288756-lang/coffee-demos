export const SOCIAL_LABEL = {
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  max: "MAX",
  vkontakte: "VK",
  vk: "VK",
  viber: "Viber",
};

export function formatRating(value) {
  if (value == null) return "";
  return String(value).replace(".", ",");
}

export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export function safeUrl(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url) ? url : "";
}

export function shortUrl(url) {
  const clean = safeUrl(url);
  if (!clean) return "";
  return clean.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
}

export function fullAddress(c) {
  const addr = (c.address || "").trim();
  if (!addr) return c.city;
  if (addr.includes(c.city)) return addr;
  return c.city + ", " + addr;
}

export function routeUrl(c) {
  if (Array.isArray(c.coords) && c.coords.length >= 2) {
    const [lon, lat] = c.coords;
    return (
      "https://yandex.ru/maps/?rtext=~" +
      lat.toFixed(6) +
      "," +
      lon.toFixed(6) +
      "&rtt=auto"
    );
  }
  return safeUrl(c.mapsUrl);
}

export function reviewsUrl(c) {
  const base = safeUrl(c.mapsUrl);
  if (!base) return "";
  if (base.includes("yandex.ru/maps") && !base.endsWith("reviews/")) {
    return (base.endsWith("/") ? base : base + "/") + "reviews/";
  }
  return base;
}

export function mapEmbedUrl(coords) {
  if (!Array.isArray(coords) || coords.length < 2) return "";
  const [lon, lat] = coords;
  const bbox = [
    (lon - 0.012).toFixed(6),
    (lat - 0.006).toFixed(6),
    (lon + 0.012).toFixed(6),
    (lat + 0.006).toFixed(6),
  ].join(",");
  const marker = `${lat.toFixed(6)},${lon.toFixed(6)}`;
  return (
    "https://www.openstreetmap.org/export/embed.html?bbox=" +
    encodeURIComponent(bbox) +
    "&layer=mapnik&marker=" +
    encodeURIComponent(marker)
  );
}

/* Заглавное имя в hero: одна или две строки, размер подбирается под длину строки */
export function heroLines(name) {
  const value = (name || "").trim();
  const words = value.split(/\s+/);
  if (words.length === 1 || value.length <= 10) return [value];
  let best = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < words.length - 1; i++) {
    const left = words.slice(0, i + 1).join(" ");
    const right = words.slice(i + 1).join(" ");
    const diff = Math.abs(left.length - right.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return [words.slice(0, best + 1).join(" "), words.slice(best + 1).join(" ")];
}

export function heroTitleStyle(lines) {
  const maxLen = Math.max(...lines.map((line) => line.length), 1);
  if (lines.length === 1) {
    const vw = Math.min(17, 78 / (maxLen * 0.58));
    const px = Math.min(290, Math.round(vw * 17));
    return { fontSize: `min(${vw.toFixed(2)}vw, ${px}px)` };
  }
  const vw = Math.min(14, 82 / (maxLen * 0.58));
  const px = Math.min(230, Math.round(vw * 16.4));
  return { fontSize: `min(${vw.toFixed(2)}vw, ${px}px)` };
}

export function brandClass(name) {
  const len = (name || "").length;
  if (len > 13) return "brand brand-long";
  if (len > 10) return "brand brand-mid";
  return "brand";
}
