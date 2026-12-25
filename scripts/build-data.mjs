import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "data", "shops.json");

const THEMES = [
  ["mint", "#0f766e"],
  ["cobalt", "#1d4ed8"],
  ["coral", "#c2410c"],
  ["berry", "#9d174d"],
  ["forest", "#3f6212"],
  ["ocean", "#0369a1"],
  ["violet", "#6d28d9"],
  ["ember", "#b45309"],
];

const CITY = {
  "Архангельск": ["в Архангельске", "Архангельска"],
  "Белгород": ["в Белгороде", "Белгорода"],
  "Брянск": ["в Брянске", "Брянска"],
  "Владимир": ["во Владимире", "Владимира"],
  "Вологда": ["в Вологде", "Вологды"],
  "Иваново": ["в Иванове", "Иваново"],
  "Калининград": ["в Калининграде", "Калининграда"],
  "Калуга": ["в Калуге", "Калуги"],
  "Кострома": ["в Костроме", "Костромы"],
  "Курск": ["в Курске", "Курска"],
  "Липецк": ["в Липецке", "Липецка"],
  "Орёл": ["в Орле", "Орла"],
  "Ростов-на-Дону": ["в Ростове-на-Дону", "Ростова-на-Дону"],
  "Рязань": ["в Рязани", "Рязани"],
  "Смоленск": ["в Смоленске", "Смоленска"],
  "Тамбов": ["в Тамбове", "Тамбова"],
  "Тверь": ["в Твери", "Твери"],
  "Тула": ["в Туле", "Тулы"],
  "Череповец": ["в Череповце", "Череповца"],
  "Ярославль": ["в Ярославле", "Ярославля"],
};

const TRANSLIT = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

const translit = (s) =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .split("")
    .map((ch) => (ch in TRANSLIT ? TRANSLIT[ch] : /[a-z0-9]/.test(ch) ? ch : "-"))
    .join("")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

const cleanName = (name) => name.replace(/^[\s•·]+|[\s•·]+$/g, "").replace(/\s*•\s*/g, " ").replace(/\s+/g, " ").trim();

const phoneHrefOf = (raw) => {
  const d = raw.replace(/\D/g, "");
  if (d.length === 11 && d[0] === "8") return "7" + d.slice(1);
  if (d.length === 10) return "7" + d;
  return d;
};

let rawShops;
try {
  rawShops = JSON.parse(readFileSync(src, "utf8")).shops;
} catch {
  copyFileSync(resolve(root, "data", "coffee_selected.json"), src);
  rawShops = JSON.parse(readFileSync(src, "utf8")).shops;
}

const out = [];
const reviewPath = resolve(root, "data", "reviews.json");
let reviewMap = {};
try {
  reviewMap = JSON.parse(readFileSync(reviewPath, "utf8"));
} catch {
  console.warn("build-data: data/reviews.json not found, reviewList will be empty");
}
for (const c of rawShops) {
  const city = c.city;
  const displayName = cleanName(c.name);
  // Убираем регион из начала адреса: «Вологодская область, Череповец, улица ...» → «Череповец, улица ...»
  let address = (c.address || "").trim();
  const cityIdx = address.indexOf(city);
  if (cityIdx > 0) address = address.slice(cityIdx);
  if (!address.includes(city)) address = city + ", " + address;
  const street = address.startsWith(city + ", ") ? address.slice(city.length + 2) : c.addressShort || address;
  const [cityPrep, cityGen] = CITY[city] || [city, city];
  const [theme, themeColor] = THEMES[out.length % THEMES.length];
  const slug = `${translit(city)}-${translit(displayName)}-${c.id}`;
  out.push({
    slug,
    index: out.length + 1,
    name: displayName,
    shortName: displayName,
    heroName: displayName,
    city,
    cityPrep,
    cityGen,
    address,
    street,
    phone: c.phone,
    phones: c.phones || [c.phone],
    phoneHref: phoneHrefOf(c.phone),
    hours: c.hours || "",
    coords: c.coords,
    categories: c.categories,
    rating: c.rating,
    ratingCount: c.ratingCount,
    reviews: c.reviews,
    reviewList: (reviewMap[String(c.id)] || []).map((r) => ({ rating: Number(r.rating), date: r.date, text: r.text })),
    socials: (c.socials || []).map((s) => ({ type: s.type, url: s.url })),
    mapsUrl: c.mapUrl,
    source: "Яндекс Карты",
    siteUrl: c.siteUrl || "",
    note: "",
    theme,
    themeColor,
  });
}

writeFileSync(
  resolve(root, "data", "clinics.json"),
  JSON.stringify({ generated: new Date().toISOString().slice(0, 10), source: "data/shops.json", clinics: out }, null, 1),
  "utf8",
);
console.log(
  "clinics.json:",
  out.length,
  "unique slugs:",
  new Set(out.map((c) => c.slug)).size,
  "review lists:",
  out.filter((c) => c.reviewList.length).length,
);
