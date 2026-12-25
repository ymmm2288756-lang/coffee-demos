import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import CLINICS_JSON from "../../data/clinics.json";
import "./style.css";

const slugs = new Set(CLINICS_JSON.clinics.map((c) => c.slug));
const fromHtml = document.documentElement.dataset.slug;
if (!fromHtml) {
  const segments = window.location.pathname.split("/").filter(Boolean);
  const last = segments[segments.length - 1] || "";
  if (slugs.has(last)) document.documentElement.dataset.slug = last;
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
