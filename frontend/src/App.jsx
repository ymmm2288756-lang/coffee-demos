import { useEffect, useMemo, useRef, useState } from "react";
import CLINICS_JSON from "../../data/clinics.json";
import {
  SOCIAL_LABEL,
  formatRating,
  plural,
  safeUrl,
  shortUrl,
  fullAddress,
  routeUrl,
  reviewsUrl,
  mapEmbedUrl,
  heroLines,
  heroTitleStyle,
  brandClass,
} from "./clinic.js";
import { ArtBean, ArtCup, ArtCezve, TileIcon, FeatureIcon, ArrowUpRight, ArrowDown, ArrowUp } from "./illustrations.jsx";

const CLINICS = CLINICS_JSON.clinics;
const STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === "1";
const pad2 = (n) => String(n).padStart(2, "0");
const MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
const reviewDate = (iso) => {
  const d = new Date(String(iso || "") + "T00:00:00Z");
  return Number.isNaN(d.getTime()) ? "" : MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
};

function SectionTop({ label, index, dark = false }) {
  return (
    <div className={"section-top" + (dark ? " section-top-dark" : "")}>
      <p className="label">
        <span className="label-plus" aria-hidden="true">
          +
        </span>{" "}
        {label}
      </p>
      <p className="section-index">{index}</p>
    </div>
  );
}

function useInView() {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView];
}

/* ---------- Hero: pinned scene, floating coffee objects ---------- */

function useHeroMotion(heroRef, refs) {
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const { title, slogan, progress, capsule } = refs;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const idleText = capsule.current ? capsule.current.textContent : "";
    const activeText = "Контакты и схема проезда";
    let active = !reduceMotion.matches;
    let ticking = false;

    const reset = () => {
      if (title.current) title.current.style.transform = "";
      if (slogan.current) {
        slogan.current.style.opacity = "";
        slogan.current.style.visibility = "";
        slogan.current.style.transform = "";
      }
      if (progress.current) progress.current.style.transform = "";
      if (capsule.current) capsule.current.textContent = idleText;
    };

    const update = () => {
      if (!active) return;
      const rect = hero.getBoundingClientRect();
      const p = clamp(-rect.top / Math.max(1, rect.height - window.innerHeight), 0, 1);
      const vh = window.innerHeight;

      if (title.current) {
        title.current.style.transform =
          "translate(-50%, calc(-50% - " + (p * 0.3 * vh).toFixed(1) + "px)) scale(" + (1 - p * 0.34).toFixed(3) + ")";
      }

      const r = clamp((p - 0.4) / 0.35, 0, 1);
      if (slogan.current) {
        slogan.current.style.opacity = r.toFixed(3);
        slogan.current.style.visibility = r === 0 ? "hidden" : "visible";
        slogan.current.style.transform = "translateY(" + ((1 - r) * 40).toFixed(1) + "px)";
      }
      if (progress.current) {
        progress.current.style.transform = "scaleX(" + p.toFixed(4) + ")";
      }
      if (capsule.current) {
        capsule.current.textContent = p >= 0.5 ? activeText : idleText;
      }
    };

    const requestUpdate = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        update();
      });
    };

    const sync = () => {
      active = !reduceMotion.matches;
      if (active) requestUpdate();
      else reset();
    };

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", sync);
    sync();

    return () => {
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
      if (reduceMotion.removeEventListener) reduceMotion.removeEventListener("change", sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/* ---------- FAQ ---------- */

function FaqList({ items }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="faq-list">
      {items.map((item, i) => {
        const isOpen = open === i;
        const qId = "faq-q" + (i + 1);
        const aId = "faq-a" + (i + 1);
        return (
          <div className={"faq-item" + (isOpen ? " is-open" : "")} key={item.q}>
            <button
              className="faq-q"
              type="button"
              id={qId}
              aria-expanded={isOpen}
              aria-controls={aId}
              onClick={() => setOpen(isOpen ? -1 : i)}
            >
              <span className="faq-num">{pad2(i + 1)}</span>
              <span className="faq-q-text">{item.q}</span>
              <span className="faq-icon" aria-hidden="true"></span>
            </button>
            <div className="faq-a" id={aId} role="region" aria-labelledby={qId} hidden={!isOpen}>
              <p>{item.a}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Callback form ---------- */

function CallbackForm({ clinic, no }) {
  const [form, setForm] = useState({ name: "", phone: "", comment: "", website: "" });
  const [state, setState] = useState({ status: "idle", message: "" });
  const sending = state.status === "sending";
  const writeNames = Array.from(new Set((clinic.socials || []).map((s) => SOCIAL_LABEL[s.type] || s.type)));
  const writeHint = writeNames.length ? " или напишите в " + writeNames.join(", ") : "";

  const change = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  async function submit(e) {
    e.preventDefault();
    if (STATIC_DEMO) {
      setState({
        status: "static",
        message:
          "Это демо-страница: форма не отправляет данные. Чтобы связаться с кофейней, позвоните по телефону " +
          clinic.phone +
          writeHint +
          ".",
      });
      return;
    }
    if (form.website) {
      setState({ status: "ok", message: "Спасибо! Заявка принята." });
      return;
    }
    setState({ status: "sending", message: "" });
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site: clinic.slug,
          name: form.name,
          phone: form.phone,
          comment: form.comment,
          website: form.website,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 201) {
        setState({
          status: "ok",
          message:
            "Заявка" +
            (data.id ? " №" + data.id : "") +
            " сохранена в демо-базе. В кофейню она не передаётся — для связи позвоните по телефону " +
            clinic.phone +
            writeHint +
            ".",
        });
        setForm({ name: "", phone: "", comment: "", website: "" });
      } else if (res.status === 429) {
        setState({
          status: "error",
          message: "Слишком много заявок подряд. Попробуйте позже или позвоните по телефону " + clinic.phone + ".",
        });
      } else if (res.status === 400) {
        setState({
          status: "error",
          message: "Проверьте имя и телефон: имя — от 2 букв, телефон — в формате +7 (900) 000-00-00, комментарий — до 600 знаков.",
        });
      } else {
        setState({
          status: "error",
          message: "Сервис заявок недоступен. Позвоните по телефону " + clinic.phone + ".",
        });
      }
    } catch {
      setState({
        status: "error",
        message: "Сервис заявок недоступен. Позвоните по телефону " + clinic.phone + ".",
      });
    }
  }

  return (
    <section className="section callback" id="callback" aria-labelledby="callback-title">
      <div className="wrap">
        <SectionTop label="Заявка" index={pad2(no) + " / " + clinic.city} />
        <div className="callback-grid">
          <div className="callback-lead">
            <h2 className="display" id="callback-title">
              Оставить
              <br />
              <span className="display-muted">
                заявку<span className="display-dot">.</span>
              </span>
            </h2>
            <p className="callback-text">
              Демо-форма обратной связи.{" "}
              {STATIC_DEMO
                ? "На опубликованной демо-странице она не отправляет данные."
                : "Заявка сохраняется в демо-базу и не уходит в кофейню."}{" "}
              Для реальной связи позвоните по телефону{" "}
              <a className="inline-link" href={"tel:+" + clinic.phoneHref}>
                {clinic.phone}
              </a>
              {writeHint ? writeHint + "." : "."}
            </p>
          </div>
          <form className="lead-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="lead-name">Имя</label>
              <input
                id="lead-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                maxLength={80}
                placeholder="Как к вам обращаться"
                value={form.name}
                onChange={change}
              />
            </div>
            <div className="field">
              <label htmlFor="lead-phone">Телефон</label>
              <input
                id="lead-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                maxLength={25}
                placeholder="+7 (900) 000-00-00"
                value={form.phone}
                onChange={change}
              />
            </div>
            <div className="field">
              <label htmlFor="lead-comment">Комментарий</label>
              <textarea
                id="lead-comment"
                name="comment"
                rows={3}
                maxLength={600}
                placeholder="Необязательно: удобное время для ответа"
                value={form.comment}
                onChange={change}
              ></textarea>
            </div>
            <div className="honeypot" aria-hidden="true">
              <label htmlFor="lead-website">Сайт</label>
              <input
                id="lead-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={change}
              />
            </div>
            <div className="lead-form-foot">
              <button className="btn" type="submit" disabled={sending}>
                {sending ? "Отправляем…" : "Отправить заявку"}
                <ArrowUpRight />
              </button>
              <p className="form-note">Это демо-форма: данные не уходят в кофейню.</p>
            </div>
            {state.message ? (
              <p className={"form-status is-" + state.status} role="status" aria-live="polite">
                {state.message}
              </p>
            ) : null}
          </form>
        </div>
      </div>
    </section>
  );
}

/* ---------- Hero 3D (three.js, ленивый чанк) ---------- */

function HeroScene({ heroRef, accent }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    let dispose = () => {};
    let cancelled = false;
    import("./hero3d.js")
      .then(({ mountHeroScene }) => {
        if (cancelled) return;
        dispose = mountHeroScene(canvasRef.current, heroRef.current, { accent });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      dispose();
    };
  }, [accent, heroRef]);
  return <canvas ref={canvasRef} className="hero-canvas" aria-hidden="true" />;
}

/* ---------- Coffee shop page ---------- */

function tileKind(cat) {
  const low = (cat || "").toLowerCase();
  if (/кондитер|пекар|торт|десерт|выпеч|слад|пряник|пышк|донат|кулинар/.test(low)) return "bakery";
  if (/кафе|бар|ресторан|столовая/.test(low)) return "cafe";
  return "cup";
}

function ServicesSection({ clinic, no, hasRating, socials }) {
  const tiles = clinic.categories.slice(0, 3).map((cat) => ({
    kind: tileKind(cat),
    title: cat,
  }));
  tiles.push({ kind: "pin", title: clinic.city });
  if (tiles.length < 4) tiles.push({ kind: "phone", title: clinic.phone });
  const socialNames = Array.from(new Set(socials.map((s) => SOCIAL_LABEL[s.type] || s.type)));

  return (
    <section className="section menu-sec" id="services" aria-labelledby="services-title">
      <div className="wrap">
        <SectionTop label="Коротко о кофейне" index={pad2(no) + " / " + clinic.city} />
        <div className="menu-head">
          <h2 className="display" id="services-title">
            Коротко
            <br />
            <span className="display-muted">
              о кофейне<span className="display-dot">.</span>
            </span>
          </h2>
          <p className="menu-note">
            Адрес, часы работы, телефон и рейтинг кофейни.
            <br />
            <span>Ассортимент напитков и цены уточняйте по телефону или в мессенджерах.</span>
          </p>
        </div>
        <div className="menu-board">
          <div className="menu-list">
            <div className="menu-group">
              <h3 className="menu-group-title">
                <span className="menu-group-num">01</span> О кофейне
              </h3>
              <ul className="menu-items">
                <li className="menu-item">
                  <span className="menu-item-name">Город</span>
                  <span className="menu-item-dots" aria-hidden="true"></span>
                  <span className="menu-item-price menu-item-value">{clinic.city}</span>
                </li>
                <li className="menu-item">
                  <span className="menu-item-name">Адрес</span>
                  <span className="menu-item-dots" aria-hidden="true"></span>
                  <span className="menu-item-price menu-item-value">{clinic.street || clinic.address}</span>
                </li>
                {clinic.hours ? (
                  <li className="menu-item">
                    <span className="menu-item-name">Часы работы</span>
                    <span className="menu-item-dots" aria-hidden="true"></span>
                    <span className="menu-item-price menu-item-value">{clinic.hours}</span>
                  </li>
                ) : null}
              </ul>
            </div>
            <div className="menu-group">
              <h3 className="menu-group-title">
                <span className="menu-group-num">02</span> Связь и отзывы
              </h3>
              <ul className="menu-items">
                <li className="menu-item">
                  <span className="menu-item-name">Телефон</span>
                  <span className="menu-item-dots" aria-hidden="true"></span>
                  <span className="menu-item-price menu-item-value">
                    <a className="inline-link" href={"tel:+" + clinic.phoneHref}>
                      {clinic.phone}
                    </a>
                  </span>
                </li>
                {socialNames.length ? (
                  <li className="menu-item">
                    <span className="menu-item-name">Написать</span>
                    <span className="menu-item-dots" aria-hidden="true"></span>
                    <span className="menu-item-price menu-item-value">{socialNames.join(" · ")}</span>
                  </li>
                ) : null}
                {hasRating ? (
                  <li className="menu-item">
                    <span className="menu-item-name">Рейтинг</span>
                    <span className="menu-item-dots" aria-hidden="true"></span>
                    <span className="menu-item-price menu-item-value">
                      {formatRating(clinic.rating)} из 5
                    </span>
                  </li>
                ) : null}
                {hasRating && clinic.ratingCount != null ? (
                  <li className="menu-item">
                    <span className="menu-item-name">Оценки</span>
                    <span className="menu-item-dots" aria-hidden="true"></span>
                    <span className="menu-item-price menu-item-value">
                      {clinic.ratingCount} {plural(clinic.ratingCount, "оценка", "оценки", "оценок")}
                    </span>
                  </li>
                ) : null}
                {clinic.reviews > 0 ? (
                  <li className="menu-item">
                    <span className="menu-item-name">Отзывы</span>
                    <span className="menu-item-dots" aria-hidden="true"></span>
                    <span className="menu-item-price menu-item-value">
                      {clinic.reviews} {plural(clinic.reviews, "отзыв", "отзыва", "отзывов")}
                    </span>
                  </li>
                ) : null}
              </ul>
            </div>
            <p className="menu-extra">
              {hasRating
                ? "Рейтинг кофейни — " +
                  formatRating(clinic.rating) +
                  " из 5 по " +
                  clinic.ratingCount +
                  " " +
                  plural(clinic.ratingCount, "оценке", "оценкам", "оценкам") +
                  (clinic.reviews > 0 ? ", отзывов — " + clinic.reviews : "") +
                  "."
                : "Рейтинг и отзывы пока не указаны."}{" "}
              Актуальный ассортимент и цены уточняйте по телефону{" "}
              <a className="inline-link" href={"tel:+" + clinic.phoneHref}>
                {clinic.phone}
              </a>
              .
            </p>
          </div>

          <div className="menu-photos">
            {tiles.map((tile, i) => (
              <figure className="menu-photo tile" key={tile.title + i}>
                <div className="tile-art">
                  <TileIcon kind={tile.kind} />
                </div>
                <figcaption>
                  <span>{pad2(i + 1)}</span> {tile.title}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div className="menu-foot">
          <p>Часы работы и ассортимент могут меняться — уточняйте по телефону или в мессенджерах.</p>
        </div>
      </div>
    </section>
  );
}

function AboutSection({ clinic, no, hasRating }) {
  const socialNames = Array.from(new Set(clinic.socials.map((s) => SOCIAL_LABEL[s.type] || s.type)));
  return (
    <section className="section about" id="about" aria-labelledby="about-title">
      <div className="wrap">
        <SectionTop dark label="О кофейне" index={pad2(no) + " / " + clinic.city} />
        <div className="about-grid">
          <div className="about-lead">
            <h2 className="display display-wide" id="about-title">
              Кофейня
              <br />
              <span className="display-brand">{clinic.cityPrep}.</span>
            </h2>
            <p className="about-sub">
              {clinic.name}
              <br />
              {clinic.street || clinic.address}
            </p>
            <a className="text-link" href="#visit">
              Контакты и карта
              <ArrowUpRight />
            </a>
          </div>
          <div className="about-body">
            <p className="about-big">
              {clinic.name} — кофейня {clinic.cityPrep} по адресу: {fullAddress(clinic)}.
              Связаться с кофейней можно по телефону {clinic.phone}
              {clinic.hours ? ", часы работы — " + clinic.hours : ""}.
            </p>
            <p className="about-text">
              {hasRating
                ? "Рейтинг кофейни — " +
                  formatRating(clinic.rating) +
                  " из 5 по " +
                  clinic.ratingCount +
                  " " +
                  plural(clinic.ratingCount, "оценке", "оценкам", "оценкам") +
                  (clinic.reviews > 0 ? ", отзывов — " + clinic.reviews : "") +
                  ". "
                : ""}
              {socialNames.length ? "Для связи доступны " + socialNames.join(", ") + ". " : ""}
              Ассортимент и цены уточняйте по телефону {clinic.phone} или в мессенджерах.
            </p>
            <ol className="about-facts">
              <li>
                <span className="about-fact-num">01</span>
                <div>
                  <h3>Формат</h3>
                  <p>{clinic.categories.join(", ")}.</p>
                </div>
              </li>
              {hasRating ? (
                <li>
                  <span className="about-fact-num">02</span>
                  <div>
                    <h3>Рейтинг и отзывы</h3>
                    <p>
                      {formatRating(clinic.rating)} из 5 по {clinic.ratingCount}{" "}
                      {plural(clinic.ratingCount, "оценке", "оценкам", "оценкам")}
                      {clinic.reviews > 0
                        ? ": " + clinic.reviews + " " + plural(clinic.reviews, "отзыв", "отзыва", "отзывов")
                        : ""}
                      . Средняя оценка посетителей кофейни.
                    </p>
                  </div>
                </li>
              ) : null}
              <li>
                <span className="about-fact-num">{hasRating ? "03" : "02"}</span>
                <div>
                  <h3>Как связаться</h3>
                  <p>
                    Позвоните по телефону {clinic.phone}
                    {socialNames.length ? " или напишите в " + socialNames.join(", ") : ""}. Адрес:{" "}
                    {fullAddress(clinic)}.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

function CareSection({ no }) {
  const cards = [
    { art: <ArtBean />, title: "Товар 01", sub: "Текст-заглушка", tag: "01" },
    { art: <ArtCup />, title: "Товар 02", sub: "Текст-заглушка", tag: "02" },
    { art: <ArtCezve />, title: "Товар 03", sub: "Текст-заглушка", tag: "03" },
  ];
  return (
    <section className="section atmosphere" id="care" aria-labelledby="care-title">
      <div className="wrap">
        <SectionTop label="Кофе и зерно" index={pad2(no) + " / Кофе"} />
        <div className="atmo-head">
          <h2 className="display" id="care-title">
            Кофе
            <br />
            <span className="display-muted">любит внимание.</span>
          </h2>
          <p className="atmo-note">
            Несколько деталей, из которых складывается чашка: зерно, стаканчик с собой и турка для крепкого кофе.
          </p>
        </div>
        <div className="atmo-cards">
          {cards.map((card) => (
            <figure className="atmo-card" key={card.tag}>
              <div className="atmo-frame">
                {card.art}
                <span className="atmo-tag">Товар / {card.tag}</span>
              </div>
              <figcaption>
                <strong>{card.title}</strong>
                <span>{card.sub}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturesSection({ clinic, no, hasRating }) {
  const cards = [];
  const socialNames = Array.from(new Set(clinic.socials.map((s) => SOCIAL_LABEL[s.type] || s.type)));
  if (hasRating) {
    cards.push({
      icon: "star",
      tag: "Рейтинг",
      metaLeft: "Оценка",
      metaRight: clinic.ratingCount + " " + plural(clinic.ratingCount, "оценка", "оценки", "оценок"),
      title: "Рейтинг " + formatRating(clinic.rating) + " из 5",
      text:
        "Средняя оценка кофейни по " +
        clinic.ratingCount +
        " " +
        plural(clinic.ratingCount, "оценке", "оценкам", "оценкам") +
        ".",
    });
  }
  cards.push({
    icon: "cup",
    tag: "Формат",
    metaLeft: "Категории",
    metaRight: clinic.categories.length + " " + plural(clinic.categories.length, "категория", "категории", "категорий"),
    title: clinic.categories[0] || "Кофейня",
    text: clinic.categories.join(" · ") + ".",
  });
  cards.push({
    icon: "phone",
    tag: "Звонок",
    metaLeft: "Телефон",
    metaRight: "позвонить",
    title: clinic.phone,
    text: "Позвоните, чтобы уточнить ассортимент, цены и часы работы.",
  });
  cards.push({
    icon: "share",
    tag: "Написать",
    metaLeft: "Мессенджеры",
    metaRight: clinic.socials.length + " " + plural(clinic.socials.length, "ссылка", "ссылки", "ссылок"),
    title: socialNames.join(", ") || "Нет ссылок",
    text: "Напишите в удобном мессенджере или откройте соцсеть — ссылки в разделе «Контакты».",
  });
  if (clinic.hours) {
    cards.push({
      icon: "clock",
      tag: "График",
      metaLeft: "Часы работы",
      metaRight: "график",
      title: clinic.hours,
      text: "Перед визитом лучше позвонить или написать: часы работы могут меняться.",
    });
  }
  if (clinic.reviews > 0) {
    cards.push({
      icon: "chat",
      tag: "Отзывы",
      metaLeft: "Счётчик",
      metaRight: "за всё время",
      title: clinic.reviews + " " + plural(clinic.reviews, "отзыв", "отзыва", "отзывов"),
      text: "Посетители оставили " + clinic.reviews + " " + plural(clinic.reviews, "отзыв", "отзыва", "отзывов") + " о кофейне.",
    });
  }
  cards.push({
    icon: "pin",
    tag: "Адрес",
    metaLeft: clinic.city,
    metaRight: "город",
    title: clinic.street || clinic.address,
    text: fullAddress(clinic) + ".",
  });
  const shown = cards.slice(0, 4);

  return (
    <section className="section features" id="features" aria-labelledby="features-title">
      <div className="wrap">
        <SectionTop label="Что важно знать" index={pad2(no) + " / " + clinic.city} />
        <div className="features-head">
          <h2 className="display" id="features-title">
            Факты,
            <br />
            <span className="display-muted">которые важны.</span>
          </h2>
          <p className="features-note">
            Самое важное о кофейне.
            <br />
            Коротко и по делу.
          </p>
        </div>
        <div className="feature-grid">
          {shown.map((card, i) => (
            <article className="feature-card" key={card.tag + i}>
              <div className="feature-visual" aria-hidden="true">
                <span className="feature-tag">
                  {clinic.heroName} / {pad2(i + 1)}
                </span>
                <FeatureIcon kind={card.icon} />
                <span className="feature-big">{pad2(i + 1)}</span>
              </div>
              <p className="feature-meta">
                <span>{card.metaLeft}</span>
                <span>{card.metaRight}</span>
              </p>
              <h3>{card.title}</h3>
              <p className="feature-text">{card.text}</p>
            </article>
          ))}
        </div>
        <p className="features-foot">
          Остались вопросы? Позвоните по телефону {clinic.phone}
          {socialNames.length ? " или напишите в " + socialNames.join(", ") : ""}.
        </p>
      </div>
    </section>
  );
}

function ReviewsSection({ clinic, no }) {
  const [barsRef, inView] = useInView();
  const count = clinic.ratingCount || 0;
  const ratingPct = Math.round((Number(clinic.rating) / 5) * 100);
  const reviewsPct = count > 0 ? Math.min(100, Math.round((clinic.reviews / count) * 100)) : 0;
  const allReviews = reviewsUrl(clinic);
  const list = Array.isArray(clinic.reviewList) ? clinic.reviewList.filter((r) => r && r.text) : [];

  return (
    <section className="section reviews" id="reviews" aria-labelledby="reviews-title">
      <div className="wrap">
        <SectionTop label="Рейтинг и отзывы" index={pad2(no) + " / " + clinic.city} />
        <div className="reviews-head">
          <h2 className="display" id="reviews-title">
            Что говорят
            <br />
            <span className="display-muted">посетители.</span>
          </h2>
          <div className="rating-summary">
            <p className="rating-big">{formatRating(clinic.rating)}</p>
            <p className="rating-caption">
              {clinic.ratingCount} {plural(clinic.ratingCount, "оценка", "оценки", "оценок")} и {clinic.reviews}{" "}
              {plural(clinic.reviews, "отзыв", "отзыва", "отзывов")}.<br />
              Средняя оценка кофейни.
            </p>
          </div>
        </div>
        <div className="rating-bars" ref={barsRef} aria-label="Оценка кофейни">
          <div className="rating-row" style={{ "--val": inView ? ratingPct : 0 }}>
            <div className="rating-row-top">
              <span>Средняя оценка</span>
              <span>
                <strong>{formatRating(clinic.rating)} / 5</strong>
                <small>{ratingPct}%</small>
              </span>
            </div>
            <div className="rating-track" aria-hidden="true">
              <span className="rating-fill"></span>
            </div>
          </div>
          <div className="rating-row" style={{ "--val": inView ? reviewsPct : 0 }}>
            <div className="rating-row-top">
              <span>Отзывы</span>
              <span>
                <strong>{reviewsPct}%</strong>
                <small>
                  {clinic.reviews} из {clinic.ratingCount}
                </small>
              </span>
            </div>
            <div className="rating-track" aria-hidden="true">
              <span className="rating-fill"></span>
            </div>
          </div>
        </div>
        {list.length > 0 ? (
          <div className="review-grid review-grid-list">
            {list.map((r, i) => {
              const dt = reviewDate(r.date);
              return (
                <article className="review-card" key={i}>
                  <p className="review-tag">
                    <span>Отзыв{dt ? " · " + dt : ""}</span>
                    <span className="review-rating">Оценка {formatRating(r.rating)} из 5</span>
                  </p>
                  <p className="review-statement">{r.text}</p>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="review-grid review-grid-single">
            <article className="review-card">
              <p className="review-tag">
                <span>Рейтинг кофейни</span>
                <span className="review-rating">Оценка {formatRating(clinic.rating)} из 5</span>
              </p>
              <p className="review-statement">
                Посетители оценили кофейню на {formatRating(clinic.rating)} из 5. Оценок — {clinic.ratingCount},{" "}
                отзывов — {clinic.reviews}. Средняя оценка по всем отзывам и оценкам.
              </p>
            </article>
          </div>
        )}
        <div className="reviews-foot">
          {list.length > 0 ? (
            <p className="reviews-note">
              Короткие пересказы реальных отзывов посетителей без имён авторов. Полные тексты и все оценки — в
              карточке кофейни.
            </p>
          ) : (
            <span />
          )}
          {allReviews ? (
            <a className="review-link" href={allReviews} target="_blank" rel="noopener noreferrer">
              Смотреть все отзывы
              <ArrowUpRight />
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function VisitSection({ clinic, no }) {
  const mapsUrl = safeUrl(clinic.mapsUrl);
  const hasCoords = Array.isArray(clinic.coords) && clinic.coords.length >= 2;
  const embed = mapEmbedUrl(clinic.coords);
  const socials = clinic.socials
    .map((s) => ({ ...s, url: safeUrl(s.url) }))
    .filter((s) => s.url);

  return (
    <section className="section visit" id="visit" aria-labelledby="visit-title">
      <div className="wrap">
        <SectionTop label="Где нас найти" index={pad2(no) + " / " + clinic.city} />
        <div className="visit-grid">
          <div className="visit-copy">
            <h2 className="display" id="visit-title">
              Приходите
              <br />
              <span className="display-muted">или напишите.</span>
            </h2>
            <p className="visit-address">
              {clinic.city},<br />
              {clinic.street || clinic.address}
            </p>
            <dl className="visit-list">
              {clinic.hours ? (
                <div className="visit-row">
                  <dt>Часы работы</dt>
                  <dd>{clinic.hours}</dd>
                </div>
              ) : null}
              <div className="visit-row">
                <dt>Телефон</dt>
                <dd>
                  <a className="inline-link" href={"tel:+" + clinic.phoneHref}>
                    {clinic.phone}
                  </a>
                </dd>
              </div>
            </dl>
            {socials.length ? (
              <div className="contact-chips" aria-label="Написать в мессенджер или открыть соцсеть">
                {socials.map((s, i) => (
                  <a
                    className="contact-chip"
                    key={s.type + i}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={shortUrl(s.url)}
                  >
                    Написать в {SOCIAL_LABEL[s.type] || s.type}
                    <ArrowUpRight />
                  </a>
                ))}
              </div>
            ) : null}
            <div className="visit-actions">
              {hasCoords ? (
                <a className="btn" href={routeUrl(clinic)} target="_blank" rel="noopener noreferrer">
                  Построить маршрут
                  <ArrowUpRight />
                </a>
              ) : null}
              {mapsUrl ? (
                <a className="text-link" href={mapsUrl} target="_blank" rel="noopener noreferrer">
                  Открыть на карте
                  <ArrowUpRight />
                </a>
              ) : null}
            </div>
            <p className="visit-note">
              {hasCoords
                ? "Координаты: " + clinic.coords[1].toFixed(6) + ", " + clinic.coords[0].toFixed(6) + "."
                : "Схему проезда удобно посмотреть на карте."}{" "}
              Перед визитом лучше позвонить или написать: часы работы могут меняться.
            </p>
          </div>

          <figure className="map-card">
            {hasCoords && embed ? (
              <div className="map-visual">
                <iframe
                  src={embed}
                  title={"Карта: " + clinic.name + ", " + clinic.city + ", " + (clinic.street || clinic.address)}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                ></iframe>
              </div>
            ) : (
              <div className="map-visual map-placeholder">
                <div className="map-placeholder-inner">
                  <div className="map-placeholder-icon" aria-hidden="true">
                    <TileIcon kind="pin" />
                  </div>
                  <p className="map-placeholder-title">{clinic.city}</p>
                  <p className="map-placeholder-text">{clinic.street || clinic.address}</p>
                  {mapsUrl ? (
                    <a className="btn" href={mapsUrl} target="_blank" rel="noopener noreferrer">
                      Открыть на карте
                      <ArrowUpRight />
                    </a>
                  ) : null}
                </div>
              </div>
            )}
            <figcaption className="map-caption">
              {(clinic.street || clinic.address) + " · " + clinic.city}
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

function faqItems(clinic) {
  const socialNames = Array.from(new Set(clinic.socials.map((s) => SOCIAL_LABEL[s.type] || s.type)));
  const full = fullAddress(clinic);
  const items = [];
  items.push({
    q: "Где находится " + clinic.heroName + "?",
    a:
      "Адрес: " +
      full +
      ". Маршрут удобно построить по кнопке в разделе «Контакты» или открыть кофейню на карте.",
  });
  items.push({
    q: "Как связаться с кофейней?",
    a:
      "Позвоните по телефону " +
      clinic.phone +
      (socialNames.length ? " или напишите в " + socialNames.join(", ") + "." : ".") +
      " Форма на сайте демонстрационная и не отправляет заявки в кофейню.",
  });
  if (clinic.hours) {
    items.push({
      q: "Когда кофейня открыта?",
      a: "Кофейня работает " + clinic.hours + ". Перед визитом лучше позвонить по телефону " + clinic.phone + " или написать в мессенджер.",
    });
  }
  items.push({
    q: "Какой формат у кофейни?",
    a: "В карточке указаны категории: " + clinic.categories.join(", ") + ".",
  });
  if (clinic.rating != null) {
    items.push({
      q: "Какой рейтинг у кофейни?",
      a:
        "Рейтинг кофейни — " +
        formatRating(clinic.rating) +
        " из 5 по " +
        clinic.ratingCount +
        " " +
        plural(clinic.ratingCount, "оценке", "оценкам", "оценкам") +
        (clinic.reviews > 0
          ? ", отзывов — " + clinic.reviews + " " + plural(clinic.reviews, "отзыв", "отзыва", "отзывов")
          : "") +
        ". Средняя оценка посетителей.",
    });
  }
  items.push({
    q: "Как уточнить ассортимент и цены?",
    a:
      "Позвоните по телефону " +
      clinic.phone +
      (socialNames.length ? " или напишите в " + socialNames.join(", ") : "") +
      ". Ассортимент, цены и актуальные часы работы уточняйте там.",
  });
  return items;
}

function ClinicPage({ clinic }) {
  const siteRef = useRef(null);
  const heroRef = useRef(null);
  const titleRef = useRef(null);
  const sloganRef = useRef(null);
  const progressRef = useRef(null);
  const capsuleRef = useRef(null);
  useHeroMotion(heroRef, {
    title: titleRef,
    slogan: sloganRef,
    progress: progressRef,
    capsule: capsuleRef,
  });

  const lines = useMemo(() => heroLines(clinic.heroName), [clinic.heroName]);
  const titleStyle = useMemo(() => heroTitleStyle(lines), [lines]);
  const hasRating = clinic.rating != null;
  const socials = clinic.socials
    .map((s) => ({ ...s, url: safeUrl(s.url) }))
    .filter((s) => s.url);

  // Нумерация разделов: 01 — hero
  let counter = 1;
  const nServices = ++counter;
  const nAbout = ++counter;
  const nCare = ++counter;
  const nFeatures = ++counter;
  const nReviews = hasRating ? ++counter : 0;
  const nVisit = ++counter;
  const nCallback = ++counter;
  const nFaq = ++counter;

  const faq = useMemo(() => faqItems(clinic), [clinic]);
  const brand = brandClass(clinic.heroName);

  // Высота демо-плашки: герой заходит под неё, шапка и sticky-кадр выравниваются по факту.
  useEffect(() => {
    const site = siteRef.current;
    const bar = site && site.querySelector(".demo-bar");
    if (!site || !bar) return;
    const sync = () => site.style.setProperty("--bar-h", bar.offsetHeight + "px");
    sync();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(sync);
      ro.observe(bar);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  return (
    <div className="site" data-theme={clinic.theme || "mint"} ref={siteRef}>
      <a className="skip-link" href="#services">
        Перейти к содержанию
      </a>
      <div className="demo-bar" role="note">
        <strong>Демо-концепт.</strong> Не официальный сайт. Удалим по первой просьбе.
      </div>

      <main>
        <section className="hero" id="top" ref={heroRef} aria-labelledby="hero-title">
          <div className="hero-sticky">
            <div className="hero-backdrop" aria-hidden="true">
              <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" focusable="false">
                <defs>
                  <linearGradient id="arcA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ffe3d6" stopOpacity=".34" />
                    <stop offset=".55" stopColor="#ffb8b8" stopOpacity=".1" />
                    <stop offset="1" stopColor="#fff4ea" stopOpacity=".42" />
                  </linearGradient>
                  <linearGradient id="arcB" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#ffd3c4" stopOpacity=".2" />
                    <stop offset=".5" stopColor="#ff9c9c" stopOpacity=".05" />
                    <stop offset="1" stopColor="#ffe7d8" stopOpacity=".3" />
                  </linearGradient>
                  <radialGradient id="glow" cx="50%" cy="56%" r="58%">
                    <stop offset="0" stopColor="#ffffff" stopOpacity=".22" />
                    <stop offset=".65" stopColor="#ffffff" stopOpacity=".06" />
                    <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                    <stop offset=".05" stopColor="#fff" stopOpacity="0" />
                    <stop offset=".24" stopColor="#fff" />
                    <stop offset=".78" stopColor="#fff" />
                    <stop offset=".98" stopColor="#fff" stopOpacity="0" />
                  </linearGradient>
                  <mask id="arcMask">
                    <rect width="1440" height="900" fill="url(#fade)" />
                  </mask>
                </defs>
                <circle cx="730" cy="540" r="520" fill="url(#glow)" />
                <g mask="url(#arcMask)" fill="none" strokeLinecap="round">
                  <path d="M-180 780 C 170 380 760 220 1620 470" stroke="url(#arcA)" strokeWidth="190" />
                  <path d="M-120 610 C 300 170 900 70 1600 300" stroke="url(#arcB)" strokeWidth="140" />
                  <path d="M-80 910 C 430 520 1040 430 1580 640" stroke="url(#arcA)" strokeWidth="110" opacity=".7" />
                  <path d="M220 940 C 520 610 980 520 1600 720" stroke="url(#arcB)" strokeWidth="70" opacity=".8" />
                  <path d="M-160 350 C 200 70 660 -30 1140 120" stroke="url(#arcA)" strokeWidth="64" opacity=".5" />
                </g>
              </svg>
            </div>

            <header className="site-head">
              <a className={brand} href="#top" aria-label={clinic.heroName + ", наверх"}>
                {clinic.heroName}
                <span className="brand-plus" aria-hidden="true">
                  +
                </span>
              </a>
              <nav className="head-nav" aria-label="Основная навигация">
                <a href="#services">О кофейне</a>
                <a href="#about">Подробнее</a>
                {hasRating ? <a href="#reviews">Отзывы</a> : null}
                <a href="#visit">Контакты</a>
              </nav>
              <a className="head-cta" href={"tel:+" + clinic.phoneHref}>
                Позвонить
                <ArrowUpRight />
              </a>
            </header>

            <HeroScene heroRef={heroRef} accent={clinic.themeColor} />

            <h1 className="hero-title" id="hero-title" ref={titleRef} style={titleStyle}>
              {lines.map((line, i) => (
                <span className="hero-title-line" key={i}>
                  {line}
                </span>
              ))}
            </h1>

            <div className="hero-slogan" id="heroSlogan" ref={sloganRef}>
              <h2>
                Кофейня
                <br />
                <span className="hero-underline">{clinic.cityPrep}.</span>
              </h2>
              <div className="hero-slogan-row">
                <p className="hero-slogan-sub">
                  {clinic.street || clinic.address}
                  <br />
                  {clinic.phone}
                </p>
                <a className="hero-round" href="#visit" aria-label="Перейти к контактам">
                  <ArrowUpRight />
                </a>
              </div>
            </div>

            <div className="hero-bottom">
              <a className="hero-capsule" href="#services">
                <span className="capsule-icon" aria-hidden="true">
                  <ArrowDown />
                </span>
                <span className="capsule-text" data-capsule ref={capsuleRef}>
                  Листайте, чтобы узнать о кофейне
                </span>
              </a>
              <p className="hero-note">
                Кофейня
                <br />
                {clinic.cityPrep}
              </p>
            </div>
            <div className="hero-progress" id="heroProgress" ref={progressRef} aria-hidden="true"></div>
          </div>
        </section>

        <ServicesSection clinic={clinic} no={nServices} hasRating={hasRating} socials={socials} />
        <AboutSection clinic={{ ...clinic, socials }} no={nAbout} hasRating={hasRating} />
        <CareSection no={nCare} />
        <FeaturesSection clinic={clinic} no={nFeatures} hasRating={hasRating} />
        {hasRating ? <ReviewsSection clinic={clinic} no={nReviews} /> : null}
        <VisitSection clinic={clinic} no={nVisit} />
        <CallbackForm clinic={clinic} no={nCallback} />
        <section className="section faq" id="faq" aria-labelledby="faq-title">
          <div className="wrap">
            <SectionTop label="Частые вопросы" index={pad2(nFaq) + " / " + clinic.city} />
            <div className="faq-grid">
              <div className="faq-lead">
                <h2 className="display" id="faq-title">
                  Можно
                  <br />
                  <span className="display-muted">спросить.</span>
                </h2>
                <p className="faq-sub">
                  Коротко о том, что важно знать
                  <br />
                  до визита в «{clinic.heroName}».
                </p>
                <a className="text-link" href={"tel:+" + clinic.phoneHref}>
                  Позвонить: {clinic.phone}
                  <ArrowUpRight />
                </a>
              </div>
              <FaqList items={faq} />
            </div>
          </div>
        </section>
      </main>

      <footer className="site-foot">
        <div className="wrap">
          <div className="foot-top">
            <a className={brand} href="#top" aria-label={clinic.heroName + ", наверх"}>
              {clinic.heroName}
              <span className="brand-plus" aria-hidden="true">
                +
              </span>
            </a>
            <nav className="foot-nav" aria-label="Навигация в подвале">
              <a href="#services">Коротко</a>
              <a href="#about">О кофейне</a>
              <a href="#care">Кофе</a>
              <a href="#features">Факты</a>
              {hasRating ? <a href="#reviews">Отзывы</a> : null}
              <a href="#visit">Контакты</a>
              <a href="#callback">Заявка</a>
              <a href="#faq">Вопросы</a>
            </nav>
            <a className="foot-top-link" href="#top">
              Наверх
              <ArrowUp />
            </a>
          </div>
          <div className="foot-bottom">
            <p>
              {clinic.heroName} / Кофейня {clinic.cityPrep}
            </p>
            <p>Демо-концепт. Не официальный сайт. Удалим по первой просьбе.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ---------- Index of all demos ---------- */

function IndexPage() {
  return (
    <div className="site index-site" data-theme="mint">
      <div className="demo-bar" role="note">
        <strong>Демо-концепт.</strong> Не официальный сайт. Удалим по первой просьбе.
      </div>
      <main className="index-page">
        <div className="wrap">
          <header className="index-head">
            <p className="label">
              <span className="label-plus" aria-hidden="true">
                +
              </span>{" "}
              {CLINICS.length} демо-концептов
            </p>
            <h1 className="index-title">
              Кофейни
              <br />
              <span className="display-muted">России.</span>
            </h1>
            <p className="index-lead">
              Редакционные демо-сайты кофеен России: на первом экране — объёмные 3D-модели зерна, стаканчика и турки,
              дальше — информация о кофейне, рейтинг, отзывы, контакты и карта. Каждая страница закрыта от индексации и
              помечена как демо-концепт.
            </p>
          </header>
          <ol className="index-grid">
            {CLINICS.map((c) => (
              <li key={c.slug} className="index-item">
                <a href={"./" + c.slug + "/"} className="index-link">
                  <span className="index-num">{pad2(c.index)}</span>
                  <span className="index-body">
                    <span className="index-name">{c.heroName}</span>
                    <span className="index-meta">
                      {c.city}
                      {c.rating != null ? " · " + formatRating(c.rating) + " из 5" : ""}
                    </span>
                  </span>
                  <ArrowUpRight />
                </a>
              </li>
            ))}
          </ol>
          <footer className="index-foot">
            <p>Демо-концепты, не официальные сайты кофеен. Удалим по первой просьбе.</p>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  const slug = document.documentElement.dataset.slug || "";
  if (!slug) return <IndexPage />;
  const clinic = CLINICS.find((c) => c.slug === slug);
  if (!clinic) return <IndexPage />;
  return <ClinicPage clinic={clinic} />;
}
