const Settings = require("../models/Settings");

// Seed default brand (ISKCON Ujjain). Used when no global default is saved,
// and as the base that the saved default and per-campaign overrides merge over.
const DEFAULT_BRAND = {
  name: "ISKCON Ujjain",
  logo: "https://iskconujjaindonation.com/wp-content/uploads/2023/12/cropped-MEHARUN_NEW-LOGO-ISKCON-1001x1024.png",
  email: "iyfcentral@iskconujjain.com",
  phone: "+91 76929 32955",
  address: "ISKCON Temple, Ujjain, Madhya Pradesh, India",
};

const FIELDS = ["name", "logo", "email", "phone", "address"];

function sanitizeBranding(b) {
  b = b || {};
  const pick = (v) => (typeof v === "string" ? v.trim() : "");
  const out = {};
  for (const k of FIELDS) out[k] = pick(b[k]);
  return out;
}

// Overlay non-empty override fields on top of a base brand
function mergeOver(base, override) {
  const o = override || {};
  const out = { ...base };
  for (const k of FIELDS) if (o[k]) out[k] = o[k];
  return out;
}

async function getDefaultBrand() {
  const setting = await Settings.findOne({ key: "brandDefault" });
  return mergeOver(DEFAULT_BRAND, setting && setting.value);
}

// Independent home-page / platform identity (अर्पणम्). Editable from admin; falls back to this seed.
const PLATFORM_SEED = {
  name: "अर्पणम्",
  logo: "/logo.svg",
  email: "inspiremanit@gmail.com",
  phone: "",
  address: "",
};
async function getPlatformBrand() {
  const setting = await Settings.findOne({ key: "platformBrand" });
  return mergeOver(PLATFORM_SEED, setting && setting.value);
}

// Global default brand, with this campaign's overrides applied on top
async function resolveBrand(campaign) {
  const def = await getDefaultBrand();
  return mergeOver(def, campaign && campaign.branding);
}

module.exports = { DEFAULT_BRAND, PLATFORM_SEED, FIELDS, sanitizeBranding, getDefaultBrand, getPlatformBrand, resolveBrand };
