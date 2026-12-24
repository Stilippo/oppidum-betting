/* ============================================================
   OPPIDUM BET — Serie C Girone 6 (C.R. Sardegna)
   Stagione 2026–2027 (18 giornate ufficiali)
   - Blocco automatico scommesse al fischio d'inizio (kickoffIso)
   - Classifica provvisoria, Calendario e Statistiche Giocatori
   - Scommettitore 1..5 e calendario ufficiale con quote AI
   ============================================================ */

const STORAGE_KEYS = {
  USERS: "oppidum_season_users_v18",
  CURRENT_USER: "oppidum_season_current_user_v18",
  CURRENT_USER_NAME: "oppidum_season_current_user_name_v18",
  BETS: "oppidum_season_bets_v18",
  MATCHES: "oppidum_season_matches_v29",
  APPEARANCES_REF: "oppidum_season_hist_apps_v18",
  STATE_UPDATED_AT: "oppidum_season_updated_at_v18",
  DRAFT_SLIP: "oppidum_season_draft_slip_v18",
  PENDING_SYNC: "oppidum_season_pending_sync_v18"
};

const SUPABASE_URL = "https://goktljwlqqojkneculiv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_bcMZ8ibbQbE7zY82Rk1C2Q_IkCYiiKi";
const STARTING_CREDITS = 100;
const MIN_VALID_ODD = 1.08; // Esclude quote troppo vicine a 1.00 (< 1.08)

const LEGACY_USER_BASELINES = {
  u_1: { credits: 145, wins: 2, losses: 0, totalStaked: 30, totalWon: 75 },
  u_2: { credits: 120, wins: 1, losses: 1, totalStaked: 25, totalWon: 45 },
  u_3: { credits: 100, wins: 0, losses: 0, totalStaked: 0,  totalWon: 0  },
  u_4: { credits: 90,  wins: 0, losses: 1, totalStaked: 10, totalWon: 0  },
  u_5: { credits: 80,  wins: 0, losses: 1, totalStaked: 20, totalWon: 0  }
};
const SEED_SLIP_IDS = new Set(["slip_ex_1", "slip_ex_2", "slip_ex_3"]);

// Fallback in memoria per Safari Privato / WebView in-app (es. WhatsApp) dove localStorage può lanciare SecurityError
const memoryStorageFallback = new Map();

function safeStorageGet(key) {
  try {
    const val = localStorage.getItem(key);
    if (val !== null) return val;
  } catch (e) {}
  return memoryStorageFallback.has(key) ? memoryStorageFallback.get(key) : null;
}

function safeStorageSet(key, val) {
  const s = String(val);
  try {
    localStorage.setItem(key, s);
  } catch (e) {}
  memoryStorageFallback.set(key, s);
}

function safeStorageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch (e) {}
  memoryStorageFallback.delete(key);
}

function normUserName(name) {
  return String(name ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

// ============================================================
// 1. GIRONE 6 — C.R. SARDEGNA (QUESTA STAGIONE)
// ============================================================
const GIRONE_6_TEAMS = [
  "ANACONDA PALLANUOTO",
  "ANTARES N e PN LATINA",
  "AQUADEMIA",
  "BABEL",
  "CENTUMCELLAE PALLANUOTO",
  "LAZIO PALLANUOTO",
  "OPPIDUM SPORT CAGLIARI",
  "R.N. CAGLIARI",
  "VILLA AURELIA S.C.",
  "ZERO9 TEAM"
];

const HISTORICAL_AI_REFERENCE = {
  teamsStrength: {
    "Bellator Frusino":        { gf: 277, ga: 185, note: "Avversaria di vertice · Attacco molto prolifico" },
    "De Virtute Roma":         { gf: 263, ga: 192, note: "Formazione capitolina solida e ben strutturata" },
    "RN Cagliari":             { gf: 214, ga: 162, note: "Derby cittadino di Cagliari · Sfida ad alta intensità" },
    "R.N. CAGLIARI":           { gf: 214, ga: 162, note: "Derby cittadino di Cagliari · Sfida ad alta intensità" },
    "Castelli Romani":         { gf: 217, ga: 207, note: "Compagine laziale dal ritmo elevato" },
    "Aqvaroma":                { gf: 207, ga: 196, note: "Squadra romana ostica ed equilibrata" },
    "RN Roma Vis Nova":        { gf: 219, ga: 227, note: "Sfida aperta contro la formazione romana" },
    "Anaconda PN":             { gf: 204, ga: 210, note: "Incontro equilibrato e combattuto su ogni pallone" },
    "ANACONDA PALLANUOTO":     { gf: 204, ga: 210, note: "Incontro equilibrato e combattuto su ogni pallone" },
    "Imperium":                { gf: 179, ga: 220, note: "Match importante contro la formazione laziale" },
    "Promogest Quartu SE":     { gf: 172, ga: 285, note: "Derby sardo · Sfida sentita in vasca" },
    "LAZIO PALLANUOTO":        { gf: 192, ga: 205, note: "Neopromossa Serie D (2ª Play Off · 12 pt · 81 GF / 57 GS)" },
    "CENTUMCELLAE PALLANUOTO": { gf: 175, ga: 220, prevPts: 18, note: "7ª Girone 6 (18 pt · 175 GF / 220 GS) · Sfida alla portata" },
    "ZERO9 TEAM":              { gf: 246, ga: 174, prevPts: 48, note: "1ª Girone 6 (48 pt · 246 GF / 174 GS · Play Off) · Corazzata" },
    "VILLA AURELIA S.C.":      { gf: 193, ga: 228, prevPts: 17, note: "8ª Girone 6 (17 pt · 193 GF / 228 GS) · Scontro diretto" },
    "ANTARES N e PN LATINA":   { gf: 260, ga: 221, prevPts: 42, note: "3ª Girone 6 (42 pt · 260 GF / 221 GS) · Attacco super prolifico" },
    "BABEL":                   { gf: 190, ga: 214, note: "Neopromossa Serie D (1ª Play Off · 12 pt · 78 GF / 57 GS)" },
    "AQUADEMIA":               { gf: 213, ga: 195, prevPts: 30, note: "4ª Girone 6 (30 pt · 213 GF / 195 GS) · Squadra solida" },
    "Oppidum S. Cagliari":     { gf: 149, ga: 247, note: "Oppidum Sport Cagliari · Piscina Terramaini" },
    "OPPIDUM SPORT CAGLIARI":  { gf: 149, ga: 247, note: "Oppidum Sport Cagliari · Piscina Terramaini" }
  },
  // Rosa Ufficiale Nuova Stagione (20 giocatori):
  // - Portieri: Atzeni, Faret
  // - Centroboa: Piras, Ballestri, Pittotti
  // - Difensori: Pilia FL (Capitano), Morzetti, Pieroni
  // - Esterni / Fasce: De Giudici (Vice Capitano) e tutti gli altri
  roster: [
    { id: "atzeni",     name: "ATZENI",     role: "Portiere",  isGk: true,  histGoals: 0,  histFouls: 1,  histApps: 18, note: "Portiere" },
    { id: "faret",      name: "FARET",      role: "Portiere",  isGk: true,  histGoals: 0,  histFouls: 1,  histApps: 18, note: "Portiere" },
    { id: "melis",      name: "MELIS",      role: "Fascia",    isGk: false, histGoals: 34, histFouls: 16, histApps: 18, note: "Giocatore di Fascia" },
    { id: "piras",      name: "PIRAS",      role: "Centroboa", isGk: false, histGoals: 24, histFouls: 22, histApps: 18, note: "Centroboa" },
    { id: "de_giudici", name: "DE GIUDICI", role: "Fascia",    isGk: false, histGoals: 18, histFouls: 15, histApps: 16, note: "Vice Capitano · Fascia", leadership: "Vice Capitano" },
    { id: "sacco",      name: "SACCO G",    role: "Fascia",    isGk: false, histGoals: 12, histFouls: 18, histApps: 16, note: "Giocatore di Fascia" },
    { id: "ballestri",  name: "BALLESTRI",  role: "Centroboa", isGk: false, histGoals: 10, histFouls: 19, histApps: 15, note: "Centroboa" },
    { id: "petretto",   name: "PETRETTO",   role: "Fascia",    isGk: false, histGoals: 7,  histFouls: 14, histApps: 15, note: "Giocatore di Fascia" },
    { id: "erriu",      name: "ERRIU",      role: "Fascia",    isGk: false, histGoals: 6,  histFouls: 12, histApps: 14, note: "Giocatore di Fascia" },
    { id: "cannas",     name: "CANNAS",     role: "Fascia",    isGk: false, histGoals: 5,  histFouls: 13, histApps: 14, note: "Giocatore di Fascia" },
    { id: "pilia_fl",   name: "PILIA FL",   role: "Difensore", isGk: false, histGoals: 3,  histFouls: 21, histApps: 12, note: "Capitano · Difensore", leadership: "Capitano" },
    { id: "troncia",    name: "TRONCIA",    role: "Fascia",    isGk: false, histGoals: 3,  histFouls: 11, histApps: 12, note: "Giocatore di Fascia" },
    { id: "pieroni",    name: "PIERONI",    role: "Difensore", isGk: false, histGoals: 2,  histFouls: 16, histApps: 10, note: "Difensore" },
    { id: "pilia_fb",   name: "PILIA FB",   role: "Fascia",    isGk: false, histGoals: 1,  histApps: 10, histFouls: 9,  note: "Giocatore di Fascia" },
    { id: "morzetti",   name: "MORZETTI",   role: "Difensore", isGk: false, histGoals: 0,  histFouls: 13, histApps: 8,  note: "Difensore" },
    { id: "murtas",     name: "MURTAS",     role: "Fascia",    isGk: false, histGoals: 0,  histFouls: 7,  histApps: 8,  note: "Giocatore di Fascia" },
    { id: "orru",       name: "ORRÙ",       role: "Fascia",    isGk: false, histGoals: 0,  histFouls: 7,  histApps: 8,  note: "Giocatore di Fascia" },
    { id: "pittotti",   name: "PITTOTTI",   role: "Centroboa", isGk: false, histGoals: 0,  histFouls: 1,  histApps: 1,  note: "Centroboa" },
    { id: "olla",       name: "OLLA",       role: "Fascia",    isGk: false, histGoals: 0,  histFouls: 0,  histApps: 0,  note: "Giocatore di Fascia" },
    { id: "sacco_a",    name: "SACCO A",    role: "Fascia",    isGk: false, histGoals: 0,  histFouls: 0,  histApps: 0,  note: "Giocatore di Fascia" }
  ],
  officialMatchReports: {
    1: {
      scoreHome: 15,
      scoreAway: 12,
      partials: ["4-2", "6-4", "4-4", "1-2"],
      presentPlayerIds: ["atzeni", "sacco", "cannas", "piras", "morzetti", "petretto", "pieroni", "ballestri", "troncia", "pilia_fl", "erriu", "pittotti", "faret", "olla", "sacco_a"],
      playerGoals: { piras: 4, sacco: 3, troncia: 2, ballestri: 1, erriu: 1, morzetti: 1 },
      playerFouls: { pilia_fl: 2, morzetti: 2, sacco: 1, piras: 1, pittotti: 1, cannas: 1 },
      scorerDetails: "Piras 4 (1 rig.), Sacco G 3 (1 rig.), Troncia 2, Ballestri 1 (beduina), Erriu 1, Morzetti 1",
      foulDetails: "Pilia FL 2, Morzetti 2, Sacco G 1, Piras 1, Pittotti 1, Cannas 1 · Ammonizione squadra (3°T)",
      teamFoulNote: "Ammonizione squadra (3°T)",
      specialOutcomes: {
        gk_atzeni_goal: false,
        gk_faret_goal: false,
        gk_rigore: false,
        gk_clean_q: false,
        gol_olla_esordio: false,
        gol_pittotti_gol: false,
        gol_melis_lob: false
      }
    }
  },
  officialCalendar: [
    {
      day: 1,
      leg: "Andata",
      matches: [
        { dateLabel: "19 dic 2026", shortDate: "19 dic", time: "17:30", kickoffIso: "2026-12-19T17:30:00+01:00", venue: "Comunale, Dolianova (CA)", home: "R.N. CAGLIARI", away: "OPPIDUM SPORT CAGLIARI", scoreHome: 15, scoreAway: 12 },
        { dateLabel: "19 dic 2026", shortDate: "19 dic", time: "18:30", kickoffIso: "2026-12-19T18:30:00+01:00", venue: "Zero9, Roma", home: "ZERO9 TEAM", away: "VILLA AURELIA S.C.", scoreHome: 18, scoreAway: 9 },
        { dateLabel: "19 dic 2026", shortDate: "19 dic", time: "20:30", kickoffIso: "2026-12-19T20:30:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "ANACONDA PALLANUOTO", away: "AQUADEMIA", scoreHome: 13, scoreAway: 17 },
        { dateLabel: "19 dic 2026", shortDate: "19 dic", time: "21:45", kickoffIso: "2026-12-19T21:45:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "LAZIO PALLANUOTO", away: "CENTUMCELLAE PALLANUOTO", scoreHome: 9, scoreAway: 13 },
        { dateLabel: "24 feb 2027", shortDate: "24 feb", time: "19:30", kickoffIso: "2027-02-24T19:30:00+01:00", venue: "Babel, Roma", home: "BABEL", away: "ANTARES N e PN LATINA", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 2,
      leg: "Andata",
      matches: [
        { dateLabel: "09 gen 2027", shortDate: "09 gen", time: "15:30", kickoffIso: "2027-01-09T15:30:00+01:00", venue: "G. Sicbaldi, Cagliari", home: "R.N. CAGLIARI", away: "VILLA AURELIA S.C.", scoreHome: null, scoreAway: null },
        { dateLabel: "09 gen 2027", shortDate: "09 gen", time: "16:00", kickoffIso: "2027-01-09T16:00:00+01:00", venue: "Babel, Roma", home: "BABEL", away: "ANACONDA PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "09 gen 2027", shortDate: "09 gen", time: "17:00", kickoffIso: "2027-01-09T17:00:00+01:00", venue: "Wellness Town, Roma", home: "CENTUMCELLAE PALLANUOTO", away: "ZERO9 TEAM", scoreHome: null, scoreAway: null },
        { dateLabel: "09 gen 2027", shortDate: "09 gen", time: "20:00", kickoffIso: "2027-01-09T20:00:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "LAZIO PALLANUOTO", away: "ANTARES N e PN LATINA", scoreHome: null, scoreAway: null },
        { dateLabel: "16 gen 2027", shortDate: "16 gen", time: "15:30", kickoffIso: "2027-01-16T15:30:00+01:00", venue: "G. Sicbaldi, Cagliari", home: "OPPIDUM SPORT CAGLIARI", away: "AQUADEMIA", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 3,
      leg: "Andata",
      matches: [
        { dateLabel: "09 gen 2027", shortDate: "09 gen", time: "18:00", kickoffIso: "2027-01-09T18:00:00+01:00", venue: "G. Sicbaldi, Cagliari", home: "OPPIDUM SPORT CAGLIARI", away: "VILLA AURELIA S.C.", scoreHome: null, scoreAway: null },
        { dateLabel: "16 gen 2027", shortDate: "16 gen", time: "17:00", kickoffIso: "2027-01-16T17:00:00+01:00", venue: "Babel, Roma", home: "BABEL", away: "CENTUMCELLAE PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "16 gen 2027", shortDate: "16 gen", time: "18:30", kickoffIso: "2027-01-16T18:30:00+01:00", venue: "G. Sicbaldi, Cagliari", home: "R.N. CAGLIARI", away: "AQUADEMIA", scoreHome: null, scoreAway: null },
        { dateLabel: "16 gen 2027", shortDate: "16 gen", time: "18:45", kickoffIso: "2027-01-16T18:45:00+01:00", venue: "Zero9, Roma", home: "LAZIO PALLANUOTO", away: "ANACONDA PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "16 gen 2027", shortDate: "16 gen", time: "19:00", kickoffIso: "2027-01-16T19:00:00+01:00", venue: "Comunale 33x21, Latina", home: "ANTARES N e PN LATINA", away: "ZERO9 TEAM", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 4,
      leg: "Andata",
      matches: [
        { dateLabel: "23 gen 2027", shortDate: "23 gen", time: "14:00", kickoffIso: "2027-01-23T14:00:00+01:00", venue: "Stadio del Nuoto, Anzio (RM)", home: "AQUADEMIA", away: "CENTUMCELLAE PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "23 gen 2027", shortDate: "23 gen", time: "15:30", kickoffIso: "2027-01-23T15:30:00+01:00", venue: "G. Sicbaldi, Cagliari", home: "OPPIDUM SPORT CAGLIARI", away: "LAZIO PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "23 gen 2027", shortDate: "23 gen", time: "17:00", kickoffIso: "2027-01-23T17:00:00+01:00", venue: "G. Sicbaldi, Cagliari", home: "R.N. CAGLIARI", away: "BABEL", scoreHome: null, scoreAway: null },
        { dateLabel: "23 gen 2027", shortDate: "23 gen", time: "19:00", kickoffIso: "2027-01-23T19:00:00+01:00", venue: "Comunale 33x21, Latina", home: "ANTARES N e PN LATINA", away: "VILLA AURELIA S.C.", scoreHome: null, scoreAway: null },
        { dateLabel: "23 gen 2027", shortDate: "23 gen", time: "21:00", kickoffIso: "2027-01-23T21:00:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "ANACONDA PALLANUOTO", away: "ZERO9 TEAM", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 5,
      leg: "Andata",
      matches: [
        { dateLabel: "30 gen 2027", shortDate: "30 gen", time: "15:30", kickoffIso: "2027-01-30T15:30:00+01:00", venue: "G. Sicbaldi, Cagliari", home: "OPPIDUM SPORT CAGLIARI", away: "ZERO9 TEAM", scoreHome: null, scoreAway: null },
        { dateLabel: "30 gen 2027", shortDate: "30 gen", time: "17:00", kickoffIso: "2027-01-30T17:00:00+01:00", venue: "Stadio del Nuoto, Anzio (RM)", home: "AQUADEMIA", away: "VILLA AURELIA S.C.", scoreHome: null, scoreAway: null },
        { dateLabel: "30 gen 2027", shortDate: "30 gen", time: "17:00", kickoffIso: "2027-01-30T17:00:00+01:00", venue: "Wellness Town, Roma", home: "CENTUMCELLAE PALLANUOTO", away: "ANTARES N e PN LATINA", scoreHome: null, scoreAway: null },
        { dateLabel: "30 gen 2027", shortDate: "30 gen", time: "18:30", kickoffIso: "2027-01-30T18:30:00+01:00", venue: "G. Sicbaldi, Cagliari", home: "R.N. CAGLIARI", away: "ANACONDA PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "03 feb 2027", shortDate: "03 feb", time: "20:30", kickoffIso: "2027-02-03T20:30:00+01:00", venue: "Babel, Roma", home: "BABEL", away: "LAZIO PALLANUOTO", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 6,
      leg: "Andata",
      matches: [
        { dateLabel: "06 feb 2027", shortDate: "06 feb", time: "16:15", kickoffIso: "2027-02-06T16:15:00+01:00", venue: "SdN Casaleno, Frosinone", home: "LAZIO PALLANUOTO", away: "R.N. CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "06 feb 2027", shortDate: "06 feb", time: "17:00", kickoffIso: "2027-02-06T17:00:00+01:00", venue: "Wellness Town, Roma", home: "ANACONDA PALLANUOTO", away: "OPPIDUM SPORT CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "06 feb 2027", shortDate: "06 feb", time: "18:30", kickoffIso: "2027-02-06T18:30:00+01:00", venue: "Zero9, Roma", home: "ZERO9 TEAM", away: "BABEL", scoreHome: null, scoreAway: null },
        { dateLabel: "06 feb 2027", shortDate: "06 feb", time: "19:00", kickoffIso: "2027-02-06T19:00:00+01:00", venue: "Comunale 33x21, Latina", home: "ANTARES N e PN LATINA", away: "AQUADEMIA", scoreHome: null, scoreAway: null },
        { dateLabel: "07 feb 2027", shortDate: "07 feb", time: "00:00", timeTbd: true, kickoffIso: "2027-02-07T00:00:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "VILLA AURELIA S.C.", away: "CENTUMCELLAE PALLANUOTO", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 7,
      leg: "Andata",
      matches: [
        { dateLabel: "13 feb 2027", shortDate: "13 feb", time: "17:00", kickoffIso: "2027-02-13T17:00:00+01:00", venue: "Babel, Roma", home: "BABEL", away: "AQUADEMIA", scoreHome: null, scoreAway: null },
        { dateLabel: "13 feb 2027", shortDate: "13 feb", time: "17:00", kickoffIso: "2027-02-13T17:00:00+01:00", venue: "Comunale 33x21, Latina", home: "ANTARES N e PN LATINA", away: "R.N. CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "13 feb 2027", shortDate: "13 feb", time: "17:00", kickoffIso: "2027-02-13T17:00:00+01:00", venue: "Wellness Town, Roma", home: "CENTUMCELLAE PALLANUOTO", away: "OPPIDUM SPORT CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "13 feb 2027", shortDate: "13 feb", time: "18:30", kickoffIso: "2027-02-13T18:30:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "VILLA AURELIA S.C.", away: "ANACONDA PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "13 feb 2027", shortDate: "13 feb", time: "18:30", kickoffIso: "2027-02-13T18:30:00+01:00", venue: "Zero9, Roma", home: "ZERO9 TEAM", away: "LAZIO PALLANUOTO", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 8,
      leg: "Andata",
      matches: [
        { dateLabel: "20 feb 2027", shortDate: "20 feb", time: "14:00", kickoffIso: "2027-02-20T14:00:00+01:00", venue: "Stadio del Nuoto, Anzio (RM)", home: "AQUADEMIA", away: "ZERO9 TEAM", scoreHome: null, scoreAway: null },
        { dateLabel: "20 feb 2027", shortDate: "20 feb", time: "16:45", kickoffIso: "2027-02-20T16:45:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "LAZIO PALLANUOTO", away: "VILLA AURELIA S.C.", scoreHome: null, scoreAway: null },
        { dateLabel: "20 feb 2027", shortDate: "20 feb", time: "17:00", kickoffIso: "2027-02-20T17:00:00+01:00", venue: "Wellness Town, Roma", home: "CENTUMCELLAE PALLANUOTO", away: "R.N. CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "20 feb 2027", shortDate: "20 feb", time: "17:00", kickoffIso: "2027-02-20T17:00:00+01:00", venue: "Babel, Roma", home: "BABEL", away: "OPPIDUM SPORT CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "20 feb 2027", shortDate: "20 feb", time: "21:00", kickoffIso: "2027-02-20T21:00:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "ANACONDA PALLANUOTO", away: "ANTARES N e PN LATINA", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 9,
      leg: "Andata",
      matches: [
        { dateLabel: "27 feb 2027", shortDate: "27 feb", time: "15:30", kickoffIso: "2027-02-27T15:30:00+01:00", venue: "G. Sicbaldi, Cagliari", home: "OPPIDUM SPORT CAGLIARI", away: "ANTARES N e PN LATINA", scoreHome: null, scoreAway: null },
        { dateLabel: "27 feb 2027", shortDate: "27 feb", time: "17:00", kickoffIso: "2027-02-27T17:00:00+01:00", venue: "Stadio del Nuoto, Anzio (RM)", home: "AQUADEMIA", away: "LAZIO PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "27 feb 2027", shortDate: "27 feb", time: "18:30", kickoffIso: "2027-02-27T18:30:00+01:00", venue: "G. Sicbaldi, Cagliari", home: "R.N. CAGLIARI", away: "ZERO9 TEAM", scoreHome: null, scoreAway: null },
        { dateLabel: "27 feb 2027", shortDate: "27 feb", time: "19:45", kickoffIso: "2027-02-27T19:45:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "VILLA AURELIA S.C.", away: "BABEL", scoreHome: null, scoreAway: null },
        { dateLabel: "27 feb 2027", shortDate: "27 feb", time: "21:00", kickoffIso: "2027-02-27T21:00:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "ANACONDA PALLANUOTO", away: "CENTUMCELLAE PALLANUOTO", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 10,
      leg: "Ritorno",
      matches: [
        { dateLabel: "03 apr 2027", shortDate: "03 apr", time: "14:00", kickoffIso: "2027-04-03T14:00:00+02:00", venue: "Stadio del Nuoto, Anzio (RM)", home: "AQUADEMIA", away: "ANACONDA PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "03 apr 2027", shortDate: "03 apr", time: "17:00", kickoffIso: "2027-04-03T17:00:00+02:00", venue: "G. Sicbaldi, Cagliari", home: "OPPIDUM SPORT CAGLIARI", away: "R.N. CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "03 apr 2027", shortDate: "03 apr", time: "18:30", kickoffIso: "2027-04-03T18:30:00+02:00", venue: "Wellness Town, Roma", home: "CENTUMCELLAE PALLANUOTO", away: "LAZIO PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "03 apr 2027", shortDate: "03 apr", time: "19:00", kickoffIso: "2027-04-03T19:00:00+02:00", venue: "Comunale 33x21, Latina", home: "ANTARES N e PN LATINA", away: "BABEL", scoreHome: null, scoreAway: null },
        { dateLabel: "03 apr 2027", shortDate: "03 apr", time: "21:00", kickoffIso: "2027-04-03T21:00:00+02:00", venue: "Le Cupole (Acilia), Roma", home: "VILLA AURELIA S.C.", away: "ZERO9 TEAM", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 11,
      leg: "Ritorno",
      matches: [
        { dateLabel: "13 mar 2027", shortDate: "13 mar", time: "17:00", kickoffIso: "2027-03-13T17:00:00+01:00", venue: "Wellness Town, Roma", home: "ANACONDA PALLANUOTO", away: "BABEL", scoreHome: null, scoreAway: null },
        { dateLabel: "13 mar 2027", shortDate: "13 mar", time: "17:00", kickoffIso: "2027-03-13T17:00:00+01:00", venue: "Stadio del Nuoto, Anzio (RM)", home: "AQUADEMIA", away: "OPPIDUM SPORT CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "13 mar 2027", shortDate: "13 mar", time: "18:30", kickoffIso: "2027-03-13T18:30:00+01:00", venue: "Zero9, Roma", home: "ZERO9 TEAM", away: "CENTUMCELLAE PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "13 mar 2027", shortDate: "13 mar", time: "19:00", kickoffIso: "2027-03-13T19:00:00+01:00", venue: "Comunale 33x21, Latina", home: "ANTARES N e PN LATINA", away: "LAZIO PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "14 mar 2027", shortDate: "14 mar", time: "15:15", kickoffIso: "2027-03-14T15:15:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "VILLA AURELIA S.C.", away: "R.N. CAGLIARI", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 12,
      leg: "Ritorno",
      matches: [
        { dateLabel: "20 mar 2027", shortDate: "20 mar", time: "16:00", kickoffIso: "2027-03-20T16:00:00+01:00", venue: "Villa Aurelia SC, Roma", home: "VILLA AURELIA S.C.", away: "OPPIDUM SPORT CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "20 mar 2027", shortDate: "20 mar", time: "17:00", kickoffIso: "2027-03-20T17:00:00+01:00", venue: "Wellness Town, Roma", home: "CENTUMCELLAE PALLANUOTO", away: "BABEL", scoreHome: null, scoreAway: null },
        { dateLabel: "20 mar 2027", shortDate: "20 mar", time: "17:00", kickoffIso: "2027-03-20T17:00:00+01:00", venue: "Stadio del Nuoto, Anzio (RM)", home: "AQUADEMIA", away: "R.N. CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "20 mar 2027", shortDate: "20 mar", time: "18:30", kickoffIso: "2027-03-20T18:30:00+01:00", venue: "Zero9, Roma", home: "ZERO9 TEAM", away: "ANTARES N e PN LATINA", scoreHome: null, scoreAway: null },
        { dateLabel: "20 mar 2027", shortDate: "20 mar", time: "20:00", kickoffIso: "2027-03-20T20:00:00+01:00", venue: "Wellness Town, Roma", home: "ANACONDA PALLANUOTO", away: "LAZIO PALLANUOTO", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 13,
      leg: "Ritorno",
      matches: [
        { dateLabel: "06 mar 2027", shortDate: "06 mar", time: "17:00", kickoffIso: "2027-03-06T17:00:00+01:00", venue: "Babel, Roma", home: "BABEL", away: "R.N. CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "06 mar 2027", shortDate: "06 mar", time: "17:15", kickoffIso: "2027-03-06T17:15:00+01:00", venue: "Zero9, Roma", home: "LAZIO PALLANUOTO", away: "OPPIDUM SPORT CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "06 mar 2027", shortDate: "06 mar", time: "18:30", kickoffIso: "2027-03-06T18:30:00+01:00", venue: "Zero9, Roma", home: "ZERO9 TEAM", away: "ANACONDA PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "06 mar 2027", shortDate: "06 mar", time: "20:00", kickoffIso: "2027-03-06T20:00:00+01:00", venue: "Wellness Town, Roma", home: "CENTUMCELLAE PALLANUOTO", away: "AQUADEMIA", scoreHome: null, scoreAway: null },
        { dateLabel: "07 mar 2027", shortDate: "07 mar", time: "21:30", kickoffIso: "2027-03-07T21:30:00+01:00", venue: "Le Cupole (Acilia), Roma", home: "VILLA AURELIA S.C.", away: "ANTARES N e PN LATINA", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 14,
      leg: "Ritorno",
      matches: [
        { dateLabel: "10 apr 2027", shortDate: "10 apr", time: "17:00", kickoffIso: "2027-04-10T17:00:00+02:00", venue: "Wellness Town, Roma", home: "ANACONDA PALLANUOTO", away: "R.N. CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "10 apr 2027", shortDate: "10 apr", time: "17:30", kickoffIso: "2027-04-10T17:30:00+02:00", venue: "Zero9, Roma", home: "ZERO9 TEAM", away: "OPPIDUM SPORT CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "10 apr 2027", shortDate: "10 apr", time: "18:45", kickoffIso: "2027-04-10T18:45:00+02:00", venue: "Zero9, Roma", home: "LAZIO PALLANUOTO", away: "BABEL", scoreHome: null, scoreAway: null },
        { dateLabel: "10 apr 2027", shortDate: "10 apr", time: "19:00", kickoffIso: "2027-04-10T19:00:00+02:00", venue: "Comunale 33x21, Latina", home: "ANTARES N e PN LATINA", away: "CENTUMCELLAE PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "11 apr 2027", shortDate: "11 apr", time: "15:15", kickoffIso: "2027-04-11T15:15:00+02:00", venue: "Le Cupole (Acilia), Roma", home: "VILLA AURELIA S.C.", away: "AQUADEMIA", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 15,
      leg: "Ritorno",
      matches: [
        { dateLabel: "17 apr 2027", shortDate: "17 apr", time: "15:30", kickoffIso: "2027-04-17T15:30:00+02:00", venue: "G. Sicbaldi, Cagliari", home: "OPPIDUM SPORT CAGLIARI", away: "ANACONDA PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "17 apr 2027", shortDate: "17 apr", time: "16:45", kickoffIso: "2027-04-17T16:45:00+02:00", venue: "Stadio del Nuoto, Anzio (RM)", home: "AQUADEMIA", away: "ANTARES N e PN LATINA", scoreHome: null, scoreAway: null },
        { dateLabel: "17 apr 2027", shortDate: "17 apr", time: "17:00", kickoffIso: "2027-04-17T17:00:00+02:00", venue: "G. Sicbaldi, Cagliari", home: "R.N. CAGLIARI", away: "LAZIO PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "17 apr 2027", shortDate: "17 apr", time: "17:00", kickoffIso: "2027-04-17T17:00:00+02:00", venue: "Babel, Roma", home: "BABEL", away: "ZERO9 TEAM", scoreHome: null, scoreAway: null },
        { dateLabel: "17 apr 2027", shortDate: "17 apr", time: "18:30", kickoffIso: "2027-04-17T18:30:00+02:00", venue: "Wellness Town, Roma", home: "CENTUMCELLAE PALLANUOTO", away: "VILLA AURELIA S.C.", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 16,
      leg: "Ritorno",
      matches: [
        { dateLabel: "24 apr 2027", shortDate: "24 apr", time: "15:30", kickoffIso: "2027-04-24T15:30:00+02:00", venue: "G. Sicbaldi, Cagliari", home: "OPPIDUM SPORT CAGLIARI", away: "CENTUMCELLAE PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "24 apr 2027", shortDate: "24 apr", time: "17:00", kickoffIso: "2027-04-24T17:00:00+02:00", venue: "Stadio del Nuoto, Anzio (RM)", home: "AQUADEMIA", away: "BABEL", scoreHome: null, scoreAway: null },
        { dateLabel: "24 apr 2027", shortDate: "24 apr", time: "18:30", kickoffIso: "2027-04-24T18:30:00+02:00", venue: "G. Sicbaldi, Cagliari", home: "R.N. CAGLIARI", away: "ANTARES N e PN LATINA", scoreHome: null, scoreAway: null },
        { dateLabel: "24 apr 2027", shortDate: "24 apr", time: "19:45", kickoffIso: "2027-04-24T19:45:00+02:00", venue: "Le Cupole (Acilia), Roma", home: "ANACONDA PALLANUOTO", away: "VILLA AURELIA S.C.", scoreHome: null, scoreAway: null },
        { dateLabel: "24 apr 2027", shortDate: "24 apr", time: "21:00", kickoffIso: "2027-04-24T21:00:00+02:00", venue: "Le Cupole (Acilia), Roma", home: "LAZIO PALLANUOTO", away: "ZERO9 TEAM", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 17,
      leg: "Ritorno",
      matches: [
        { dateLabel: "08 mag 2027", shortDate: "08 mag", time: "15:30", kickoffIso: "2027-05-08T15:30:00+02:00", venue: "G. Sicbaldi, Cagliari", home: "OPPIDUM SPORT CAGLIARI", away: "BABEL", scoreHome: null, scoreAway: null },
        { dateLabel: "08 mag 2027", shortDate: "08 mag", time: "17:00", kickoffIso: "2027-05-08T17:00:00+02:00", venue: "G. Sicbaldi, Cagliari", home: "R.N. CAGLIARI", away: "CENTUMCELLAE PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "08 mag 2027", shortDate: "08 mag", time: "18:30", kickoffIso: "2027-05-08T18:30:00+02:00", venue: "Zero9, Roma", home: "ZERO9 TEAM", away: "AQUADEMIA", scoreHome: null, scoreAway: null },
        { dateLabel: "08 mag 2027", shortDate: "08 mag", time: "18:30", kickoffIso: "2027-05-08T18:30:00+02:00", venue: "Le Cupole (Acilia), Roma", home: "VILLA AURELIA S.C.", away: "LAZIO PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "08 mag 2027", shortDate: "08 mag", time: "19:00", kickoffIso: "2027-05-08T19:00:00+02:00", venue: "Comunale 33x21, Latina", home: "ANTARES N e PN LATINA", away: "ANACONDA PALLANUOTO", scoreHome: null, scoreAway: null }
      ]
    },
    {
      day: 18,
      leg: "Ritorno",
      matches: [
        { dateLabel: "15 mag 2027", shortDate: "15 mag", time: "17:00", kickoffIso: "2027-05-15T17:00:00+02:00", venue: "Wellness Town, Roma", home: "CENTUMCELLAE PALLANUOTO", away: "ANACONDA PALLANUOTO", scoreHome: null, scoreAway: null },
        { dateLabel: "15 mag 2027", shortDate: "15 mag", time: "17:00", kickoffIso: "2027-05-15T17:00:00+02:00", venue: "Comunale 33x21, Latina", home: "ANTARES N e PN LATINA", away: "OPPIDUM SPORT CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "15 mag 2027", shortDate: "15 mag", time: "17:00", kickoffIso: "2027-05-15T17:00:00+02:00", venue: "Babel, Roma", home: "BABEL", away: "VILLA AURELIA S.C.", scoreHome: null, scoreAway: null },
        { dateLabel: "15 mag 2027", shortDate: "15 mag", time: "17:30", kickoffIso: "2027-05-15T17:30:00+02:00", venue: "Zero9, Roma", home: "ZERO9 TEAM", away: "R.N. CAGLIARI", scoreHome: null, scoreAway: null },
        { dateLabel: "15 mag 2027", shortDate: "15 mag", time: "20:00", kickoffIso: "2027-05-15T20:00:00+02:00", venue: "Le Cupole (Acilia), Roma", home: "LAZIO PALLANUOTO", away: "AQUADEMIA", scoreHome: null, scoreAway: null }
      ]
    }
  ]
};

// ---------- STATO GLOBALE ----------
let appState = {
  selectedMatchId: null,
  activeMarketCategory: "all", // all | main | scorers | exclusions | gk | goliardic
  selectedHistoryMatchday: "ALL",
  calendarFilter: "oppidum", // oppidum | all | andata | ritorno
  betSlip: [],
  draftStake: 10,
  resumeBetSlipAfterLogin: false,
  // Selezione dinamica utente per Over/Under, Gol Esatti (min 1) e Handicap (sia negativi che positivi)
  customSelections: {
    ouMatchLine: null,
    ouHomeLine: null,
    ouAwayLine: null,
    exactMatchGoals: null,
    exactHomeGoals: null,
    exactAwayGoals: null,
    hcpHomeLine: null,
    hcpAwayLine: null,
    playerExactGoals: {} // { [playerId]: 1, 2, 3... }
  }
};

// ---------- UTILITY ----------
function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

// Escape sicuro per stringhe passate dentro onclick="fn('...')"
function jsStr(str) {
  return String(str ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;");
}

// Helper icone SVG uniformi (stroke 1.85, zero emoji strutturali)
function uiIcon(name, extraClass = "") {
  const paths = {
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
    swap: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
    x: '<line x1="18" x2="6" y1="6" y2="18"/><line x1="6" x2="18" y1="6" y2="18"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    alert: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>'
  };
  const d = paths[name] || paths.activity;
  return `<svg class="ui-icon ${extraClass}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
}

// Rimuove eventuali emoji iniziali da etichette salvate in cache locale
function cleanUiLabel(str) {
  return String(str ?? "").replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "").trim();
}

function showToast(msg, options = {}) {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.dataset.state = "entering";

  const textSpan = document.createElement("span");
  textSpan.innerHTML = msg;
  el.appendChild(textSpan);

  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    el.dataset.state = "leaving";
    setTimeout(() => el.remove(), 220);
  };

  if (options.actionLabel && typeof options.onAction === "function") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toast-undo-btn";
    btn.textContent = options.actionLabel;
    btn.addEventListener("click", () => {
      options.onAction();
      dismiss();
    });
    el.appendChild(btn);
  }

  container.appendChild(el);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      el.dataset.state = "open";
    });
  });
  setTimeout(dismiss, options.duration || 4000);
}

// ============================================================
// 2. CONTROLLO FISCHIO D'INIZIO (BLOCCO SCOMMESSE POST-INIZIO)
// ============================================================
function isMatchBettingClosed(match) {
  if (!match) return true;
  if (match.status === "settled" || match.status === "closed") return true;
  if (match.kickoffIso) {
    const kickoffMs = new Date(match.kickoffIso).getTime();
    if (!isNaN(kickoffMs) && Date.now() >= kickoffMs) {
      return true;
    }
  }
  return false;
}

function formatKickoffCountdown(kickoffIso) {
  if (!kickoffIso) return "Fischio d'inizio da definire";
  const kickoffMs = new Date(kickoffIso).getTime();
  if (isNaN(kickoffMs)) return "Fischio d'inizio da definire";

  const diff = kickoffMs - Date.now();
  const formattedDate = new Date(kickoffMs).toLocaleString("it-IT", {
    weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
  });

  if (diff <= 0) {
    return `Scommesse chiuse: fischio superato (${formattedDate})`;
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);

  return `Chiude al fischio (${formattedDate}): ${days}g ${hours}h ${mins}m ${secs}s`;
}

// ============================================================
// 3. SISTEMA DI LOGIN SEMPLICE & CREDITI (100 CREDITI INIZIALI)
// ============================================================
function formatPlayerShortName(rawName) {
  const s = String(rawName || "").trim();
  if (!s) return "";
  return s.split(/\s+/).map(part => {
    if (part.length <= 2 && /^[A-Z]+$/.test(part)) return part;
    return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
  }).join(" ");
}

function formatMatchFoulsBreakdown(matchOrReport) {
  if (!matchOrReport) return "";
  const presentIds = Array.isArray(matchOrReport.presentPlayerIds) ? matchOrReport.presentPlayerIds : [];
  const foulsMap = matchOrReport.playerFouls || {};
  const rosterById = new Map((HISTORICAL_AI_REFERENCE.roster || []).map(p => [p.id, p]));

  const withFouls = [];
  const zeroFouls = [];

  presentIds.forEach(pid => {
    const p = rosterById.get(pid);
    const label = formatPlayerShortName(p ? p.name : pid);
    const f = Math.max(0, Number(foulsMap[pid] || 0));
    if (f > 0) {
      withFouls.push({ label, f });
    } else {
      zeroFouls.push(label);
    }
  });

  withFouls.sort((a, b) => b.f - a.f || a.label.localeCompare(b.label));

  const parts = [];
  if (withFouls.length) {
    parts.push(withFouls.map(x => `${x.label} (${x.f})`).join(", "));
  }
  if (zeroFouls.length) {
    parts.push(`0 falli: ${zeroFouls.join(", ")}`);
  }
  if (matchOrReport.teamFoulNote) {
    parts.push(matchOrReport.teamFoulNote);
  }
  return parts.join(" · ");
}

function getUsers() {
  const raw = safeStorageGet(STORAGE_KEYS.USERS);
  if (raw) {
    try {
      const list = JSON.parse(raw);
      if (Array.isArray(list) && list.length) return list;
    } catch (e) {}
  }
  const initialUsers = [
    { id: "u_1", name: "Scommettitore 1", credits: 145, wins: 2, losses: 1, totalStaked: 30, totalWon: 75 },
    { id: "u_2", name: "Scommettitore 2", credits: 120, wins: 1, losses: 2, totalStaked: 25, totalWon: 45 },
    { id: "u_3", name: "Scommettitore 3", credits: 100, wins: 0, losses: 0, totalStaked: 0,  totalWon: 0  },
    { id: "u_4", name: "Scommettitore 4", credits: 90,  wins: 0, losses: 1, totalStaked: 10, totalWon: 0  },
    { id: "u_5", name: "Scommettitore 5", credits: 80,  wins: 0, losses: 1, totalStaked: 20, totalWon: 0  }
  ];
  safeStorageSet(STORAGE_KEYS.USERS, JSON.stringify(initialUsers));
  return initialUsers;
}

function saveUsers(users, skipCloud = false) {
  safeStorageSet(STORAGE_KEYS.USERS, JSON.stringify(users));
  safeStorageSet(STORAGE_KEYS.STATE_UPDATED_AT, new Date().toISOString());
  if (!skipCloud) pushSharedStateToCloud();
}

function getCurrentUser() {
  const users = getUsers();
  const savedId = safeStorageGet(STORAGE_KEYS.CURRENT_USER);
  if (savedId) {
    const found = users.find(u => u.id === savedId);
    if (found) return found;
  }
  const savedName = safeStorageGet(STORAGE_KEYS.CURRENT_USER_NAME);
  if (savedName) {
    const norm = normUserName(savedName);
    const byName = users.find(u => normUserName(u.name) === norm);
    if (byName) {
      safeStorageSet(STORAGE_KEYS.CURRENT_USER, byName.id);
      return byName;
    }
  }
  return null;
}

function setCurrentUser(userId) {
  if (!userId) {
    safeStorageRemove(STORAGE_KEYS.CURRENT_USER);
    safeStorageRemove(STORAGE_KEYS.CURRENT_USER_NAME);
  } else {
    safeStorageSet(STORAGE_KEYS.CURRENT_USER, userId);
    const u = getUsers().find(x => x.id === userId);
    if (u) {
      safeStorageSet(STORAGE_KEYS.CURRENT_USER_NAME, u.name);
    }
  }
  renderAuthHeader();
  renderBetSlip();
  renderLeaderboardTab();
}

function logoutCurrentUser() {
  appState.resumeBetSlipAfterLogin = false;
  setCurrentUser(null);
  closeLoginModal();
  showToast("Sei uscito dal profilo.");
}

function renderLoginResumeAndLogoutUi() {
  const hint = document.getElementById("loginResumeHint");
  if (hint) {
    if (appState.resumeBetSlipAfterLogin && appState.betSlip.length > 0) {
      const n = appState.betSlip.length;
      hint.innerHTML = `<div class="login-resume-banner">Hai <strong>${n} ${n === 1 ? "quota pronta" : "quote pronte"}</strong> in schedina: accedi per confermarla.</div>`;
      hint.hidden = false;
    } else {
      hint.innerHTML = "";
      hint.hidden = true;
    }
  }
  const logoutSlot = document.getElementById("loginLogoutSlot");
  if (logoutSlot) {
    const cur = getCurrentUser();
    if (cur) {
      logoutSlot.innerHTML = `
        <button type="button" class="btn btn-outline btn-sm btn-block" onclick="logoutCurrentUser()">
          Esci da ${esc(cur.name)}
        </button>
      `;
      logoutSlot.hidden = false;
    } else {
      logoutSlot.innerHTML = "";
      logoutSlot.hidden = true;
    }
  }
}

function openLoginModal() {
  const modal = document.getElementById("loginModal");
  if (!modal) return;
  const errEl = document.getElementById("loginUsernameError");
  if (errEl) {
    errEl.textContent = "";
    errEl.hidden = true;
  }
  renderLoginResumeAndLogoutUi();
  renderQuickLoginUsersList();
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) {
    setTimeout(() => document.getElementById("loginUsernameInput")?.focus(), 40);
  }
  pullSharedStateFromCloud();
}

function closeLoginModal() {
  const modal = document.getElementById("loginModal");
  if (!modal) return;
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
}

function finishLoginFlow(user, isNew = false) {
  setCurrentUser(user.id);
  const resume = appState.resumeBetSlipAfterLogin && appState.betSlip.length > 0;
  appState.resumeBetSlipAfterLogin = false;
  closeLoginModal();

  if (resume) {
    renderBetSlip();
    if (typeof window !== "undefined" && window.innerWidth <= 960) {
      openMobileBetSlip();
    } else {
      document.getElementById("betslipSidebar")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    showToast(`Accesso effettuato come <strong>${esc(user.name)}</strong> — ora premi <strong>Gioca schedina</strong> per confermare!`);
  } else if (isNew) {
    showToast(`Benvenuto <strong>${esc(user.name)}</strong>: profilo creato con <strong>${STARTING_CREDITS} crediti</strong>.`);
  } else {
    showToast(`Bentornato <strong>${esc(user.name)}</strong>. Saldo attivo: <strong>${user.credits} crediti</strong>.`);
  }
}

async function handleSimpleLogin(e) {
  if (e) e.preventDefault();
  const input = document.getElementById("loginUsernameInput");
  const errEl = document.getElementById("loginUsernameError");
  const submitBtn = e?.target?.querySelector?.('button[type="submit"]') || document.querySelector('#loginModal button[type="submit"]');
  const name = (input?.value || "").replace(/\s+/g, " ").trim();
  if (!name) {
    if (errEl) {
      errEl.textContent = "Inserisci il tuo nome o soprannome per accedere.";
      errEl.hidden = false;
    }
    input?.focus();
    return;
  }
  if (errEl) {
    errEl.textContent = "";
    errEl.hidden = true;
  }

  const prevBtnText = submitBtn ? submitBtn.textContent : "";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Accesso in corso...";
  }

  try {
    // Sincronizza prima con il cloud per trovare eventuali profili già creati da altri dispositivi
    await pullSharedStateFromCloud({ force: true, timeoutMs: 3500 });

    const users = getUsers();
    const norm = normUserName(name);
    let user = users.find(u => normUserName(u.name) === norm);
    let isNew = false;

    if (!user) {
      isNew = true;
      user = {
        id: uid("u"),
        name,
        credits: STARTING_CREDITS,
        wins: 0,
        losses: 0,
        totalStaked: 0,
        totalWon: 0
      };
      users.push(user);
      saveUsers(users, true);
      setCurrentUser(user.id);
      await pushSharedStateToCloud({ timeoutMs: 4500 });
    }

    if (input) input.value = "";
    finishLoginFlow(user, isNew);
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = prevBtnText || "Entra nel gioco";
    }
  }
}

function quickLoginAs(userId) {
  const users = getUsers();
  const user = users.find(u => u.id === userId);
  if (!user) return;
  finishLoginFlow(user, false);
}

function renderQuickLoginUsersList() {
  const box = document.getElementById("existingUsersQuickList");
  if (!box) return;
  const users = getUsers();
  if (!users.length) {
    box.innerHTML = "";
    return;
  }
  box.innerHTML = `
    <div class="quick-users-label">Oppure accedi con un profilo esistente:</div>
    <div class="quick-users-list">
      ${users.map(u => `
        <button type="button" class="btn btn-outline btn-sm" onclick="quickLoginAs('${jsStr(u.id)}')">
          ${uiIcon("user", "ui-icon-sm")}
          <span>${esc(u.name)}</span>
          <span class="quick-user-credits">${u.credits} Cr.</span>
        </button>
      `).join("")}
    </div>
  `;
}

function renderAuthHeader() {
  const user = getCurrentUser();
  const container = document.getElementById("authUserWidget");
  const heroCta = document.getElementById("heroPrimaryCta");
  const heroSecondary = document.getElementById("heroSecondaryCta");
  if (!container) return;

  if (!user) {
    container.innerHTML = `
      <button type="button" class="btn btn-primary btn-sm" onclick="openLoginModal()">
        ${uiIcon("login", "ui-icon-sm")}
        <span>Accedi</span>
      </button>
    `;
    if (heroCta) {
      heroCta.innerHTML = `<span>Accedi e gioca</span>`;
      heroCta.setAttribute("onclick", "openLoginModal()");
    }
    if (heroSecondary) {
      heroSecondary.innerHTML = `<span>Vai al palinsesto</span>`;
      heroSecondary.setAttribute("onclick", "scrollToPalinsesto()");
    }
  } else {
    container.innerHTML = `
      <div class="wallet-bar">
        <span class="wallet-user" title="${esc(user.name)}">${uiIcon("user", "ui-icon-sm")} ${esc(user.name)}</span>
        <span class="wallet-balance mono-num">${user.credits}&nbsp;Cr.</span>
        <button type="button" class="btn-icon-sm" onclick="openLoginModal()" title="Cambia profilo">Cambia</button>
      </div>
    `;
    if (heroCta) {
      heroCta.innerHTML = `<span>Vai al palinsesto</span>`;
      heroCta.setAttribute("onclick", "scrollToPalinsesto()");
    }
    if (heroSecondary) {
      heroSecondary.innerHTML = `<span>Classifica</span>`;
      heroSecondary.setAttribute("onclick", "switchTab('leaderboard')");
    }
  }
}

// ============================================================
// 4. MOTORE AI DI POISSON BASATO SULLO STORICO + PRESENZE
// ============================================================
function factorial(n) {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function poissonPmf(k, lambda) {
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / factorial(k);
}

// Distribuzione Binomiale Negativa (Gamma-Poisson, dispersione r) per i gol individuali nella pallanuoto:
// cattura meglio sia le giornate a secco dei bomber sia le esplosioni da 3-5 gol
function negBinPmf(k, lambda, r = 4.0) {
  const n = Math.max(0, parseInt(k, 10) || 0);
  if (lambda <= 0) return n === 0 ? 1 : 0;
  const p = r / (r + lambda);
  let prob = Math.pow(p, r);
  for (let i = 1; i <= n; i++) {
    prob = prob * ((r + i - 1) / i) * (1 - p);
  }
  return prob;
}

function probToOdd(prob, margin = 1.06, minOdd = 1.12, maxOdd = 25.0) {
  const safeP = Math.max(0.025, Math.min(0.92, prob));
  const raw = 1 / (safeP * margin);
  return Number(Math.max(minOdd, Math.min(maxOdd, raw)).toFixed(2));
}

function probToScorerOdd(prob, margin = 1.06, minOdd = 1.10, maxOdd = 99.0) {
  const safeP = Math.max(0.004, Math.min(0.92, prob));
  const raw = 1 / (safeP * margin);
  return Number(Math.max(minOdd, Math.min(maxOdd, raw)).toFixed(2));
}

function getHistoricalAppearancesMap() {
  const raw = safeStorageGet(STORAGE_KEYS.APPEARANCES_REF);
  if (raw) {
    try { return JSON.parse(raw); } catch (e) {}
  }
  const map = {};
  HISTORICAL_AI_REFERENCE.roster.forEach(p => {
    map[p.id] = p.histApps;
  });
  return map;
}

function computeNewSeasonPlayerStats(matchesOverride = null) {
  let playedMatches = [];
  if (Array.isArray(matchesOverride)) {
    playedMatches = matchesOverride.filter(m => m.status === "settled");
  } else {
    const raw = safeStorageGet(STORAGE_KEYS.MATCHES);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          playedMatches = parsed.filter(m => m.status === "settled");
        }
      } catch (e) {}
    }
  }
  const histApps = getHistoricalAppearancesMap();

  return HISTORICAL_AI_REFERENCE.roster.map(p => {
    let newSeasonApps = 0;
    let newSeasonGoals = 0;
    let newSeasonFouls = 0;
    let newSeasonOuts = 0;
    const foulHistory = [];

    playedMatches.forEach((m, idx) => {
      const presentIds = m.presentPlayerIds || [];
      const goalsMap = m.playerGoals || {};
      const foulsMap = m.playerFouls || {};
      if (presentIds.includes(p.id)) {
        newSeasonApps++;
        newSeasonGoals += Number(goalsMap[p.id] || 0);
        const f = Math.min(3, Math.max(0, Number(foulsMap[p.id] || 0)));
        newSeasonFouls += f;
        if (f === 3) newSeasonOuts++;
        foulHistory.push(`G${m.matchday || (idx + 1)}: ${f}`);
      }
    });

    return {
      ...p,
      histApps: histApps[p.id] ?? p.histApps,
      newSeasonApps,
      newSeasonGoals,
      newSeasonFouls,
      newSeasonOuts,
      foulHistory
    };
  });
}

function getPlayedGirone6Matches(matchesOverride = null) {
  const results = [];
  const seen = new Set();

  (HISTORICAL_AI_REFERENCE.officialCalendar || []).forEach(dayObj => {
    (dayObj.matches || []).forEach(m => {
      if (m.scoreHome !== null && m.scoreHome !== undefined && m.scoreAway !== null && m.scoreAway !== undefined) {
        const key = `g${dayObj.day}|${m.home}|${m.away}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push({
            day: dayObj.day,
            home: m.home,
            away: m.away,
            scoreHome: Number(m.scoreHome),
            scoreAway: Number(m.scoreAway)
          });
        }
      }
    });
  });

  let seasonMatches = [];
  if (Array.isArray(matchesOverride)) {
    seasonMatches = matchesOverride;
  } else {
    try {
      const rawMatches = safeStorageGet(STORAGE_KEYS.MATCHES);
      if (rawMatches) {
        const parsedMatches = JSON.parse(rawMatches);
        if (Array.isArray(parsedMatches)) {
          seasonMatches = parsedMatches;
        }
      }
    } catch (e) {}
  }

  const OPPIDUM = "OPPIDUM SPORT CAGLIARI";
  seasonMatches.forEach(sm => {
    if (!sm || sm.status !== "settled") return;
    const home = sm.isHome ? OPPIDUM : sm.opponent;
    const away = sm.isHome ? sm.opponent : OPPIDUM;
    const key = `g${sm.matchday}|${home}|${away}`;
    if (!seen.has(key)) {
      seen.add(key);
      results.push({
        day: sm.matchday,
        home,
        away,
        scoreHome: Number(sm.isHome ? (sm.scoreUs || 0) : (sm.scoreThem || 0)),
        scoreAway: Number(sm.isHome ? (sm.scoreThem || 0) : (sm.scoreUs || 0))
      });
    }
  });

  return results;
}

function generateAiOddsForMatch(opponentName, isHome = true, boostOppidum = 1.05, presentPlayerIds = null, matchesOverride = null) {
  const refTeams = HISTORICAL_AI_REFERENCE.teamsStrength;
  const oppRef = refTeams[opponentName];
  const avgLeagueGoals = 11.5;

  // Recupero partite già refertate della stagione 2026-27 (Oppidum + tutto il Girone 6) per l'aggiornamento Bayesiano
  const playedGironeMatches = getPlayedGirone6Matches(matchesOverride);
  let settledMatches = [];
  if (Array.isArray(matchesOverride)) {
    settledMatches = matchesOverride.filter(m => m.status === "settled");
  } else {
    try {
      const rawMatches = safeStorageGet(STORAGE_KEYS.MATCHES);
      if (rawMatches) {
        const parsedMatches = JSON.parse(rawMatches);
        if (Array.isArray(parsedMatches)) {
          settledMatches = parsedMatches.filter(m => m.status === "settled");
        }
      }
    } catch (e) {}
  }

  // Baseline reale Oppidum (prior scorsa stagione: 149 GF / 18 = 8.28 gol fatti, 247 GA / 18 = 13.72 gol subiti)
  const priorAtk = 8.28;
  const priorConceded = 12.2;
  let oppidumBaseAtk = priorAtk;
  let oppidumBaseConceded = priorConceded;

  if (settledMatches.length > 0) {
    let sumImpliedAtk = 0;
    let sumImpliedDef = 0;
    settledMatches.forEach(m => {
      const mRef = refTeams[m.opponent];
      const mRivalAtk = mRef ? (mRef.gf / 18) / avgLeagueGoals : 1.0;
      const mRivalDef = mRef ? (mRef.ga / 18) / avgLeagueGoals : 1.0;
      const vAtk = m.isHome ? 1.06 : 0.94;
      const vDef = m.isHome ? 0.94 : 1.06;
      const impliedAtk = Math.max(5.0, Math.min(14.5, Number(m.scoreUs || 0) / (Math.sqrt(mRivalDef) * vAtk)));
      const impliedDef = Math.max(6.5, Math.min(17.5, Number(m.scoreThem || 0) / (Math.sqrt(mRivalAtk) * vDef)));
      sumImpliedAtk += impliedAtk;
      sumImpliedDef += impliedDef;
    });
    const avgImpliedAtk = sumImpliedAtk / settledMatches.length;
    const avgImpliedDef = sumImpliedDef / settledMatches.length;
    const teamPriorStrength = 6.0;
    const seasonWeight = settledMatches.length * 1.5;
    oppidumBaseAtk = (priorAtk * teamPriorStrength + avgImpliedAtk * seasonWeight) / (teamPriorStrength + seasonWeight);
    oppidumBaseConceded = (priorConceded * teamPriorStrength + avgImpliedDef * seasonWeight) / (teamPriorStrength + seasonWeight);
  }

  let lambdaOppidum = oppidumBaseAtk * boostOppidum;
  let lambdaOpponent = oppidumBaseConceded;

  const oppPlayed = playedGironeMatches.filter(m => m.home === opponentName || m.away === opponentName);
  let oppSeasonGf = 0;
  let oppSeasonGa = 0;

  if (oppRef) {
    const priorOppGf = oppRef.gf / 18;
    const priorOppGa = oppRef.ga / 18;
    let effOppGfPerMatch = priorOppGf;
    let effOppGaPerMatch = priorOppGa;
    if (oppPlayed.length > 0) {
      let sumImpliedOppAtk = 0;
      let sumImpliedOppDef = 0;
      oppPlayed.forEach(m => {
        const oppWasHome = m.home === opponentName;
        const otherTeam = oppWasHome ? m.away : m.home;
        const goalsFor = oppWasHome ? m.scoreHome : m.scoreAway;
        const goalsAgainst = oppWasHome ? m.scoreAway : m.scoreHome;
        oppSeasonGf += goalsFor;
        oppSeasonGa += goalsAgainst;
        const otherRef = refTeams[otherTeam];
        const otherAtk = otherRef ? (otherRef.gf / 18) / avgLeagueGoals : 1.0;
        const otherDef = otherRef ? (otherRef.ga / 18) / avgLeagueGoals : 1.0;
        const vAtk = oppWasHome ? 1.06 : 0.94;
        const vDef = oppWasHome ? 0.94 : 1.06;
        const impliedOppAtk = Math.max(5.5, Math.min(18.5, goalsFor / (Math.sqrt(otherDef) * vAtk)));
        const impliedOppDef = Math.max(5.5, Math.min(18.5, goalsAgainst / (Math.sqrt(otherAtk) * vDef)));
        sumImpliedOppAtk += impliedOppAtk;
        sumImpliedOppDef += impliedOppDef;
      });
      const avgImpliedOppAtk = sumImpliedOppAtk / oppPlayed.length;
      const avgImpliedOppDef = sumImpliedOppDef / oppPlayed.length;
      const oppPriorStrength = 6.0;
      const oppSeasonWeight = oppPlayed.length * 1.5;
      effOppGfPerMatch = (priorOppGf * oppPriorStrength + avgImpliedOppAtk * oppSeasonWeight) / (oppPriorStrength + oppSeasonWeight);
      effOppGaPerMatch = (priorOppGa * oppPriorStrength + avgImpliedOppDef * oppSeasonWeight) / (oppPriorStrength + oppSeasonWeight);
    }
    // Forza offensiva e permeabilità difensiva dell'avversario rispetto alla media del girone
    const rivalAtk = effOppGfPerMatch / avgLeagueGoals;
    const rivalDef = effOppGaPerMatch / avgLeagueGoals;
    // Fattore campo: in casa (Terramaini) Oppidum segna di più e subisce meno; in trasferta il contrario
    lambdaOppidum = (oppidumBaseAtk * rivalDef) * (isHome ? 1.08 : 0.92) * boostOppidum;
    lambdaOpponent = (oppidumBaseConceded * rivalAtk) * (isHome ? 0.93 : 1.07);
  } else {
    lambdaOppidum = (isHome ? 8.9 : 7.6) * boostOppidum;
    lambdaOpponent = isHome ? 11.2 : 12.8;
  }

  const totSettledGf = settledMatches.reduce((s, m) => s + Number(m.scoreUs || 0), 0);
  const totSettledGa = settledMatches.reduce((s, m) => s + Number(m.scoreThem || 0), 0);
  const calParts = [];
  if (settledMatches.length > 0) {
    calParts.push(`Oppidum ${totSettledGf} GF / ${totSettledGa} GS`);
  }
  if (oppPlayed.length > 0) {
    calParts.push(`${opponentName} ${oppSeasonGf} GF / ${oppSeasonGa} GS`);
  }
  const calibrationNote = playedGironeMatches.length > 0
    ? `Quote ricalibrate su ${playedGironeMatches.length} ${playedGironeMatches.length === 1 ? "gara" : "gare"} Girone 6 2026–27${calParts.length ? ` (${calParts.join(" · ")})` : ""}`
    : "";

  lambdaOppidum = Math.max(5.2, Math.min(15.5, lambdaOppidum));
  lambdaOpponent = Math.max(6.0, Math.min(17.5, lambdaOpponent));

  let pOppWin = 0, pDraw = 0, pRivWin = 0;
  for (let gUs = 0; gUs <= 26; gUs++) {
    const pUs = poissonPmf(gUs, lambdaOppidum);
    for (let gThem = 0; gThem <= 26; gThem++) {
      const pThem = poissonPmf(gThem, lambdaOpponent);
      const j = pUs * pThem;
      if (gUs > gThem) pOppWin += j;
      else if (gUs === gThem) pDraw += j;
      else pRivWin += j;
    }
  }

  pDraw = Math.max(0.09, Math.min(0.16, pDraw * 1.25));
  const rem = 1 - pDraw;
  const sumW = pOppWin + pRivWin || 1;
  pOppWin = (pOppWin / sumW) * rem;
  pRivWin = (pRivWin / sumW) * rem;

  const p1 = isHome ? pOppWin : pRivWin;
  const pX = pDraw;
  const p2 = isHome ? pRivWin : pOppWin;

  const totalLine = Math.round(lambdaOppidum + lambdaOpponent) - 0.5;
  const oppidumLine = Math.round(lambdaOppidum) - 0.5;
  const opponentLine = Math.round(lambdaOpponent) - 0.5;
  const handicapLine = Number((Math.round((lambdaOpponent - lambdaOppidum) * 2) / 2 + 0.5).toFixed(1));

  const lambdaHome = isHome ? lambdaOppidum : lambdaOpponent;
  const lambdaAway = isHome ? lambdaOpponent : lambdaOppidum;
  const lambdaTotal = lambdaHome + lambdaAway;

  // Distribuzione Gaussiana/Overdispersed calibrata sulla Pallanuoto (varianza più ampia del Poisson puro)
  // permette di avere molte più opzioni di range Over/Under giocabili (da 10.5 a 35.5 sul match e da 3.5 a 20.5 sulle squadre)
  const normalCdf = (x) => {
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp(-x * x / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - p : p;
  };

  const overProbWaterPolo = (mean, line, spreadFactor = 2.05) => {
    const sigma = Math.sqrt(mean) * spreadFactor;
    const z = (line - mean) / sigma;
    return Math.max(0.005, Math.min(0.995, 1 - normalCdf(z)));
  };

  // Costruisce tutti i range Over/Under validi (molte più opzioni!), escludendo solo quote < 1.08
  const buildValidOuRanges = (lam, minK, maxK, spreadFactor = 2.05) => {
    const list = [];
    for (let k = minK; k <= maxK; k++) {
      const line = k + 0.5;
      const pOver = overProbWaterPolo(lam, line, spreadFactor);
      const pUnder = 1 - pOver;
      const rawOddOver = Number((1 / (pOver * 1.045)).toFixed(2));
      const rawOddUnder = Number((1 / (pUnder * 1.045)).toFixed(2));
      if (rawOddOver >= MIN_VALID_ODD && rawOddUnder >= MIN_VALID_ODD && rawOddOver <= 25 && rawOddUnder <= 25) {
        list.push({
          line,
          oddOver: rawOddOver,
          oddUnder: rawOddUnder
        });
      }
    }
    return list;
  };

  // 1) Ampio range Over/Under Tutto il Match (circa 22-26 linee selezionabili!)
  const ouTotalLines = buildValidOuRanges(lambdaTotal, 8, 38, 2.15);
  // 2) Ampio range Over/Under Squadra Casa (circa 15-18 linee selezionabili!)
  const ouHomeLines = buildValidOuRanges(lambdaHome, 2, 23, 2.05);
  // 3) Ampio range Over/Under Squadra Trasferta (circa 15-18 linee selezionabili!)
  const ouAwayLines = buildValidOuRanges(lambdaAway, 2, 23, 2.05);

  // 4) Handicap SIA NEGATIVI CHE POSITIVI per Casa e per Trasferta (da -8.5 a +8.5, escluse quote < 1.08)
  const diffSigma = Math.sqrt(lambdaHome + lambdaAway) * 1.65;
  const hcpValues = [-8.5, -7.5, -6.5, -5.5, -4.5, -3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5];

  const describeHcp = (h) => {
    if (h < 0) {
      const need = Math.ceil(Math.abs(h));
      return `Parte da ${h.toFixed(1)}: vince se ha almeno ${need} gol di scarto`;
    } else {
      const maxLoss = Math.floor(h);
      return maxLoss === 0
        ? `Parte da +0.5: vince se vince o pareggia`
        : `Parte da +${h.toFixed(1)}: vince anche se pareggia o perde di max ${maxLoss} gol`;
    }
  };

  const handicapHomeOptions = [];
  const handicapAwayOptions = [];

  hcpValues.forEach(h => {
    // Casa con handicap h: (GolCasa + h) > GolTrasferta => (GolCasa - GolTrasferta) > -h
    const zHome = (-h - (lambdaHome - lambdaAway)) / diffSigma;
    const pHome = Math.max(0.005, Math.min(0.995, 1 - normalCdf(zHome)));
    const oddHome = Number((1 / (pHome * 1.045)).toFixed(2));
    if (oddHome >= MIN_VALID_ODD && oddHome <= 25) {
      const hStr = h > 0 ? `+${h.toFixed(1)}` : h.toFixed(1);
      handicapHomeOptions.push({
        line: h,
        lineStr: hStr,
        desc: describeHcp(h),
        odd: oddHome
      });
    }

    // Trasferta con handicap h: (GolTrasf + h) > GolCasa => (GolTrasf - GolCasa) > -h
    const zAway = (-h - (lambdaAway - lambdaHome)) / diffSigma;
    const pAway = Math.max(0.005, Math.min(0.995, 1 - normalCdf(zAway)));
    const oddAway = Number((1 / (pAway * 1.045)).toFixed(2));
    if (oddAway >= MIN_VALID_ODD && oddAway <= 25) {
      const hStr = h > 0 ? `+${h.toFixed(1)}` : h.toFixed(1);
      handicapAwayOptions.push({
        line: h,
        lineStr: hStr,
        desc: describeHcp(h),
        odd: oddAway
      });
    }
  });

  const playerStats = computeNewSeasonPlayerStats(matchesOverride);
  const activeFieldPlayers = playerStats.filter(p =>
    !p.isGk && (!presentPlayerIds || presentPlayerIds.includes(p.id))
  );
  const activeAllPlayers = playerStats.filter(p =>
    !presentPlayerIds || presentPlayerIds.includes(p.id)
  );

  // Calcolo peso gol basato sui GOL REALI della scorsa stagione (18 gare), ruolo in vasca e forma della nuova stagione
  const PREV_SEASON_MATCHES = 18;
  const playerWeights = activeFieldPlayers.map(p => {
    const rolePrior = p.role === "Difensore" ? 0.015 : 0.025;
    let histWeight;
    if (p.histGoals > 0) {
      // Quota gol storica reale su 18 gare + piccolo prior di ruolo (mantiene ordine rigoroso sui gol della scorsa stagione)
      histWeight = (p.histGoals / PREV_SEASON_MATCHES) + rolePrior;
    } else if (p.id === "olla") {
      // Nuovo innesto senza storico Oppidum: leggermente sotto chi ha segnato 1 gol la scorsa stagione
      histWeight = 0.072;
    } else if (p.role === "Centroboa") {
      // Centroboa a 0 gol storici: posizione offensiva ai 2 metri
      histWeight = 0.055;
    } else if (p.role === "Difensore") {
      // Difensore marcatore a 0 gol storici: quota più alta
      histWeight = 0.036;
    } else {
      // Fascia a 0 gol storici
      histWeight = 0.046;
    }

    // Aggiornamento Bayesiano con la forma della stagione in corso (più partite giocate = più peso ai gol attuali)
    let effectiveWeight = histWeight;
    if (p.newSeasonApps > 0) {
      const currentRate = (p.newSeasonGoals + 0.15) / (p.newSeasonApps + 0.5);
      const priorStrength = 6.0;
      const seasonWeight = p.newSeasonApps * 1.6;
      effectiveWeight = (histWeight * priorStrength + currentRate * seasonWeight) / (priorStrength + seasonWeight);
    }

    return { player: p, weight: effectiveWeight };
  });

  const sumWeights = playerWeights.reduce((s, x) => s + x.weight, 0) || 1;

  const scorerMarkets = playerWeights.map(({ player, weight }) => {
    const playerLambda = Math.max(0.04, lambdaOppidum * (weight / sumWeights));
    const p0 = negBinPmf(0, playerLambda, 4.0);
    const p1 = negBinPmf(1, playerLambda, 4.0);
    const p2 = negBinPmf(2, playerLambda, 4.0);
    const p1Plus = Math.max(0.005, 1 - p0);
    const p2Plus = Math.max(0.003, 1 - (p0 + p1));
    const p3Plus = Math.max(0.002, 1 - (p0 + p1 + p2));

    const odd1Plus = probToScorerOdd(p1Plus, 1.06, 1.10, 25.00);
    const odd2Plus = Math.max(Number((odd1Plus * 1.25).toFixed(2)), probToScorerOdd(p2Plus, 1.06, 1.40, 85.00));
    const odd3Plus = Math.max(Number((odd2Plus * 1.30).toFixed(2)), probToScorerOdd(p3Plus, 1.05, 2.05, 99.00));

    return {
      playerId: player.id,
      name: player.name,
      role: player.role,
      leadership: player.leadership || "",
      histGoals: player.histGoals,
      newSeasonGoals: player.newSeasonGoals,
      newSeasonApps: player.newSeasonApps,
      expectedGoals: Number(playerLambda.toFixed(2)),
      odd1Plus,
      odd2Plus: Number(Math.min(99.00, odd2Plus).toFixed(2)),
      odd3Plus: Number(Math.min(99.00, odd3Plus).toFixed(2))
    };
  }).sort((a, b) => a.odd1Plus - b.odd1Plus);

  // Calcolo Quote Espulsioni (Falli Personali: inclusi anche i Portieri ATZENI e FARET)
  const rivalIntensity = Math.min(1.18, Math.max(0.90, lambdaOpponent / 11.0));
  const exclusionMarkets = activeAllPlayers.map(p => {
    let baseFoulLambda = 0.88; // Giocatori di Fascia
    if (p.isGk || p.role === "Portiere") baseFoulLambda = 0.35; // Portieri (rigore commesso, palla sotto o proteste)
    else if (p.role === "Difensore") baseFoulLambda = 1.58; // Marcatori del centroboa avversario
    else if (p.role === "Centroboa") baseFoulLambda = 1.22; // Lotta ai 2 metri

    if (p.newSeasonApps > 0) {
      baseFoulLambda = (baseFoulLambda * 4 + (p.newSeasonFouls || 0)) / (4 + p.newSeasonApps);
    }

    const foulLambda = baseFoulLambda * rivalIntensity;
    const pExact0 = poissonPmf(0, foulLambda);
    const pExact1 = poissonPmf(1, foulLambda);
    const pExact2 = poissonPmf(2, foulLambda);
    const pFoul1Plus = 1 - pExact0;
    const pFoul2Plus = 1 - (pExact0 + pExact1);
    const pFoul3 = 1 - (pExact0 + pExact1 + pExact2);

    return {
      playerId: p.id,
      name: p.name,
      role: p.role,
      isGk: !!p.isGk,
      leadership: p.leadership || "",
      newSeasonFouls: p.newSeasonFouls || 0,
      newSeasonApps: p.newSeasonApps || 0,
      oddExact0: probToOdd(pExact0, 1.06, 1.22, 6.50),
      oddExact1: probToOdd(pExact1, 1.06, 2.10, 5.50),
      oddExact2: probToOdd(pExact2, 1.06, 2.85, 11.00),
      oddFoul1: probToOdd(pFoul1Plus, 1.06, 1.18, 4.50),
      oddFoul2: probToOdd(pFoul2Plus, 1.06, 1.75, 9.50),
      oddFoul3: probToOdd(pFoul3, 1.05, 2.90, 18.00)
    };
  }).sort((a, b) => a.oddFoul3 - b.oddFoul3);

  const gkSaveLine = Math.max(8.5, Math.round(lambdaOpponent * 0.85) - 0.5);
  // Rimosso "Difesa Oppidum subisce Under X.5 gol" dalla sezione portieri
  const goalkeeperMarkets = [
    { id: "gk_atzeni_goal",  label: "Gol di ATZENI in partita", sub: "Tiro da porta a porta o salita sul finale", odd: 15.00 },
    { id: "gk_faret_goal",   label: "Gol di FARET in partita",  sub: "Tiro da porta a porta o salita sul finale", odd: 15.00 },
    { id: "gk_atzeni_saves", label: `ATZENI Over ${gkSaveLine} parate`, sub: "Specialista tra i pali", odd: 1.85 },
    { id: "gk_faret_saves",  label: `FARET Over ${gkSaveLine} parate`, sub: "Muro di Terramaini", odd: 1.85 },
    { id: "gk_rigore",       label: "ATZENI o FARET para almeno un rigore (5m)", sub: "Boato della panchina", odd: 2.75 },
    { id: "gk_clean_q",      label: "Porta inviolata in almeno un quarto (8')", sub: "Saracinesca abbassata", odd: 3.40 },
    { id: "gk_assist",       label: "Assist diretto di ATZENI o FARET in controfuga", sub: "Lancio sul bomber", odd: 4.50 }
  ];

  const scById = new Map(scorerMarkets.map(s => [s.playerId, s]));
  const ollaOdd = scById.get("olla")?.odd1Plus || 9.50;
  const pittottiOdd = scById.get("pittotti")?.odd1Plus || 12.00;
  const goliardicMarkets = [
    { id: "gol_olla_esordio", label: "OLLA segna in questa partita", sub: "Quota speciale nuovo innesto", odd: ollaOdd },
    { id: "gol_pittotti_gol", label: "PITTOTTI sblocca il tabellino e segna", sub: "Primo gol stagionale", odd: pittottiOdd },
    { id: "gol_cannas_urlo",  label: "Mister Chicco Cannas perde la voce entro il 2° tempo", sub: "Classico di Terramaini", odd: 1.45 },
    { id: "gol_melis_lob",    label: "MELIS segna con palombella ignorante", sub: "Tocco morbido sotto l'incrocio", odd: 2.30 },
    { id: "gol_proteste",     label: "Almeno un'espulsione per proteste in partita", sub: "Tensione agonistica in vasca", odd: 1.75 },
    { id: "gol_ichnusa",      label: "Cassa di Ichnusa nello spogliatoio a fine gara", sub: "Terzo tempo assicurato", odd: 1.35 }
  ];

  return {
    lambdaOppidum: Number(lambdaOppidum.toFixed(1)),
    lambdaOpponent: Number(lambdaOpponent.toFixed(1)),
    lambdaHome: Number(lambdaHome.toFixed(1)),
    lambdaAway: Number(lambdaAway.toFixed(1)),
    lambdaTotal: Number(lambdaTotal.toFixed(1)),
    prob1: Math.round(p1 * 100),
    probX: Math.round(pX * 100),
    prob2: Math.round(p2 * 100),
    rivalNote: oppRef?.note || "Sfida di campionato Serie C",
    calibrationNote,
    mainMarkets: {
      odd1: probToOdd(p1, 1.06),
      oddX: probToOdd(pX, 1.05),
      odd2: probToOdd(p2, 1.06),
      odd1X: probToOdd(p1 + pX, 1.06, 1.08),
      oddX2: probToOdd(pX + p2, 1.06, 1.08),
      odd12: probToOdd(p1 + p2, 1.06, 1.05),
      totalLine,
      oddOverTotal: 1.85,
      oddUnderTotal: 1.85,
      oppidumLine,
      oddOverOppidum: 1.85,
      oddUnderOppidum: 1.85,
      handicapLine,
      oddHandicapOppidum: 1.85,
      ouTotalLines,
      ouHomeLines,
      ouAwayLines,
      handicapHomeOptions,
      handicapAwayOptions
    },
    scorerMarkets,
    exclusionMarkets,
    goalkeeperMarkets,
    goliardicMarkets
  };
}

// ============================================================
// 5. PARTITE (CON ORARIO FISCHIO D'INIZIO) E CLASSIFICA
// ============================================================
function getAllRosterIds() {
  return HISTORICAL_AI_REFERENCE.roster.map(p => p.id);
}

function getSeasonMatches() {
  const raw = safeStorageGet(STORAGE_KEYS.MATCHES);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === 18 && !parsed[0]?.isPreview) {
        return parsed;
      }
    } catch (e) {}
  }
  const allIds = getAllRosterIds();
  const OPPIDUM = "OPPIDUM SPORT CAGLIARI";
  const reports = HISTORICAL_AI_REFERENCE.officialMatchReports || {};
  const officialMatches = [];

  // Passaggio 1: costruisce tutte le 18 partite e applica i referti ufficiali disponibili
  (HISTORICAL_AI_REFERENCE.officialCalendar || []).forEach(dayObj => {
    const match = (dayObj.matches || []).find(
      m => m.home === OPPIDUM || m.away === OPPIDUM
    );
    if (!match) return;
    const isHome = match.home === OPPIDUM;
    const opponent = isHome ? match.away : match.home;
    const day = dayObj.day;
    const rep = reports[day];
    if (rep) {
      officialMatches.push({
        id: `match_g${day}`,
        matchday: day,
        leg: dayObj.leg,
        isPreview: false,
        title: `${day}ª Giornata (${dayObj.leg}) · ${match.dateLabel}, ${match.time}`,
        shortTitle: `${day}ª G. · ${match.shortDate} ${match.time}`,
        date: `${match.dateLabel} · ${match.time}`,
        venue: match.venue,
        kickoffIso: match.kickoffIso,
        opponent,
        isHome,
        boostOppidum: 1.05,
        status: "settled",
        scoreUs: isHome ? rep.scoreHome : rep.scoreAway,
        scoreThem: isHome ? rep.scoreAway : rep.scoreHome,
        partials: [...(rep.partials || [])],
        presentPlayerIds: [...(rep.presentPlayerIds || allIds)],
        playerGoals: { ...(rep.playerGoals || {}) },
        playerFouls: { ...(rep.playerFouls || {}) },
        scorerDetails: rep.scorerDetails || "",
        foulDetails: rep.foulDetails || "",
        teamFoulNote: rep.teamFoulNote || "",
        specialOutcomes: { ...(rep.specialOutcomes || {}) },
        analysis: null
      });
    } else {
      officialMatches.push({
        id: `match_g${day}`,
        matchday: day,
        leg: dayObj.leg,
        isPreview: false,
        title: `${day}ª Giornata (${dayObj.leg}) · ${match.dateLabel}, ${match.time}`,
        shortTitle: `${day}ª G. · ${match.shortDate} ${match.time}`,
        date: `${match.dateLabel} · ${match.time}`,
        venue: match.venue,
        kickoffIso: match.kickoffIso,
        opponent,
        isHome,
        boostOppidum: 1.05,
        status: "open",
        scoreUs: null,
        scoreThem: null,
        presentPlayerIds: [...allIds],
        playerGoals: {},
        playerFouls: {},
        analysis: null
      });
    }
  });

  officialMatches.sort(
    (a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime()
  );

  // Passaggio 2: genera le quote passando officialMatches così includono subito le gare refertate
  officialMatches.forEach(m => {
    m.analysis = generateAiOddsForMatch(
      m.opponent,
      m.isHome,
      m.boostOppidum,
      m.presentPlayerIds,
      officialMatches
    );
  });

  safeStorageSet(STORAGE_KEYS.MATCHES, JSON.stringify(officialMatches));
  return officialMatches;
}

function saveSeasonMatches(matches) {
  safeStorageSet(STORAGE_KEYS.MATCHES, JSON.stringify(matches));
}

function getBetSlips() {
  const raw = safeStorageGet(STORAGE_KEYS.BETS);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch (e) {}
  }
  const initialSlips = [
    {
      id: "slip_ex_1",
      isSeedSlip: true,
      userId: "u_1",
      userName: "Scommettitore 1",
      matchday: 1,
      matchdayLabel: "1ª Giornata · R.N. CAGLIARI vs OPPIDUM SPORT CAGLIARI",
      placedAtIso: "2026-12-16T14:30:00+01:00",
      createdAt: "16 dic, 14:30",
      picks: [
        { matchId: "match_g1", matchday: 1, matchTitle: "1ª Giornata: R.N. CAGLIARI vs Oppidum", marketKey: "1X2_2", label: "2 · Oppidum", odd: 2.65, outcome: "lost", outcomeDetail: "15-12" },
        { matchId: "match_g1", matchday: 1, matchTitle: "1ª Giornata: R.N. CAGLIARI vs Oppidum", marketKey: "SC_melis_2", label: "MELIS 2+ Gol", odd: 1.85, outcome: "void", outcomeDetail: "Non convocato" }
      ],
      stake: 15,
      totalOdd: 4.90,
      potentialPayout: 74,
      settledPayout: 0,
      settledAt: "2026-12-20T10:00:00+01:00",
      status: "lost"
    },
    {
      id: "slip_ex_2",
      isSeedSlip: true,
      userId: "u_2",
      userName: "Scommettitore 2",
      matchday: 1,
      matchdayLabel: "1ª Giornata · R.N. CAGLIARI vs OPPIDUM SPORT CAGLIARI",
      placedAtIso: "2026-12-16T14:45:00+01:00",
      createdAt: "16 dic, 14:45",
      picks: [
        { matchId: "match_g1", matchday: 1, matchTitle: "1ª Giornata: R.N. CAGLIARI vs Oppidum", marketKey: "gk_rigore", label: "ATZENI o FARET para almeno un rigore (5m)", odd: 2.75, outcome: "lost", outcomeDetail: "Non verificato" }
      ],
      stake: 10,
      totalOdd: 2.75,
      potentialPayout: 28,
      settledPayout: 0,
      settledAt: "2026-12-20T10:00:00+01:00",
      status: "lost"
    },
    {
      id: "slip_ex_3",
      isSeedSlip: true,
      userId: "u_3",
      userName: "Scommettitore 3",
      matchday: 3,
      matchdayLabel: "3ª Giornata · OPPIDUM SPORT CAGLIARI vs VILLA AURELIA S.C.",
      placedAtIso: "2026-12-16T15:00:00+01:00",
      createdAt: "16 dic, 15:00",
      picks: [
        { matchId: "match_g3", matchday: 3, matchTitle: "3ª Giornata: Oppidum vs VILLA AURELIA S.C.", marketKey: "DC_1X", label: "1X (Oppidum o pari)", odd: 1.55 },
        { matchId: "match_g3", matchday: 3, matchTitle: "3ª Giornata: Oppidum vs VILLA AURELIA S.C.", marketKey: "SC_piras_1", label: "PIRAS Segna 1+ Gol", odd: 1.38 }
      ],
      stake: 10,
      totalOdd: 2.14,
      potentialPayout: 21,
      status: "open"
    }
  ];
  safeStorageSet(STORAGE_KEYS.BETS, JSON.stringify(initialSlips));
  return initialSlips;
}

function saveBetSlips(slips, skipCloud = false) {
  safeStorageSet(STORAGE_KEYS.BETS, JSON.stringify(slips));
  safeStorageSet(STORAGE_KEYS.STATE_UPDATED_AT, new Date().toISOString());
  if (!skipCloud) pushSharedStateToCloud();
}

function recomputeAllUsersFromSlips(users, slips) {
  const safeUsers = Array.isArray(users) ? users : [];
  const safeSlips = Array.isArray(slips) ? slips : [];

  return safeUsers.map(u => {
    const base = LEGACY_USER_BASELINES[u.id] || {
      credits: STARTING_CREDITS,
      wins: 0,
      losses: 0,
      totalStaked: 0,
      totalWon: 0
    };
    let credits = base.credits;
    let wins = base.wins;
    let losses = base.losses;
    let totalStaked = base.totalStaked;
    let totalWon = base.totalWon;

    const uNorm = normUserName(u.name);
    safeSlips.forEach(s => {
      if (!s) return;
      const matchesUser = s.userId === u.id || (uNorm && normUserName(s.userName) === uNorm);
      if (!matchesUser) return;

      const isSeed = !!s.isSeedSlip || SEED_SLIP_IDS.has(s.id);
      const stake = Number(s.stake || 0);
      const payout = Number(s.settledPayout !== undefined ? s.settledPayout : (s.potentialPayout || 0));

      if (!isSeed) {
        if (s.status !== "void") {
          credits -= stake;
          totalStaked += stake;
        }
        if (s.status === "won") {
          credits += payout;
          wins += 1;
          totalWon += payout;
        } else if (s.status === "lost") {
          losses += 1;
        }
      } else {
        if (s.status === "won") {
          credits += payout;
          wins += 1;
          totalWon += payout;
        } else if (s.status === "lost") {
          losses += 1;
        }
      }
    });

    return {
      ...u,
      credits: Math.max(0, Math.round(credits)),
      wins,
      losses,
      totalStaked: Math.round(totalStaked),
      totalWon: Math.round(totalWon)
    };
  });
}

function evaluatePickOutcome(pick, match) {
  if (!match || match.status !== "settled") {
    return { status: "open", detail: "" };
  }
  const key = String(pick?.marketKey || "");
  const h = match.isHome ? Number(match.scoreUs) : Number(match.scoreThem);
  const a = match.isHome ? Number(match.scoreThem) : Number(match.scoreUs);
  const scoreDetail = `${h}-${a}`;

  // 1) Mercati basati sul punteggio finale (1X2, Doppia Chance, Over/Under, Gol Esatti, Handicap)
  const scorePred = buildScorelinePredicate(key);
  if (scorePred) {
    return { status: scorePred(h, a) ? "won" : "lost", detail: scoreDetail };
  }

  const presentIds = Array.isArray(match.presentPlayerIds) ? match.presentPlayerIds : [];
  let m;

  // 2) Marcatori esatti
  if ((m = key.match(/^SC_EXACT_(.+)_(\d+)$/))) {
    const pid = m[1];
    const target = parseInt(m[2], 10);
    if (!presentIds.includes(pid)) {
      return { status: "void", detail: "Non convocato" };
    }
    const g = Number(match.playerGoals?.[pid] || 0);
    return { status: g === target ? "won" : "lost", detail: `${g} gol` };
  }

  // 3) Marcatori soglia (1+, 2+, 3+)
  if ((m = key.match(/^SC_(.+)_(\d+)$/))) {
    const pid = m[1];
    const target = parseInt(m[2], 10);
    if (!presentIds.includes(pid)) {
      return { status: "void", detail: "Non convocato" };
    }
    const g = Number(match.playerGoals?.[pid] || 0);
    return { status: g >= target ? "won" : "lost", detail: `${g} gol` };
  }

  // 4) Espulsioni / falli esatti
  if ((m = key.match(/^EX_EXACT_(.+)_(\d+)$/))) {
    const pid = m[1];
    const target = parseInt(m[2], 10);
    if (!presentIds.includes(pid)) {
      return { status: "void", detail: "Non convocato" };
    }
    const f = Number(match.playerFouls?.[pid] || 0);
    return { status: f === target ? "won" : "lost", detail: f === 1 ? "1 fallo" : `${f} falli` };
  }

  // 5) Espulsioni / falli soglia (1+, 2+, 3)
  if ((m = key.match(/^EX_(.+)_(\d+)$/))) {
    const pid = m[1];
    const target = parseInt(m[2], 10);
    if (!presentIds.includes(pid)) {
      return { status: "void", detail: "Non convocato" };
    }
    const f = Number(match.playerFouls?.[pid] || 0);
    return { status: f >= target ? "won" : "lost", detail: f === 1 ? "1 fallo" : `${f} falli` };
  }

  // 6) Mercati speciali (portieri e spogliatoio) refertati ufficialmente
  if (match.specialOutcomes && Object.prototype.hasOwnProperty.call(match.specialOutcomes, key)) {
    const ok = !!match.specialOutcomes[key];
    return { status: ok ? "won" : "lost", detail: ok ? "Verificato" : "Non verificato" };
  }

  // Eventi soggettivi non presenti nel referto ufficiale
  return { status: "void", detail: "Non refertato" };
}

function settleOpenBetsForSettledMatches({ syncCloud = true } = {}) {
  const matches = getSeasonMatches();
  const settledById = new Map();
  const settledByDay = new Map();
  matches.forEach(m => {
    if (m.status === "settled") {
      settledById.set(m.id, m);
      settledByDay.set(Number(m.matchday), m);
    }
  });
  if (!settledById.size) return false;

  const users = getUsers();
  const slips = getBetSlips();
  let changed = false;

  slips.forEach(slip => {
    if (!slip || slip.status !== "open") return;
    const picks = Array.isArray(slip.picks) ? slip.picks : [];
    if (!picks.length) return;

    picks.forEach(p => {
      const m = settledById.get(p.matchId) || settledByDay.get(Number(p.matchday || slip.matchday));
      const res = evaluatePickOutcome(p, m);
      p.outcome = res.status;
      p.outcomeDetail = res.detail || "";
    });

    const hasLost = picks.some(p => p.outcome === "lost");
    const hasOpen = picks.some(p => p.outcome === "open");

    if (hasLost) {
      slip.status = "lost";
      slip.settledPayout = 0;
      slip.settledAt = new Date().toISOString();
      changed = true;
    } else if (!hasOpen) {
      const wonPicks = picks.filter(p => p.outcome === "won");
      if (wonPicks.length === 0) {
        slip.status = "void";
        slip.settledPayout = Number(slip.stake || 0);
        slip.settledAt = new Date().toISOString();
      } else {
        const hasVoid = picks.some(p => p.outcome === "void");
        let payout;
        if (hasVoid) {
          const effOdd = Number(wonPicks.reduce((acc, p) => acc * Number(p.odd || 1), 1).toFixed(2));
          payout = Math.round(Number(slip.stake || 0) * effOdd);
        } else {
          payout = Number(slip.potentialPayout || Math.round(Number(slip.stake || 0) * Number(slip.totalOdd || 1)));
        }
        slip.status = "won";
        slip.settledPayout = payout;
        slip.settledAt = new Date().toISOString();
      }
      changed = true;
    }
  });

  if (changed) {
    const recomputedUsers = recomputeAllUsersFromSlips(users, slips);
    saveUsers(recomputedUsers, true);
    saveBetSlips(slips, !syncCloud);
  }
  return changed;
}

function computeGirone6Table() {
  const table = {};
  GIRONE_6_TEAMS.forEach(name => {
    table[name] = { name, played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  });

  const playedMatches = getPlayedGirone6Matches(getSeasonMatches());
  playedMatches.forEach(m => {
    if (!table[m.home]) {
      table[m.home] = { name: m.home, played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
    }
    if (!table[m.away]) {
      table[m.away] = { name: m.away, played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
    }
    const homeTeam = table[m.home];
    const awayTeam = table[m.away];
    const gHome = Number(m.scoreHome || 0);
    const gAway = Number(m.scoreAway || 0);

    homeTeam.played++; awayTeam.played++;
    homeTeam.gf += gHome; homeTeam.ga += gAway;
    awayTeam.gf += gAway; awayTeam.ga += gHome;

    if (gHome > gAway) { homeTeam.w++; homeTeam.pts += 3; awayTeam.l++; }
    else if (gHome < gAway) { awayTeam.w++; awayTeam.pts += 3; homeTeam.l++; }
    else { homeTeam.d++; awayTeam.d++; homeTeam.pts += 1; awayTeam.pts += 1; }
  });

  return Object.values(table).sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if ((b.gf - b.ga) !== (a.gf - a.ga)) return (b.gf - b.ga) - (a.gf - a.ga);
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.name.localeCompare(b.name);
  });
}

// ---------- NAVIGAZIONE TABS & SCHEDINA MOBILE ----------
function switchTab(tabId, opts = {}) {
  const validTabs = ["betting", "leaderboard", "roster"];
  const targetTab = validTabs.includes(tabId) ? tabId : "betting";
  closeMobileBetSlip();
  document.querySelectorAll(".tab-panel").forEach(el => {
    el.classList.toggle("active", el.id === `tab-${targetTab}`);
  });
  document.querySelectorAll(".nav-tab").forEach(btn => {
    const isActive = btn.dataset.tab === targetTab;
    btn.classList.toggle("active", isActive);
    if (isActive) {
      btn.setAttribute("aria-current", "page");
    } else {
      btn.removeAttribute("aria-current");
    }
  });
  document.querySelectorAll(".mob-nav-btn").forEach(btn => {
    const isActive = btn.dataset.mobtab === targetTab;
    btn.classList.toggle("active", isActive);
    if (isActive) {
      btn.setAttribute("aria-current", "page");
    } else {
      btn.removeAttribute("aria-current");
    }
  });
  const ticketBarWrap = document.getElementById("mobileTicketBarWrap");
  if (ticketBarWrap) {
    ticketBarWrap.hidden = (targetTab !== "betting" && appState.betSlip.length === 0);
  }
  const container = document.getElementById("mainWorkspace");
  if (container) {
    const showSidebar = (targetTab === "betting");
    container.classList.toggle("full-width", !showSidebar);
    const sidebar = document.getElementById("betslipSidebar");
    if (sidebar && window.innerWidth > 960) {
      sidebar.style.display = showSidebar ? "block" : "none";
    }
  }
  if (opts.syncUrl !== false && window.history && typeof window.history.replaceState === "function") {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", targetTab);
      window.history.replaceState(null, "", url.pathname + url.search);
    } catch (e) {}
  }
  if (opts.scroll !== false) {
    window.scrollTo({ top: 0, behavior: "auto" });
  }
  if (targetTab === "leaderboard") {
    pullSharedStateFromCloud();
  }
}

function scrollToPalinsesto() {
  switchTab("betting");
  const ws = document.getElementById("mainWorkspace");
  if (ws) {
    ws.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function openMobileBetSlip() {
  const sidebar = document.getElementById("betslipSidebar");
  if (sidebar) {
    sidebar.classList.add("mobile-open");
  }
}

function closeMobileBetSlip() {
  const sidebar = document.getElementById("betslipSidebar");
  if (sidebar) {
    sidebar.classList.remove("mobile-open");
  }
}

// Chiusura rapida modali e schedina mobile con tasto Esc
document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    closeLoginModal();
    closeConflictModal();
    closeMobileBetSlip();
  }
});

// ============================================================
// 6. RENDERING TAB 1: PALINSESTO & SCOMMESSE (CON CUT-OFF)
// ============================================================
function renderBettingTab() {
  const allMatches = getSeasonMatches();
  const openMatches = allMatches.filter(m => m.status === "open");
  const settledMatches = allMatches.filter(m => m.status === "settled");

  const recentBox = document.getElementById("recentResultsBox");
  if (recentBox) {
    if (settledMatches.length > 0) {
      const latest = settledMatches[settledMatches.length - 1];
      const homeLabel = latest.isHome ? "OPPIDUM SPORT CAGLIARI" : latest.opponent;
      const awayLabel = latest.isHome ? latest.opponent : "OPPIDUM SPORT CAGLIARI";
      const hScore = latest.isHome ? latest.scoreUs : latest.scoreThem;
      const aScore = latest.isHome ? latest.scoreThem : latest.scoreUs;
      const outcomeCls = latest.scoreUs > latest.scoreThem ? "badge-won" : latest.scoreUs < latest.scoreThem ? "badge-lost" : "badge-open";
      const partialsTxt = Array.isArray(latest.partials) && latest.partials.length ? latest.partials.join(", ") : "";
      const foulsBreakdown = formatMatchFoulsBreakdown(latest) || latest.foulDetails || "";
      recentBox.innerHTML = `
        <div class="recent-result-card">
          <div class="rr-head">
            <span class="rr-label">${uiIcon("trophy", "ui-icon-sm")} Ultimo risultato · ${esc(latest.title)}</span>
            <span class="badge ${outcomeCls}">Finale</span>
          </div>
          <div class="rr-scoreline">
            <span class="rr-team ${latest.isHome ? "is-oppidum" : ""}">${esc(homeLabel)}</span>
            <span class="rr-score-box mono-num">${hScore} – ${aScore}</span>
            <span class="rr-team ${!latest.isHome ? "is-oppidum" : ""}">${esc(awayLabel)}</span>
          </div>
          <div class="rr-details">
            ${partialsTxt ? `<div><strong>Parziali:</strong> <span class="mono-num">${esc(partialsTxt)}</span></div>` : ""}
            ${latest.scorerDetails ? `<div><strong>Marcatori Oppidum:</strong> ${esc(latest.scorerDetails)}</div>` : ""}
            ${foulsBreakdown ? `<div><strong>Falli per giocatore:</strong> ${esc(foulsBreakdown)}</div>` : ""}
          </div>
        </div>
      `;
    } else {
      recentBox.innerHTML = "";
    }
  }

  const catTabs = document.querySelector(".market-category-tabs");

  if (!openMatches.length) {
    document.getElementById("matchSelectorBar").innerHTML = "";
    document.getElementById("featuredMatchBox").innerHTML = `
      <div class="calendar-waiting-card" style="background:transparent;border:none;color:#ffffff;">
        ${uiIcon("calendar")}
        <h3 style="color:#ffffff;">Nessuna partita aperta in palinsesto</h3>
        <p style="color:#bfd0e6;max-width:520px;font-size:0.88rem;">
          Tutte le partite in programma sono già state disputate o refertate. Consulta il calendario completo e la classifica nella sezione Girone e rosa.
        </p>
      </div>
    `;
    document.getElementById("marketsContainer").innerHTML = "";
    if (catTabs) catTabs.style.display = "none";
    return;
  }

  if (catTabs) catTabs.style.display = "";

  if (!appState.selectedMatchId || !openMatches.some(m => m.id === appState.selectedMatchId)) {
    const firstUpcoming = openMatches.find(m => !isMatchBettingClosed(m)) || openMatches[0];
    appState.selectedMatchId = firstUpcoming.id;
  }

  const activeMatch = openMatches.find(m => m.id === appState.selectedMatchId) || openMatches[0];
  const an = activeMatch.analysis;
  const closed = isMatchBettingClosed(activeMatch);

  document.getElementById("matchSelectorBar").innerHTML = openMatches.map(m => {
    const homeTeam = m.isHome ? "Oppidum S. Cagliari" : m.opponent;
    const awayTeam = m.isHome ? m.opponent : "Oppidum S. Cagliari";
    const isClosed = isMatchBettingClosed(m);
    const venueTag = isClosed
      ? `${uiIcon("lock", "ui-icon-sm")}<span>Chiusa</span>`
      : m.isHome
        ? `${uiIcon("home", "ui-icon-sm")}<span>Casa</span>`
        : `${uiIcon("plane", "ui-icon-sm")}<span>Trasferta</span>`;
    return `
      <button type="button" role="tab" aria-selected="${m.id === activeMatch.id ? "true" : "false"}" class="match-pill ${m.id === activeMatch.id ? "active" : ""}" onclick="selectMatch('${esc(m.id)}')">
        <div class="mp-date">
          <span>${esc(m.shortTitle || m.title)}</span>
          <span class="mp-venue-tag">${venueTag}</span>
        </div>
        <div class="mp-teams">${esc(homeTeam)} vs ${esc(awayTeam)}</div>
        <div class="mp-meta">
          <span class="mp-odd-chip"><span class="mp-odd-k">1</span><strong>${m.analysis.mainMarkets.odd1.toFixed(2)}</strong></span>
          <span class="mp-odd-chip"><span class="mp-odd-k">X</span><strong>${m.analysis.mainMarkets.oddX.toFixed(2)}</strong></span>
          <span class="mp-odd-chip"><span class="mp-odd-k">2</span><strong>${m.analysis.mainMarkets.odd2.toFixed(2)}</strong></span>
        </div>
      </button>
    `;
  }).join("");

  const homeName = activeMatch.isHome ? "Oppidum S. Cagliari" : activeMatch.opponent;
  const awayName = activeMatch.isHome ? activeMatch.opponent : "Oppidum S. Cagliari";
  const venueLabel = activeMatch.venue || (activeMatch.isHome ? "G. Sicbaldi, Cagliari" : "Impianto ospitante");

  document.getElementById("featuredMatchBox").innerHTML = `
    <div class="fm-top">
      <span class="fm-comp">${uiIcon("trophy", "ui-icon-sm")} ${esc(activeMatch.title)}</span>
      <span id="liveKickoffBanner" class="fm-countdown ${closed ? "is-closed" : ""}">
        ${uiIcon(closed ? "lock" : "clock", "ui-icon-sm")}
        <span>${activeMatch.isPreview ? "In attesa del calendario ufficiale FIN" : formatKickoffCountdown(activeMatch.kickoffIso)}</span>
      </span>
    </div>
    ${activeMatch.isPreview ? `
      <div class="fm-preview-bar">
        <button type="button" class="btn btn-dark-outline btn-sm" onclick="togglePreviewHomeAway('${jsStr(activeMatch.id)}')">
          ${uiIcon("swap", "ui-icon-sm")}
          <span>Simula ${activeMatch.isHome ? "in trasferta" : "in casa (Terramaini)"}</span>
        </button>
      </div>
    ` : ""}
    <div class="fm-teams">
      <div>
        <div class="fm-team-name">${esc(homeName)}</div>
        <div class="fm-team-sub">${activeMatch.isHome ? `${esc(venueLabel)} · Casa` : `${esc(venueLabel)} · Ospitante`}</div>
      </div>
      <div class="fm-vs">${closed ? uiIcon("lock", "ui-icon-sm") : "VS"}</div>
      <div>
        <div class="fm-team-name">${esc(awayName)}</div>
        <div class="fm-team-sub">${activeMatch.isHome ? "Squadra ospite" : "Oppidum in trasferta"}</div>
      </div>
    </div>
    <div class="ai-oracle-box">
      <div class="ai-oracle-header">
        <span class="ai-oracle-title">${uiIcon("activity", "ui-icon-sm")} Stima statistica Poisson</span>
        <span class="ai-oracle-xg">Gol attesi: <strong>Oppidum ${an.lambdaOppidum}</strong> vs <strong>${esc(activeMatch.opponent)} ${an.lambdaOpponent}</strong></span>
      </div>
      <div class="ai-oracle-note">${esc(an.rivalNote || "Sfida di campionato Serie C")}${an.calibrationNote ? `<div class="ai-oracle-cal">${esc(an.calibrationNote)}</div>` : ""}</div>
      <div class="ai-prob-bar" aria-label="Probabilità esito finale 1 X 2">
        <div class="ai-prob-1" style="width:${an.prob1}%"></div>
        <div class="ai-prob-x" style="width:${an.probX}%"></div>
        <div class="ai-prob-2" style="width:${an.prob2}%"></div>
      </div>
      <div class="ai-prob-legend">
        <span class="legend-item"><span class="legend-swatch swatch-1"></span> 1 ${esc(homeName)}: <strong>${an.prob1}%</strong></span>
        <span class="legend-item"><span class="legend-swatch swatch-x"></span> X Pareggio: <strong>${an.probX}%</strong></span>
        <span class="legend-item"><span class="legend-swatch swatch-2"></span> 2 ${esc(awayName)}: <strong>${an.prob2}%</strong></span>
      </div>
    </div>
  `;

  renderMarketsForMatch(activeMatch);
}

// Aggiorna il countdown del fischio d'inizio ogni secondo
setInterval(() => {
  const banner = document.getElementById("liveKickoffBanner");
  if (!banner) return;
  const openMatches = getSeasonMatches().filter(m => m.status === "open");
  const activeMatch = openMatches.find(m => m.id === appState.selectedMatchId) || openMatches[0];
  if (activeMatch) {
    const closed = isMatchBettingClosed(activeMatch);
    banner.classList.toggle("is-closed", closed);
    const span = banner.querySelector("span");
    const txt = activeMatch.isPreview
      ? "In attesa del calendario ufficiale FIN"
      : formatKickoffCountdown(activeMatch.kickoffIso);
    if (span) {
      span.textContent = txt;
    } else {
      banner.textContent = txt;
    }
  }
}, 1000);

function selectMatch(matchId) {
  appState.selectedMatchId = matchId;
  renderBettingTab();
}

function togglePreviewHomeAway(matchId) {
  const matches = getSeasonMatches();
  const m = matches.find(x => x.id === matchId);
  if (!m || !m.isPreview) return;
  m.isHome = !m.isHome;
  m.analysis = generateAiOddsForMatch(m.opponent, m.isHome, m.boostOppidum || 1.05, m.presentPlayerIds || getAllRosterIds());
  // Rimuove eventuali selezioni in schedina legate a questa partita di prova perché Casa/Trasferta si sono invertite
  appState.betSlip = appState.betSlip.filter(i => i.matchId !== matchId);
  saveSeasonMatches(matches);
  renderBettingTab();
  renderBetSlip();
}

function setMarketCategory(cat) {
  appState.activeMarketCategory = cat;
  document.querySelectorAll(".market-cat-btn").forEach(b => {
    const isAct = b.dataset.cat === cat;
    b.classList.toggle("active", isAct);
    b.setAttribute("aria-pressed", isAct ? "true" : "false");
  });
  const matches = getSeasonMatches();
  const activeMatch = matches.find(m => m.id === appState.selectedMatchId) || matches[0];
  if (activeMatch) renderMarketsForMatch(activeMatch);
}

function isPickSelected(matchId, marketKey) {
  return appState.betSlip.some(item => item.matchId === matchId && item.marketKey === marketKey);
}

function oddButtonHtml(match, marketKey, label, sub, odd) {
  const cleanLabel = cleanUiLabel(label);
  const sel = isPickSelected(match.id, marketKey) ? "selected" : "";
  const closed = isMatchBettingClosed(match);
  const matchTitle = match.isHome
    ? `Oppidum vs ${match.opponent}`
    : `${match.opponent} vs Oppidum`;
  return `
    <button type="button" class="odd-btn ${sel}" aria-pressed="${sel ? "true" : "false"}" ${closed ? "disabled" : ""}
      onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', '${jsStr(marketKey)}', '${jsStr(cleanLabel)}', ${Number(odd)})">
      <span class="odd-text">
        <span class="odd-label">${esc(cleanLabel)}</span>
        ${sub ? `<span class="odd-sub">${esc(sub)}</span>` : ""}
      </span>
      <span class="odd-val">${Number(odd).toFixed(2)}</span>
    </button>
  `;
}

// Calcola la quota per un numero ESATTO di gol di squadra/match (k >= 1, mai 0) con Poisson
function computeExactGoalsOdd(lambda, kGoals) {
  const k = Math.max(1, parseInt(kGoals, 10) || 1);
  const p = poissonPmf(k, lambda);
  const rawOdd = 1 / (Math.max(0.002, p) * 1.05);
  return Number(Math.max(MIN_VALID_ODD, Math.min(45.0, rawOdd)).toFixed(2));
}

// Calcola la quota per un numero ESATTO di gol di un singolo giocatore (coerente con 1+/2+/3+ via Binomiale Negativa)
function computePlayerExactGoalsOdd(lambda, kGoals) {
  const k = Math.max(1, parseInt(kGoals, 10) || 1);
  const p = negBinPmf(k, lambda, 4.0);
  const rawOdd = 1 / (Math.max(0.004, p) * 1.06);
  return Number(Math.max(1.35, Math.min(99.0, rawOdd)).toFixed(2));
}

function updateCustomMarketSelection(key, val, matchId, playerId = null) {
  if (key === "playerExactGoals" && playerId) {
    let n = parseInt(val, 10);
    if (isNaN(n) || n < 1) n = 1; // Minimo 1 gol, mai 0
    if (n > 15) n = 15;
    appState.customSelections.playerExactGoals[playerId] = n;
  } else if (key.startsWith("exact")) {
    let n = parseInt(val, 10);
    if (isNaN(n) || n < 1) n = 1; // Mai zero! Minimo 1 gol
    if (n > 45) n = 45;
    appState.customSelections[key] = n;
  } else {
    appState.customSelections[key] = parseFloat(val);
  }
  const matches = getSeasonMatches();
  const activeMatch = matches.find(m => m.id === (matchId || appState.selectedMatchId)) || matches[0];
  if (activeMatch) renderMarketsForMatch(activeMatch);
}

function renderMarketsForMatch(match) {
  const cat = appState.activeMarketCategory;
  const an = match.analysis;
  const mm = an.mainMarkets;
  const closed = isMatchBettingClosed(match);
  const homeName = match.isHome ? "Oppidum" : match.opponent;
  const awayName = match.isHome ? match.opponent : "Oppidum";

  const lamHome = an.lambdaHome || (match.isHome ? an.lambdaOppidum : an.lambdaOpponent);
  const lamAway = an.lambdaAway || (match.isHome ? an.lambdaOpponent : an.lambdaOppidum);
  const lamTot  = an.lambdaTotal || (lamHome + lamAway);

  const ouTotList   = mm.ouTotalLines || [];
  const ouHomeList  = mm.ouHomeLines || [];
  const ouAwayList  = mm.ouAwayLines || [];
  const hcpHomeList = mm.handicapHomeOptions || [];
  const hcpAwayList = mm.handicapAwayOptions || [];

  const cs = appState.customSelections;
  if (!cs.ouMatchLine || !ouTotList.some(r => r.line === cs.ouMatchLine)) {
    cs.ouMatchLine = ouTotList[Math.floor(ouTotList.length / 2)]?.line || mm.totalLine;
  }
  if (!cs.ouHomeLine || !ouHomeList.some(r => r.line === cs.ouHomeLine)) {
    cs.ouHomeLine = ouHomeList[Math.floor(ouHomeList.length / 2)]?.line || mm.oppidumLine;
  }
  if (!cs.ouAwayLine || !ouAwayList.some(r => r.line === cs.ouAwayLine)) {
    cs.ouAwayLine = ouAwayList[Math.floor(ouAwayList.length / 2)]?.line || 10.5;
  }
  if (cs.hcpHomeLine === null || !hcpHomeList.some(r => r.line === cs.hcpHomeLine)) {
    cs.hcpHomeLine = hcpHomeList.find(r => r.line === -1.5)?.line ?? (hcpHomeList[Math.floor(hcpHomeList.length / 2)]?.line || -1.5);
  }
  if (cs.hcpAwayLine === null || !hcpAwayList.some(r => r.line === cs.hcpAwayLine)) {
    cs.hcpAwayLine = hcpAwayList.find(r => r.line === -1.5)?.line ?? (hcpAwayList[Math.floor(hcpAwayList.length / 2)]?.line || -1.5);
  }
  if (!cs.exactMatchGoals || cs.exactMatchGoals < 1) cs.exactMatchGoals = Math.max(1, Math.round(lamTot));
  if (!cs.exactHomeGoals  || cs.exactHomeGoals < 1)  cs.exactHomeGoals  = Math.max(1, Math.round(lamHome));
  if (!cs.exactAwayGoals  || cs.exactAwayGoals < 1)  cs.exactAwayGoals  = Math.max(1, Math.round(lamAway));

  const selTotRow  = ouTotList.find(r => r.line === cs.ouMatchLine)  || ouTotList[0]  || { line: mm.totalLine, oddOver: 1.85, oddUnder: 1.85 };
  const selHomeRow = ouHomeList.find(r => r.line === cs.ouHomeLine) || ouHomeList[0] || { line: mm.oppidumLine, oddOver: 1.85, oddUnder: 1.85 };
  const selAwayRow = ouAwayList.find(r => r.line === cs.ouAwayLine) || ouAwayList[0] || { line: 10.5, oddOver: 1.85, oddUnder: 1.85 };
  const selHcpHome = hcpHomeList.find(r => r.line === cs.hcpHomeLine) || hcpHomeList[0] || { line: -1.5, lineStr: "-1.5", desc: "Handicap Casa", odd: 2.20 };
  const selHcpAway = hcpAwayList.find(r => r.line === cs.hcpAwayLine) || hcpAwayList[0] || { line: -1.5, lineStr: "-1.5", desc: "Handicap Trasferta", odd: 2.10 };

  const oddExactMatch = computeExactGoalsOdd(lamTot, cs.exactMatchGoals);
  const oddExactHome  = computeExactGoalsOdd(lamHome, cs.exactHomeGoals);
  const oddExactAway  = computeExactGoalsOdd(lamAway, cs.exactAwayGoals);

  let html = "";

  if (closed) {
    html += `
      <div class="market-closed-alert">
        ${uiIcon("lock")}
        <span><strong>Fischio d'inizio superato:</strong> le scommesse per questa partita sono chiuse e non vengono più conteggiate.</span>
      </div>
    `;
  }

  if (cat === "all" || cat === "main") {
    html += `
      <div class="market-block">
        <div class="market-block-header">
          <h3 class="market-block-title">Esito finale 1X2 e doppia chance</h3>
          <span class="market-badge">Valide fino al fischio d'inizio</span>
        </div>
        <div class="odds-grid">
          ${oddButtonHtml(match, "1X2_1", `1 · ${homeName}`, `Stima ${an.prob1}%`, mm.odd1)}
          ${oddButtonHtml(match, "1X2_X", `X · Pareggio`, `Stima ${an.probX}%`, mm.oddX)}
          ${oddButtonHtml(match, "1X2_2", `2 · ${awayName}`, `Stima ${an.prob2}%`, mm.odd2)}
          ${oddButtonHtml(match, "DC_1X", `1X (${homeName} o pari)`, "Doppia chance", mm.odd1X)}
          ${oddButtonHtml(match, "DC_X2", `X2 (Pari o ${awayName})`, "Doppia chance", mm.oddX2)}
          ${oddButtonHtml(match, "DC_12", `12 (Nessun pareggio)`, "Doppia chance", mm.odd12)}
        </div>
      </div>

      <!-- 1. OVER / UNDER DINAMICO: TUTTO IL MATCH + CASA + TRASFERTA -->
      <div class="market-block">
        <div class="market-block-header">
          <h3 class="market-block-title">Over / Under gol</h3>
          <span class="market-badge">${ouTotList.length} soglie match, ${ouHomeList.length} squadra</span>
        </div>

        <!-- A) Tutto il Match -->
        <div class="sub-market-card">
          <div class="selector-row">
            <label for="selOuMatch" class="selector-title">
              Somma gol totale (${esc(homeName)} + ${esc(awayName)})
            </label>
            <select id="selOuMatch" class="market-select"
              onchange="updateCustomMarketSelection('ouMatchLine', this.value, '${jsStr(match.id)}')">
              ${ouTotList.map(r => `
                <option value="${r.line}" ${r.line === selTotRow.line ? "selected" : ""}>
                  Soglia ${r.line} gol (Over ${r.oddOver.toFixed(2)} / Under ${r.oddUnder.toFixed(2)})
                </option>
              `).join("")}
            </select>
          </div>
          <div class="odds-grid two-cols">
            ${oddButtonHtml(match, `OU_MATCH_OVER_${selTotRow.line}`, `Over ${selTotRow.line}`, `Almeno ${Math.ceil(selTotRow.line)} gol`, selTotRow.oddOver)}
            ${oddButtonHtml(match, `OU_MATCH_UNDER_${selTotRow.line}`, `Under ${selTotRow.line}`, `Massimo ${Math.floor(selTotRow.line)} gol`, selTotRow.oddUnder)}
          </div>
        </div>

        <!-- B) Squadra Casa -->
        <div class="sub-market-card">
          <div class="selector-row">
            <label for="selOuHome" class="selector-title selector-title-home">
              Gol squadra di casa: ${esc(homeName)}
            </label>
            <select id="selOuHome" class="market-select"
              onchange="updateCustomMarketSelection('ouHomeLine', this.value, '${jsStr(match.id)}')">
              ${ouHomeList.map(r => `
                <option value="${r.line}" ${r.line === selHomeRow.line ? "selected" : ""}>
                  Soglia ${r.line} gol (Over ${r.oddOver.toFixed(2)} / Under ${r.oddUnder.toFixed(2)})
                </option>
              `).join("")}
            </select>
          </div>
          <div class="odds-grid two-cols">
            ${oddButtonHtml(match, `OU_HOME_OVER_${selHomeRow.line}`, `Casa Over ${selHomeRow.line}`, `Almeno ${Math.ceil(selHomeRow.line)} gol`, selHomeRow.oddOver)}
            ${oddButtonHtml(match, `OU_HOME_UNDER_${selHomeRow.line}`, `Casa Under ${selHomeRow.line}`, `Massimo ${Math.floor(selHomeRow.line)} gol`, selHomeRow.oddUnder)}
          </div>
        </div>

        <!-- C) Squadra Trasferta -->
        <div class="sub-market-card">
          <div class="selector-row">
            <label for="selOuAway" class="selector-title selector-title-away">
              Gol squadra ospite: ${esc(awayName)}
            </label>
            <select id="selOuAway" class="market-select"
              onchange="updateCustomMarketSelection('ouAwayLine', this.value, '${jsStr(match.id)}')">
              ${ouAwayList.map(r => `
                <option value="${r.line}" ${r.line === selAwayRow.line ? "selected" : ""}>
                  Soglia ${r.line} gol (Over ${r.oddOver.toFixed(2)} / Under ${r.oddUnder.toFixed(2)})
                </option>
              `).join("")}
            </select>
          </div>
          <div class="odds-grid two-cols">
            ${oddButtonHtml(match, `OU_AWAY_OVER_${selAwayRow.line}`, `Trasf. Over ${selAwayRow.line}`, `Almeno ${Math.ceil(selAwayRow.line)} gol`, selAwayRow.oddOver)}
            ${oddButtonHtml(match, `OU_AWAY_UNDER_${selAwayRow.line}`, `Trasf. Under ${selAwayRow.line}`, `Massimo ${Math.floor(selAwayRow.line)} gol`, selAwayRow.oddUnder)}
          </div>
        </div>
      </div>

      <!-- 2. NUMERO ESATTO DI GOL SQUADRA / MATCH (SCELTO DALL'UTENTE, MINIMO 1, MAI ZERO) -->
      <div class="market-block">
        <div class="market-block-header">
          <h3 class="market-block-title">Numero esatto di gol</h3>
          <span class="market-badge">Minimo 1 gol</span>
        </div>

        <div class="odds-grid scorers-grid">
          <div class="scorer-market-row">
            <div class="scorer-info">
              <span class="scorer-name">Gol esatti match</span>
              <span class="scorer-stat-pill">Attesi ~${Math.round(lamTot)}</span>
            </div>
            <div class="exact-input-row">
              <label for="exactMatchInput">Scegli gol (min 1):</label>
              <input id="exactMatchInput" type="number" inputmode="numeric" min="1" max="45" value="${cs.exactMatchGoals}" class="exact-num-input"
                onchange="updateCustomMarketSelection('exactMatchGoals', this.value, '${jsStr(match.id)}')" />
            </div>
            ${oddButtonHtml(match, `EXACT_GOALS_MATCH_${cs.exactMatchGoals}`, `Match: esattamente ${cs.exactMatchGoals} gol`, "Somma gol a fine gara", oddExactMatch)}
          </div>

          <div class="scorer-market-row">
            <div class="scorer-info">
              <span class="scorer-name">Gol esatti ${esc(homeName)}</span>
              <span class="scorer-stat-pill">Casa ~${Math.round(lamHome)}</span>
            </div>
            <div class="exact-input-row">
              <label for="exactHomeInput">Scegli gol (min 1):</label>
              <input id="exactHomeInput" type="number" inputmode="numeric" min="1" max="30" value="${cs.exactHomeGoals}" class="exact-num-input"
                onchange="updateCustomMarketSelection('exactHomeGoals', this.value, '${jsStr(match.id)}')" />
            </div>
            ${oddButtonHtml(match, `EXACT_GOALS_HOME_${cs.exactHomeGoals}`, `${homeName}: esattamente ${cs.exactHomeGoals} gol`, "Gol squadra di casa", oddExactHome)}
          </div>

          <div class="scorer-market-row">
            <div class="scorer-info">
              <span class="scorer-name">Gol esatti ${esc(awayName)}</span>
              <span class="scorer-stat-pill">Trasf. ~${Math.round(lamAway)}</span>
            </div>
            <div class="exact-input-row">
              <label for="exactAwayInput">Scegli gol (min 1):</label>
              <input id="exactAwayInput" type="number" inputmode="numeric" min="1" max="30" value="${cs.exactAwayGoals}" class="exact-num-input"
                onchange="updateCustomMarketSelection('exactAwayGoals', this.value, '${jsStr(match.id)}')" />
            </div>
            ${oddButtonHtml(match, `EXACT_GOALS_AWAY_${cs.exactAwayGoals}`, `${awayName}: esattamente ${cs.exactAwayGoals} gol`, "Gol squadra ospite", oddExactAway)}
          </div>
        </div>
      </div>

      <!-- 3. HANDICAP GOL — SIA NEGATIVI CHE POSITIVI PER CASA E TRASFERTA -->
      <div class="market-block">
        <div class="market-block-header">
          <h3 class="market-block-title">Handicap gol</h3>
          <span class="market-badge">Scarto negativo o vantaggio positivo</span>
        </div>

        <div class="handicap-grid">
          <!-- Handicap Squadra Casa -->
          <div class="sub-market-card">
            <div class="selector-row">
              <label for="selHcpHome" class="selector-title selector-title-home">Handicap ${esc(homeName)} (Casa)</label>
              <select id="selHcpHome" class="market-select"
                onchange="updateCustomMarketSelection('hcpHomeLine', this.value, '${jsStr(match.id)}')">
                ${hcpHomeList.map(r => `
                  <option value="${r.line}" ${r.line === selHcpHome.line ? "selected" : ""}>
                    Handicap ${r.lineStr} (${r.line < 0 ? "Vince di " + Math.ceil(Math.abs(r.line)) + "+ gol" : "Vantaggio " + r.lineStr + " gol"}) · ${r.odd.toFixed(2)}
                  </option>
                `).join("")}
              </select>
            </div>
            <div class="selector-hint">${esc(selHcpHome.desc)}</div>
            ${oddButtonHtml(match, `HCP_HOME_${selHcpHome.line}`, `1 Handicap ${homeName} (${selHcpHome.lineStr})`, selHcpHome.desc, selHcpHome.odd)}
          </div>

          <!-- Handicap Squadra Trasferta -->
          <div class="sub-market-card">
            <div class="selector-row">
              <label for="selHcpAway" class="selector-title selector-title-away">Handicap ${esc(awayName)} (Trasferta)</label>
              <select id="selHcpAway" class="market-select"
                onchange="updateCustomMarketSelection('hcpAwayLine', this.value, '${jsStr(match.id)}')">
                ${hcpAwayList.map(r => `
                  <option value="${r.line}" ${r.line === selHcpAway.line ? "selected" : ""}>
                    Handicap ${r.lineStr} (${r.line < 0 ? "Vince di " + Math.ceil(Math.abs(r.line)) + "+ gol" : "Vantaggio " + r.lineStr + " gol"}) · ${r.odd.toFixed(2)}
                  </option>
                `).join("")}
              </select>
            </div>
            <div class="selector-hint">${esc(selHcpAway.desc)}</div>
            ${oddButtonHtml(match, `HCP_AWAY_${selHcpAway.line}`, `2 Handicap ${awayName} (${selHcpAway.lineStr})`, selHcpAway.desc, selHcpAway.odd)}
          </div>
        </div>
      </div>
    `;
  }

  if (cat === "all" || cat === "scorers") {
    html += `
      <div class="market-block">
        <div class="market-block-header">
          <h3 class="market-block-title">Marcatori Oppidum</h3>
          <span class="market-badge">Max 1 selezione per giocatore</span>
        </div>
        <div class="odds-grid scorers-grid">
          ${an.scorerMarkets.map(sc => {
            const sel1 = isPickSelected(match.id, `SC_${sc.playerId}_1`) ? "selected" : "";
            const sel2 = isPickSelected(match.id, `SC_${sc.playerId}_2`) ? "selected" : "";
            const sel3 = isPickSelected(match.id, `SC_${sc.playerId}_3`) ? "selected" : "";
            const matchTitle = match.isHome ? `Oppidum vs ${match.opponent}` : `${match.opponent} vs Oppidum`;
            const disAttr = closed ? "disabled" : "";

            const chosenExact = Math.max(1, parseInt(cs.playerExactGoals[sc.playerId], 10) || 1);
            const oddExactPlayer = computePlayerExactGoalsOdd(sc.expectedGoals || 0.25, chosenExact);
            const selExactP = isPickSelected(match.id, `SC_EXACT_${sc.playerId}_${chosenExact}`) ? "selected" : "";
            const histStr = typeof sc.histGoals === "number" ? `, ${sc.histGoals} gol prec.` : "";
            const seasonStr = sc.newSeasonApps > 0 ? ` · ${sc.newSeasonGoals} gol stag. (${sc.newSeasonApps}p)` : "";

            return `
              <div class="scorer-market-row">
                <div class="scorer-info">
                  <span class="scorer-name">${esc(sc.name)}</span>
                  <span class="scorer-stat-pill">${esc(sc.role)}${histStr}${seasonStr} · xG ${sc.expectedGoals}</span>
                </div>
                <div class="scorer-sublabel">Almeno N gol (1+ / 2+ / 3+)</div>
                <div class="scorer-odds-mini">
                  <button type="button" class="odd-btn ${sel1}" ${disAttr}
                    onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', 'SC_${jsStr(sc.playerId)}_1', '${jsStr(sc.name)} Segna 1+ Gol', ${sc.odd1Plus})">
                    <span class="odd-label">Segna 1+</span>
                    <span class="odd-val">${sc.odd1Plus.toFixed(2)}</span>
                  </button>
                  <button type="button" class="odd-btn ${sel2}" ${disAttr}
                    onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', 'SC_${jsStr(sc.playerId)}_2', '${jsStr(sc.name)} 2+ Gol', ${sc.odd2Plus})">
                    <span class="odd-label">2+ Gol</span>
                    <span class="odd-val">${sc.odd2Plus.toFixed(2)}</span>
                  </button>
                  <button type="button" class="odd-btn ${sel3}" ${disAttr}
                    onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', 'SC_${jsStr(sc.playerId)}_3', '${jsStr(sc.name)} 3+ Gol', ${sc.odd3Plus})">
                    <span class="odd-label">3+ Gol</span>
                    <span class="odd-val">${sc.odd3Plus.toFixed(2)}</span>
                  </button>
                </div>

                <div class="scorer-exact-divider">
                  <div class="exact-input-row">
                    <label for="exactP_${esc(sc.playerId)}">Gol esatti (min 1):</label>
                    <input id="exactP_${esc(sc.playerId)}" type="number" min="1" max="15" value="${chosenExact}" class="exact-num-input"
                      onchange="updateCustomMarketSelection('playerExactGoals', this.value, '${jsStr(match.id)}', '${jsStr(sc.playerId)}')" />
                  </div>
                  <button type="button" class="odd-btn odd-btn-compact ${selExactP}" ${disAttr}
                    onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', 'SC_EXACT_${jsStr(sc.playerId)}_${chosenExact}', '${jsStr(sc.name)}: Esattamente ${chosenExact} Gol', ${oddExactPlayer})">
                    <span class="odd-label">Esattamente ${chosenExact} gol</span>
                    <span class="odd-val">${oddExactPlayer.toFixed(2)}</span>
                  </button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  if (cat === "all" || cat === "exclusions") {
    const exList = an.exclusionMarkets || [];
    html += `
      <div class="market-block">
        <div class="market-block-header">
          <h3 class="market-block-title">Espulsioni e falli personali</h3>
          <span class="market-badge">Max 1 selezione per giocatore</span>
        </div>
        <div class="odds-grid scorers-grid">
          ${exList.map(ex => {
            const selEx1 = isPickSelected(match.id, `EX_EXACT_${ex.playerId}_1`) ? "selected" : "";
            const selEx2 = isPickSelected(match.id, `EX_EXACT_${ex.playerId}_2`) ? "selected" : "";
            const selEx3 = isPickSelected(match.id, `EX_${ex.playerId}_3`) ? "selected" : "";
            const selEx0 = isPickSelected(match.id, `EX_EXACT_${ex.playerId}_0`) ? "selected" : "";
            const sel1Plus = isPickSelected(match.id, `EX_${ex.playerId}_1`) ? "selected" : "";
            const sel2Plus = isPickSelected(match.id, `EX_${ex.playerId}_2`) ? "selected" : "";
            const matchTitle = match.isHome ? `Oppidum vs ${match.opponent}` : `${match.opponent} vs Oppidum`;
            const disAttr = closed ? "disabled" : "";
            const oddEx1 = ex.oddExact1 || 2.50;
            const oddEx2 = ex.oddExact2 || 3.40;
            const oddEx0 = ex.oddExact0 || 2.20;
            return `
              <div class="scorer-market-row">
                <div class="scorer-info">
                  <span class="scorer-name">${esc(ex.name)}</span>
                  <span class="scorer-stat-pill">${esc(ex.role)}${ex.newSeasonApps > 0 ? ` · ${ex.newSeasonFouls}F (${ex.newSeasonApps}p)` : ""}</span>
                </div>
                <div class="scorer-sublabel">Numero esatto di falli</div>
                <div class="scorer-odds-mini">
                  <button type="button" class="odd-btn ${selEx1}" ${disAttr}
                    onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', 'EX_EXACT_${jsStr(ex.playerId)}_1', '${jsStr(ex.name)}: Solo 1 Fallo (Esatto)', ${oddEx1})">
                    <span class="odd-label">Solo 1</span>
                    <span class="odd-val">${oddEx1.toFixed(2)}</span>
                  </button>
                  <button type="button" class="odd-btn ${selEx2}" ${disAttr}
                    onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', 'EX_EXACT_${jsStr(ex.playerId)}_2', '${jsStr(ex.name)}: Solo 2 Falli (Esatto)', ${oddEx2})">
                    <span class="odd-label">Solo 2</span>
                    <span class="odd-val">${oddEx2.toFixed(2)}</span>
                  </button>
                  <button type="button" class="odd-btn ${selEx3}" ${disAttr}
                    onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', 'EX_${jsStr(ex.playerId)}_3', '${jsStr(ex.name)}: 3 Falli (Definitiva)', ${ex.oddFoul3})">
                    <span class="odd-label">3 Falli (Out)</span>
                    <span class="odd-val">${ex.oddFoul3.toFixed(2)}</span>
                  </button>
                </div>
                <div class="scorer-sublabel">Soglie falli (0 / Almeno)</div>
                <div class="scorer-odds-mini">
                  <button type="button" class="odd-btn ${selEx0}" ${disAttr}
                    onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', 'EX_EXACT_${jsStr(ex.playerId)}_0', '${jsStr(ex.name)}: 0 Falli (Netto)', ${oddEx0})">
                    <span class="odd-label">0 Falli</span>
                    <span class="odd-val">${oddEx0.toFixed(2)}</span>
                  </button>
                  <button type="button" class="odd-btn ${sel1Plus}" ${disAttr}
                    onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', 'EX_${jsStr(ex.playerId)}_1', '${jsStr(ex.name)}: Almeno 1 Fallo (1+)', ${ex.oddFoul1})">
                    <span class="odd-label">1+ Fallo</span>
                    <span class="odd-val">${ex.oddFoul1.toFixed(2)}</span>
                  </button>
                  <button type="button" class="odd-btn ${sel2Plus}" ${disAttr}
                    onclick="toggleBetPick('${jsStr(match.id)}', '${jsStr(matchTitle)}', 'EX_${jsStr(ex.playerId)}_2', '${jsStr(ex.name)}: Almeno 2 Falli (2+)', ${ex.oddFoul2})">
                    <span class="odd-label">2+ Falli</span>
                    <span class="odd-val">${ex.oddFoul2.toFixed(2)}</span>
                  </button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  if (cat === "all" || cat === "gk") {
    html += `
      <div class="market-block">
        <div class="market-block-header">
          <h3 class="market-block-title">Speciale portieri</h3>
          <span class="market-badge">Parate, rigori e gol</span>
        </div>
        <div class="odds-grid list-mobile">
          ${an.goalkeeperMarkets.map(gk =>
            oddButtonHtml(match, gk.id, gk.label, gk.sub, gk.odd)
          ).join("")}
        </div>
      </div>
    `;
  }

  if (cat === "all" || cat === "goliardic") {
    html += `
      <div class="market-block">
        <div class="market-block-header">
          <h3 class="market-block-title">Speciali spogliatoio</h3>
          <span class="market-badge">Quote goliardiche di squadra</span>
        </div>
        <div class="odds-grid list-mobile">
          ${an.goliardicMarkets.map(gm =>
            oddButtonHtml(match, gm.id, gm.label, gm.sub, gm.odd)
          ).join("")}
        </div>
      </div>
    `;
  }

  document.getElementById("marketsContainer").innerHTML = html;
}

// ============================================================
// 7. SCHEDINA INTERATTIVA + BLOCCO EVENTI INCOMPATIBILI (POPUP)
// ============================================================
function openConflictModal(newPickLabel, conflictingPicks, reason) {
  const modal = document.getElementById("conflictModal");
  const body = document.getElementById("conflictModalBody");
  if (!modal || !body) {
    const names = conflictingPicks.map(p => p.label).join(", ");
    showToast(`Non puoi selezionare "${esc(newPickLabel)}": in contrasto con "${esc(names)}".`);
    return;
  }

  const listHtml = conflictingPicks.map(p => `
    <div class="conflict-pick-chip">${esc(p.label)}</div>
  `).join("");

  body.innerHTML = `
    <p>
      Non puoi selezionare <strong>"${esc(newPickLabel)}"</strong> perché va in contrasto con ${conflictingPicks.length > 1 ? "questi eventi già presenti" : "questo evento già presente"} in schedina:
    </p>
    <div>${listHtml}</div>
    <p class="conflict-reason-box">${esc(reason)}</p>
    <p class="panel-sub">
      Rimuovi prima dalla schedina ${conflictingPicks.length > 1 ? "gli eventi in conflitto" : "l'evento in conflitto"} per selezionare questa quota.
    </p>
  `;
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
}

function closeConflictModal() {
  const modal = document.getElementById("conflictModal");
  if (!modal) return;
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
}

function getExclusiveMarketGroup(marketKey) {
  // 1) Gol di un singolo giocatore (sia 1+/2+/3+ sia Esattamente N Gol): max 1 per giocatore
  let m = marketKey.match(/^SC_EXACT_(.+)_\d+$/);
  if (m) return `PLAYER_GOALS_${m[1]}`;
  m = marketKey.match(/^SC_(.+)_\d+$/);
  if (m) return `PLAYER_GOALS_${m[1]}`;

  // 2) Espulsioni / Falli di un singolo giocatore (sia Solo 1/2/0 sia 1+/2+/3): max 1 per giocatore
  m = marketKey.match(/^EX_EXACT_(.+)_\d+$/);
  if (m) return `PLAYER_FOULS_${m[1]}`;
  m = marketKey.match(/^EX_(.+)_\d+$/);
  if (m) return `PLAYER_FOULS_${m[1]}`;

  // 3) Esito 1X2 / Doppia Chance
  if (marketKey.startsWith("1X2_") || marketKey.startsWith("DC_")) return "MAIN_1X2_DC";
  // 4) Over/Under o Gol Esatti Tutto il Match
  if (marketKey.startsWith("OU_MATCH_") || marketKey.startsWith("EXACT_GOALS_MATCH_")) return "MATCH_TOTAL_GOALS";
  // 5) Over/Under o Gol Esatti Squadra Casa
  if (marketKey.startsWith("OU_HOME_") || marketKey.startsWith("EXACT_GOALS_HOME_")) return "HOME_TEAM_GOALS";
  // 6) Over/Under o Gol Esatti Squadra Trasferta
  if (marketKey.startsWith("OU_AWAY_") || marketKey.startsWith("EXACT_GOALS_AWAY_")) return "AWAY_TEAM_GOALS";
  // 7) Handicap Partita
  if (marketKey.startsWith("HCP_")) return "MATCH_HANDICAP";

  return marketKey;
}

function getGroupConflictReason(groupKey) {
  if (groupKey.startsWith("PLAYER_GOALS_")) {
    return "Puoi scegliere una sola giocata sui Gol per lo stesso giocatore nella stessa partita.";
  }
  if (groupKey.startsWith("PLAYER_FOULS_")) {
    return "Puoi scegliere una sola giocata sulle Espulsioni / Falli per lo stesso giocatore nella stessa partita.";
  }
  if (groupKey === "MAIN_1X2_DC") {
    return "Non puoi combinare più esiti finali (1X2 / Doppia Chance) sulla stessa partita.";
  }
  if (groupKey === "MATCH_TOTAL_GOALS") {
    return "Puoi selezionare una sola opzione sui Gol Totali del Match (Over/Under o Gol Esatti).";
  }
  if (groupKey === "HOME_TEAM_GOALS") {
    return "Puoi selezionare una sola opzione sui Gol della Squadra di Casa.";
  }
  if (groupKey === "AWAY_TEAM_GOALS") {
    return "Puoi selezionare una sola opzione sui Gol della Squadra in Trasferta.";
  }
  if (groupKey === "MATCH_HANDICAP") {
    return "Puoi selezionare un solo Handicap per la stessa partita.";
  }
  return "Questi due eventi non possono essere selezionati contemporaneamente nella stessa partita.";
}

function extractPlayerMinGoalFromKey(marketKey) {
  let m = marketKey.match(/^SC_EXACT_(.+)_(\d+)$/);
  if (m) return { playerId: m[1], minGoals: parseInt(m[2], 10) };
  m = marketKey.match(/^SC_(.+)_(\d+)$/);
  if (m) return { playerId: m[1], minGoals: parseInt(m[2], 10) };
  if (marketKey === "gk_atzeni_goal") return { playerId: "atzeni", minGoals: 1 };
  if (marketKey === "gk_faret_goal") return { playerId: "faret", minGoals: 1 };
  if (marketKey === "gol_olla_esordio") return { playerId: "olla", minGoals: 1 };
  if (marketKey === "gol_pittotti_gol") return { playerId: "pittotti", minGoals: 1 };
  if (marketKey === "gol_melis_lob") return { playerId: "melis", minGoals: 1 };
  return null;
}

function buildScorelinePredicate(marketKey) {
  if (marketKey === "1X2_1") return (h, a) => h > a;
  if (marketKey === "1X2_X") return (h, a) => h === a;
  if (marketKey === "1X2_2") return (h, a) => h < a;
  if (marketKey === "DC_1X") return (h, a) => h >= a;
  if (marketKey === "DC_X2") return (h, a) => h <= a;
  if (marketKey === "DC_12") return (h, a) => h !== a;

  let m;
  if ((m = marketKey.match(/^OU_MATCH_OVER_([\d.]+)$/))) {
    const line = parseFloat(m[1]);
    return (h, a) => (h + a) > line;
  }
  if ((m = marketKey.match(/^OU_MATCH_UNDER_([\d.]+)$/))) {
    const line = parseFloat(m[1]);
    return (h, a) => (h + a) < line;
  }
  if ((m = marketKey.match(/^OU_HOME_OVER_([\d.]+)$/))) {
    const line = parseFloat(m[1]);
    return (h) => h > line;
  }
  if ((m = marketKey.match(/^OU_HOME_UNDER_([\d.]+)$/))) {
    const line = parseFloat(m[1]);
    return (h) => h < line;
  }
  if ((m = marketKey.match(/^OU_AWAY_OVER_([\d.]+)$/))) {
    const line = parseFloat(m[1]);
    return (_, a) => a > line;
  }
  if ((m = marketKey.match(/^OU_AWAY_UNDER_([\d.]+)$/))) {
    const line = parseFloat(m[1]);
    return (_, a) => a < line;
  }
  if ((m = marketKey.match(/^EXACT_GOALS_MATCH_(\d+)$/))) {
    const k = parseInt(m[1], 10);
    return (h, a) => (h + a) === k;
  }
  if ((m = marketKey.match(/^EXACT_GOALS_HOME_(\d+)$/))) {
    const k = parseInt(m[1], 10);
    return (h) => h === k;
  }
  if ((m = marketKey.match(/^EXACT_GOALS_AWAY_(\d+)$/))) {
    const k = parseInt(m[1], 10);
    return (_, a) => a === k;
  }
  if ((m = marketKey.match(/^HCP_HOME_(-?[\d.]+)$/))) {
    const line = parseFloat(m[1]);
    return (h, a) => (h + line) > a;
  }
  if ((m = marketKey.match(/^HCP_AWAY_(-?[\d.]+)$/))) {
    const line = parseFloat(m[1]);
    return (h, a) => (a + line) > h;
  }
  return null;
}

// Verifica matematicamente se esiste almeno un punteggio finale (H, A) compatibile con TUTTE le selezioni
function isScorelineSetFeasible(picks, isOppidumHome) {
  const predicates = [];
  const minGoalsByPlayer = {};

  for (const p of picks) {
    const pred = buildScorelinePredicate(p.marketKey);
    if (pred) predicates.push(pred);
    const pg = extractPlayerMinGoalFromKey(p.marketKey);
    if (pg) {
      minGoalsByPlayer[pg.playerId] = Math.max(minGoalsByPlayer[pg.playerId] || 0, pg.minGoals);
    }
  }

  const totalMinOppidumGoals = Object.values(minGoalsByPlayer).reduce((s, v) => s + v, 0);
  if (totalMinOppidumGoals > 0) {
    predicates.push(isOppidumHome ? ((h) => h >= totalMinOppidumGoals) : ((_, a) => a >= totalMinOppidumGoals));
  }

  if (!predicates.length) return true;

  for (let h = 0; h <= 55; h++) {
    for (let a = 0; a <= 55; a++) {
      let ok = true;
      for (let i = 0; i < predicates.length; i++) {
        if (!predicates[i](h, a)) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
  }
  return false;
}

function findPickConflicts(match, existingMatchPicks, newPick) {
  const isOppidumHome = match ? !!match.isHome : true;

  // 1) Controllo conflitto diretto sullo stesso gruppo di mercato (es. 1X2, stesso giocatore Gol/Falli, stesso Over/Under, Handicap)
  const newGroup = getExclusiveMarketGroup(newPick.marketKey);
  const sameGroupPick = existingMatchPicks.find(p => getExclusiveMarketGroup(p.marketKey) === newGroup);
  if (sameGroupPick) {
    return {
      conflicts: [sameGroupPick],
      reason: getGroupConflictReason(newGroup)
    };
  }

  // 2) Controllo incompatibilità matematica diretta a coppie (es. 1 + Handicap Trasferta -1.5, Pareggio + Match Esattamente 19 Gol, ecc.)
  const directMathConflicts = [];
  for (const p of existingMatchPicks) {
    if (!isScorelineSetFeasible([p, newPick], isOppidumHome)) {
      directMathConflicts.push(p);
    }
  }
  if (directMathConflicts.length > 0) {
    const hasPlayerGoal = directMathConflicts.some(p => extractPlayerMinGoalFromKey(p.marketKey)) || !!extractPlayerMinGoalFromKey(newPick.marketKey);
    const reason = hasPlayerGoal
      ? "I gol richiesti dai marcatori selezionati sono incompatibili con il tetto gol della squadra o del match."
      : "Questi eventi non possono verificarsi contemporaneamente nella stessa partita (risultati matematicamente incompatibili).";
    return { conflicts: directMathConflicts, reason };
  }

  // 3) Controllo incompatibilità matematica combinata (es. Casa Over 10.5 + Trasf. Over 9.5 + Match Under 19.5)
  if (!isScorelineSetFeasible([...existingMatchPicks, newPick], isOppidumHome)) {
    let minimal = [...existingMatchPicks];
    for (let i = minimal.length - 1; i >= 0; i--) {
      const withoutI = minimal.filter((_, idx) => idx !== i);
      if (!isScorelineSetFeasible([...withoutI, newPick], isOppidumHome)) {
        minimal = withoutI;
      }
    }
    const hasPlayerGoal = minimal.some(p => extractPlayerMinGoalFromKey(p.marketKey)) || !!extractPlayerMinGoalFromKey(newPick.marketKey);
    const reason = hasPlayerGoal
      ? "La somma minima dei gol dei marcatori selezionati rende impossibile questa combinazione di risultati."
      : "La combinazione di questi eventi è matematicamente impossibile: non esiste nessun punteggio finale che li soddisfi tutti contemporaneamente.";
    return { conflicts: minimal, reason };
  }

  return null;
}

function saveDraftBetSlip() {
  try {
    safeStorageSet(STORAGE_KEYS.DRAFT_SLIP, JSON.stringify({
      picks: Array.isArray(appState.betSlip) ? appState.betSlip : [],
      stake: Number(appState.draftStake || 10)
    }));
  } catch (e) {}
}

function loadDraftBetSlip() {
  const raw = safeStorageGet(STORAGE_KEYS.DRAFT_SLIP);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    const matches = getSeasonMatches();
    const picks = Array.isArray(parsed?.picks) ? parsed.picks : [];
    appState.betSlip = picks.filter(p => {
      const m = matches.find(x => x.id === p.matchId);
      return m && !isMatchBettingClosed(m);
    });
    const st = parseInt(parsed?.stake, 10);
    if (!isNaN(st) && st >= 1) appState.draftStake = st;
  } catch (e) {}
}

function toggleBetPick(matchId, matchTitle, marketKey, label, odd) {
  const matches = getSeasonMatches();
  const match = matches.find(m => m.id === matchId);
  if (isMatchBettingClosed(match)) {
    showToast("Scommesse chiuse per questa partita: il fischio d'inizio è già passato.");
    return;
  }

  const matchday = match?.matchday || 1;
  const fullTitle = `${matchday}ª Giornata: ${matchTitle}`;

  // Se clicco esattamente sulla stessa quota già selezionata, la rimuovo
  const exactIdx = appState.betSlip.findIndex(i => i.matchId === matchId && i.marketKey === marketKey);
  if (exactIdx >= 0) {
    appState.betSlip.splice(exactIdx, 1);
    saveDraftBetSlip();
    renderBettingTab();
    renderBetSlip();
    return;
  }

  const newPick = {
    id: uid("pick"),
    matchId,
    matchday,
    matchTitle: fullTitle,
    marketKey,
    label,
    odd: Number(odd)
  };

  // Verifica conflitti con tutte le selezioni già presenti nella stessa partita
  const sameMatchPicks = appState.betSlip.filter(i => i.matchId === matchId);
  const conflict = findPickConflicts(match, sameMatchPicks, newPick);
  if (conflict) {
    openConflictModal(newPick.label, conflict.conflicts, conflict.reason);
    return;
  }

  appState.betSlip.push(newPick);
  saveDraftBetSlip();
  renderBettingTab();
  renderBetSlip();
}

let lastClearedSlip = [];
let isSubmittingSlip = false;

function removeBetPick(pickId) {
  appState.betSlip = appState.betSlip.filter(i => i.id !== pickId);
  saveDraftBetSlip();
  renderBettingTab();
  renderBetSlip();
}

function clearBetSlip() {
  if (!appState.betSlip.length) return;
  lastClearedSlip = [...appState.betSlip];
  appState.betSlip = [];
  saveDraftBetSlip();
  renderBettingTab();
  renderBetSlip();
  showToast("Schedina svuotata", {
    actionLabel: "Annulla",
    duration: 5000,
    onAction: () => {
      if (!lastClearedSlip.length) return;
      appState.betSlip = [...lastClearedSlip];
      lastClearedSlip = [];
      saveDraftBetSlip();
      renderBettingTab();
      renderBetSlip();
    }
  });
}

function setQuickStake(amount) {
  const n = Math.max(1, parseInt(amount, 10) || 10);
  appState.draftStake = n;
  saveDraftBetSlip();
  const input = document.getElementById("betStakeInput");
  if (input) {
    input.value = n;
    updateBetSlipMath();
  }
}

function renderBetSlip() {
  const countEl = document.getElementById("betslipCount");
  const mobCountEl = document.getElementById("mobSlipCount");
  const mobSummaryEl = document.getElementById("mobSlipSummary");
  const mobBarEl = document.getElementById("mobileTicketBar");
  const mobWrapEl = document.getElementById("mobileTicketBarWrap");
  const bodyEl = document.getElementById("betslipBody");
  const pickCount = appState.betSlip.length;

  if (mobCountEl) mobCountEl.textContent = pickCount;
  if (mobBarEl) mobBarEl.classList.toggle("has-picks", pickCount > 0);
  if (mobWrapEl) {
    const isBettingActive = document.getElementById("tab-betting")?.classList.contains("active");
    mobWrapEl.hidden = (!isBettingActive && pickCount === 0);
  }

  if (!countEl || !bodyEl) return;

  countEl.textContent = pickCount;

  if (!pickCount) {
    if (mobSummaryEl) mobSummaryEl.textContent = "Vuota";
    bodyEl.innerHTML = `
      <div class="betslip-empty">
        <div class="betslip-empty-icon">${uiIcon("ticket")}</div>
        <div>Seleziona una o più quote dalla partita per comporre la tua schedina</div>
        <button type="button" class="btn btn-outline btn-sm" onclick="closeMobileBetSlip(); scrollToPalinsesto();">
          Vai alle quote
        </button>
      </div>
    `;
    return;
  }

  const currentUser = getCurrentUser();
  const stakeInput = document.getElementById("betStakeInput");
  const rawInputStake = stakeInput ? parseInt(String(stakeInput.value).trim(), 10) : NaN;
  const fallbackStake = Math.max(1, Math.min(Number(appState.draftStake || 10), currentUser ? Math.max(1, currentUser.credits) : 10));
  const currentStake = !isNaN(rawInputStake) && rawInputStake >= 1 ? rawInputStake : fallbackStake;
  const totalOdd = appState.betSlip.reduce((acc, item) => acc * item.odd, 1);
  const potentialWin = Math.round(currentStake * totalOdd);
  if (mobSummaryEl) mobSummaryEl.textContent = `Quota ${totalOdd.toFixed(2)} · Apri`;

  bodyEl.innerHTML = `
    <div class="betslip-items">
      ${appState.betSlip.map(item => `
        <div class="bs-item">
          <div class="bs-item-top">
            <span>${esc(item.matchTitle)}</span>
            <button type="button" class="bs-remove" onclick="removeBetPick('${jsStr(item.id)}')" aria-label="Rimuovi ${esc(item.label)}">
              ${uiIcon("x", "ui-icon-sm")}
            </button>
          </div>
          <div class="bs-pick">
            <span>${esc(cleanUiLabel(item.label))}</span>
            <span class="bs-odd mono-num">${item.odd.toFixed(2)}</span>
          </div>
        </div>
      `).join("")}
    </div>

    <div class="betslip-summary">
      <div class="field">
        <label for="betStakeInput">Puntata (crediti)</label>
        <input type="number" id="betStakeInput" name="stake" inputmode="numeric" min="1" max="1000" value="${currentStake}" aria-describedby="betStakeError" oninput="updateBetSlipMath()" />
        <p id="betStakeError" class="field-error" role="alert" hidden></p>
      </div>
      <div class="stake-quick-btns">
        <button type="button" class="stake-q-btn mono-num" onclick="setQuickStake(5)">5&nbsp;Cr.</button>
        <button type="button" class="stake-q-btn mono-num" onclick="setQuickStake(10)">10&nbsp;Cr.</button>
        <button type="button" class="stake-q-btn mono-num" onclick="setQuickStake(25)">25&nbsp;Cr.</button>
        <button type="button" class="stake-q-btn mono-num" onclick="setQuickStake(50)">50&nbsp;Cr.</button>
      </div>
      <div class="bs-row">
        <span>Quota totale (${appState.betSlip.length > 1 ? "Multipla" : "Singola"})</span>
        <span class="bs-total-odd mono-num" id="bsTotalOddVal">${totalOdd.toFixed(2)}</span>
      </div>
      <div class="bs-row">
        <span>Vincita potenziale</span>
        <span class="bs-payout mono-num" id="bsPayoutVal">${potentialWin}&nbsp;crediti</span>
      </div>
      <button type="button" id="placeSlipBtn" class="btn btn-accent btn-block" onclick="placeBetSlip()">
        ${uiIcon("check", "ui-icon-sm")}
        <span>Gioca schedina</span>
      </button>
      <div class="betslip-secondary-actions">
        <button type="button" class="btn btn-whatsapp btn-sm" onclick="shareCurrentSlipWhatsApp()">
          ${uiIcon("share", "ui-icon-sm")}
          <span>WhatsApp</span>
        </button>
        <button type="button" class="btn btn-outline btn-sm" onclick="clearBetSlip()">
          ${uiIcon("trash", "ui-icon-sm")}
          <span>Svuota</span>
        </button>
      </div>
    </div>
  `;
}

function updateBetSlipMath() {
  const stakeInput = document.getElementById("betStakeInput");
  const errEl = document.getElementById("betStakeError");
  const rawVal = stakeInput ? String(stakeInput.value).trim() : String(appState.draftStake || 10);
  const parsedStake = parseInt(rawVal, 10);
  const isInvalid = !rawVal || isNaN(parsedStake) || parsedStake < 1;
  const calcStake = isInvalid ? 0 : parsedStake;
  if (!isInvalid) {
    appState.draftStake = parsedStake;
    saveDraftBetSlip();
  }
  const totalOdd = appState.betSlip.reduce((acc, item) => acc * item.odd, 1);
  const potentialWin = Math.round(calcStake * totalOdd);
  const oddEl = document.getElementById("bsTotalOddVal");
  const payEl = document.getElementById("bsPayoutVal");
  if (oddEl) oddEl.textContent = totalOdd.toFixed(2);
  if (payEl) payEl.textContent = `${potentialWin}\u00A0crediti`;

  const currentUser = getCurrentUser();
  if (errEl) {
    if (isInvalid) {
      errEl.textContent = "Inserisci una puntata valida (minimo 1 credito).";
      errEl.hidden = false;
    } else if (currentUser && currentUser.credits < 1) {
      errEl.textContent = "Crediti esauriti (0 Cr.). Attendi la refertazione delle gare.";
      errEl.hidden = false;
    } else if (currentUser && parsedStake > currentUser.credits) {
      errEl.textContent = `Saldo insufficiente: hai ${currentUser.credits} Cr. disponibili. Riduci la puntata.`;
      errEl.hidden = false;
    } else {
      errEl.textContent = "";
      errEl.hidden = true;
    }
  }
}

async function placeBetSlip() {
  if (!appState.betSlip.length || isSubmittingSlip) return;
  const currentUser = getCurrentUser();
  if (!currentUser) {
    appState.resumeBetSlipAfterLogin = true;
    closeMobileBetSlip();
    openLoginModal();
    showToast("Accedi prima con il tuo nome per registrare la schedina.");
    return;
  }

  // Verifica rigorosa che NESSUNA partita nella schedina abbia già superato il fischio d'inizio
  const matches = getSeasonMatches();
  for (const pick of appState.betSlip) {
    const m = matches.find(x => x.id === pick.matchId);
    if (isMatchBettingClosed(m)) {
      showToast(`Scommessa non conteggiata: "${esc(pick.matchTitle)}" è già iniziata.`);
      appState.betSlip = appState.betSlip.filter(x => x.matchId !== pick.matchId);
      saveDraftBetSlip();
      renderBettingTab();
      renderBetSlip();
      return;
    }
  }

  const stakeInput = document.getElementById("betStakeInput");
  const errEl = document.getElementById("betStakeError");
  const rawVal = stakeInput ? String(stakeInput.value).trim() : String(appState.draftStake || 10);
  const stake = parseInt(rawVal, 10);

  if (!rawVal || isNaN(stake) || stake < 1) {
    if (errEl) {
      errEl.textContent = "Inserisci una puntata valida (minimo 1 credito).";
      errEl.hidden = false;
    }
    stakeInput?.focus();
    return;
  }

  const users = getUsers();
  const user = users.find(u => u.id === currentUser.id) || users.find(u => normUserName(u.name) === normUserName(currentUser.name));
  if (!user) {
    appState.resumeBetSlipAfterLogin = true;
    setCurrentUser(null);
    closeMobileBetSlip();
    openLoginModal();
    showToast("Profilo non trovato: accedi di nuovo per confermare la schedina.");
    return;
  }

  if (user.credits < 1) {
    if (errEl) {
      errEl.textContent = "Crediti esauriti (0 Cr.). Attendi la refertazione delle gare.";
      errEl.hidden = false;
    }
    return;
  }

  if (user.credits < stake) {
    if (errEl) {
      errEl.textContent = `Saldo insufficiente: hai ${user.credits} Cr. disponibili. Riduci la puntata.`;
      errEl.hidden = false;
    }
    stakeInput?.focus();
    return;
  }

  isSubmittingSlip = true;
  const submitBtn = document.getElementById("placeSlipBtn");
  const prevBtnHtml = submitBtn ? submitBtn.innerHTML : "";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Registrazione...</span>`;
  }

  try {
    const totalOdd = Number(appState.betSlip.reduce((acc, item) => acc * item.odd, 1).toFixed(2));
    const potentialPayout = Math.round(stake * totalOdd);
    const nowIso = new Date().toISOString();

    const primaryMatchday = appState.betSlip[0]?.matchday || 1;
    const refMatch = matches.find(m => m.matchday === primaryMatchday) || matches[0];
    const matchdayLabel = refMatch
      ? `${primaryMatchday}ª Giornata · ${refMatch.isHome ? "Oppidum vs " + refMatch.opponent : refMatch.opponent + " vs Oppidum"}`
      : `${primaryMatchday}ª Giornata`;

    const slips = getBetSlips();
    slips.unshift({
      id: uid("slip"),
      userId: user.id,
      userName: user.name,
      matchday: primaryMatchday,
      matchdayLabel,
      placedAtIso: nowIso,
      createdAt: new Date().toLocaleString("it-IT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
      picks: [...appState.betSlip],
      stake,
      totalOdd,
      potentialPayout,
      status: "open"
    });

    const recomputedUsers = recomputeAllUsersFromSlips(users, slips);
    saveUsers(recomputedUsers, true);
    saveBetSlips(slips, true);

    appState.betSlip = [];
    appState.draftStake = 10;
    appState.resumeBetSlipAfterLogin = false;
    saveDraftBetSlip();
    closeMobileBetSlip();
    renderAuthHeader();
    renderBettingTab();
    renderBetSlip();
    renderLeaderboardTab();

    const syncRes = await pushSharedStateToCloud({ timeoutMs: 6000 });
    if (syncRes?.ok) {
      showToast(`Schedina registrata e sincronizzata con tutta la squadra per <strong>${esc(user.name)}</strong>!`);
    } else {
      showToast(`Schedina salvata sul dispositivo per <strong>${esc(user.name)}</strong>: verrà sincronizzata automaticamente appena torna la connessione.`);
    }
  } finally {
    isSubmittingSlip = false;
    const liveBtn = document.getElementById("placeSlipBtn");
    if (liveBtn) {
      liveBtn.disabled = false;
      if (prevBtnHtml) liveBtn.innerHTML = prevBtnHtml;
    }
  }
}

function shareCurrentSlipWhatsApp() {
  if (!appState.betSlip.length) return;
  const user = getCurrentUser();
  const stake = parseInt(document.getElementById("betStakeInput")?.value, 10) || 10;
  const totalOdd = appState.betSlip.reduce((acc, item) => acc * item.odd, 1);
  const win = Math.round(stake * totalOdd);

  const lines = [
    `🤽‍♂️ *OPPIDUM BET — SCHEDINA DI ${(user?.name || "SCOMMETTITORE").toUpperCase()}* 🪙`,
    ...appState.betSlip.map(p => `• ${p.matchTitle}: *${p.label}* (@${p.odd.toFixed(2)})`),
    `📈 Quota Totale: *${totalOdd.toFixed(2)}*`,
    `🪙 Puntata: *${stake} Crediti* → Vincita Potenziale: *${win} Crediti*`
  ];
  window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank");
}

// ============================================================
// 8. TAB 2: CLASSIFICA SCOMMETTITORI & SCHEDINE GIORNATA PER GIORNATA
// ============================================================
function setHistoryMatchdayFilter(md) {
  appState.selectedHistoryMatchday = md;
  renderLeaderboardTab();
}

function renderLeaderboardTab() {
  const users = getUsers();
  const sorted = [...users].sort((a, b) => b.credits - a.credits);
  const lbBody = document.getElementById("bettorsLeaderboardBody");
  if (lbBody) {
    lbBody.innerHTML = sorted.map((u, idx) => {
      const rankClass = idx === 0 ? "rank-1" : idx === 1 ? "rank-2" : idx === 2 ? "rank-3" : "";
      const net = u.credits - STARTING_CREDITS;
      const netStr = net > 0 ? `+${net}` : `${net}`;
      return `
        <tr>
          <td><span class="rank-pill ${rankClass}">${idx + 1}°</span></td>
          <td><strong>${esc(u.name)}</strong></td>
          <td class="num-col"><span class="val-credits">${u.credits} Cr.</span></td>
          <td class="num-col ${net >= 0 ? "val-pos" : "val-neg"}">${netStr}</td>
          <td class="num-col hide-mobile val-pos">${u.wins || 0}</td>
          <td class="num-col hide-mobile val-neg">${u.losses || 0}</td>
        </tr>
      `;
    }).join("");
  }

  const slips = getBetSlips();
  const matches = getSeasonMatches();
  const slipsBox = document.getElementById("allSlipsHistoryBox");
  if (!slipsBox) return;

  // Raccoglie tutte le giornate presenti (dalle partite e dalle schedine)
  const matchdaySet = new Set();
  matches.forEach(m => { if (m.matchday) matchdaySet.add(Number(m.matchday)); });
  slips.forEach(s => { if (s.matchday) matchdaySet.add(Number(s.matchday)); });
  const kickoffByDay = new Map();
  matches.forEach(m => {
    if (m.matchday && m.kickoffIso) {
      kickoffByDay.set(Number(m.matchday), new Date(m.kickoffIso).getTime());
    }
  });
  const allMatchdays = Array.from(matchdaySet).sort((a, b) => {
    const ta = kickoffByDay.get(a);
    const tb = kickoffByDay.get(b);
    if (ta !== undefined && tb !== undefined) return ta - tb;
    if (ta !== undefined) return -1;
    if (tb !== undefined) return 1;
    return a - b;
  });

  // Barra filtro Giornata per Giornata
  const activeFilter = appState.selectedHistoryMatchday;
  const filterBarHtml = `
    <div class="matchday-filter-bar">
      <button type="button" class="market-cat-btn ${activeFilter === 'ALL' ? 'active' : ''}" onclick="setHistoryMatchdayFilter('ALL')">
        ${uiIcon("calendar", "ui-icon-sm")}
        <span>Tutte (${slips.length})</span>
      </button>
      ${allMatchdays.map(md => {
        const count = slips.filter(s => Number(s.matchday || 1) === md).length;
        return `
          <button type="button" class="market-cat-btn ${Number(activeFilter) === md ? 'active' : ''}" onclick="setHistoryMatchdayFilter(${md})">
            <span>${md}ª (${count})</span>
          </button>
        `;
      }).join("")}
    </div>
  `;

  if (!slips.length) {
    slipsBox.innerHTML = filterBarHtml + `
      <div class="empty-state-box">
        <p>Nessuna schedina ancora giocata. Scegli le tue quote dal palinsesto prima del fischio d'inizio.</p>
        <button type="button" class="btn btn-primary btn-sm" onclick="switchTab('betting')">Vai alle quote</button>
      </div>
    `;
    return;
  }

  const daysToShow = activeFilter === "ALL"
    ? allMatchdays.filter(md => slips.some(s => Number(s.matchday || 1) === md))
    : allMatchdays.filter(md => md === Number(activeFilter));

  const groupedHtml = daysToShow.map(md => {
    const mdSlips = slips.filter(s => Number(s.matchday || 1) === md);
    const mdMatch = matches.find(m => Number(m.matchday) === md);
    let headerLabel;
    if (mdMatch) {
      const hName = mdMatch.isHome ? "Oppidum S. Cagliari" : mdMatch.opponent;
      const aName = mdMatch.isHome ? mdMatch.opponent : "Oppidum S. Cagliari";
      if (mdMatch.status === "settled") {
        const hSc = mdMatch.isHome ? mdMatch.scoreUs : mdMatch.scoreThem;
        const aSc = mdMatch.isHome ? mdMatch.scoreThem : mdMatch.scoreUs;
        headerLabel = `${md}ª Giornata · ${hName} ${hSc} – ${aSc} ${aName}`;
      } else {
        headerLabel = `${md}ª Giornata · ${hName} vs ${aName}`;
      }
    } else {
      headerLabel = mdSlips[0]?.matchdayLabel || `${md}ª Giornata`;
    }

    const dayRecapHtml = mdMatch && mdMatch.status === "settled"
      ? `
        <div class="slip-day-recap">
          ${Array.isArray(mdMatch.partials) && mdMatch.partials.length ? `<div><strong>Parziali:</strong> <span class="mono-num">${esc(mdMatch.partials.join(", "))}</span></div>` : ""}
          ${mdMatch.scorerDetails ? `<div><strong>Marcatori Oppidum:</strong> ${esc(mdMatch.scorerDetails)}</div>` : ""}
          ${formatMatchFoulsBreakdown(mdMatch) ? `<div><strong>Falli per giocatore:</strong> ${esc(formatMatchFoulsBreakdown(mdMatch))}</div>` : ""}
        </div>
      `
      : "";

    if (!mdSlips.length) {
      return `
        <div class="slip-day-block">
          <div class="slip-day-header">
            <h3 class="slip-day-title">${esc(headerLabel)}</h3>
            <span class="market-badge">0 schedine</span>
          </div>
          ${dayRecapHtml}
          <div class="empty-state-box">
            <p>Nessuna scommessa registrata per questa giornata.</p>
            ${activeFilter !== "ALL"
              ? `<button type="button" class="btn btn-outline btn-sm" onclick="setHistoryMatchdayFilter('ALL')">Mostra tutte le giornate</button>`
              : `<button type="button" class="btn btn-outline btn-sm" onclick="switchTab('betting')">Vai alle quote</button>`}
          </div>
        </div>
      `;
    }

    return `
      <div class="slip-day-block">
        <div class="slip-day-header">
          <h3 class="slip-day-title">${esc(headerLabel)}</h3>
          <span class="market-badge">${mdSlips.length} ${mdSlips.length === 1 ? "schedina" : "schedine"}</span>
        </div>
        ${dayRecapHtml}

        <div class="slip-list">
          ${mdSlips.map(s => {
            const settledAmt = s.settledPayout !== undefined ? s.settledPayout : s.potentialPayout;
            const statusBadge = s.status === "open"
              ? `<span class="badge badge-open">In corso</span>`
              : s.status === "won"
                ? `<span class="badge badge-won">Vinta (+${settledAmt} Cr.)</span>`
                : s.status === "void"
                  ? `<span class="badge badge-active">Rimborsata (+${s.stake} Cr.)</span>`
                  : `<span class="badge badge-lost">Persa (-${s.stake} Cr.)</span>`;

            return `
              <div class="slip-history-card">
                <div class="slip-history-top">
                  <div>
                    <strong>${esc(s.userName)}</strong>
                    <span class="panel-sub" style="margin-left:8px;display:inline;">${esc(s.createdAt)}</span>
                  </div>
                  <div>${statusBadge}</div>
                </div>
                <div class="slip-history-picks">
                  ${s.picks.map(p => {
                    const oBadge = p.outcome === "won"
                      ? `<span class="pick-outcome-tag is-won">Vinta${p.outcomeDetail ? ` · ${esc(p.outcomeDetail)}` : ""}</span>`
                      : p.outcome === "lost"
                        ? `<span class="pick-outcome-tag is-lost">Persa${p.outcomeDetail ? ` · ${esc(p.outcomeDetail)}` : ""}</span>`
                        : p.outcome === "void"
                          ? `<span class="pick-outcome-tag is-void">Void${p.outcomeDetail ? ` · ${esc(p.outcomeDetail)}` : ""}</span>`
                          : "";
                    return `
                      <div class="slip-history-pick-row">
                        <span class="slip-history-pick-label">${esc(cleanUiLabel(p.label))} ${oBadge}</span>
                        <span class="slip-history-odd">${p.odd.toFixed(2)}</span>
                      </div>
                    `;
                  }).join("")}
                </div>
                <div class="slip-history-footer">
                  <span>Puntata: <strong>${s.stake} Cr.</strong> · Quota totale: <strong>${s.totalOdd.toFixed(2)}</strong></span>
                  <span>${s.status === "won" ? `Vinta: <strong class="val-credits">${settledAmt} crediti</strong>` : s.status === "void" ? `Rimborsata: <strong class="val-credits">${s.stake} crediti</strong>` : `Vincita potenziale: <strong class="val-credits">${s.potentialPayout} crediti</strong>`}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }).join("");

  slipsBox.innerHTML = filterBarHtml + groupedHtml;
}

// ============================================================
// 9. TAB 3: CLASSIFICA PROVVISORIA, CALENDARIO & STATISTICHE ROSA
// ============================================================
function renderRosterAndPresenzeTab() {
  const playerStats = computeNewSeasonPlayerStats();

  // 1. Classifica Provvisoria delle Squadre
  const g6Body = document.getElementById("girone6StandingsBody");
  if (g6Body) {
    const standings = computeGirone6Table();
    g6Body.innerHTML = standings.map((t, i) => {
      const isOpp = t.name.toUpperCase().includes("OPPIDUM");
      const diff = t.gf - t.ga;
      return `
        <tr class="${isOpp ? "row-oppidum" : ""}">
          <td><strong>${i + 1}</strong></td>
          <td><strong>${esc(t.name)}</strong></td>
          <td class="num-col"><span class="val-credits">${t.pts}</span></td>
          <td class="num-col">${t.played}</td>
          <td class="num-col hide-mobile">${t.w}</td>
          <td class="num-col hide-mobile">${t.d}</td>
          <td class="num-col hide-mobile">${t.l}</td>
          <td class="num-col hide-mobile">${t.gf}</td>
          <td class="num-col hide-mobile">${t.ga}</td>
          <td class="num-col">${diff > 0 ? "+" + diff : diff}</td>
        </tr>
      `;
    }).join("");
  }

  // 2. Calendario Campionato Ufficiale (18 giornate, 90 gare)
  renderSeasonCalendar();

  // 3. Statistiche e schede giocatori
  renderRosterPlayerSections(playerStats);
}

function setCalendarFilter(mode) {
  appState.calendarFilter = mode;
  renderSeasonCalendar();
}

function openMatchFromCalendar(matchId) {
  appState.selectedMatchId = matchId;
  renderBettingTab();
  switchTab("betting");
}

function renderSeasonCalendar() {
  const calContainer = document.getElementById("seasonCalendarContainer");
  if (!calContainer) return;
  const cal = HISTORICAL_AI_REFERENCE.officialCalendar || [];
  if (!cal.length) {
    calContainer.innerHTML = `
      <div class="calendar-waiting-card">
        <div class="betslip-empty-icon">${uiIcon("calendar")}</div>
        <h3>Calendario ufficiale non disponibile</h3>
        <p class="panel-sub">Nessuna giornata configurata al momento.</p>
      </div>
    `;
    return;
  }

  const OPPIDUM = "OPPIDUM SPORT CAGLIARI";
  const mode = appState.calendarFilter || "oppidum";

  const filterBar = `
    <div class="matchday-filter-bar" role="tablist" aria-label="Filtra calendario campionato">
      <button type="button" class="market-cat-btn ${mode === "oppidum" ? "active" : ""}" onclick="setCalendarFilter('oppidum')">
        ${uiIcon("trophy", "ui-icon-sm")}
        <span>Solo Oppidum (18)</span>
      </button>
      <button type="button" class="market-cat-btn ${mode === "all" ? "active" : ""}" onclick="setCalendarFilter('all')">
        ${uiIcon("calendar", "ui-icon-sm")}
        <span>Tutte le giornate (18)</span>
      </button>
      <button type="button" class="market-cat-btn ${mode === "andata" ? "active" : ""}" onclick="setCalendarFilter('andata')">
        <span>Andata (1ª–9ª)</span>
      </button>
      <button type="button" class="market-cat-btn ${mode === "ritorno" ? "active" : ""}" onclick="setCalendarFilter('ritorno')">
        <span>Ritorno (10ª–18ª)</span>
      </button>
    </div>
  `;

  if (mode === "oppidum") {
    const oppGames = [];
    cal.forEach(dayObj => {
      (dayObj.matches || []).forEach(m => {
        if (m.home === OPPIDUM || m.away === OPPIDUM) {
          oppGames.push({ day: dayObj.day, leg: dayObj.leg, ...m });
        }
      });
    });
    oppGames.sort((a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime());

    const reports = HISTORICAL_AI_REFERENCE.officialMatchReports || {};
    const rowsHtml = oppGames.map(g => {
      const isHome = g.home === OPPIDUM;
      const opponent = isHome ? g.away : g.home;
      const closed = Date.now() >= new Date(g.kickoffIso).getTime();
      const timeTxt = g.timeTbd ? "Orario da def." : g.time;
      const hasScore = g.scoreHome !== null && g.scoreAway !== null;
      const rep = hasScore ? reports[g.day] : null;
      const oppScore = isHome ? g.scoreHome : g.scoreAway;
      const rivScore = isHome ? g.scoreAway : g.scoreHome;
      const finalBadgeCls = oppScore > rivScore ? "badge-won" : oppScore < rivScore ? "badge-lost" : "badge-open";
      const foulsStr = rep ? formatMatchFoulsBreakdown(rep) : "";
      const reportLine = rep
        ? `<div class="cal-report-line">Parziali: <span class="mono-num">${esc((rep.partials || []).join(", "))}</span>${rep.scorerDetails ? ` · ${esc(rep.scorerDetails)}` : ""}</div>${foulsStr ? `<div class="cal-report-line"><strong>Falli:</strong> ${esc(foulsStr)}</div>` : ""}`
        : "";
      return `
        <div class="cal-match-row is-oppidum">
          <div class="cal-match-meta">
            <div class="cal-match-badges">
              <span class="badge badge-open">${g.day}ª Giornata · ${esc(g.leg)}</span>
              <span class="badge ${isHome ? "badge-won" : "badge-active"}">${isHome ? "Casa" : "Trasferta"}</span>
              ${hasScore ? `<span class="badge ${finalBadgeCls}">Finale</span>` : ""}
            </div>
            <div class="cal-match-datetime mono-num">${esc(g.dateLabel)} · ${esc(timeTxt)}</div>
            <div class="cal-match-venue">${esc(g.venue)}</div>
          </div>
          <div class="cal-match-teams">
            <span class="${isHome ? "cal-team-oppidum" : ""}">${esc(g.home)}</span>
            <span class="${hasScore ? "cal-score-pill mono-num" : "cal-vs"}">${hasScore ? `${g.scoreHome} – ${g.scoreAway}` : "vs"}</span>
            <span class="${!isHome ? "cal-team-oppidum" : ""}">${esc(g.away)}</span>
            <div class="cal-opp-sub">${isHome ? `Terramaini · vs ${esc(opponent)}` : `Trasferta sul campo di ${esc(opponent)}`}</div>
            ${reportLine}
          </div>
          <div class="cal-match-action">
            ${hasScore
              ? `<span class="cal-status-pill mono-num">Refertata</span>`
              : `<button type="button" class="btn btn-primary btn-sm" onclick="openMatchFromCalendar('match_g${g.day}')">
                  <span>${closed ? "Dettagli" : "Vai alle quote"}</span>
                </button>`
            }
          </div>
        </div>
      `;
    }).join("");

    calContainer.innerHTML = filterBar + `
      <div class="cal-day-card">
        <div class="cal-day-header">
          <h3 class="cal-day-title">Cammino cronologico Oppidum Sport Cagliari</h3>
          <span class="cal-day-range mono-num">18 gare ufficiali</span>
        </div>
        <div class="cal-match-list">${rowsHtml}</div>
      </div>
    `;
    return;
  }

  const getDaySortTime = dayObj => {
    const ms = dayObj.matches || [];
    const oppMatch = ms.find(m => m.home === OPPIDUM || m.away === OPPIDUM);
    if (oppMatch) return new Date(oppMatch.kickoffIso).getTime();
    return Math.min(...ms.map(m => new Date(m.kickoffIso).getTime()));
  };

  const filteredDays = cal
    .filter(d => {
      if (mode === "andata") return d.leg === "Andata";
      if (mode === "ritorno") return d.leg === "Ritorno";
      return true;
    })
    .slice()
    .sort((a, b) => getDaySortTime(a) - getDaySortTime(b));

  const reportsAll = HISTORICAL_AI_REFERENCE.officialMatchReports || {};
  const daysHtml = filteredDays.map(dayObj => {
    const sortedMatches = [...(dayObj.matches || [])].sort(
      (a, b) => new Date(a.kickoffIso).getTime() - new Date(b.kickoffIso).getTime()
    );
    const dates = Array.from(new Set(sortedMatches.map(m => m.shortDate)));
    const dateRange = dates.length > 1 ? `${dates[0]} – ${dates[dates.length - 1]}` : (dates[0] || "");
    const matchesHtml = sortedMatches.map(m => {
      const isOpp = m.home === OPPIDUM || m.away === OPPIDUM;
      const isHome = m.home === OPPIDUM;
      const timeTxt = m.timeTbd ? "Orario da def." : m.time;
      const hasScore = m.scoreHome !== null && m.scoreAway !== null;
      const rep = isOpp && hasScore ? reportsAll[dayObj.day] : null;
      const foulsStr = rep ? formatMatchFoulsBreakdown(rep) : "";
      const reportLine = rep
        ? `<div class="cal-report-line">Parziali: <span class="mono-num">${esc((rep.partials || []).join(", "))}</span>${rep.scorerDetails ? ` · ${esc(rep.scorerDetails)}` : ""}</div>${foulsStr ? `<div class="cal-report-line"><strong>Falli:</strong> ${esc(foulsStr)}</div>` : ""}`
        : "";
      return `
        <div class="cal-match-row ${isOpp ? "is-oppidum" : ""}">
          <div class="cal-match-meta">
            <div class="cal-match-datetime mono-num">${esc(m.dateLabel)} · ${esc(timeTxt)}</div>
            <div class="cal-match-venue">${esc(m.venue)}</div>
          </div>
          <div class="cal-match-teams">
            <span class="${m.home === OPPIDUM ? "cal-team-oppidum" : ""}">${esc(m.home)}</span>
            <span class="${hasScore ? "cal-score-pill mono-num" : "cal-vs"}">${hasScore ? `${m.scoreHome} – ${m.scoreAway}` : "–"}</span>
            <span class="${m.away === OPPIDUM ? "cal-team-oppidum" : ""}">${esc(m.away)}</span>
            ${reportLine}
          </div>
          <div class="cal-match-action">
            ${isOpp
              ? hasScore
                ? `<span class="cal-status-pill mono-num">Refertata</span>`
                : `<button type="button" class="btn btn-primary btn-sm" onclick="openMatchFromCalendar('match_g${dayObj.day}')">
                    <span>Quote ${isHome ? "Casa" : "Trasf."}</span>
                  </button>`
              : `<span class="cal-status-pill mono-num">${hasScore ? "Finale" : "Girone 6"}</span>`
            }
          </div>
        </div>
      `;
    }).join("");

    return `
      <div class="cal-day-card">
        <div class="cal-day-header">
          <div class="cal-day-title-wrap">
            <h3 class="cal-day-title">${dayObj.day}ª Giornata</h3>
            <span class="badge ${dayObj.leg === "Andata" ? "badge-open" : "badge-active"}">${esc(dayObj.leg)}</span>
          </div>
          <span class="cal-day-range mono-num">${esc(dateRange)}</span>
        </div>
        <div class="cal-match-list">${matchesHtml}</div>
      </div>
    `;
  }).join("");

  calContainer.innerHTML = filterBar + `<div class="calendar-grid">${daysHtml}</div>`;
}

function renderRosterPlayerSections(playerStats) {

  // 3. Tabella Completa Statistiche Giocatori + Schede Giocatori
  const referenceOdds = generateAiOddsForMatch("ANACONDA PALLANUOTO", true, 1.05, getAllRosterIds(), getSeasonMatches());
  const scorerMap = new Map(referenceOdds.scorerMarkets.map(s => [s.playerId, s]));
  const exclMap = new Map((referenceOdds.exclusionMarkets || []).map(e => [e.playerId, e]));

  const statsTableBody = document.getElementById("rosterStatsTableBody");
  if (statsTableBody) {
    statsTableBody.innerHTML = playerStats.map((p, idx) => {
      const sc = scorerMap.get(p.id);
      const ex = exclMap.get(p.id);
      const baseOddStr = p.isGk
        ? `Gol 15.00 / 1+F ${ex ? ex.oddFoul1.toFixed(2) : "—"}`
        : `Gol ${sc ? sc.odd1Plus.toFixed(2) : "—"} / 1+F ${ex ? ex.oddFoul1.toFixed(2) : "—"}`;
      const capBadge = p.leadership === "Capitano"
        ? ` <span class="badge badge-gk" title="Capitano">Capitano</span>`
        : p.leadership === "Vice Capitano"
          ? ` <span class="badge badge-open" title="Vice Capitano">Vice Cap.</span>`
          : "";
      const foulLogStr = p.foulHistory && p.foulHistory.length
        ? `<div class="player-card-fouls-log">${p.foulHistory.join(" / ")}</div>`
        : "";

      return `
        <tr>
          <td class="hide-mobile"><strong>${idx + 1}</strong></td>
          <td><strong>${esc(p.name)}</strong>${capBadge}</td>
          <td><span class="badge ${p.isGk ? 'badge-gk' : 'badge-active'}">${esc(p.role)}</span></td>
          <td class="num-col hide-mobile">${p.newSeasonApps}</td>
          <td class="num-col"><span class="val-credits">${p.newSeasonGoals}</span></td>
          <td>
            <span class="val-neg">${p.newSeasonFouls || 0} ${(p.newSeasonFouls || 0) === 1 ? "fallo" : "falli"}</span>
            ${p.newSeasonOuts ? `<span class="badge badge-lost" style="margin-left:4px;">${p.newSeasonOuts} Out</span>` : ""}
            ${foulLogStr}
          </td>
          <td class="num-col hide-mobile">
            ${p.isGk ? "—" : `<strong>${p.histGoals}</strong> gol`}
          </td>
          <td class="hide-mobile mono-num" style="font-weight:600;color:var(--cobalt-ink);font-size:0.8rem;">${baseOddStr}</td>
        </tr>
      `;
    }).join("");
  }

  const rosterGrid = document.getElementById("rosterCardsGrid");
  if (rosterGrid) {
    rosterGrid.innerHTML = playerStats.map(p => {
      const sc = scorerMap.get(p.id);
      const ex = exclMap.get(p.id);
      const cardClass = p.isGk ? "gk-card" : "";
      const roleBadge = p.isGk
        ? `<span class="badge badge-gk">Portiere</span>`
        : `<span class="badge badge-active">${esc(p.role)}</span>`;
      const capBadge = p.leadership === "Capitano"
        ? `<span class="badge badge-gk">Capitano</span>`
        : p.leadership === "Vice Capitano"
          ? `<span class="badge badge-open">Vice Cap.</span>`
          : "";
      const seasonFoulHistory = p.foulHistory && p.foulHistory.length
        ? p.foulHistory.join(" / ")
        : "Nessuna gara giocata in stagione";

      return `
        <div class="player-card ${cardClass}">
          <div class="player-card-head">
            <div class="player-card-name">
              <span>${esc(p.name)}</span>
              ${capBadge}
            </div>
            ${roleBadge}
          </div>
          <div class="player-card-stats">
            <div><strong>Stagione:</strong> ${p.newSeasonGoals} gol, <span class="val-neg">${p.newSeasonFouls || 0} ${(p.newSeasonFouls || 0) === 1 ? "fallo" : "falli"}</span> (${p.newSeasonApps} pres.)</div>
            ${!p.isGk ? `<div><strong>Storico gol:</strong> ${p.histGoals} gol</div>` : ""}
            <div class="player-card-fouls-log">Falli stagione: ${esc(seasonFoulHistory)}</div>
          </div>
          <div class="player-card-odds">
            ${p.isGk
              ? `<span>Gol portiere <strong>15.00</strong></span><span>1+ Fallo <strong>${ex ? ex.oddFoul1.toFixed(2) : "—"}</strong></span>`
              : `<span>Gol 1+ <strong>${sc ? sc.odd1Plus.toFixed(2) : "—"}</strong></span><span>1+ Fallo <strong>${ex ? ex.oddFoul1.toFixed(2) : "—"}</strong></span>`
            }
          </div>
        </div>
      `;
    }).join("");
  }
}

// ============================================================
// 10. SINCRONIZZAZIONE CLOUD SUPABASE (POSTGREST + MERGE CRDT)
// ============================================================
let cloudSyncChain = Promise.resolve();
let lastCloudPullMs = 0;
let lastCloudSyncTime = null;

function getSupabaseHeaders(extra = {}) {
  const h = {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Accept: "application/json",
    ...extra
  };
  if (SUPABASE_PUBLISHABLE_KEY.startsWith("eyJ")) {
    h.Authorization = `Bearer ${SUPABASE_PUBLISHABLE_KEY}`;
  }
  return h;
}

function dbRowToSlip(row) {
  if (!row || !row.id) return null;
  const slip = {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    matchday: Number(row.matchday || 1),
    matchdayLabel: row.matchday_label || `${Number(row.matchday || 1)}ª Giornata`,
    createdAt: row.created_at_label || "",
    picks: Array.isArray(row.picks) ? row.picks : [],
    stake: Number(row.stake || 0),
    totalOdd: Number(row.total_odd || 1),
    potentialPayout: Number(row.potential_payout || 0),
    status: row.status || "open"
  };
  if (row.placed_at) slip.placedAtIso = row.placed_at;
  if (row.settled_payout !== null && row.settled_payout !== undefined) {
    slip.settledPayout = Number(row.settled_payout);
  }
  if (row.settled_at) slip.settledAt = row.settled_at;
  if (row.is_seed_slip || SEED_SLIP_IDS.has(row.id)) {
    slip.isSeedSlip = true;
  }
  return slip;
}

function slipToDbRow(s, canonicalUserId = null) {
  return {
    id: s.id,
    user_id: canonicalUserId || s.userId,
    user_name: s.userName,
    matchday: Number(s.matchday || 1),
    matchday_label: s.matchdayLabel || `${Number(s.matchday || 1)}ª Giornata`,
    placed_at: s.placedAtIso || new Date().toISOString(),
    created_at_label: s.createdAt || "",
    picks: Array.isArray(s.picks) ? s.picks : [],
    stake: Math.max(1, Math.round(Number(s.stake || 1))),
    total_odd: Number(Number(s.totalOdd || 1).toFixed(2)),
    potential_payout: Math.max(1, Math.round(Number(s.potentialPayout || 1))),
    settled_payout: s.settledPayout !== undefined && s.settledPayout !== null ? Math.round(Number(s.settledPayout)) : null,
    settled_at: s.settledAt || null,
    status: s.status || "open",
    is_seed_slip: !!s.isSeedSlip || SEED_SLIP_IDS.has(s.id)
  };
}

function mergeCloudStates(localUsers, localSlips, remoteUsers, remoteSlips) {
  const userByNorm = new Map();
  const idRemap = new Map();

  // Prima inserisce gli utenti remoti (gli ID remoti diventano canonici)
  (Array.isArray(remoteUsers) ? remoteUsers : []).forEach(u => {
    if (!u || !u.name) return;
    const norm = normUserName(u.name);
    if (!userByNorm.has(norm)) {
      userByNorm.set(norm, { ...u });
    }
  });

  // Poi unisce gli utenti locali, rimappando eventuali ID duplicati per lo stesso nome
  (Array.isArray(localUsers) ? localUsers : []).forEach(u => {
    if (!u || !u.name) return;
    const norm = normUserName(u.name);
    if (userByNorm.has(norm)) {
      const canonical = userByNorm.get(norm);
      if (u.id !== canonical.id) {
        idRemap.set(u.id, canonical.id);
      }
    } else {
      userByNorm.set(norm, { ...u });
    }
  });

  const mergedUsersList = Array.from(userByNorm.values());
  const slipById = new Map();

  const normalizeSlip = (s) => {
    if (!s || !s.id) return null;
    const copy = { ...s };
    if (copy.userId && idRemap.has(copy.userId)) {
      copy.userId = idRemap.get(copy.userId);
    }
    if (SEED_SLIP_IDS.has(copy.id)) {
      copy.isSeedSlip = true;
    }
    return copy;
  };

  (Array.isArray(remoteSlips) ? remoteSlips : []).forEach(s => {
    const ns = normalizeSlip(s);
    if (ns) slipById.set(ns.id, ns);
  });

  (Array.isArray(localSlips) ? localSlips : []).forEach(s => {
    const ns = normalizeSlip(s);
    if (!ns) return;
    if (!slipById.has(ns.id)) {
      slipById.set(ns.id, ns);
    } else {
      const existing = slipById.get(ns.id);
      // Preferisce sempre la versione già refertata rispetto a "open"
      if (existing.status === "open" && ns.status !== "open") {
        slipById.set(ns.id, ns);
      }
    }
  });

  const mergedSlips = Array.from(slipById.values()).sort((a, b) => {
    const ta = a.placedAtIso ? new Date(a.placedAtIso).getTime() : 0;
    const tb = b.placedAtIso ? new Date(b.placedAtIso).getTime() : 0;
    return tb - ta;
  });

  const recomputedUsers = recomputeAllUsersFromSlips(mergedUsersList, mergedSlips);
  return { users: recomputedUsers, slips: mergedSlips, idRemap };
}

function updateSyncStatusUi(stateText) {
  const el = document.getElementById("cloudSyncStatus");
  if (!el) return;
  if (stateText) {
    el.textContent = stateText;
    return;
  }
  if (safeStorageGet(STORAGE_KEYS.PENDING_SYNC) === "1") {
    el.textContent = "Offline: sync in coda";
  } else if (lastCloudSyncTime) {
    el.textContent = `Sincronizzato · ${lastCloudSyncTime}`;
  } else {
    el.textContent = "Database cloud attivo";
  }
}

async function fetchWithTimeout(url, opts = {}, timeoutMs = 6000) {
  if (typeof AbortController === "undefined") {
    return fetch(url, opts);
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRemoteCloudPayload({ timeoutMs = 6000 } = {}) {
  const headers = getSupabaseHeaders();
  const [bRes, sRes] = await Promise.all([
    fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/bettors?select=id,name,created_at&order=created_at.asc`,
      { cache: "no-store", headers },
      timeoutMs
    ),
    fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/bet_slips?select=*&order=placed_at.desc&limit=500`,
      { cache: "no-store", headers },
      timeoutMs
    )
  ]);

  if (!bRes.ok || !sRes.ok) {
    return { error: true, status: !bRes.ok ? bRes.status : sRes.status };
  }

  const bettorRows = await bRes.json();
  const slipRows = await sRes.json();
  if (!Array.isArray(bettorRows) || !Array.isArray(slipRows)) {
    return { error: true };
  }

  const users = bettorRows.map(r => ({
    id: r.id,
    name: r.name,
    credits: STARTING_CREDITS,
    wins: 0,
    losses: 0,
    totalStaked: 0,
    totalWon: 0
  }));
  const slips = slipRows.map(dbRowToSlip).filter(Boolean);
  return {
    users: recomputeAllUsersFromSlips(users, slips),
    slips
  };
}

async function pushChangesToSupabase(localUsers, localSlips, remoteUsers, remoteSlips, timeoutMs = 6000) {
  const safeRemoteUsers = Array.isArray(remoteUsers) ? remoteUsers : [];
  const safeRemoteSlips = Array.isArray(remoteSlips) ? remoteSlips : [];

  const canonicalIdByNorm = new Map();
  safeRemoteUsers.forEach(u => {
    if (u && u.name) canonicalIdByNorm.set(normUserName(u.name), u.id);
  });

  // Step A: inserisci eventuali nuovi scommettitori locali non ancora presenti su Supabase
  const missingUsers = (Array.isArray(localUsers) ? localUsers : []).filter(
    u => u && u.name && !canonicalIdByNorm.has(normUserName(u.name))
  );
  let hadUserInsert = false;

  if (missingUsers.length > 0) {
    hadUserInsert = true;
    const bInsertRes = await fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/bettors?on_conflict=name_norm`,
      {
        method: "POST",
        headers: getSupabaseHeaders({
          "Content-Type": "application/json",
          Prefer: "resolution=ignore-duplicates,return=representation"
        }),
        body: JSON.stringify(missingUsers.map(u => ({ id: u.id, name: u.name })))
      },
      timeoutMs
    );
    if (!bInsertRes.ok) {
      return { ok: false, status: bInsertRes.status };
    }
    // Rileggi gli ID canonici in caso di creazione simultanea dallo stesso nome su un altro telefono
    const bFetchRes = await fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/bettors?select=id,name`,
      { cache: "no-store", headers: getSupabaseHeaders() },
      timeoutMs
    );
    if (!bFetchRes.ok) {
      return { ok: false, status: bFetchRes.status };
    }
    const freshBettors = await bFetchRes.json();
    if (Array.isArray(freshBettors)) {
      freshBettors.forEach(r => {
        if (r && r.name) canonicalIdByNorm.set(normUserName(r.name), r.id);
      });
    }
  }

  // Step B: inserisci eventuali nuove schedine locali non ancora presenti su Supabase
  const remoteSlipById = new Map(safeRemoteSlips.map(s => [s.id, s]));
  const missingSlips = (Array.isArray(localSlips) ? localSlips : []).filter(
    s => s && s.id && !remoteSlipById.has(s.id)
  );

  if (missingSlips.length > 0) {
    const rows = missingSlips.map(s => {
      const canonicalUid = canonicalIdByNorm.get(normUserName(s.userName)) || s.userId;
      return slipToDbRow(s, canonicalUid);
    });
    const sInsertRes = await fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/bet_slips?on_conflict=id`,
      {
        method: "POST",
        headers: getSupabaseHeaders({
          "Content-Type": "application/json",
          Prefer: "resolution=ignore-duplicates,return=minimal"
        }),
        body: JSON.stringify(rows)
      },
      timeoutMs
    );
    if (!sInsertRes.ok) {
      return { ok: false, status: sInsertRes.status };
    }
  }

  // Step C: aggiorna eventuali schedine passate da "open" a refertate in locale
  const settledUpdates = (Array.isArray(localSlips) ? localSlips : []).filter(s => {
    const rs = s && remoteSlipById.get(s.id);
    return rs && rs.status === "open" && s.status !== "open";
  });

  for (const s of settledUpdates) {
    const patchRes = await fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/bet_slips?id=eq.${encodeURIComponent(s.id)}&status=eq.open`,
      {
        method: "PATCH",
        headers: getSupabaseHeaders({
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        }),
        body: JSON.stringify({
          status: s.status,
          settled_payout: s.settledPayout !== undefined && s.settledPayout !== null ? Math.round(Number(s.settledPayout)) : null,
          settled_at: s.settledAt || new Date().toISOString(),
          picks: Array.isArray(s.picks) ? s.picks : []
        })
      },
      timeoutMs
    );
    if (!patchRes.ok) {
      return { ok: false, status: patchRes.status };
    }
  }

  return { ok: true, hadUserInsert, canonicalIdByNorm };
}

function syncWithCloud({ push = false, force = false, timeoutMs = 6000 } = {}) {
  const run = async () => {
    const now = Date.now();
    if (!push && !force && lastCloudPullMs > 0 && (now - lastCloudPullMs) < 3000) {
      return { ok: true, throttled: true };
    }
    lastCloudPullMs = now;
    if (push) {
      updateSyncStatusUi("Sincronizzazione...");
    }

    const localUsers = getUsers();
    const localSlips = getBetSlips();
    let remote = null;

    try {
      remote = await fetchRemoteCloudPayload({ timeoutMs });
    } catch (e) {
      remote = { error: true };
    }

    if (!remote || remote.error) {
      if (push) {
        safeStorageSet(STORAGE_KEYS.PENDING_SYNC, "1");
      }
      updateSyncStatusUi("Offline: sync in coda");
      return { ok: false, status: remote?.status };
    }

    const remoteUserNorms = new Set((remote.users || []).map(u => normUserName(u.name)));
    const remoteSlipById = new Map((remote.slips || []).map(s => [s.id, s]));
    const localHasNewUser = localUsers.some(u => !remoteUserNorms.has(normUserName(u.name)));
    const localHasNewSlip = localSlips.some(s => !remoteSlipById.has(s.id));
    const hasSettlementDelta = localSlips.some(s => {
      const rs = s && remoteSlipById.get(s.id);
      return rs && rs.status === "open" && s.status !== "open";
    });

    const merged = mergeCloudStates(localUsers, localSlips, remote.users || [], remote.slips || []);
    let mergedUsers = merged.users;
    let mergedSlips = merged.slips;

    const curId = safeStorageGet(STORAGE_KEYS.CURRENT_USER);
    if (curId && merged.idRemap.has(curId)) {
      safeStorageSet(STORAGE_KEYS.CURRENT_USER, merged.idRemap.get(curId));
    }

    safeStorageSet(STORAGE_KEYS.USERS, JSON.stringify(mergedUsers));
    safeStorageSet(STORAGE_KEYS.BETS, JSON.stringify(mergedSlips));
    safeStorageSet(STORAGE_KEYS.STATE_UPDATED_AT, new Date().toISOString());

    const didSettle = settleOpenBetsForSettledMatches({ syncCloud: false });
    if (didSettle) {
      mergedUsers = getUsers();
      mergedSlips = getBetSlips();
    }

    const needsPush = push || safeStorageGet(STORAGE_KEYS.PENDING_SYNC) === "1" || localHasNewUser || localHasNewSlip || hasSettlementDelta || didSettle;
    let pushOk = !needsPush;

    if (needsPush) {
      try {
        const wRes = await pushChangesToSupabase(mergedUsers, mergedSlips, remote.users || [], remote.slips || [], timeoutMs);
        if (wRes.ok) {
          pushOk = true;
          safeStorageRemove(STORAGE_KEYS.PENDING_SYNC);
          if (wRes.hadUserInsert) {
            const refreshed = await fetchRemoteCloudPayload({ timeoutMs });
            if (refreshed && !refreshed.error) {
              const finalMerged = mergeCloudStates(mergedUsers, mergedSlips, refreshed.users || [], refreshed.slips || []);
              const activeId = safeStorageGet(STORAGE_KEYS.CURRENT_USER);
              if (activeId && finalMerged.idRemap.has(activeId)) {
                safeStorageSet(STORAGE_KEYS.CURRENT_USER, finalMerged.idRemap.get(activeId));
              }
              safeStorageSet(STORAGE_KEYS.USERS, JSON.stringify(finalMerged.users));
              safeStorageSet(STORAGE_KEYS.BETS, JSON.stringify(finalMerged.slips));
              safeStorageSet(STORAGE_KEYS.STATE_UPDATED_AT, new Date().toISOString());
            }
          }
          lastCloudSyncTime = new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
        } else {
          safeStorageSet(STORAGE_KEYS.PENDING_SYNC, "1");
          updateSyncStatusUi("Offline: sync in coda");
          return { ok: false, pushed: false, status: wRes.status };
        }
      } catch (e) {
        safeStorageSet(STORAGE_KEYS.PENDING_SYNC, "1");
        updateSyncStatusUi("Offline: sync in coda");
        return { ok: false, pushed: false };
      }
    } else {
      lastCloudSyncTime = new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    }

    updateSyncStatusUi();
    renderAuthHeader();
    renderLeaderboardTab();
    const loginModal = document.getElementById("loginModal");
    if (loginModal && loginModal.classList.contains("is-open")) {
      renderQuickLoginUsersList();
    }
    return { ok: pushOk, pushed: needsPush && pushOk };
  };

  cloudSyncChain = cloudSyncChain.then(run, run);
  return cloudSyncChain;
}

function pullSharedStateFromCloud(opts = {}) {
  return syncWithCloud({ push: false, ...opts });
}

function pushSharedStateToCloud(opts = {}) {
  return syncWithCloud({ push: true, ...opts });
}

async function manualRefreshCloud() {
  const btn = document.getElementById("manualSyncBtn");
  if (btn) btn.disabled = true;
  updateSyncStatusUi("Aggiornamento...");
  try {
    const res = await pullSharedStateFromCloud({ force: true, timeoutMs: 6000 });
    if (res?.ok) {
      showToast("Classifica e schedine aggiornate dal cloud.");
    } else {
      showToast("Impossibile raggiungere il cloud ora: mostrati i dati salvati sul dispositivo.");
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

// ---------- TEMA CHIARO / SCURO (DEFAULT DISPOSITIVO) ----------
const THEME_STORAGE_KEY = "oppidum_theme_v1";

function getSystemTheme() {
  return (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
}

function getEffectiveTheme() {
  const saved = safeStorageGet(THEME_STORAGE_KEY);
  if (saved === "light" || saved === "dark") return saved;
  return getSystemTheme();
}

function applyTheme(theme) {
  const resolved = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", resolved);
  const meta = document.getElementById("themeColorMeta");
  if (meta) {
    meta.setAttribute("content", resolved === "dark" ? "#0B0E14" : "#FFFFFF");
  }
  const btn = document.getElementById("themeToggleBtn");
  if (btn) {
    const nextLabel = resolved === "dark" ? "Passa alla modalità chiara" : "Passa alla modalità scura";
    btn.setAttribute("aria-label", nextLabel);
    btn.setAttribute("title", nextLabel);
    btn.setAttribute("aria-pressed", resolved === "dark" ? "true" : "false");
  }
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || getEffectiveTheme();
  const next = current === "dark" ? "light" : "dark";
  safeStorageSet(THEME_STORAGE_KEY, next);
  applyTheme(next);
}

function initThemeSystem() {
  applyTheme(getEffectiveTheme());
  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = e => {
      const saved = safeStorageGet(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") return;
      applyTheme(e.matches ? "dark" : "light");
    };
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onChange);
    } else if (typeof mq.addListener === "function") {
      mq.addListener(onChange);
    }
  }
}

// ---------- STATO CONNETTIVITÀ OFFLINE / ONLINE ----------
function initConnectivityBanner() {
  const banner = document.getElementById("offlineBanner");
  if (!banner) return;
  const sync = () => {
    const offline = navigator.onLine === false;
    banner.hidden = !offline;
    if (!offline) {
      pullSharedStateFromCloud();
    }
  };
  window.addEventListener("offline", sync);
  window.addEventListener("online", sync);
  banner.hidden = navigator.onLine !== false;
}

// ---------- INIZIALIZZAZIONE ----------
window.addEventListener("DOMContentLoaded", () => {
  initThemeSystem();
  initConnectivityBanner();
  settleOpenBetsForSettledMatches({ syncCloud: false });
  loadDraftBetSlip();
  renderAuthHeader();
  renderBettingTab();
  renderBetSlip();
  renderLeaderboardTab();
  renderRosterAndPresenzeTab();
  updateSyncStatusUi();
  try {
    const urlTab = new URLSearchParams(window.location.search).get("tab");
    if (urlTab && ["betting", "leaderboard", "roster"].includes(urlTab)) {
      switchTab(urlTab, { syncUrl: false, scroll: false });
    }
  } catch (e) {}
  pullSharedStateFromCloud({ force: true });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      pullSharedStateFromCloud();
    }
  });
  // Polling reattivo ogni 20s quando la scheda è visibile (Supabase non ha il limite da 50 req/24h)
  setInterval(() => {
    if (document.visibilityState === "visible") {
      pullSharedStateFromCloud();
    }
  }, 20000);
});
