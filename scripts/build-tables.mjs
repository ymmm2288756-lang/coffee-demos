import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { firstQuestion, secondHint } from "./messages-text.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(root, "..");
const { clinics } = JSON.parse(readFileSync(resolve(root, "data", "clinics.json"), "utf8"));
const BASE = process.env.DEMO_BASE || "https://ymmm2288756-lang.github.io/coffee-demos/";
const DEMO_DATE = process.env.DEMO_DATE || "25.12.2026";

const LABEL = {
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  vkontakte: "VK",
  max: "MAX",
  viber: "Viber",
};
const ORDER = ["telegram", "whatsapp", "vkontakte", "max", "viber"];

const plural = (n, one, few, many) => {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
};

const demoUrl = (c) => BASE + c.slug + "/";
const msg1 = (c) => firstQuestion(c, (c.index - 1) % 3);
const msg2 = (c) => secondHint(c, demoUrl(c));

const writeParts = (c) => {
  const parts = [];
  for (const type of ORDER) {
    for (const s of c.socials || []) {
      if (s.type === type) parts.push(LABEL[type] + ": " + s.url);
    }
  }
  if (c.siteUrl) parts.push("Сайт: " + c.siteUrl);
  return parts;
};

const mdCell = (v) => String(v == null ? "" : v).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
const csvCell = (v) => {
  const s = String(v == null ? "" : v);
  return /[",;\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const fmtNum = (v) => (v == null ? "" : String(v).replace(".", ","));

const md = [];
md.push("# Кофейни России для демо-сайтов (50 новых, не из старой подборки)");
md.push("");
md.push(
  "Собрано по открытым карточкам Яндекс Карт " +
    DEMO_DATE +
    ". Все 50 кофеен — новые: их нет среди 51 кофейни из `TABLE_COFFEE.csv`. Телефоны и ссылки — как в карточках организаций. В колонке «Написать» — только публичные ссылки из карточки (Telegram, WhatsApp, VK, MAX, Viber) и сайт, если он указан; Telegram ведёт в личный чат, а не в канал. У каждой кофейни есть и телефон, и минимум один способ написать. Демо-сайты сделаны в редакционном стиле «Шмульберк»; это не официальные сайты, на каждой странице стоит плашка «Демо-концепт» и `noindex, nofollow`.",
);
md.push("");
md.push(
  "Готовые тексты для первого и второго сообщения — сразу после названия (в CSV — колонки `first_question` и `second_hint`): сначала короткий вопрос, как у них принимают заказы онлайн или офлайн, затем лёгкий намёк на демо-страницу. Второе сообщение отправлять только после ответа или один раз, если молчат.",
);
md.push("");
md.push(
  "Демо-сайты: " + BASE + " (каталог) · например, [" + clinics[0].name + "](" + demoUrl(clinics[0]) + ").",
);
md.push("");
md.push("| № | Название | 1-е сообщение: вопрос | 2-е сообщение: лёгкий намёк | Город | Адрес | Телефон | Написать в мессенджер или соцсеть | Часы работы | Рейтинг | Демо-сайт | Карточка на карте |");
md.push("|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const c of [...clinics].sort((a, b) => a.index - b.index)) {
  const rating = c.rating == null ? "—" : fmtNum(c.rating) + " из 5 (" + c.ratingCount + " " + plural(c.ratingCount, "оценка", "оценки", "оценок") + (c.reviews ? ", " + c.reviews + " " + plural(c.reviews, "отзыв", "отзыва", "отзывов") : "") + ")";
  const write = writeParts(c)
    .map((p) => {
      const i = p.indexOf(": ");
      const label = p.slice(0, i);
      const url = p.slice(i + 2);
      return label + ": " + url;
    })
    .join("; ");
  md.push(
    "| " +
      [
        c.index,
        c.name,
        msg1(c),
        msg2(c),
        c.city,
        c.address,
        c.phone,
        write,
        c.hours || "—",
        rating,
        "[открыть](" + demoUrl(c) + ")",
        "[карточка](" + c.mapsUrl + ")",
      ]
        .map(mdCell)
        .join(" | ") +
      " |",
  );
}
md.push("");
writeFileSync(resolve(repoRoot, "TABLE_COFFEE_NEW.md"), md.join("\n"), "utf8");

const header = [
  "#",
  "city",
  "name",
  "first_question",
  "second_hint",
  "address",
  "phone",
  "hours",
  "rating",
  "reviews_count",
  "rating_count",
  "categories",
  "write_contacts",
  "telegram",
  "whatsapp",
  "vkontakte",
  "max",
  "viber",
  "site_url",
  "map_url",
  "demo_url",
  "slug",
];
const rows = [header.join(",")];
for (const c of [...clinics].sort((a, b) => a.index - b.index)) {
  const byType = (t) => (c.socials || []).filter((s) => s.type === t).map((s) => s.url).join("; ");
  rows.push(
    [
      c.index,
      c.city,
      c.name,
      msg1(c),
      msg2(c),
      c.address,
      c.phone,
      c.hours,
      c.rating == null ? "" : c.rating,
      c.reviews,
      c.ratingCount,
      c.categories.join(" / "),
      writeParts(c).join("; "),
      byType("telegram"),
      byType("whatsapp"),
      byType("vkontakte"),
      byType("max"),
      byType("viber"),
      c.siteUrl,
      c.mapsUrl,
      demoUrl(c),
      c.slug,
    ]
      .map(csvCell)
      .join(","),
  );
}
writeFileSync(resolve(repoRoot, "TABLE_COFFEE_NEW.csv"), "\uFEFF" + rows.join("\r\n") + "\r\n", "utf8");

console.log("Wrote TABLE_COFFEE_NEW.md and TABLE_COFFEE_NEW.csv for", clinics.length, "shops");
