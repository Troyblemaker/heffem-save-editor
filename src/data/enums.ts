import rawEnums from "@docs/heffem-enums.json";

export interface NamedEnumItem {
  id: number;
  key?: string;
  label: string;
  positive?: boolean;
}

export interface BuildingMeta {
  name: string;
  levels: readonly string[];
}

export interface AffiliationFlag {
  bit: number;
  name: string;
}

interface RawRolesSection {
  confidence: string;
  note: string;
  observed_by_pos: Record<string, number[]>;
  verified_subset: Record<string, string>;
  items?: Record<string, string>;
}

interface RawEnumsSchema {
  meta: {
    source_dlls: { academy: string; direction: string };
    supported_fm_build_observed: string;
    extracted_date: string;
  };
  academy: {
    store_dir: string;
    limits: {
      academy_name_max_len: number;
      poles_max: number;
      poles_elite_level: number;
      poles_works_days: number;
      youngest_age: number;
      arrival_age: number;
      s_always_pa: number;
      coach_max_children: number;
    };
    poles: { confidence: string; items: NamedEnumItem[] };
    kid_state: { confidence: string; items: Record<string, string> };
    hidden_character: { confidence: string; note: string; items: NamedEnumItem[] };
    foot: { confidence: string; items: Record<string, string> };
    personality: { confidence: string; note: string; items: Record<string, string> };
    family_reading: { confidence: string; items: Record<string, string> };
    ethnic_look_pool: { confidence: string; items: Record<string, string> };
    regions: { confidence: string; items: Record<string, string> };
    renown: { confidence: string; items: Record<string, string> };
    attributes: { confidence: string; items: Record<string, string> };
    program_outfield: { confidence: string; note: string; items: Record<string, string> };
    program_goalkeeper: { confidence: string; items: Record<string, string> };
    sources: { confidence: string; items: Record<string, string> };
    positions: { confidence: string; note: string; items: Record<string, string> };
    roles: RawRolesSection;
    prestige_tiers: { confidence: string; items: string[] };
    network_kind: { confidence: string; note?: string; items: Record<string, string> };
  };
  direction: {
    store_dir: string;
    limits: {
      max_facility: number;
      staff_posts: number;
      staff_max: number;
      prices_min_pct: number;
      prices_max_pct: number;
      max_share_per_season: number;
      seat_pct: number;
      minority_pct: number;
      block_pct: number;
      majority_pct: number;
    };
    staff_posts: { confidence: string; items: NamedEnumItem[]; level_labels: string[] };
    stands: { confidence: string; items: NamedEnumItem[] };
    stadium_work_kinds: { confidence: string; items: Record<string, string> };
    upgrade_facilities: { confidence: string; note: string; items: Record<string, string> };
    buildings: { confidence: string; items: Record<string, BuildingMeta> };
    foundation_programs: { confidence: string; items: Record<string, string> };
    digital_team: { confidence: string; items: Record<string, string> };
    promises_kind: { confidence: string; items: Record<string, string> };
    partner_types: { confidence: string; note: string; verified_subset: Record<string, string> };
    partner_period_kind: { confidence: string; items: Record<string, string> };
    fan_groups_kind: { confidence: string; items: Record<string, string> };
    stores_keys: { confidence: string; items: string[] };
    social_platforms: { confidence: string; items: string[] };
    affiliations_bitmask: {
      confidence: string;
      presets: Record<string, number>;
      flags: AffiliationFlag[];
    };
    facility_rating_words: {
      confidence: string;
      training_and_youth_0_10: string[];
      corporate_0_6: string[];
    };
  };
}

export const HEFFEM_ENUMS: RawEnumsSchema = rawEnums as RawEnumsSchema;
export const ACADEMY_ENUMS = HEFFEM_ENUMS.academy;
export const DIRECTION_ENUMS = HEFFEM_ENUMS.direction;

export const DERIVED_LOG_KEYS: ReadonlySet<string> = new Set([
  "Journal",
  "MoodLog",
  "FinArchive",
  "Alumni",
  "LegendBook",
  "HomeMatches",
  "Decisions",
  "News",
  "Reports",
  "Promos",
]);

export function getRoleLabel(id: number): string {
  const key = String(id);
  const full = ACADEMY_ENUMS.roles.items?.[key];
  if (full) {
    return full;
  }
  const verified = ACADEMY_ENUMS.roles.verified_subset[key];
  if (verified) {
    return verified;
  }
  return `Role #${id}`;
}

export function getPartnerTypeLabel(typeId: number): string {
  const verified = DIRECTION_ENUMS.partner_types.verified_subset[String(typeId)];
  if (!verified) {
    return `Type #${typeId}`;
  }
  return verified.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getPartnerLabel(
  partnerKey: string,
  typeId: number,
  dealNames?: Record<string, string>,
): string {
  const dealName = dealNames?.[partnerKey]?.trim();
  const typeLabel = getPartnerTypeLabel(typeId);
  return dealName ? `${dealName} · ${typeLabel}` : `Unnamed Sponsor · ${typeLabel}`;
}

export function getBuildingMeta(slug: string): BuildingMeta {
  return (
    DIRECTION_ENUMS.buildings.items[slug] ?? {
      name: slug,
      levels: ["Level 1", "Level 2", "Level 3"],
    }
  );
}

export function getMappedRoleCount(): number {
  const items = ACADEMY_ENUMS.roles.items;
  if (items) {
    return Object.values(items).filter((label) => !/^Role #\d+$/.test(label)).length;
  }
  return Object.keys(ACADEMY_ENUMS.roles.verified_subset).length;
}
