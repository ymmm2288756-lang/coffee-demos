import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = resolve(root, "..");
const DEMO_BASE = process.env.DEMO_BASE || "https://ymmm2288756-lang.github.io/coffee-demos/";
const clinics = JSON.parse(readFileSync(resolve(root, "data", "clinics.json"), "utf8")).clinics;

const SOCIAL_LABEL = { telegram: "Telegram", whatsapp: "WhatsApp", vkontakte: "VK", max: "MAX", viber: "Viber" };
const fmtRating = (v) => Number(v).toFixed(1).replace(".", ",");
const brandOf = (c) => c.name.match(/^кофейня\s+(.+)$/i)?.[1]; // «Кофейня 1554» → «1554»

// Первое сообщение — только вопрос о заказах. Ни слова про сайт, страницы, демо и ссылки.
function firstQuestion(c, n) {
  const name = brandOf(c) || c.name;
  if (n === 0) {
    return `Здравствуйте! Подскажите, как у вас в кофейне «${name}» ${c.cityPrep} принимают заказы — онлайн (через мессенджер или по телефону) или только офлайн, когда гость приходит в зал? Можно ли у вас заранее что-то заказать?`;
  }
  if (n === 1) {
    return `Добрый день! Уточните, пожалуйста, как в кофейне «${name}» ${c.cityPrep} устроен приём заказов: можно оформить онлайн (через мессенджер или по телефону) или только прийти офлайн? Хочется понять, как у вас это работает.`;
  }
  return `Здравствуйте! Хочу уточнить по кофейне «${name}» ${c.cityPrep}: заказы у вас только офлайн в зале или можно заранее заказать онлайн (через мессенджер или по телефону)? И как вам удобнее принимать такие заказы?`;
}

// Второе сообщение — лёгкий намёк на решение, без давления. Отправлять после ответа или один раз, если молчат.
function secondHint(c, demoUrl) {
  const name = brandOf(c) || c.name;
  return `Если вдруг захочется, чтобы заказы, часы и контакты были в одном месте, у меня есть небольшой демо-проект страницы для кофейни «${name}»: ${demoUrl}. Можно просто посмотреть как идею, ни к чему не обязывает. Это демо-концепт, не официальный сайт; если не актуально — напишите, и я удалю его по первой просьбе.`;
}

const rows = [];
for (const c of clinics) {
  const demoUrl = DEMO_BASE + c.slug + "/";
  const channels = (c.socials || []).map((s) => ({ label: SOCIAL_LABEL[s.type] || s.type, url: s.url }));
  rows.push({
    c,
    demoUrl,
    channels,
    question: firstQuestion(c, (c.index - 1) % 3),
    hint: secondHint(c, demoUrl),
  });
}

const md = [];
md.push("# Сообщения кофейням: сначала вопрос, потом лёгкий намёк (50)\n");
md.push(
  "На каждую кофейню — два сообщения. Первое: только живой вопрос, как у них принимают заказы онлайн или офлайн, без единого упоминания сайта, страниц, демо и ссылок. Второе: лёгкий намёк на решение — отправлять только после ответа или один раз, если собеседник замолчал; не спамить.\n",
);
md.push(
  "Каналы связи и ссылки на демо взяты из `TABLE_COFFEE_NEW.md` / `data/clinics.json`. Демо — не официальный сайт, поэтому во втором сообщении это прямо сказано и есть обещание удалить страницу по первой просьбе.\n",
);
md.push("Та же подборка в машиночитаемом виде: `COFFEE_MESSAGES.csv` (колонки `first_question`, `second_hint`).\n");
for (const r of rows) {
  const c = r.c;
  const links = r.channels.map((ch) => `[${ch.label}](${ch.url})`).join(" · ");
  const site = c.siteUrl ? ` · сайт: ${c.siteUrl}` : "";
  md.push(`\n---\n\n## ${c.index}. ${c.name} — ${c.city}\n`);
  md.push(`**Куда писать:** ${links}${site}\n`);
  md.push(`**Демо-сайт (только для второго сообщения):** ${r.demoUrl}\n`);
  md.push("**1. Вопрос (без намёка на сайт):**\n\n```text\n" + r.question + "\n```\n");
  md.push("**2. Лёгкий намёк (после ответа или один раз, если молчат):**\n\n```text\n" + r.hint + "\n```\n");
}
writeFileSync(resolve(repoRoot, "COFFEE_MESSAGES.md"), md.join(""), "utf8");

const escCsv = (v) => `"${String(v).replace(/"/g, '""')}"`;
const csv = ["#,city,name,rating,reviews_count,reviews,write_channels,site_url,demo_url,first_question,second_hint"];
for (const r of rows) {
  const c = r.c;
  csv.push(
    [
      c.index,
      c.city,
      c.name,
      fmtRating(c.rating),
      c.ratingCount,
      c.reviews,
      r.channels.map((ch) => `${ch.label}: ${ch.url}`).join("; "),
      c.siteUrl || "",
      r.demoUrl,
      r.question,
      r.hint,
    ]
      .map(escCsv)
      .join(","),
  );
}
writeFileSync(resolve(repoRoot, "COFFEE_MESSAGES.csv"), "\uFEFF" + csv.join("\r\n") + "\r\n", "utf8");
console.log("build-messages:", rows.length, "x 2 messages -> COFFEE_MESSAGES.md, COFFEE_MESSAGES.csv");
