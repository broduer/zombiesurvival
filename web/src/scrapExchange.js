// Scrap Exchange: persistent banked-scrap upgrades that apply automatically at run start.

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

export const SCRAP_EXCHANGE_ORDER = SCRAP_EXCHANGE_UPGRADES.map((u) => u.id);
export const SCRAP_EXCHANGE_BY_ID = Object.fromEntries(SCRAP_EXCHANGE_UPGRADES.map((u) => [u.id, u]));

export function defaultScrapExchange() {
  return { owned: {} };
}

export function normalizeScrapExchange(raw) {
  const owned = {};
  const source = raw && typeof raw === 'object' ? (raw.owned && typeof raw.owned === 'object' ? raw.owned : raw) : {};
  for (const id of SCRAP_EXCHANGE_ORDER) {
    if (source[id]) owned[id] = true;
  }
  return { owned };
}

export function getOwnedScrapUpgrades(profile) {
  return normalizeScrapExchange(profile?.scrapExchange).owned;
}

export function buyScrapUpgrade(profile, id) {
  const upgrade = SCRAP_EXCHANGE_BY_ID[id];
  if (!profile || !upgrade) return { ok: false, reason: 'unknown' };
  const owned = getOwnedScrapUpgrades(profile);
  if (owned[id]) return { ok: false, reason: 'owned', upgrade, balance: Math.max(0, Math.floor(Number(profile.scrap) || 0)) };
  const balance = Math.max(0, Math.floor(Number(profile.scrap) || 0));
  if (balance < upgrade.price) {
    return { ok: false, reason: 'scrap', upgrade, balance, shortfall: upgrade.price - balance };
  }
  profile.scrap = balance - upgrade.price;
  owned[id] = true;
  profile.scrapExchange = { owned };
  return { ok: true, upgrade, balance: profile.scrap };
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
