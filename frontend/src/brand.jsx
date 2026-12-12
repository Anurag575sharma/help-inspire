import { createContext, useContext, useState, useEffect, useCallback } from "react";
import api from "./api";

// Fallback brand (ISKCON Ujjain) if the backend default hasn't loaded yet.
export const FALLBACK_BRAND = {
  name: "ISKCON Ujjain",
  logo: "https://iskconujjaindonation.com/wp-content/uploads/2023/12/cropped-MEHARUN_NEW-LOGO-ISKCON-1001x1024.png",
  email: "iyfcentral@iskconujjain.com",
  phone: "+91 76929 32955",
  address: "ISKCON Temple, Ujjain, Madhya Pradesh, India",
};

const FIELDS = ["name", "logo", "email", "phone", "address"];

// Independent identity for the home page / global chrome when not viewing a campaign.
// Not tied to the campaign default brand. Edit here to rename the platform.
export const PLATFORM_BRAND = {
  name: "अर्पणम्",
  logo: "/logo.svg",
  email: "inspiremanit@gmail.com",
  phone: "",
  address: "",
};

// Overlay a campaign's non-empty branding overrides on top of the default brand.
export function resolveBrand(defaultBrand, override) {
  const base = { ...FALLBACK_BRAND, ...(defaultBrand || {}) };
  const o = override || {};
  for (const k of FIELDS) if (o[k]) base[k] = o[k];
  return base;
}

const BrandContext = createContext(null);

export function useBrand() {
  return useContext(BrandContext);
}

export function BrandProvider({ children }) {
  const [defaultBrand, setDefaultBrand] = useState(FALLBACK_BRAND);
  const [platformBrand, setPlatformBrand] = useState(PLATFORM_BRAND);
  const [activeBrand, setActiveBrand] = useState(null);

  useEffect(() => {
    api.get("/settings/brand-default")
      .then(({ data }) => setDefaultBrand({ ...FALLBACK_BRAND, ...data }))
      .catch(() => {});
    api.get("/settings/platform-brand")
      .then(({ data }) => setPlatformBrand({ ...PLATFORM_BRAND, ...data }))
      .catch(() => {});
  }, []);

  // A campaign page sets its resolved brand as active; other pages clear it (null = use default).
  const setBrand = useCallback((b) => setActiveBrand(b), []);

  // Chrome shows the campaign's brand when on a campaign, otherwise the independent platform brand.
  // defaultBrand is kept only as the fallback that campaign pages merge their overrides over.
  const value = { brand: activeBrand || platformBrand, defaultBrand, setActiveBrand: setBrand };
  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>;
}
