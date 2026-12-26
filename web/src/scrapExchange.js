// Scrap Exchange: persistent banked-scrap upgrades and one-run supply packs.

export const SCRAP_EXCHANGE_UPGRADES = [
  {
    id: 'board',
    name: 'Reinforced Planks',
    icon: 'boards',
    price: 20,
    short: '+1 starting board',
    desc: 'Adds one extra wooden board to your starting kit on every Survivor, Endless and Daily run. Seal another doorway before the first wave hits.',
  },
  {
    id: 'med',
    name: 'Field Medkit',
    icon: 'medical',
    price: 25,
    short: '+1 starting medical charge',
    desc: 'Adds one extra medical charge to your starting kit on every Survivor, Endless and Daily run, ready for a clutch heal or to patch up a squadmate.',
  },
  {
    id: 'grenade',
    name: 'Spare Frag',
    icon: 'grenade',
    price: 30,
    short: '+1 starting grenade',
    desc: 'Adds one extra grenade to your starting kit on every Survivor, Endless and Daily run, useful for clearing a packed doorway or stunning a boss.',
  },
  {
    id: 'voucher',
    name: 'Arsenal Voucher',
    icon: 'voucher',
    price: 40,
    short: '25% off one shop purchase per run',
    desc: 'Grants one one-time voucher at the start of every Survivor, Endless and Daily run. It is applied automatically to your first Arsenal purchase and stacks with scrap discounts.',
  },
];

export const SCRAP_EXCHANGE_PACKS = [
  {
    id: 'field_dressing',
    name: 'Field Dressing',
    icon: 'medical',
    price: 8,
    short: '+1 medical charge next run',
    desc: 'One-run supply pack: adds +1 medical charge to your starting kit at the start of your next Survivor, Endless or Daily run.',
  },
  {
    id: 'board_bundle',
    name: 'Board Bundle',
    icon: 'boards',
    price: 8,
    short: '+3 boards next run',
    desc: 'One-run supply pack: adds +3 wooden boards to your starting kit at the start of your next Survivor, Endless or Daily run.',
  },
  {
    id: 'frag_pack',
    name: 'Frag Pack',
    icon: 'grenade',
    price: 10,
    short: '+1 grenade next run',
    desc: 'One-run supply pack: adds +1 grenade to your starting kit at the start of your next Survivor, Endless or Daily run.',
  },
  {
    id: 'ammo_tin',
    name: 'Ammo Tin',
    icon: 'ammo',
    price: 12,
    short: 'full ammo reserves next run',
    desc: 'One-run supply pack: fills every ammo reserve to maximum at the start of your next Survivor, Endless or Daily run.',
  },
];

export const SCRAP_EXCHANGE_ORDER = SCRAP_EXCHANGE_UPGRADES.map((u) => u.id);
export const SCRAP_EXCHANGE_BY_ID = Object.fromEntries(SCRAP_EXCHANGE_UPGRADES.map((u) => [u.id, u]));
export const SCRAP_EXCHANGE_PACK_ORDER = SCRAP_EXCHANGE_PACKS.map((p) => p.id);
export const SCRAP_EXCHANGE_PACK_BY_ID = Object.fromEntries(SCRAP_EXCHANGE_PACKS.map((p) => [p.id, p]));
export const SCRAP_PACK_STOCK_CAP = 3;
export const SCRAP_FREEZE_TOKEN_PRICE = 30;
export const SCRAP_FREEZE_TOKEN_OFFER = {
  id: 'freeze_token',
  name: 'Streak Freeze Token',
  icon: 'snowflake',
  price: SCRAP_FREEZE_TOKEN_PRICE,
  short: 'One token · limit 1 per calendar week',
  desc: 'Spend 30 banked scrap for one streak freeze token. A token is spent automatically to bridge a missed daily challenge day or failed attempt, keeping your streak and reward track progress.',
};

export function defaultScrapExchange() {
  return { owned: {}, packs: {} };
}

export function normalizeScrapExchange(raw) {
  const owned = {};
  const rawObj = raw && typeof raw === 'object' ? raw : {};
  const ownedSource = rawObj.owned && typeof rawObj.owned === 'object' ? rawObj.owned : rawObj;
  for (const id of SCRAP_EXCHANGE_ORDER) {
    if (ownedSource[id]) owned[id] = true;
  }
  const packs = {};
  const packSource = rawObj.packs && typeof rawObj.packs === 'object' ? rawObj.packs : {};
  for (const id of SCRAP_EXCHANGE_PACK_ORDER) {
    const count = Math.max(0, Math.min(SCRAP_PACK_STOCK_CAP, Math.floor(Number(packSource[id]) || 0)));
    if (count > 0) packs[id] = count;
  }
  return { owned, packs };
}

export function getOwnedScrapUpgrades(profile) {
  return normalizeScrapExchange(profile?.scrapExchange).owned;
}

export function getScrapPackStock(profile) {
  const stored = normalizeScrapExchange(profile?.scrapExchange).packs;
  const stock = {};
  for (const id of SCRAP_EXCHANGE_PACK_ORDER) stock[id] = stored[id] || 0;
  return stock;
}

export function buyScrapUpgrade(profile, id) {
  const upgrade = SCRAP_EXCHANGE_BY_ID[id];
  if (!profile || !upgrade) return { ok: false, reason: 'unknown' };
  const state = normalizeScrapExchange(profile.scrapExchange);
  if (state.owned[id]) {
    return { ok: false, reason: 'owned', upgrade, balance: Math.max(0, Math.floor(Number(profile.scrap) || 0)) };
  }
  const balance = Math.max(0, Math.floor(Number(profile.scrap) || 0));
  if (balance < upgrade.price) {
    return { ok: false, reason: 'scrap', upgrade, balance, shortfall: upgrade.price - balance };
  }
  profile.scrap = balance - upgrade.price;
  state.owned[id] = true;
  profile.scrapExchange = { owned: state.owned, packs: state.packs };
  return { ok: true, upgrade, balance: profile.scrap };
}

export function buyScrapPack(profile, id) {
  const pack = SCRAP_EXCHANGE_PACK_BY_ID[id];
  if (!profile || !pack) return { ok: false, reason: 'unknown' };
  const state = normalizeScrapExchange(profile.scrapExchange);
  const stock = state.packs[id] || 0;
  const balance = Math.max(0, Math.floor(Number(profile.scrap) || 0));
  if (stock >= SCRAP_PACK_STOCK_CAP) {
    return { ok: false, reason: 'cap', pack, stock, cap: SCRAP_PACK_STOCK_CAP, balance };
  }
  if (balance < pack.price) {
    return { ok: false, reason: 'scrap', pack, stock, balance, shortfall: pack.price - balance };
  }
  profile.scrap = balance - pack.price;
  state.packs[id] = stock + 1;
  profile.scrapExchange = { owned: state.owned, packs: state.packs };
  return { ok: true, pack, stock: stock + 1, cap: SCRAP_PACK_STOCK_CAP, balance: profile.scrap };
}

export function getScrapRunBonuses(profile) {
  const owned = getOwnedScrapUpgrades(profile);
  return {
    extraBoard: owned.board ? 1 : 0,
    extraMed: owned.med ? 1 : 0,
    extraGrenade: owned.grenade ? 1 : 0,
    shopVoucher: !!owned.voucher,
  };
}

export function consumeScrapPacks(profile) {
  const state = normalizeScrapExchange(profile?.scrapExchange);
  const stock = state.packs || {};
  const bonuses = {
    extraBoard: (stock.board_bundle || 0) * 3,
    extraMed: stock.field_dressing || 0,
    extraGrenade: stock.frag_pack || 0,
    fullAmmo: (stock.ammo_tin || 0) > 0,
    consumed: false,
    consumedPacks: {},
  };
  for (const id of SCRAP_EXCHANGE_PACK_ORDER) {
    const n = stock[id] || 0;
    if (n > 0) bonuses.consumedPacks[id] = n;
  }
  bonuses.consumed = Object.keys(bonuses.consumedPacks).length > 0;
  if (bonuses.consumed && profile) {
    profile.scrapExchange = { owned: state.owned, packs: {} };
  }
  return bonuses;
}

export function getFreezeTokenOfferState(profile, weekStart) {
  const daily = profile?.daily && typeof profile.daily === 'object' ? profile.daily : {};
  const tokens = Math.max(0, Math.floor(Number(daily.freezeTokens) || 0));
  const purchasedWeek = typeof daily.freezeTokenPurchaseWeek === 'string' ? daily.freezeTokenPurchaseWeek : null;
  const purchased = !!weekStart && purchasedWeek === weekStart;
  return {
    offer: SCRAP_FREEZE_TOKEN_OFFER,
    price: SCRAP_FREEZE_TOKEN_PRICE,
    tokens,
    weekStart: weekStart || null,
    purchasedWeek,
    purchased,
  };
}

export function buyScrapFreezeToken(profile, weekStart) {
  if (!profile) return { ok: false, reason: 'unknown' };
  const offer = SCRAP_FREEZE_TOKEN_OFFER;
  const daily = profile.daily && typeof profile.daily === 'object' ? profile.daily : (profile.daily = { days: {}, streak: 0, bestStreak: 0 });
  const tokens = Math.max(0, Math.floor(Number(daily.freezeTokens) || 0));
  const balance = Math.max(0, Math.floor(Number(profile.scrap) || 0));
  if (!weekStart) {
    return { ok: false, reason: 'week', offer, tokens, balance };
  }
  if (typeof daily.freezeTokenPurchaseWeek === 'string' && daily.freezeTokenPurchaseWeek === weekStart) {
    return { ok: false, reason: 'weekly', offer, tokens, balance, weekStart, purchasedWeek: daily.freezeTokenPurchaseWeek };
  }
  if (balance < offer.price) {
    return { ok: false, reason: 'scrap', offer, tokens, balance, shortfall: offer.price - balance, weekStart };
  }
  profile.scrap = balance - offer.price;
  daily.freezeTokens = tokens + 1;
  daily.freezeTokenPurchaseWeek = weekStart;
  profile.daily = daily;
  return { ok: true, offer, tokens: daily.freezeTokens, balance: profile.scrap, weekStart };
}
