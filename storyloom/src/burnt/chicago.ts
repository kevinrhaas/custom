import type { Item, Scene, Story } from "../model";
import type { MapId } from "./types";

// Snapshot of https://chicago.polecat.live/4d/data/scenes/<map>.json.
// Go to uses short || label. The player and goTo use local_e, local_n
// in meters from Wolf Point. Heights are separate on aerial viewpoints.
type Viewpoint = [label: string, east: number, north: number];
const views: Record<MapId, Record<string, Viewpoint>> = {
  "1812": {
    first_fort_dearborn: ["Fort Dearborn", 1112.0, 180.0],
    first_fort_gate: ["The fort's main gate", 1148.5, 190.0],
    first_fort_from_above: ["Fort Dearborn from above", 1152.0, 60.0],
    kinzie_house_across_river: ["The Kinzie house", 1140.0, 250.0],
    kinzie_yard: ["Kinzie's yard and stable", 1214.0, 367.0],
    eighteenth_street_shore: ["Shore by the cottonwoods", 1530.0, -3185.0],
    lees_place_reach: ["South Branch at Lee's", -1641.8, -4244.3],
    lees_place_cabin: ["Lee's Place farm", -1647.2, -4317.0],
    lees_place_bank: ["Lee's cabin and canoes", -1612.0, -4232.0],
    lees_place_haystacks: ["Lee's Place haystacks", -1612.0, -4318.0],
    potawatomi_camp: ["The Potawatomi camp", 798.0, -22.0],
    burns_house_from_river: ["The Burns house", 797.0, 96.0],
    first_fort_parade: ["The parade ground", 1146.0, 225.0],
    first_fort_officers_quarters: ["Officers' barracks", 1157.0, 216.0],
    first_fort_inside_gate: ["Inside the main gate", 1146.0, 213.6],
    first_fort_north_side: ["The fort's magazine", 1148.0, 223.0],
    first_fort_esplanade: ["West of the fort", 1108.0, 222.0],
    first_fort_factory_front: ["The trading house", 1092.0, 214.0],
    first_fort_wharf: ["The fort's wharf", 1090.0, 232.0],
    first_fort_sally_port: ["By the sally port", 1171.0, 235.5],
    first_fort_covered_way: ["Covered way to the river", 1166.5, 227.0],
    first_fort_south_east: ["Shops south of the fort", 1195.0, 170.0],
    first_fort_gardens: ["The commander's garden", 1148.7, 146.5],
    river_mouth_1812: ["The river's mouth", 1150.0, -490.0],
    battle_bank_eighteenth_street: ["The high sand bank", 1548.0, -3262.0],
    heald_small_elevation: ["Heald's small rise", 1160.0, -3472.0],
    kinzie_house_front: ["Kinzie's front door", 1152.0, 314.0],
    ouilmette_house_front: ["Ouilmette's house", 1119.0, 334.0],
    lalime_house_front: ["La Lime's house", 1103.0, 333.0],
    west_of_kinzie_house: ["West along the bank", 975.0, 345.0],
  },
  "1835": {
    sauganash: ["Sauganash Hotel", 107.0, -103.0],
    sauganash_wing: ["The log wing, from the north-west", 88.0, -110.0],
    lake_market: ["Lake and Market, the corner itself", 89.2, -110.4],
    first_post_office: ["Hogan's store, where the mail came", 113.0, -108.0],
    forks: ["The forks at Wolf Point", -100.0, -28.0],
    north_branch_bridge_deck: ["North Branch bridge", -81.59, 262.02],
    lake_at_canal: ["Lake and Canal, east down the axis", -159.7, -108.4],
    green_tree: ["Green Tree Tavern", -49.91, -121.52],
    western_hotel_yard: ["Western Hotel yard and horse", -124.0, -292.0],
    south_water: ["South Water Street", 329.8, 7.0],
    newberry_dole_wharf: ["Newberry & Dole wharf", 204.5, 9.8],
    from_above: ["From above — the whole town", 60.0, -330.0],
    kinzie_block: ["The Kinzie Block, from Michigan Street", 994.86, 390.5],
    fort_dearborn: ["Fort Dearborn", 1100, 175],
    lake_shore_south: [
      "The lake shore, three-quarters of a mile south of the fort",
      1340,
      -1000,
    ],
    sixteenth_prairie: [
      "Sixteenth at Prairie — conjectural ground",
      1396.51,
      -2949.59,
    ],
    battle_reach_1812: [
      "The 1812 battle zone, looking north from near Eighteenth",
      1460,
      -3050,
    ],
    eighteenth_prairie: [
      "Eighteenth at Prairie — conjectural ground",
      1401.86,
      -3206.93,
    ],
    cermak_prairie: [
      "Cermak at Prairie — the model's south wall",
      1407.06,
      -3764.87,
    ],
  },
  "1871": {
    downtown: ["Commercial centre", 900, -532.4],
    river_crossing: ["River crossings", 120, -30],
    north_residential: ["North Side", 630, 987],
    west_working: ["West Side", -2435, -558],
    south_residential: ["South Side", 883, -3750],
    whole_city: ["City from above", 3000, -1400],
    river_from_above: ["River from above", -400, 200],
    sunday_lake_street: ["Lake Street", 585, -110],
    sunday_sherman_house: ["The Sherman House", 592, -276],
    sunday_court_house: ["The Court House square", 587.5, -306],
    sunday_chamber: ["Chamber of Commerce", 450, -382],
    sunday_crosbys: ["At Crosby's Opera House", 775.5, -402.8],
    sunday_state_street: ["State and Madison", 828, -512],
    sunday_water_tower: ["The Water Tower", 1135, 1070],
    sunday_van_buren_bridge: ["Van Buren Street bridge", 115, -1086],
    sunday_dekoven: ["The O'Leary cottage", -318, -1966],
    fire_oleary_barn: ["O'Leary barn", -311.0, -1962.0],
    fire_st_pauls: ["St. Paul's church", -266.0, -1560.0],
    fire_parmelee_stables: ["Parmelee stable", 212.8, -950.4],
    fire_court_house: ["Court House", 580.0, -408.0],
    fire_sherman_house: ["Sherman House", 560.0, -284.0],
    fire_crosbys: ["Crosby's Opera House", 770.0, -400.0],
    fire_state_kinzie: ["State and Kinzie", 816.0, 226.0],
    fire_water_works: ["Water Works", 1090.0, 1100.0],
    fire_tribune: ["Tribune building", 700.5, -523.5],
    fire_field_leiter: ["Field, Leiter & Co.", 832.0, -402.0],
    fire_ogden_house: ["Ogden house", 616.0, 1400.0],
    fire_old_cemetery: ["Old cemetery", 552.0, 2870.0],
    case_sullivan_seat: ["Sullivan's seat", -308, -1972.5],
    case_oleary_yard: ["The O'Leary yard", -319, -1937],
    case_oleary_front: ["137 DeKoven Street", -319.2, -1959.5],
    case_court_tower: ["The Court House cupola", 592, -330],
    case_barn_alley: ["Alley behind the barn", -312, -1921.6],
    case_fire_academy: ["The Fire Academy's site", -345, -1965.3],
    fire_the_sands: ["The sands", 1438.0, 838.0],
    fire_harrison_wabash: ["Harrison Street", 885.0, -1384.5],
    start_court_house: ["The Court House", 586, -399],
    start_state_street: ["State Street", 836, -470],
    start_palmer_house: ["The Palmer House", 848, -905],
    start_sherman_house: ["The Sherman House", 590, -262],
    start_tremont_house: ["The Tremont House", 699, -106],
    start_crosbys: ["Crosby’s Opera House", 735, -399],
    start_chamber: ["Chamber of Commerce", 455, -398],
    start_grand_pacific: ["The Grand Pacific", 590, -962],
    start_clark_bridge: ["Clark Street bridge", 576.8, -0.6],
    start_river_mouth: ["The river mouth", 1600, 60],
    start_ball_grounds: ["The ball grounds", 1195, -372],
    start_great_central: ["Great Central Depot", 1215, -200],
  },
  "1893_downtown": {
    congress_alley_elevated_approach: ["Congress terminal", 874.88, -1235.04],
    state_south_water: ["State and South Water", 830, 18],
    lake_park: ["Lake Park", 1200, -700],
    prairie_1800: ["1800 Prairie", 1402.08, -3229],
    prairie_2100: ["2100 Prairie", 1406.03, -3629],
    central_station_approach: ["Central Station", 1224, -1974],
    wabash_eldridge: ["St Mary’s", 985.7, -1772],
    state_cable: ["Cable cars", 832, -747],
    prairie_alley: ["Prairie alley", 1473.55, -3594],
    indiana_hospital: ["St Luke’s Hospital", 1266.4, -2581.7],
    south_water_michigan: ["Loyal Hotel", 1112, 14],
    venetian_washington: ["Venetian Building", 870, -375],
    haven_school: ["Haven School", 1004.25, -2751.7],
    carleton_flats: ["Carleton Flats", 1230, -3203],
  },
  "1893": {
    wild_west_show: ["Wild West", 4055, -11762],
    grand_basin_west_bank: ["Grand Basin", 4800.0, -11901.89],
    stony_island_entrance: ["Stony Island entrance", 4190.1, -11098.19],
    midway_at_woodlawn: ["Midway at Woodlawn", 3363.46, -11109.76],
    wooded_island: ["Wooded Island", 4522.0, -11409.04],
    south_side_elevated_fair_approach: ["Elevated station", 4372.64, -11990.8],
    ferris_wheel_from_above: ["Full Ferris Wheel", 3198, -11209],
    jaunt_ferris_wheel_site: ["Ferris Wheel site", 3230.5, -11104.39],
    jaunt_peristyle_water_gate_bank: ["Water Gate site", 5236.98, -11883.27],
    great_landing_pier_approach: ["Great Landing Pier", 5303.871, -11876.659],
    jaunt_north_inlet_bank: ["North Inlet", 4938.03, -10930.6],
    jaunt_north_pond_fine_arts_view: [
      "North Pond and Fine Arts",
      4544.81,
      -10899.62,
    ],
    jaunt_57th_street_storefronts: ["57th Street shops", 4182.0, -10602.0],
    hotel_grand_59th: ["59th Street hotels", 3816, -11025],
    hotel_ingram_60th: ["60th Street hotels", 3829, -11181],
    woodlawn_oglesby: ["Oglesby Avenue", 3654, -12017],
    woodlawn_alley: ["Woodlawn alley", 3587.2, -12054],
    new_york_terrace: ["New York State", 4530.75, -10598.42],
    france_portico: ["French Pavilion", 4725.32, -10597.55],
    woodlawn_62nd: ["Woodlawn Avenue", 3388, -11672],
    virginia_piazza: ["Virginia Building", 4576.5, -10483],
    brazil_facade: ["Brazil Pavilion", 4540.48, -10921.18],
    gibbs_corner: ["Gibbs shops", 4172, -10606],
  },
  "1904": {
    glessner_house: ["Glessner House", 1410.12, -3218.01],
    glessner_tour_corner: ["Glessner corner", 1404.5, -3202],
    glessner_tour_north_wall: ["Glessner north wall", 1380.5, -3208.3],
    glessner_tour_arch: ["Glessner great arch", 1366, -3207.7],
    glessner_tour_stable: ["Glessner stable", 1333, -3209.5],
    glessner_tour_gate: ["Courtyard gates", 1335.4, -3226.5],
    glessner_tour_door: ["Glessner front door", 1393.4, -3227.3],
    glessner_tour_porte: ["Carriage passage", 1393.4, -3237.4],
    glessner_tour_court_north: ["Courtyard, north range", 1360.67, -3238.96],
    glessner_tour_hall_bow: ["Courtyard, hall bay", 1366.66, -3237.59],
    glessner_tour_family: ["Glessner courtyard", 1353.15, -3237.25],
    glessner_household_service_stair: [
      "Courtyard, service stair",
      1355.4,
      -3236.0,
    ],
    haunted_battle_ground: ["1812 battle ground", 1404.0, -3207.0],
    prairie_from_above: ["From above", 1380.0, -3430.0],
    pullman_house: ["Pullman House", 1406.0, -3154.0],
    kimball_house: ["Kimball House", 1398.0, -3242.0],
    field_house: ["Field House", 1407.0, -3328.0],
    first_presbyterian: ["First Presbyterian", 1262.0, -3635.0],
  },
  "1933": {
    start_north_entrance: ["North Entrance", 1977, -2195],
    start_avenue_of_flags: ["Avenue of Flags", 1985, -2265],
    mainland_lagoon_bank: ["Lagoon bank", 2054.85, -2366.1],
    field_museum_grounds_dry: ["Field Museum grounds", 1648.81, -2178.17],
    northerly_island_dry: ["Northerly Island", 2357.59, -3066.28],
    burnham_park_south_dry: ["South fairgrounds", 2841.55, -6266.29],
    oakwood_lakeside_approach_dry: ["Oakwood", 3152.17, -6857.98],
    jaunt_adler_approach: ["Adler approach", 2510.32, -2289.97],
    jaunt_sky_ride_west: ["Sky Ride west", 1891.28, -2932.14],
    jaunt_hall_of_science_court: ["Hall of Science", 2047.66, -3003.34],
    jaunt_house_of_tomorrow_view: ["House of Tomorrow", 2339.68, -4877.71],
    jaunt_travel_and_transport_view: [
      "Travel and Transport",
      2595.23,
      -5753.34,
    ],
  },
};

function project<T>(pick: (view: Viewpoint) => T) {
  return Object.fromEntries(
    Object.entries(views).map(([year, anchors]) => [
      year,
      Object.fromEntries(
        Object.entries(anchors).map(([id, view]) => [id, pick(view)]),
      ),
    ]),
  ) as Record<MapId, Record<string, T>>;
}

export const stops = project(([label]) => label);
export const positions = project<[number, number]>(([, e, n]) => [e, n]);

function mapId(value?: string): value is MapId {
  return !!value && Object.hasOwn(stops, value);
}

export function walkURL(year: MapId, anchor: string): string {
  const url = new URL("https://chicago.polecat.live/4d/walk/");
  if (mapId(year)) {
    url.searchParams.set("year", year);
    if (Object.hasOwn(stops[year], anchor))
      url.searchParams.set("anchor", anchor);
  }
  return url.href;
}

// Match Chicago 4D renderers/web/js/teacher-route.js v1. The importer
// rejects the entire file if any field exceeds its limit in code points.
interface Stop {
  kind: "spot";
  id: string;
  note: string;
  question: string;
}
interface CityRoute {
  format: "4d-chicago-route";
  version: 1;
  year: MapId;
  title: string;
  jaunt: null;
  stops: Stop[];
}

function clip(value: string, limit: number) {
  const text = value.replace(/[\s\u0000-\u001f\u007f-\u009f]+/gu, " ").trim();
  const points = Array.from(text);
  return points.length <= limit
    ? text
    : points
        .slice(0, limit - 1)
        .join("")
        .trimEnd() + "…";
}

function destination(items: Map<string, Item>, c: Scene) {
  for (const id of c.refs) {
    const place = items.get(id);
    if (place?.kind !== "Locations") continue;
    const year = place.gameMap,
      anchor = place.gameAnchor;
    if (mapId(year) && anchor && Object.hasOwn(stops[year], anchor))
      return { year, anchor };
  }
}

// Chicago 4D route links use the compact, base64url-encoded v1 format.
// Share only known anchor IDs and sequence numbers. Keep all manuscript
// text, edits, character names and decisions out of browser history.
export function trekURL(s: Story, path: Scene[]): string | null {
  if (!path.length) return null;
  const items = new Map(s.items.map((item) => [item.id, item]));
  const here = destination(items, path[path.length - 1]);
  if (!here) return null;
  const rows: string[][] = [];
  for (const c of path) {
    const step = destination(items, c);
    if (step?.year !== here.year) continue;
    rows.push(["v", step.anchor, String(rows.length + 1)]);
    if (rows.length > 20) return null;
  }
  const text = JSON.stringify({
    v: 1,
    y: here.year,
    t: "Burnt Records",
    s: rows,
  });
  const param = btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const url = new URL(walkURL(here.year, ""));
  url.searchParams.set("route", param);
  return url.href.length <= 6000 ? url.href : null;
}

// Each file visits one map. Keep repeat visits (they have different tasks)
// and the original play indices so the files can be followed side by side.
export function cityRoutes(s: Story, path: Scene[]) {
  const items = new Map(s.items.map((item) => [item.id, item]));
  const arcs = new Map(s.arcs.map((arc) => [arc.id, arc.name]));
  const groups = new Map<MapId, Stop[]>();
  path.forEach((c, index) => {
    const stop = destination(items, c);
    if (!stop) return;
    const { year, anchor } = stop;
    const refs = c.refs.map((id) => items.get(id));
    const group = groups.get(year) ?? [];
    const track = arcs.get(c.arc) || c.beat;
    const note = [index + 1, clip(track, 60), clip(c.title, 95), c.summary]
      .filter(Boolean)
      .join(" · ");
    group.push({
      kind: "spot",
      id: anchor,
      note: clip(note, 280),
      question: clip(
        refs
          .filter((p) => p?.kind === "Goals")
          .map((p) => p?.name)
          .join(" "),
        280,
      ),
    });
    groups.set(year, group);
  });

  const slug =
    s.title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 40)
      .replace(/^-|-$/g, "") || "storyloom";
  const routes: { filename: string; route: CityRoute }[] = [];
  for (const [year, group] of groups) {
    for (let i = 0; i < group.length; i += 20) {
      const part = group.length > 20 ? "-" + (i / 20 + 1) : "";
      const suffix = " · " + year.replace("_downtown", " downtown") + part;
      routes.push({
        filename: "4d-chicago-route-" + year + "-" + slug + part + ".json",
        route: {
          format: "4d-chicago-route",
          version: 1,
          year,
          title: clip(s.title || "Storyloom", 80 - suffix.length) + suffix,
          jaunt: null,
          stops: group.slice(i, i + 20),
        },
      });
    }
  }
  return routes;
}
