/**
 * Server-only NORVIL confidential pricing, house catalog, company profile, and logo.
 *
 * IMPORTANT: Never import this file from client components.
 * Client components receive this payload strictly from GET /api/norvil-configurator/bootstrap
 * after RS256 Firebase ID Token verification for norvil.ndm.pl@gmail.com or owner admin.
 */

import { NORVIL_LOGO_BASE64 } from "./norvilLogoServer";
import type {
  NorvilCompanyData,
  NorvilModelSpec,
  NorvilPricingRates,
} from "./norvilTypes";

export const NORVIL_COMPANY_ALLOWED_EMAILS = ["norvil.ndm.pl@gmail.com"] as const;

export const NORVIL_SERVER_COMPANY_DATA: NorvilCompanyData = {
  brandName: "NORVIL DOMY MODULOWE",
  tagline: "NORVIL | Nowoczesne Domy Modulowe",
  warrantyText: "240 miesiecy gwarancji na szkielet konstrukcyjny",
  showroomAddress: "Lazy, al. Krakowska 168, 05-552",
  phone1: "+48 533 950 185",
  phone2: "+48 534 011 078",
  email: "norvil.ndm.pl@gmail.com",
  nip: "",
};

export const NORVIL_SERVER_HOUSE_MODELS: NorvilModelSpec[] = [
  {
    id: "m35",
    name: "35 m2 Kompakt",
    area: 35,
    usableAreaPUM: 30.1,
    modulesCount: 1,
    dimensions: "3.5 x 10.0 m",
    recommendedTrucks: 1,
    badge: "Bez Pozwolenia",
    description: "1 modul fabryczny · Idealny pod wynajem krotkoterminowy lub domek letniskowy.",
  },
  {
    id: "m48",
    name: "48 m2 Comfort",
    area: 48,
    usableAreaPUM: 41.3,
    modulesCount: 2,
    dimensions: "6.0 x 8.0 m",
    recommendedTrucks: 2,
    description: "2 moduly fabryczne · Kompaktowy dom caloroczny z 2 sypialniami.",
  },
  {
    id: "m55",
    name: "55 m2 Optimum",
    area: 55,
    usableAreaPUM: 47.3,
    modulesCount: 2,
    dimensions: "6.5 x 8.5 m",
    recommendedTrucks: 2,
    badge: "Bestseller",
    description: "2 moduly fabryczne · Najpopularniejszy model dla pary lub rodziny 2+1.",
  },
  {
    id: "m70",
    name: "70 m2 Rodzinny",
    area: 70,
    usableAreaPUM: 60.2,
    modulesCount: 2,
    dimensions: "7.0 x 10.0 m",
    recommendedTrucks: 2,
    badge: "Prosta Procedura",
    description: "2 moduly fabryczne · Zgloszenie budowlane do 70 m2 powierzchni zabudowy.",
  },
  {
    id: "m85",
    name: "85 m2 Grand",
    area: 85,
    usableAreaPUM: 73.1,
    modulesCount: 3,
    dimensions: "8.5 x 10.0 m",
    recommendedTrucks: 3,
    description: "3 moduly fabryczne · Przestronny salon z aneksem i 3 niezalezne sypialnie.",
  },
  {
    id: "m100",
    name: "100 m2 Rezydencja",
    area: 100,
    usableAreaPUM: 86.0,
    modulesCount: 3,
    dimensions: "10.0 x 10.0 m",
    recommendedTrucks: 3,
    description: "3 moduly fabryczne · Komfortowy dom parterowy z podwojna lazienka i spizarnia.",
  },
  {
    id: "m110",
    name: "110 m2 Villa XL",
    area: 110,
    usableAreaPUM: 94.6,
    modulesCount: 3,
    dimensions: "10.0 x 11.0 m",
    recommendedTrucks: 3,
    badge: "Villa Premium",
    description: "3 moduly fabryczne · Nowoczesna strefa dzienna z antresola lub poddaszem.",
  },
  {
    id: "m150",
    name: "150 m2 Master Villa",
    area: 150,
    usableAreaPUM: 129.0,
    modulesCount: 4,
    dimensions: "12.0 x 12.5 m",
    recommendedTrucks: 4,
    badge: "Rezydencja",
    description: "4 moduly fabryczne · Luksusowa rezydencja caloroczna dla wymagajacych.",
  },
];

export const NORVIL_SERVER_DEFAULT_PRICING_RATES: NorvilPricingRates = {
  baseM2Price: {
    pod_klucz: 3150,
    deweloperski: 2650,
  },
  insulationM2Diff: {
    wt2021: 0,
    rekreacyjny: -150,
  },
  storeyMultiplier: {
    parter: 1,
    poddasze: 1.5,
    pietro: 2,
  },
  architect: {
    letniskowy: 4500,
    mieszkalny_70: 16000,
    mieszkalny_120: 17000,
    premium: 20000,
    wlasny: 0,
  },
  radiatorUnit: 514,
  acUnit: 3050,
  underfloorHeatingM2: 187,
  foundationM2Price: {
    slupy: 350,
    lawy: 600,
    plyta: 750,
    brak: 0,
  },
  bathroom: {
    podstawowy: 14000,
    premium: 20000,
    brak: 0,
  },
  coveredTerraceM2Price: 1500,
  openTerraceM2Price: 1000,
  transportKmPerTruck: 25,
  furniture: {
    kuchnia: 15000,
    kuchnia_meble: 23000,
    meble: 8000,
    brak: 0,
  },
  fireplace: {
    koza: 9500,
    przygotowanie: 3300,
    brak: 0,
  },
  roofMpzpM2Price: 300,
  globalDiscountAmount: 0,
};

export const NORVIL_SERVER_DEFAULT_ITEM_VAT_RATES: Record<string, number> = {
  base_construction: 0.23,
  architect: 0.23,
  radiators: 0.23,
  ac: 0.23,
  underfloor_heating: 0.23,
  foundation: 0.23,
  bathroom: 0.23,
  terrace_covered: 0.23,
  terrace_open: 0.23,
  transport: 0.23,
  furniture: 0.23,
  fireplace: 0.23,
  roof: 0.23,
  custom_discount: 0.23,
  special_discount: 0.23,
  final_offer_discount: 0.23,
  rates_global_discount: 0.23,
};

export const NORVIL_SERVER_LOGO_DATA_URL = NORVIL_LOGO_BASE64;
