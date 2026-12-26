import {
  ACADEMY_ENUMS,
  DIRECTION_ENUMS,
  getBuildingMeta,
  getPartnerLabel,
  getRoleLabel,
} from "@/data/enums";
import type { ModKind } from "@/types/ipc";
import { buildPointer, getByPointer, parsePointer } from "@/utils/jsonPointer";
import { asNumber, asRecord, asString, formatValueCompact } from "@/utils/safeJson";

export interface FieldMeta {
  label: string;
  group: string;
  tooltip: string;
}

export interface ResolvedPointerMeta {
  group: string;
  label: string;
  tooltip?: string;
}

export const MOD_DISPLAY_NAMES: Record<ModKind, string> = {
  Academy2: "Heffem Academy",
  Direction: "Heffem Front Office",
};

export function getModDisplayName(mod: ModKind): string {
  return MOD_DISPLAY_NAMES[mod];
}

export function humanizeKey(key: string): string {
  if (!key) return "";
  return key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 1) return word.toUpperCase();
      if (/^[A-Z0-9]+$/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

export const SOCIAL_PLATFORM_LABELS: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  x: "X (Twitter)",
  youtube: "YouTube",
  linkedin: "LinkedIn",
};

export const STORE_LABELS: Record<string, string> = {
  city: "City Centre Store",
  online: "Online Store",
  station: "Train Station Store",
  mall: "Shopping Mall Store",
};

export const DIRECTOR_ROLE_LABELS: readonly string[] = [
  "Commercial Director",
  "Finance Director",
  "Supporter Liaison Officer",
  "Legal Director",
  "Public Relations Manager",
  "Business Development Director",
];

export const STAFF_LEVEL_LABELS: readonly string[] = [
  "Nobody",
  "Junior",
  "Decent",
  "Good",
  "Top-Class (Tier 4)",
  "Top-Class (Tier 5)",
];

export const STAND_LABELS: readonly string[] = [
  "Top Stand",
  "Top-Right Corner",
  "Right Stand",
  "Bottom-Right Corner",
  "Bottom Stand",
  "Bottom-Left Corner",
  "Left Stand",
  "Top-Left Corner",
];

export const FACILITY_LABELS: Record<number, string> = {
  0: "Training Ground",
  1: "Youth Facilities",
  2: "Corporate Facilities",
};

export const STADIUM_WORK_LABELS: Record<number, string> = {
  0: "Renovate (Age 0, 20/20)",
  1: "Roof (No Pillars)",
  2: "All-Seater",
};

const STADIUM_WORK_SHORT_LABELS: Record<number, string> = {
  0: "Renovate",
  1: "Roof",
  2: "All-Seater",
};

export const DIGITAL_TEAM_LABELS: Record<number, string> = {
  0: "Volunteers",
  1: "Communications Officer",
  2: "Digital Unit",
};

export function getFacilityUpgradeTitle(facilityId: number): string {
  return `${FACILITY_LABELS[facilityId] ?? `Facility #${facilityId}`} Upgrade`;
}

export function getStadiumWorkTitle(kindId: number, standId: number): string {
  const shortKind = STADIUM_WORK_SHORT_LABELS[kindId] ?? `Work Type #${kindId}`;
  const stand = STAND_LABELS[standId] ?? `Stand #${standId}`;
  return `${shortKind} — ${stand}`;
}

export function getDirectorRoleLabel(id: number): string {
  return DIRECTOR_ROLE_LABELS[id] ?? `Director #${id}`;
}

export function getStandLabel(id: number): string {
  return STAND_LABELS[id] ?? `Stand #${id}`;
}

export const DIRECTION_FIELD_META: Record<string, FieldMeta> = {
  // Board & Relations
  Trust: {
    label: "Board Trust",
    group: "Board & Relations",
    tooltip: "Overall confidence the board has in your leadership (0–100).",
  },
  City: {
    label: "City Standing",
    group: "Board & Relations",
    tooltip: "Club reputation and civic goodwill with the local municipality (0–100).",
  },
  Region: {
    label: "Regional Standing",
    group: "Board & Relations",
    tooltip: "Club influence and reputation across the wider region (0–100).",
  },
  Fans: {
    label: "Supporter Standing",
    group: "Board & Relations",
    tooltip: "Overall approval rating among the fanbase (0–100).",
  },
  Federation: {
    label: "Federation Standing",
    group: "Board & Relations",
    tooltip: "Club standing with the national football association (0–100).",
  },
  Comfort: {
    label: "Stadium Comfort",
    group: "Board & Relations",
    tooltip: "Matchday seating, amenities, and supporter comfort score (0–100).",
  },
  Atmosphere: {
    label: "Matchday Atmosphere",
    group: "Board & Relations",
    tooltip: "Home stadium noise, passion, and matchday energy (0–100).",
  },
  InCrisis: {
    label: "Club Crisis State",
    group: "Board & Relations",
    tooltip: "Flags whether the club is currently experiencing an active crisis event.",
  },
  "Opt.Prices": {
    label: "Ticket Price Multiplier (%)",
    group: "Board & Relations",
    tooltip: "Global percentage scaling applied to Front Office costs and ticket prices (50–200%).",
  },
  "Opt.SatLoanMax": {
    label: "Max Affiliate Loans per Season",
    group: "Board & Relations",
    tooltip: "Maximum number of players that can be loaned to or from affiliated clubs each season.",
  },
  "Opt.MFinances": {
    label: "Finances Module",
    group: "Board & Relations",
    tooltip: "Enables Front Office financial tracking, budgets, and commercial income mechanics.",
  },
  "Opt.MStadium": {
    label: "Stadium Module",
    group: "Board & Relations",
    tooltip: "Enables stand aging, closures, renovations, and stadium expansion projects.",
  },
  "Opt.MPartners": {
    label: "Commercial Partners Module",
    group: "Board & Relations",
    tooltip: "Enables sponsorship deals, satisfaction tracking, and objective bonuses.",
  },
  "Opt.MFans": {
    label: "Fan Groups Module",
    group: "Board & Relations",
    tooltip: "Enables supporter groups, mood tracking, charters, and radicalism mechanics.",
  },
  "Opt.MClub": {
    label: "Club Life Module",
    group: "Board & Relations",
    tooltip: "Enables club buildings, foundation programs, and community initiatives.",
  },
  "Opt.MFacilities": {
    label: "Facilities Module",
    group: "Board & Relations",
    tooltip: "Enables training, youth, and corporate facility upgrade projects.",
  },
  "Opt.HideNativeRequest": {
    label: "Hide Default FM Board Requests",
    group: "Board & Relations",
    tooltip: "Hides FM27's built-in board request buttons that are replaced by Front Office.",
  },
  "Opt.Events": {
    label: "Dynamic Club Events",
    group: "Board & Relations",
    tooltip: "Enables narrative and crisis events triggered by club conditions.",
  },
  "Opt.National": {
    label: "National Context & Media",
    group: "Board & Relations",
    tooltip: "Enables federation relations and national-level football events.",
  },
  "Opt.Writes": {
    label: "Apply Changes to FM27",
    group: "Board & Relations",
    tooltip:
      "Allows Heffem Front Office to write completed changes into FM27 game memory. Keep enabled for normal play.",
  },
  CrowdBase: {
    label: "Baseline Attendance",
    group: "Board & Relations",
    tooltip: "Base matchday attendance figure before Front Office atmosphere and pricing modifiers.",
  },
  CrowdWrote: {
    label: "Committed Attendance Value",
    group: "Board & Relations",
    tooltip: "Last attendance figure written by the mod into FM27.",
  },
  CrowdLift: {
    label: "Attendance Mod Lift",
    group: "Board & Relations",
    tooltip: "Net attendance bonus or penalty applied by Front Office factors.",
  },
  BaseMatchPrice: {
    label: "Base Match Ticket Price",
    group: "Board & Relations",
    tooltip: "Baseline single-match ticket price recorded for the club.",
  },
  BaseSeasonPrice: {
    label: "Base Season Ticket Price",
    group: "Board & Relations",
    tooltip: "Baseline annual season ticket price recorded for the club.",
  },
  NextMatchPrice: {
    label: "Next Match Ticket Price",
    group: "Board & Relations",
    tooltip: "Scheduled single-match ticket price for the next home fixture.",
  },
  LastChairStatus: {
    label: "Chairman Status",
    group: "Board & Relations",
    tooltip: "Most recent chairman ownership status observed from FM27.",
  },
  LastChairSelling: {
    label: "Chairman Looking to Sell",
    group: "Board & Relations",
    tooltip: "Indicates whether the chairman was last seen looking to sell the club.",
  },
  ChairAttrs: {
    label: "Chairman Attribute",
    group: "Board & Relations",
    tooltip: "Hidden chairman personality attribute stored by Front Office.",
  },
  BoardAttrs: {
    label: "Board Attribute",
    group: "Board & Relations",
    tooltip: "Hidden board tendency attribute stored by Front Office.",
  },
  RequestSeason: {
    label: "Board Request Cooldown",
    group: "Board & Relations",
    tooltip:
      "Season year this board request was last used. Lowering the year clears the annual cooldown.",
  },
  GestureSeason: {
    label: "Goodwill Gesture Cooldown",
    group: "Board & Relations",
    tooltip:
      "Season year this community or supporter gesture was last used. Lowering the year clears the cooldown.",
  },

  // Ownership & Wealth
  "Coaches.Wealth": {
    label: "Personal Wealth Balance",
    group: "Ownership & Wealth",
    tooltip:
      "Your manager's active personal wealth used to buy club shares and fund private actions.",
  },
  "Coaches.Rate": {
    label: "Salary Savings Rate (%)",
    group: "Ownership & Wealth",
    tooltip: "Percentage of your managerial salary saved into personal wealth each period.",
  },
  Shares: {
    label: "Manager Shareholding (%)",
    group: "Ownership & Wealth",
    tooltip:
      "Percentage of the club you personally own. Reaching 51% grants majority control and unsackable protection.",
  },
  Members: {
    label: "Club Members (Socios)",
    group: "Ownership & Wealth",
    tooltip: "Total paying club members under a supporter-owned socio structure.",
  },
  StockShares: {
    label: "Public Stock Shares",
    group: "Ownership & Wealth",
    tooltip: "Number of publicly traded shares if the club is listed.",
  },
  KeepShares: {
    label: "Retain Shares on Departure",
    group: "Ownership & Wealth",
    tooltip: "Keeps your personal shareholding in this club even if you leave as manager.",
  },
  MadeUnsackable: {
    label: "Unsackable Status",
    group: "Ownership & Wealth",
    tooltip: "Protects you from being sacked by the board.",
  },
  President: {
    label: "Club President",
    group: "Ownership & Wealth",
    tooltip: "Marks your manager as the sitting president of the club.",
  },
  SociosDeclared: {
    label: "Socio Model Declared",
    group: "Ownership & Wealth",
    tooltip: "Indicates the club operates under a member-owned socio governance model.",
  },
  CoachWealth: {
    label: "Legacy Club Wealth Balance",
    group: "Ownership & Wealth",
    tooltip:
      "Older club-scoped manager wealth field (typically 0; active wealth is stored in Personal Wealth Balance).",
  },
  GuardUntil: {
    label: "Job Protection Until",
    group: "Ownership & Wealth",
    tooltip: "In-game day stamp or season until temporary sacking protection expires.",
  },
  SharesSeason: {
    label: "Last Share Purchase Season",
    group: "Ownership & Wealth",
    tooltip: "Season year in which you last purchased club shares.",
  },
  SharesThisSeason: {
    label: "Shares Bought This Season",
    group: "Ownership & Wealth",
    tooltip: "Percentage of club shares acquired during the current season.",
  },
  SharesPaid: {
    label: "Total Paid for Shares",
    group: "Ownership & Wealth",
    tooltip: "Cumulative personal funds spent acquiring club shares.",
  },
  MemberFee: {
    label: "Annual Member Fee",
    group: "Ownership & Wealth",
    tooltip: "Yearly membership fee charged to each socio member.",
  },
  Sentiment: {
    label: "Shareholder Sentiment",
    group: "Ownership & Wealth",
    tooltip: "Market and shareholder confidence in club governance.",
  },
  UnsackableBy: {
    label: "Unsackable Grant Source",
    group: "Ownership & Wealth",
    tooltip: "Reason or milestone that granted unsackable protection.",
  },
  GuardBy: {
    label: "Job Protection Source",
    group: "Ownership & Wealth",
    tooltip: "Reason or board promise that granted temporary job protection.",
  },
  Listed: {
    label: "Publicly Listed Club",
    group: "Ownership & Wealth",
    tooltip: "Marks whether the club's shares are traded on a public stock exchange.",
  },
  WealthStarted: {
    label: "Wealth Tracking Active",
    group: "Ownership & Wealth",
    tooltip: "Indicates manager wealth tracking has been initialized for this club.",
  },
  WealthFromCareer: {
    label: "Career Earnings Imported",
    group: "Ownership & Wealth",
    tooltip: "Indicates prior career salary earnings were imported into starting personal wealth.",
  },

  // Buildings & Stadium
  "Buildings.Level": {
    label: "Current Level",
    group: "Buildings & Stadium",
    tooltip: "Completed infrastructure tier for this building (0 = not yet built, 1–3 = completed tier).",
  },
  "Buildings.Building": {
    label: "Target Build Level",
    group: "Buildings & Stadium",
    tooltip: "Tier currently under construction (0 = no active build, 1–3 = target tier).",
  },
  "Buildings.Months": {
    label: "Total Duration (Months)",
    group: "Buildings & Stadium",
    tooltip: "Total construction time in months required to complete the active build.",
  },
  "Buildings.Done": {
    label: "Months Completed",
    group: "Buildings & Stadium",
    tooltip:
      "Months of work already completed. Set to one less than Total Duration to finish cleanly next month.",
  },
  "Buildings.Cost": {
    label: "Project Cost",
    group: "Buildings & Stadium",
    tooltip: "Total construction cost of the current building project.",
  },
  "Upgrades.Facility": {
    label: "Facility Type",
    group: "Buildings & Stadium",
    tooltip: "Which club facility is being upgraded (Training Ground, Youth Facilities, or Corporate Facilities).",
  },
  "Upgrades.From": {
    label: "Starting Rating",
    group: "Buildings & Stadium",
    tooltip: "Facility rating (0–20) when the upgrade began.",
  },
  "Upgrades.Steps": {
    label: "Rating Increase",
    group: "Buildings & Stadium",
    tooltip: "Number of rating points added when the upgrade completes.",
  },
  "Upgrades.Months": {
    label: "Total Duration (Months)",
    group: "Buildings & Stadium",
    tooltip: "Total duration in months for this facility upgrade.",
  },
  "Upgrades.Done": {
    label: "Months Completed",
    group: "Buildings & Stadium",
    tooltip: "Months completed so far. Set to one less than Total Duration to finish cleanly next month.",
  },
  "Upgrades.Cost": {
    label: "Total Cost",
    group: "Buildings & Stadium",
    tooltip: "Total budget committed to this facility upgrade.",
  },
  "Upgrades.Paid": {
    label: "Amount Paid",
    group: "Buildings & Stadium",
    tooltip: "Amount already paid toward this facility upgrade.",
  },
  "Upgrades.Risk": {
    label: "Delay Risk (%)",
    group: "Buildings & Stadium",
    tooltip: "Chance of construction setbacks or delays during the project.",
  },
  "Upgrades.Finished": {
    label: "Mark as Finished",
    group: "Buildings & Stadium",
    tooltip:
      "Completion flag. Keep Off on active projects so Heffem runs its FM27 completion hook next month.",
  },
  "Upgrades.Insured": {
    label: "Project Insured",
    group: "Buildings & Stadium",
    tooltip: "Whether construction insurance covers setbacks on this upgrade.",
  },
  "StadiumWorks.Kind": {
    label: "Work Type",
    group: "Buildings & Stadium",
    tooltip: "Type of stadium construction work (Renovate, Roof, or All-Seater).",
  },
  "StadiumWorks.Stand": {
    label: "Target Stand",
    group: "Buildings & Stadium",
    tooltip: "Stadium sector targeted by this construction project.",
  },
  "StadiumWorks.Months": {
    label: "Total Duration (Months)",
    group: "Buildings & Stadium",
    tooltip: "Total construction duration in months.",
  },
  "StadiumWorks.Done": {
    label: "Months Completed",
    group: "Buildings & Stadium",
    tooltip: "Months completed so far. Set to one less than Total Duration to finish cleanly next month.",
  },
  "StadiumWorks.Cost": {
    label: "Total Cost",
    group: "Buildings & Stadium",
    tooltip: "Total budget for this stadium work.",
  },
  "StadiumWorks.Paid": {
    label: "Amount Paid",
    group: "Buildings & Stadium",
    tooltip: "Amount already paid toward this stadium work.",
  },
  "StadiumWorks.Finished": {
    label: "Mark as Finished",
    group: "Buildings & Stadium",
    tooltip:
      "Completion flag. Keep Off on active works so Heffem applies the stadium update cleanly next month.",
  },
  StandAges: {
    label: "Stand Age (Years)",
    group: "Buildings & Stadium",
    tooltip: "Effective structural age of this stand sector. Lower values indicate better condition.",
  },
  StandClosedUntil: {
    label: "Closed Until (Day Stamp)",
    group: "Buildings & Stadium",
    tooltip: "In-game day stamp until this stand reopens (0 means the stand is open).",
  },
  StandsInsured: {
    label: "Stands Insured",
    group: "Buildings & Stadium",
    tooltip: "Whether stadium stands are covered by structural insurance.",
  },
  Insured: {
    label: "Club Insurance",
    group: "Buildings & Stadium",
    tooltip: "Active club-level insurance policy flag.",
  },
  Maintenance: {
    label: "Preventive Maintenance",
    group: "Buildings & Stadium",
    tooltip: "Whether ongoing preventive stadium maintenance is enabled.",
  },
  MaintenancePaid: {
    label: "Maintenance Spend",
    group: "Buildings & Stadium",
    tooltip: "Cumulative spend on stadium maintenance.",
  },
  StadiumName: {
    label: "Custom Stadium Name",
    group: "Buildings & Stadium",
    tooltip: "Custom stadium name override stored by Front Office.",
  },
  HomeStadiumName: {
    label: "Home Stadium Name",
    group: "Buildings & Stadium",
    tooltip: "Home stadium name synced from FM27.",
  },
  HomeStadiumCap: {
    label: "Home Stadium Capacity",
    group: "Buildings & Stadium",
    tooltip: "Cached home stadium capacity from FM27 (already committed in-game).",
  },

  // Staff & Commercial
  Staff: {
    label: "Director Tier",
    group: "Staff & Commercial",
    tooltip: "Quality tier of the director hired for this role (Nobody to Top-Class).",
  },
  StaffName: {
    label: "Director Name",
    group: "Staff & Commercial",
    tooltip: "Display name of the person holding this front-office role.",
  },
  StaffPay: {
    label: "Monthly Salary",
    group: "Staff & Commercial",
    tooltip: "Recurring salary paid to this director.",
  },
  StaffProfile: {
    label: "Staff Profile ID",
    group: "Staff & Commercial",
    tooltip: "Internal archetype/profile ID assigned to this director.",
  },
  StaffSince: {
    label: "Appointed Date (Day Stamp)",
    group: "Staff & Commercial",
    tooltip: "In-game day stamp when this director was appointed.",
  },
  DigitalTeam: {
    label: "Digital Team Tier",
    group: "Staff & Commercial",
    tooltip: "Size and capability of the club's digital media team.",
  },
  SocialBoost: {
    label: "Overall Social Boost",
    group: "Staff & Commercial",
    tooltip: "Global social media reach and engagement boost (0–100).",
  },
  PlatformBoost: {
    label: "Social Platform Boost",
    group: "Staff & Commercial",
    tooltip: "Channel-specific growth and engagement boost (0–100).",
  },
  Stores: {
    label: "Store Opened Date (Day Stamp)",
    group: "Staff & Commercial",
    tooltip: "In-game day stamp when this official store opened (0 = closed).",
  },
  Foundation: {
    label: "Foundation Tier",
    group: "Staff & Commercial",
    tooltip: "Overall scale and tier of the club's charitable foundation.",
  },
  FoundationSpent: {
    label: "Foundation Spend",
    group: "Staff & Commercial",
    tooltip: "Total money spent on club foundation initiatives.",
  },
  FoundationFund: {
    label: "Foundation Reserve Fund",
    group: "Staff & Commercial",
    tooltip: "Dedicated funds currently held by the club foundation.",
  },
  "FoundationPrograms.Level": {
    label: "Program Level",
    group: "Staff & Commercial",
    tooltip: "Development level of this community program.",
  },
  "FoundationPrograms.Impact": {
    label: "Community Impact",
    group: "Staff & Commercial",
    tooltip: "Accumulated community goodwill impact generated by this program.",
  },
  "LocalAids.En": {
    label: "Grant Active",
    group: "Staff & Commercial",
    tooltip: "Whether this local community aid grant is currently active.",
  },
  "LocalAids.Monthly": {
    label: "Monthly Contribution",
    group: "Staff & Commercial",
    tooltip: "Monthly payment distributed by this community grant.",
  },
  "LocalAids.Left": {
    label: "Months Remaining",
    group: "Staff & Commercial",
    tooltip: "Number of monthly payments left before this grant ends.",
  },
  ContentLine: {
    label: "Editorial Content Theme",
    group: "Staff & Commercial",
    tooltip: "Primary club media storytelling angle.",
  },
  ContentPlan: {
    label: "Scheduled Content Topics",
    group: "Staff & Commercial",
    tooltip: "Comma-separated list of active media content themes.",
  },
  CampaignsDone: {
    label: "Completed Campaign",
    group: "Staff & Commercial",
    tooltip: "Count or season marker for a completed commercial campaign.",
  },

  // Partners & Fans
  "Partners.Satisfaction": {
    label: "Sponsor Satisfaction",
    group: "Partners & Fans",
    tooltip: "Current satisfaction rating of this commercial partner (0–100).",
  },
  "Partners.GoalBonus": {
    label: "Objective Bonus Value",
    group: "Partners & Fans",
    tooltip: "Financial bonus awarded when sponsor performance targets are met.",
  },
  "Partners.Met": {
    label: "Objectives Met",
    group: "Partners & Fans",
    tooltip: "Number of sponsor objectives successfully achieved.",
  },
  "Partners.Missed": {
    label: "Objectives Missed",
    group: "Partners & Fans",
    tooltip: "Number of sponsor objectives missed.",
  },
  "FanGroups.Name": {
    label: "Group Name",
    group: "Partners & Fans",
    tooltip: "Name of this supporter group.",
  },
  "FanGroups.Kind": {
    label: "Supporter Category",
    group: "Partners & Fans",
    tooltip: "Archetype of this supporter group (Ultras, Core, Family, etc.).",
  },
  "FanGroups.Mood": {
    label: "Group Mood",
    group: "Partners & Fans",
    tooltip: "Current happiness of this supporter group (0–100).",
  },
  "FanGroups.Radical": {
    label: "Radicalism Level",
    group: "Partners & Fans",
    tooltip: "Militancy and protest risk of this supporter group (0–100; lower is calmer).",
  },
  "FanGroups.Size": {
    label: "Estimated Size",
    group: "Partners & Fans",
    tooltip: "Estimated active membership of this supporter group.",
  },
  "FanGroups.Influence": {
    label: "Club Influence",
    group: "Partners & Fans",
    tooltip: "Weight this supporter group carries over wider fan opinion (0–100).",
  },
  "FanGroups.Charter": {
    label: "Supporter Charter",
    group: "Partners & Fans",
    tooltip: "Indicates whether the club has signed a formal supporter charter with this group.",
  },
  "FanGroups.SelfSteward": {
    label: "Self-Stewarding",
    group: "Partners & Fans",
    tooltip: "Indicates whether the group participates in self-stewarding agreements.",
  },
  "FanGroups.Travel": {
    label: "Away Travel Support",
    group: "Partners & Fans",
    tooltip: "Indicates whether the club subsidizes or coordinates away travel for this group.",
  },
  ParentRelation: {
    label: "Parent Club Standing",
    group: "Partners & Fans",
    tooltip: "Relationship score (0–100) with this parent club.",
  },
  AffiliateSat: {
    label: "Affiliate Club Satisfaction",
    group: "Partners & Fans",
    tooltip: "Satisfaction score (0–100) of this affiliated club.",
  },
  DefinitiveLinks: {
    label: "Affiliate Agreement Terms",
    group: "Partners & Fans",
    tooltip: "Bitmask of active contractual perks with this affiliated club.",
  },
  ParentAskSeason: {
    label: "Last Parent Club Request Season",
    group: "Partners & Fans",
    tooltip: "Season year you last requested assistance from a parent club.",
  },
  AffRefused: {
    label: "Refused Affiliate Club IDs",
    group: "Partners & Fans",
    tooltip: "Club IDs that recently declined affiliation requests. Clear this list to reset refusals.",
  },
};

function readDealNames(baseDoc: unknown, clubUid: string): Record<string, string> {
  const raw = asRecord(getByPointer(baseDoc, buildPointer(["Clubs", clubUid, "DealNames"])));
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

export function resolvePointerMeta(
  modKind: ModKind,
  pointer: string,
  baseDoc?: unknown,
): ResolvedPointerMeta {
  let segments: string[];
  try {
    segments = parsePointer(pointer);
  } catch {
    return { group: getModDisplayName(modKind), label: pointer || "Root" };
  }

  if (segments.length === 0) {
    return { group: getModDisplayName(modKind), label: "Root Document" };
  }

  if (modKind === "Direction") {
    // /Opt/<key>
    if (segments[0] === "Opt" && segments.length >= 2) {
      const key = segments[1] ?? "";
      const meta = DIRECTION_FIELD_META[`Opt.${key}`];
      if (meta) return meta;
      return { group: "Board & Relations", label: humanizeKey(key) };
    }

    // /Coaches/<id>/<field>
    if (segments[0] === "Coaches" && segments.length >= 3) {
      const field = segments[2] ?? "";
      const meta = DIRECTION_FIELD_META[`Coaches.${field}`];
      if (meta) return meta;
      return { group: "Ownership & Wealth", label: humanizeKey(field) };
    }

    // /Clubs/<uid>/...
    if (segments[0] === "Clubs" && segments.length >= 3) {
      const clubUid = segments[1] ?? "";
      const section = segments[2] ?? "";
      const seg3 = segments[3];
      const seg4 = segments[4];

      if (segments.length === 3) {
        const meta = DIRECTION_FIELD_META[section];
        if (meta) return meta;
        return { group: getModDisplayName(modKind), label: humanizeKey(section) };
      }

      if (section === "Buildings" && seg3 !== undefined && seg4 !== undefined) {
        const idx = Number(seg3);
        const slug = asString(
          getByPointer(baseDoc, buildPointer(["Clubs", clubUid, "Buildings", idx, "Key"])),
          "",
        );
        const name = slug ? getBuildingMeta(slug).name : `Building #${idx + 1}`;
        const fieldMeta = DIRECTION_FIELD_META[`Buildings.${seg4}`];
        return {
          group: "Buildings & Stadium",
          label: `${name} · ${fieldMeta?.label ?? humanizeKey(seg4)}`,
          tooltip: fieldMeta?.tooltip,
        };
      }

      if (section === "Upgrades" && seg3 !== undefined && seg4 !== undefined) {
        const idx = Number(seg3);
        const facRaw = getByPointer(
          baseDoc,
          buildPointer(["Clubs", clubUid, "Upgrades", idx, "Facility"]),
        );
        const title =
          typeof facRaw === "number"
            ? getFacilityUpgradeTitle(facRaw)
            : `Facility Upgrade #${idx + 1}`;
        const fieldMeta = DIRECTION_FIELD_META[`Upgrades.${seg4}`];
        return {
          group: "Buildings & Stadium",
          label: `${title} · ${fieldMeta?.label ?? humanizeKey(seg4)}`,
          tooltip: fieldMeta?.tooltip,
        };
      }

      if (section === "StadiumWorks" && seg3 !== undefined && seg4 !== undefined) {
        const idx = Number(seg3);
        const kindRaw = getByPointer(
          baseDoc,
          buildPointer(["Clubs", clubUid, "StadiumWorks", idx, "Kind"]),
        );
        const standRaw = getByPointer(
          baseDoc,
          buildPointer(["Clubs", clubUid, "StadiumWorks", idx, "Stand"]),
        );
        const title =
          typeof kindRaw === "number" && typeof standRaw === "number"
            ? getStadiumWorkTitle(kindRaw, standRaw)
            : `Stadium Work #${idx + 1}`;
        const fieldMeta = DIRECTION_FIELD_META[`StadiumWorks.${seg4}`];
        return {
          group: "Buildings & Stadium",
          label: `${title} · ${fieldMeta?.label ?? humanizeKey(seg4)}`,
          tooltip: fieldMeta?.tooltip,
        };
      }

      if (section === "StandAges" && seg3 !== undefined) {
        const idx = Number(seg3);
        const meta = DIRECTION_FIELD_META.StandAges;
        return {
          group: "Buildings & Stadium",
          label: `${getStandLabel(idx)} · ${meta?.label ?? "Stand Age (Years)"}`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "StandClosedUntil" && seg3 !== undefined) {
        const idx = Number(seg3);
        const meta = DIRECTION_FIELD_META.StandClosedUntil;
        return {
          group: "Buildings & Stadium",
          label: `${getStandLabel(idx)} · ${meta?.label ?? "Closed Until (Day Stamp)"}`,
          tooltip: meta?.tooltip,
        };
      }

      if (
        (section === "Staff" ||
          section === "StaffName" ||
          section === "StaffPay" ||
          section === "StaffProfile" ||
          section === "StaffSince") &&
        seg3 !== undefined
      ) {
        const idx = Number(seg3);
        const meta = DIRECTION_FIELD_META[section];
        return {
          group: "Staff & Commercial",
          label: `${getDirectorRoleLabel(idx)} · ${meta?.label ?? humanizeKey(section)}`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "PlatformBoost" && seg3 !== undefined) {
        const meta = DIRECTION_FIELD_META.PlatformBoost;
        return {
          group: "Staff & Commercial",
          label: `${SOCIAL_PLATFORM_LABELS[seg3] ?? humanizeKey(seg3)} · ${meta?.label ?? "Social Platform Boost"}`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "Stores" && seg3 !== undefined) {
        const meta = DIRECTION_FIELD_META.Stores;
        return {
          group: "Staff & Commercial",
          label: `${STORE_LABELS[seg3] ?? humanizeKey(seg3)} · Opened Date`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "FoundationPrograms" && seg3 !== undefined && seg4 !== undefined) {
        const idx = Number(seg3);
        const progKey = asString(
          getByPointer(
            baseDoc,
            buildPointer(["Clubs", clubUid, "FoundationPrograms", idx, "Key"]),
          ),
          "",
        );
        const progName = progKey
          ? (DIRECTION_ENUMS.foundation_programs.items[progKey] ?? humanizeKey(progKey))
          : `Program #${idx + 1}`;
        const fieldMeta = DIRECTION_FIELD_META[`FoundationPrograms.${seg4}`];
        return {
          group: "Staff & Commercial",
          label: `${progName} · ${fieldMeta?.label ?? humanizeKey(seg4)}`,
          tooltip: fieldMeta?.tooltip,
        };
      }

      if (section === "LocalAids" && seg3 !== undefined && seg4 !== undefined) {
        const idx = Number(seg3);
        const fieldMeta = DIRECTION_FIELD_META[`LocalAids.${seg4}`];
        return {
          group: "Staff & Commercial",
          label: `Local Grant #${idx + 1} · ${fieldMeta?.label ?? humanizeKey(seg4)}`,
          tooltip: fieldMeta?.tooltip,
        };
      }

      if (section === "Partners" && seg3 !== undefined && seg4 !== undefined) {
        const typeId = asNumber(
          getByPointer(baseDoc, buildPointer(["Clubs", clubUid, "Partners", seg3, "Type"])),
          0,
        );
        const dealNames = readDealNames(baseDoc, clubUid);
        const partnerLabel = getPartnerLabel(seg3, typeId, dealNames);
        const fieldMeta = DIRECTION_FIELD_META[`Partners.${seg4}`];
        return {
          group: "Partners & Fans",
          label: `${partnerLabel} · ${fieldMeta?.label ?? humanizeKey(seg4)}`,
          tooltip: fieldMeta?.tooltip,
        };
      }

      if (section === "FanGroups" && seg3 !== undefined && seg4 !== undefined) {
        const idx = Number(seg3);
        const groupName = asString(
          getByPointer(baseDoc, buildPointer(["Clubs", clubUid, "FanGroups", idx, "Name"])),
          `Fan Group #${idx + 1}`,
        );
        const fieldMeta = DIRECTION_FIELD_META[`FanGroups.${seg4}`];
        return {
          group: "Partners & Fans",
          label: `${groupName} · ${fieldMeta?.label ?? humanizeKey(seg4)}`,
          tooltip: fieldMeta?.tooltip,
        };
      }

      if (section === "ParentRelation" && seg3 !== undefined) {
        const meta = DIRECTION_FIELD_META.ParentRelation;
        return {
          group: "Partners & Fans",
          label: `Parent Club #${seg3} · Standing`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "AffiliateSat" && seg3 !== undefined) {
        const meta = DIRECTION_FIELD_META.AffiliateSat;
        return {
          group: "Partners & Fans",
          label: `Affiliate Club #${seg3} · Satisfaction`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "DefinitiveLinks" && seg3 !== undefined) {
        const meta = DIRECTION_FIELD_META.DefinitiveLinks;
        const subLabel =
          seg4 === "1" ? "Agreement Perks" : seg4 === "0" ? "Link Kind" : "Agreement Terms";
        return {
          group: "Partners & Fans",
          label: `Affiliate Club #${seg3} · ${subLabel}`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "RequestSeason" && seg3 !== undefined) {
        const meta = DIRECTION_FIELD_META.RequestSeason;
        return {
          group: "Board & Relations",
          label: `Board Request Cooldown · ${humanizeKey(seg3)}`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "GestureSeason" && seg3 !== undefined) {
        const meta = DIRECTION_FIELD_META.GestureSeason;
        return {
          group: "Board & Relations",
          label: `Goodwill Gesture Cooldown · ${humanizeKey(seg3)}`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "CampaignsDone" && seg3 !== undefined) {
        const meta = DIRECTION_FIELD_META.CampaignsDone;
        return {
          group: "Staff & Commercial",
          label: `Completed Campaign · ${humanizeKey(seg3)}`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "ChairAttrs" && seg3 !== undefined) {
        const meta = DIRECTION_FIELD_META.ChairAttrs;
        return {
          group: "Board & Relations",
          label: `Chairman Attribute ${Number(seg3) + 1}`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "BoardAttrs" && seg3 !== undefined) {
        const meta = DIRECTION_FIELD_META.BoardAttrs;
        return {
          group: "Board & Relations",
          label: `Board Attribute ${Number(seg3) + 1}`,
          tooltip: meta?.tooltip,
        };
      }

      const fallbackMeta = DIRECTION_FIELD_META[section];
      const tail = segments[segments.length - 1] ?? section;
      return {
        group: fallbackMeta?.group ?? getModDisplayName(modKind),
        label: `${humanizeKey(section)} · ${humanizeKey(tail)}`,
      };
    }
  }

  // Fallback for Heffem Academy or unmapped pointers
  if (modKind === "Academy2") {
    // /Opt/<key>
    if (segments[0] === "Opt" && segments.length >= 2) {
      const key = segments[1] ?? "";
      const meta = ACADEMY_FIELD_META[`Opt.${key}`];
      if (meta) return meta;
      return { group: "Club & Centre", label: humanizeKey(key) };
    }

    // /Life/<key>
    if (segments[0] === "Life" && segments.length >= 2) {
      const key = segments[1] ?? "";
      const meta = ACADEMY_FIELD_META[`Life.${key}`];
      if (meta) return meta;
      return { group: "Families & FMLife", label: humanizeKey(key) };
    }

    // /LifeRequests/<idx>/<field>
    if (segments[0] === "LifeRequests" && segments.length >= 3) {
      const idx = Number(segments[1]);
      const field = segments[2] ?? "";
      const first = asString(
        getByPointer(baseDoc, buildPointer(["LifeRequests", idx, "First"])),
        "",
      );
      const last = asString(
        getByPointer(baseDoc, buildPointer(["LifeRequests", idx, "Last"])),
        "",
      );
      const childName = `${first} ${last}`.trim() || `Linked Child #${idx + 1}`;
      const fieldMeta = ACADEMY_FIELD_META[`LifeRequests.${field}`];
      return {
        group: "Families & FMLife",
        label: `${childName} · ${fieldMeta?.label ?? humanizeKey(field)}`,
        tooltip: fieldMeta?.tooltip,
      };
    }

    // /Clubs/<uid>/...
    if (segments[0] === "Clubs" && segments.length >= 3) {
      const clubUid = segments[1] ?? "";
      const section = segments[2] ?? "";
      const seg3 = segments[3];
      const seg4 = segments[4];

      if (segments.length === 3) {
        if (section === "Network") {
          return {
            group: "Network",
            label: "Partner Network List",
          };
        }
        const meta = ACADEMY_FIELD_META[section];
        if (meta) return meta;
        return { group: "Club & Centre", label: humanizeKey(section) };
      }

      if (section === "Poles" && seg3 !== undefined) {
        const idx = Number(seg3);
        const pole = POLE_UNIT_META[idx];
        return {
          group: "Club & Centre",
          label: pole?.label ?? `Specialist Unit #${idx + 1}`,
          tooltip: pole?.tooltip,
        };
      }

      if (section === "Network" && seg3 !== undefined && seg4 !== undefined) {
        const idx = Number(seg3);
        const country = asString(
          getByPointer(baseDoc, buildPointer(["Clubs", clubUid, "Network", idx, "Name"])),
          `Country #${idx + 1}`,
        );
        const fieldMeta = ACADEMY_FIELD_META[`Network.${seg4}`];
        return {
          group: "Network",
          label: `${country} · ${fieldMeta?.label ?? humanizeKey(seg4)}`,
          tooltip: fieldMeta?.tooltip,
        };
      }

      if (section === "Kids" && seg3 !== undefined && seg4 !== undefined) {
        const idx = Number(seg3);
        const first = asString(
          getByPointer(baseDoc, buildPointer(["Clubs", clubUid, "Kids", idx, "First"])),
          "",
        );
        const last = asString(
          getByPointer(baseDoc, buildPointer(["Clubs", clubUid, "Kids", idx, "Last"])),
          "",
        );
        const fullName = `${first} ${last}`.trim() || `Academy Kid #${idx + 1}`;
        const seg5 = segments[5];

        if ((seg4 === "Hid" || seg4 === "Hid0") && seg5 !== undefined) {
          const hIdx = Number(seg5);
          const traitItem = ACADEMY_ENUMS.hidden_character.items[hIdx];
          const traitLabel = traitItem?.label ?? `Hidden Trait #${hIdx + 1}`;
          const prefix = seg4 === "Hid0" ? "Initial " : "";
          return {
            group: "Kids",
            label: `${fullName} → ${prefix}${traitLabel}`,
            tooltip:
              hIdx === 7
                ? ACADEMY_FIELD_META["Kids.Controversy"]?.tooltip
                : ACADEMY_FIELD_META["Kids.Hid"]?.tooltip,
          };
        }

        const fieldMeta = ACADEMY_FIELD_META[`Kids.${seg4}`];
        return {
          group: "Kids",
          label: `${fullName} → ${fieldMeta?.label ?? humanizeKey(seg4)}`,
          tooltip: fieldMeta?.tooltip,
        };
      }

      if (
        (section === "Lines" || section === "Scale" || section === "Needs" || section === "Done") &&
        seg3 !== undefined
      ) {
        const meta = ACADEMY_FIELD_META[section];
        const prefix = section === "Lines" ? "Position Line" : meta?.label ?? humanizeKey(section);
        return {
          group: "Club & Centre",
          label: `${prefix} ${Number(seg3) + 1}`,
          tooltip: meta?.tooltip,
        };
      }

      if (section === "Flags" && seg3 !== undefined) {
        const meta = ACADEMY_FIELD_META.Flags;
        return {
          group: "Club & Centre",
          label: `Flag · ${humanizeKey(seg3)}`,
          tooltip: meta?.tooltip,
        };
      }
    }
  }

  const last = segments[segments.length - 1] ?? "";
  return {
    group: getModDisplayName(modKind),
    label: humanizeKey(last),
  };
}

export const POLE_UNIT_META: readonly { id: number; label: string; tooltip: string }[] = [
  {
    id: 0,
    label: "Psychologist",
    tooltip:
      "Mental support for kids under pressure. L1: fewer motivation dips and discipline issues. L2: targets succeed more often. L3: morale recovers faster after setbacks. L4 (Elite): players arrive steadier under pressure.",
  },
  {
    id: 1,
    label: "Schooling",
    tooltip:
      "Proper schooling so parents sleep easy. L1: fewer worried parents. L2–L3: families accept the club more often. L4 (Elite): players arrive more professional.",
  },
  {
    id: 2,
    label: "Medical & Growth",
    tooltip:
      "Monitoring growth to avoid injuries. L1: fewer growth injuries. L2: shorter lay-offs. L3: growth injuries become rare. L4 (Elite): players arrive less prone to injury.",
  },
  {
    id: 3,
    label: "Boarding & Welcome",
    tooltip:
      "A home for kids from far away. L1: less homesickness. L2: kids from abroad accept more often. L3: hardly any homesick departures. L4 (Elite): players settle better in a new country.",
  },
  {
    id: 4,
    label: "Video & Data",
    tooltip:
      "Film, measure, compare so the staff judges better. L1: more accurate staff assessments. L2: observations teach more. L3: very reliable staff assessments. L4 (Elite): players arrive more consistent.",
  },
];

export const POLE_LEVEL_LABELS: readonly string[] = [
  "None",
  "Basic",
  "Standard",
  "Advanced",
  "Elite",
];

export const NETWORK_KIND_LABELS: Record<number, string> = {
  0: ACADEMY_ENUMS.network_kind.items["0"] ?? "Closed / Inactive",
  1: ACADEMY_ENUMS.network_kind.items["1"] ?? "Scouting Mission",
  2: ACADEMY_ENUMS.network_kind.items["2"] ?? "Partner Academy",
};

export const LIFE_RANDOM_CHILDREN_OPTIONS = [
  { value: "auto", label: "Auto (defer to FMLife)" },
  { value: "on", label: "Always On" },
  { value: "off", label: "Off" },
] as const;

export function formatLifeStatus(status: string): string {
  switch (status.trim().toLowerCase()) {
    case "academy":
      return "In Academy";
    case "promoted":
      return "Promoted";
    case "pending":
      return "Pending";
    case "left":
      return "Left";
    case "refused":
      return "Refused";
    default:
      return humanizeKey(status) || "Unknown";
  }
}

export const ACADEMY_FIELD_META: Record<string, FieldMeta> = {
  // Club & Centre
  AcademyName: {
    label: "Academy Name",
    group: "Club & Centre",
    tooltip:
      "Custom name for your youth academy (up to 40 characters; leave blank to use the default club academy name).",
  },
  Prestige: {
    label: "Academy Prestige",
    group: "Club & Centre",
    tooltip:
      "Reputation score (0.00–1.00). Reaching Prestigious unlocks Level 4 (Elite) specialist units and boosts generated potential.",
  },
  Lift: {
    label: "Intake Quality Lift",
    group: "Club & Centre",
    tooltip: "Bonus quality modifier applied to incoming youth generations.",
  },
  NfjEff: {
    label: "Effective Country Youth Rating",
    group: "Club & Centre",
    tooltip:
      "Effective FM27 country Youth Rating (NFJ, 0–200 scale) after academy modifiers, influencing generated intake talent.",
  },
  NfjRaw: {
    label: "Base Country Youth Rating",
    group: "Club & Centre",
    tooltip:
      "Underlying FM27 country Youth Rating (NFJ, 0–200 scale) before academy adjustments.",
  },
  ProgMax: {
    label: "Max Active Programs",
    group: "Club & Centre",
    tooltip:
      "Maximum number of individual development programs your academy can run concurrently.",
  },
  Works: {
    label: "Active Upgrade Days",
    group: "Club & Centre",
    tooltip:
      "Total construction days for the specialist unit upgrade currently in progress (0 = idle).",
  },
  WorksDone: {
    label: "Upgrade Days Completed",
    group: "Club & Centre",
    tooltip: "Days already completed on the current specialist unit upgrade.",
  },
  Used: {
    label: "Monthly Scouting Slots Used",
    group: "Club & Centre",
    tooltip: "Number of monthly scouting actions already consumed this cycle.",
  },
  Watched: {
    label: "Monthly Prospects Watched",
    group: "Club & Centre",
    tooltip: "Number of prospects already observed this month.",
  },
  "Opt.Talent": {
    label: "Talent Level Modifier",
    group: "Club & Centre",
    tooltip: "Global mod difficulty/scaling setting controlling generated youth talent level.",
  },
  "Opt.Recruit": {
    label: "Recruitment Difficulty",
    group: "Club & Centre",
    tooltip:
      "Global mod setting controlling how hard it is to convince families and foreign prospects to sign.",
  },
  "Opt.Country": {
    label: "Country Rating Effect",
    group: "Club & Centre",
    tooltip:
      "Global mod setting controlling how strongly your academy lifts the host country's youth rating over time.",
  },
  "Opt.Notify": {
    label: "In-Game Notifications",
    group: "Club & Centre",
    tooltip: "Shows Heffem Academy inbox updates and decision prompts inside FM27.",
  },
  "Opt.Pin": {
    label: "Pin Checkpoints Automatically",
    group: "Club & Centre",
    tooltip: "Automatically pins key save checkpoints in Heffem's history folder.",
  },
  Style: {
    label: "Youth Playing Style",
    group: "Club & Centre",
    tooltip: "Club academy tactical style index applied when shaping youth prospects.",
  },
  NfjGiven: {
    label: "Country Rating Bonus Applied",
    group: "Club & Centre",
    tooltip:
      "Cumulative FM27 country Youth Rating (NFJ) lift already granted by your academy.",
  },
  SetupTop: {
    label: "Initial Top Setup Threshold",
    group: "Club & Centre",
    tooltip: "Internal initial setup benchmark recorded when the academy was initialized.",
  },
  IntakeDay: {
    label: "Next Intake Day Stamp",
    group: "Club & Centre",
    tooltip: "In-game YYYYDDD day stamp scheduled for the next youth intake.",
  },
  PrestigeSet: {
    label: "Initial Prestige Configured",
    group: "Club & Centre",
    tooltip: "Marks whether initial starting prestige has already been calculated.",
  },
  UnpaidFixed: {
    label: "Unpaid Balance Fixed",
    group: "Club & Centre",
    tooltip:
      "Internal migration flag tracking whether legacy unpaid academy closures were resolved.",
  },
  Lines: {
    label: "Position Line Weight",
    group: "Club & Centre",
    tooltip: "Positional distribution weight across youth intake lines.",
  },
  Scale: {
    label: "Intake Scale Weight",
    group: "Club & Centre",
    tooltip: "Internal generation scaling curve value.",
  },
  Needs: {
    label: "Positional Need",
    group: "Club & Centre",
    tooltip: "Target count for this positional slot in upcoming intakes.",
  },
  Done: {
    label: "Completed Intake Slot",
    group: "Club & Centre",
    tooltip: "Filled count for this positional slot.",
  },
  Flags: {
    label: "Internal Club Flag",
    group: "Club & Centre",
    tooltip: "Internal numeric tracking flag stored by Heffem Academy.",
  },

  // Network
  "Network.Name": {
    label: "Country",
    group: "Network",
    tooltip: "Country name covered by this scouting mission or partner academy.",
  },
  "Network.Kind": {
    label: "Type",
    group: "Network",
    tooltip:
      "Scouting Mission runs for one season (1 kid/quarter); Partner Academy is permanent (2 best kids/quarter and easier foreign signings).",
  },
  "Network.Until": {
    label: "Active Until",
    group: "Network",
    tooltip:
      "Expiry year for a seasonal scouting mission (partner academies stay open until closed).",
  },
  "Network.Started": {
    label: "Started",
    group: "Network",
    tooltip: "In-game date when this scouting mission or partner academy began.",
  },
  "Network.Nation": {
    label: "Nation UID",
    group: "Network",
    tooltip: "FM27 database numeric Nation UID used to generate players from this country.",
  },
  "Network.Code": {
    label: "Country Code",
    group: "Network",
    tooltip: "Three-letter nation code (e.g. eng, fra, esp) used for flag display.",
  },
  "Network.Opened": {
    label: "Opened Year",
    group: "Network",
    tooltip:
      "Season year when a partner academy was first opened (increases kid quality over time).",
  },
  "Network.Paid": {
    label: "Running Costs Paid",
    group: "Network",
    tooltip: "Total annual running costs paid for this partner academy.",
  },

  // Kids
  "Kids.First": {
    label: "First Name",
    group: "Kids",
    tooltip: "Player's given name.",
  },
  "Kids.Last": {
    label: "Last Name",
    group: "Kids",
    tooltip: "Player's family name.",
  },
  "Kids.Born": {
    label: "Birth Year",
    group: "Kids",
    tooltip: "Calendar year the player was born (determines youth intake cohort and age).",
  },
  "Kids.BirthDay": {
    label: "Birth Day of Year",
    group: "Kids",
    tooltip: "Day of the year (1–366) for the player's birthday.",
  },
  "Kids.Nat": {
    label: "Primary Nationality",
    group: "Kids",
    tooltip: "Display name of the player's primary nation.",
  },
  "Kids.Code": {
    label: "Primary Country Code",
    group: "Kids",
    tooltip: "Three-letter code for the player's primary nation.",
  },
  "Kids.Nat2": {
    label: "Second Nationality",
    group: "Kids",
    tooltip: "Optional second nationality display name.",
  },
  "Kids.Code2": {
    label: "Second Country Code",
    group: "Kids",
    tooltip: "Optional three-letter code for the player's second nation.",
  },
  "Kids.NationUid": {
    label: "Primary Nation UID",
    group: "Kids",
    tooltip: "FM27 database Nation UID for the primary nationality.",
  },
  "Kids.NationUid2": {
    label: "Second Nation UID",
    group: "Kids",
    tooltip: "FM27 database Nation UID for the second nationality (0 if none).",
  },
  "Kids.Pos": {
    label: "Position",
    group: "Kids",
    tooltip: "Primary tactical position on the pitch.",
  },
  "Kids.Role": {
    label: "Tactical Role",
    group: "Kids",
    tooltip: "Preferred player role matching the kid's profile.",
  },
  "Kids.Foot": {
    label: "Preferred Foot",
    group: "Kids",
    tooltip: "Dominant foot (Right-footed, Left-footed, or Two-footed).",
  },
  "Kids.Height": {
    label: "Height (cm)",
    group: "Kids",
    tooltip: "Player height in centimetres.",
  },
  "Kids.Pers": {
    label: "Personality",
    group: "Kids",
    tooltip: "Overall personality archetype guiding media and training behavior.",
  },
  "Kids.State": {
    label: "Academy Status",
    group: "Kids",
    tooltip: "Current status: Scouted, Academy, Left, Promoted, or Refused.",
  },
  "Kids.Program": {
    label: "Development Program",
    group: "Kids",
    tooltip: "Active individual training focus assigned to this kid.",
  },
  "Kids.Talent": {
    label: "Talent Rating",
    group: "Kids",
    tooltip:
      "Potential scale from 0.000 to 1.000 (0.999 is used for manager's children; 1.000 is wonderkid ceiling).",
  },
  "Kids.Know": {
    label: "Scouting Knowledge",
    group: "Kids",
    tooltip: "How thoroughly your staff has assessed this kid (0%–100%).",
  },
  "Kids.Bloom": {
    label: "Development Curve (Bloom)",
    group: "Kids",
    tooltip: "Growth pacing modifier affecting how early or late the player peaks.",
  },
  "Kids.Morale": {
    label: "Morale",
    group: "Kids",
    tooltip: "Current happiness and motivation level (0–100).",
  },
  "Kids.Det": {
    label: "Determination",
    group: "Kids",
    tooltip: "Mental drive to improve and bounce back from setbacks (1–20).",
  },
  "Kids.Lead": {
    label: "Leadership",
    group: "Kids",
    tooltip: "Natural influence over teammates (1–20).",
  },
  "Kids.Interest": {
    label: "Rival Club Interest",
    group: "Kids",
    tooltip: "Number of rival clubs monitoring this prospect.",
  },
  "Kids.Strikes": {
    label: "Disciplinary Strikes",
    group: "Kids",
    tooltip: "Count of behavioral warnings or strikes accumulated.",
  },
  "Kids.Rare": {
    label: "Wonderkid",
    group: "Kids",
    tooltip: "Marks this player as a standout generational wonderkid.",
  },
  "Kids.Captain": {
    label: "Youth Captain",
    group: "Kids",
    tooltip: "Designates this player as captain of their academy age group.",
  },
  "Kids.Mentor": {
    label: "Mentored by Legend",
    group: "Kids",
    tooltip: "Marks whether a club legend is actively mentoring this player.",
  },
  "Kids.Hid": {
    label: "Hidden Character",
    group: "Kids",
    tooltip: "Hidden mental attribute (1–20). All traits except Controversy are positive.",
  },
  "Kids.Controversy": {
    label: "Controversy",
    group: "Kids",
    tooltip:
      "Inverse hidden trait (1–20): LOWER is better (keep 1–4). High controversy causes discipline and media issues.",
  },
  "Kids.Make": {
    label: "Archetype Role",
    group: "Kids",
    tooltip: "Underlying tactical archetype used to generate attribute weights.",
  },
  "Kids.Src": {
    label: "Discovery Source",
    group: "Kids",
    tooltip: "How this kid was discovered (trial day, partner academy, FMLife child, etc.).",
  },
  "Kids.Family": {
    label: "Family Background",
    group: "Kids",
    tooltip:
      "How supportive or demanding the player's family is during negotiations and setbacks.",
  },
  "Kids.Ethnic": {
    label: "Appearance Pool",
    group: "Kids",
    tooltip: "Ethnic appearance pool used when generating the player's face in FM27.",
  },
  "Kids.Lift": {
    label: "Personal Development Lift",
    group: "Kids",
    tooltip: "Individual potential lift accumulated through academy events.",
  },
  "Kids.Pull": {
    label: "Club Pull",
    group: "Kids",
    tooltip: "How strongly the kid is drawn toward joining or staying at your club.",
  },
  "Kids.Agent": {
    label: "Agent Pressure",
    group: "Kids",
    tooltip: "Agent involvement level affecting contract and signing demands.",
  },
  "Kids.SkinTone": {
    label: "Skin Tone",
    group: "Kids",
    tooltip: "Numeric skin tone index passed to FM27 player generation.",
  },
  "Kids.Out": {
    label: "Out / Injury Days",
    group: "Kids",
    tooltip: "Remaining days sidelined by a growth injury or absence.",
  },
  "Kids.TrialPos": {
    label: "Trial Position",
    group: "Kids",
    tooltip: "Secondary or trial position tested during recruitment.",
  },
  "Kids.CoachId": {
    label: "Linked Manager ID",
    group: "Kids",
    tooltip: "Manager ID associated with a coach's child.",
  },
  "Kids.PlayerId": {
    label: "FM27 Player ID",
    group: "Kids",
    tooltip:
      "FM27 database ID assigned once graduated. Non-zero means the player is already committed in FM27.",
  },
  "Kids.Abroad": {
    label: "From Abroad",
    group: "Kids",
    tooltip: "Flags whether the kid relocated from a foreign country.",
  },
  "Kids.Resident": {
    label: "Academy Resident",
    group: "Kids",
    tooltip: "Flags whether the kid lives in the club's boarding facility.",
  },
  "Kids.LifeId": {
    label: "FMLife Person ID",
    group: "Kids",
    tooltip:
      "Unique sync ID linking this kid to FM27PersonalLife. Changing it breaks FMLife sync.",
  },
  "Kids.Relation": {
    label: "Family Relation",
    group: "Kids",
    tooltip: "Relationship tag to the manager (e.g. child).",
  },
  "Kids.Sibling": {
    label: "Sibling Link",
    group: "Kids",
    tooltip: "Reference linking siblings within the academy.",
  },
  "Kids.Legacy": {
    label: "Club Legacy",
    group: "Kids",
    tooltip: "Legacy tag for children of former club players.",
  },
  "Kids.Kin": {
    label: "Kinship Note",
    group: "Kids",
    tooltip: "Additional family connection metadata.",
  },
  "Kids.Memo": {
    label: "Scout Memo",
    group: "Kids",
    tooltip: "Internal note or event marker recorded on this kid.",
  },
  "Kids.Weak": {
    label: "Attribute Weaknesses",
    group: "Kids",
    tooltip: "Specific FM27 attributes flagged as weak points to work on.",
  },

  // Families & FMLife
  "Life.RandomCoachChildren": {
    label: "Academy Random Manager Children",
    group: "Families & FMLife",
    tooltip:
      "Controls whether Heffem Academy generates random manager children on its own or defers to FMLife.",
  },
  "Life.AcceptRequests": {
    label: "Accept Children From FMLife",
    group: "Families & FMLife",
    tooltip: "Allows FM27PersonalLife to send your manager's children into the academy.",
  },
  "LifeRequests.LifeId": {
    label: "FMLife Link ID",
    group: "Families & FMLife",
    tooltip:
      "Unique sync identifier in FMLife. Changing this breaks synchronization with the matching kid.",
  },
  "LifeRequests.KidId": {
    label: "Academy Kid ID",
    group: "Families & FMLife",
    tooltip: "Numeric ID matching the corresponding entry in your academy Kids list.",
  },
  "LifeRequests.ClubUid": {
    label: "Club ID",
    group: "Families & FMLife",
    tooltip: "FM27 Club UID that received this FMLife intake request.",
  },
  "LifeRequests.Status": {
    label: "Link Status",
    group: "Families & FMLife",
    tooltip: "Current synchronization status between FMLife and the academy.",
  },
  "LifeRequests.First": {
    label: "First Name",
    group: "Families & FMLife",
    tooltip: "Linked child's first name in the FMLife request record.",
  },
  "LifeRequests.Last": {
    label: "Last Name",
    group: "Families & FMLife",
    tooltip: "Linked child's last name in the FMLife request record.",
  },
};

export function formatDiffValue(
  modKind: ModKind,
  pointer: string,
  value: unknown,
): string {
  if (value === undefined || value === null) {
    return formatValueCompact(value);
  }
  if (modKind === "Academy2") {
    let segments: string[];
    try {
      segments = parsePointer(pointer);
    } catch {
      return formatValueCompact(value);
    }
    if (segments[0] === "Clubs" && segments.length >= 4 && typeof value === "number") {
      const section = segments[2];
      const seg4 = segments[4];
      if (section === "Poles") {
        return `Level ${value}`;
      }
      if (section === "Network" && seg4 === "Kind") {
        return NETWORK_KIND_LABELS[value] ?? `Type #${value}`;
      }
      if (section === "Kids" && seg4 !== undefined) {
        if (seg4 === "State") {
          return ACADEMY_ENUMS.kid_state.items[String(value)] ?? String(value);
        }
        if (seg4 === "Pos") {
          return ACADEMY_ENUMS.positions.items[String(value)] ?? String(value);
        }
        if (seg4 === "Role" || seg4 === "Make") {
          return getRoleLabel(value);
        }
        if (seg4 === "Foot") {
          return ACADEMY_ENUMS.foot.items[String(value)] ?? String(value);
        }
        if (seg4 === "Pers") {
          return ACADEMY_ENUMS.personality.items[String(value)] ?? String(value);
        }
      }
    }
    if (segments[0] === "Life" && segments[1] === "RandomCoachChildren" && typeof value === "string") {
      const match = LIFE_RANDOM_CHILDREN_OPTIONS.find((opt) => opt.value === value);
      if (match) return match.label;
    }
  }
  return formatValueCompact(value);
}
