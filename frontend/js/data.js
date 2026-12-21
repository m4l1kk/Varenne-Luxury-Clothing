// Visual presets only. Since Milestone 4 every product, category, bag, order, review and user comes from
// the REST API (see js/api.js). The database has no product photos yet (image_url is empty), so each piece
// is drawn as an icon on a two-tone background; these lookups pick the icon and tones.

// By product id (sample products in backend/database/varenne.sql)
const PRODUCT_LOOK = {
  1: { icon: "bi-person-standing-dress", toneA: "#8a7660", toneB: "#2b241d" },
  2: { icon: "bi-stars", toneA: "#4b2a2f", toneB: "#140b0c" },
  3: { icon: "bi-person-standing", toneA: "#36404a", toneB: "#0e1114" },
  4: { icon: "bi-layers", toneA: "#6d6152", toneB: "#1d1a16" },
  5: { icon: "bi-handbag", toneA: "#7a5636", toneB: "#22160d" },
  6: { icon: "bi-gem", toneA: "#3e2c22", toneB: "#110c09" },
  7: { icon: "bi-flower1", toneA: "#9c7c45", toneB: "#2a2012" },
  8: { icon: "bi-brightness-alt-high", toneA: "#7d7366", toneB: "#24211d" },
  9: { icon: "bi-gem", toneA: "#5a4b42", toneB: "#1c1613" }
};

// By category name; also the fallback for products added later from the dashboard
const CATEGORY_LOOK = {
  Women: { icon: "bi-person-standing-dress", toneA: "#5b4636", toneB: "#1a1410" },
  Men: { icon: "bi-person-standing", toneA: "#2f3640", toneB: "#0e1013" },
  Accessories: { icon: "bi-handbag", toneA: "#6b5a3e", toneB: "#1b160d" }
};
const DEFAULT_LOOK = { icon: "bi-bag", toneA: "#6f6a62", toneB: "#1c1c1c" };

// Variant colour names (product_variants.color) shown as swatches
const COLOR_HEX = {
  Camel: "#c8b79e", Black: "#0e0e0e", Burgundy: "#6e1f2b", Navy: "#1c3a5e", Ivory: "#e8e0d2",
  Cognac: "#8a4f26", Brown: "#4a2f1f", Gold: "#b8955a"
};
