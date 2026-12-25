import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "frontend", "dist");
const data = JSON.parse(readFileSync(resolve(root, "data", "clinics.json"), "utf8"));
const templatePath = resolve(dist, "index.html");
if (!existsSync(templatePath)) {
  console.error("postbuild: frontend/dist/index.html not found. Run vite build first.");
  process.exit(1);
}
const template = readFileSync(templatePath, "utf8");
const backupPath = resolve(dist, ".template.html");
writeFileSync(backupPath, template, "utf8");

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fmtRating = (v) => (v == null ? "" : String(v).replace(".", ","));

function plural(n, one, few, many) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

function fullAddress(c) {
  const addr = (c.address || "").trim();
  if (!addr) return c.city;
  return addr.includes(c.city) ? addr : c.city + ", " + addr;
}

const SOCIAL_LABEL = {
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  max: "MAX",
  vkontakte: "VK",
  vk: "VK",
  viber: "Viber",
};

function clinicDescription(c) {
  const parts = [c.name + " — кофейня в " + c.cityPrep + "."];
  parts.push("Адрес: " + fullAddress(c) + ".");
  parts.push("Телефон: " + c.phone + ".");
  const write = Array.from(new Set((c.socials || []).map((s) => SOCIAL_LABEL[s.type] || s.type)));
  if (write.length) parts.push("Написать можно в " + write.join(", ") + ".");
  if (c.hours) parts.push("Часы работы: " + c.hours + ".");
  if (c.rating != null) {
    parts.push(
      "Рейтинг " +
        fmtRating(c.rating) +
        " из 5 (" +
        c.ratingCount +
        " " +
        plural(c.ratingCount, "оценка", "оценки", "оценок") +
        ").",
    );
  }
  parts.push("Демо-концепт, не официальный сайт.");
  return parts.join(" ");
}

function applyMeta(html, { title, description, themeColor, slug }) {
  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/, "<title>" + esc(title) + "</title>");
  out = out.replace(
    /<meta name="description" content="[^"]*">/,
    '<meta name="description" content="' + esc(description) + '">',
  );
  out = out.replace(/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="' + esc(themeColor) + '">');
  out = out.replace(/<html lang="ru" data-slug="[^"]*">/, '<html lang="ru" data-slug="' + esc(slug) + '">');
  const og =
    '\n    <meta property="og:type" content="website">\n    <meta property="og:locale" content="ru_RU">\n    <meta property="og:title" content="' +
    esc(title) +
    '">\n    <meta property="og:description" content="' +
    esc(description) +
    '">';
  out = out.replace("</head>", og + "\n  </head>");
  return out;
}

function rebaseRelative(html) {
  return html.replace(/(src|href)="\.\//g, '$1="../');
}

// 1. Каждая кофейня — отдельная папка /{slug}/index.html
let count = 0;
for (const c of data.clinics) {
  const dir = resolve(dist, c.slug);
  mkdirSync(dir, { recursive: true });
  const title = c.heroName + " · кофейня в " + c.cityPrep + " · демо-концепт";
  const description = clinicDescription(c);
  let html = applyMeta(template, {
    title,
    description,
    themeColor: c.themeColor || "#0f766e",
    slug: c.slug,
  });
  html = rebaseRelative(html);
  // лёгкая подсказка для страницы-каталога: обратная ссылка без JS не нужна (есть в шапке каталога)
  writeFileSync(resolve(dir, "index.html"), html, "utf8");
  count++;
}

// 2. Корневая страница-каталог
const indexTitle = "Кофейни России · " + data.clinics.length + " демо-концептов сайтов";
const indexDescription =
  "Каталог из " +
  data.clinics.length +
  " демо-сайтов кофеен России в редакционном стиле: на первом экране — объёмные 3D-модели зерна, стаканчика и турки, дальше — информация о кофейне, рейтинг, отзывы и контакты.";
let indexHtml = applyMeta(template, {
  title: indexTitle,
  description: indexDescription,
  themeColor: "#0f766e",
  slug: "",
});
writeFileSync(resolve(dist, "index.html"), indexHtml, "utf8");

// 3. Служебные файлы GitHub Pages
writeFileSync(resolve(dist, ".nojekyll"), "", "utf8");
rmSync(backupPath, { force: true });

console.log("postbuild: generated " + count + " coffee pages + index in " + dist);
