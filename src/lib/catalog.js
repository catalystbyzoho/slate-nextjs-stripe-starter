export const STORE_CURRENCY = "INR";

export const SHOP_INFO = {
  name: "Store",
  description:
    "Architectural lighting, desk hardware, travel goods, and stoneware objects — with Stripe Checkout.",
};

export const DEFAULT_CATEGORIES = [
  {
    id: "cat_lighting_power",
    handle: "lighting-power",
    title: "Lighting & Power",
    description:
      "Architectural task lighting and compact GaN desktop power hubs.",
  },
  {
    id: "cat_desk_stationery",
    handle: "desk-stationery",
    title: "Desk & Stationery",
    description:
      "Solid walnut workspace risers and precision-machined writing instruments.",
  },
  {
    id: "cat_bags_luggage",
    handle: "bags-luggage",
    title: "Bags & Luggage",
    description:
      "Structured full-grain leather totes and lightweight polycarbonate carry-ons.",
  },
  {
    id: "cat_home_objects",
    handle: "home-objects",
    title: "Home & Objects",
    description:
      "Matte ceramic vessels and woven merino textiles for everyday living.",
  },
];

function money(amount) {
  return {
    amount: String(amount),
    currencyCode: STORE_CURRENCY,
  };
}

export const DEFAULT_PRODUCTS = [
  {
    id: "prod_arc_desk_lamp",
    handle: "arc-led-task-lamp",
    title: "Arc LED Task Lamp",
    description:
      "Precision-extruded aluminum task lamp with a 95+ CRI warm-to-daylight dimmer and counterbalanced articulated arm for glare-free desk illumination.",
    availableForSale: true,
    productType: "Lighting",
    vendor: "Lumen Studio",
    tags: ["lamp", "led", "lighting", "featured"],
    categoryHandles: ["lighting-power", "desk-stationery"],
    createdAt: "2026-10-18T10:00:00Z",
    bestsellerScore: 98,
    seo: {
      title: "Arc LED Task Lamp",
      description: "Architectural brushed aluminum LED desk task lamp.",
    },
    featuredImage: {
      url: "/images/products/arc-desk-lamp.svg",
      altText: "Illustration of the LED task lamp",
      width: 900,
      height: 1200,
    },
    images: [
      {
        url: "/images/products/arc-desk-lamp.svg",
        altText: "Illustration of the LED task lamp",
        width: 900,
        height: 1200,
      },
    ],
    options: [
      {
        id: "opt_lamp_finish",
        name: "Finish",
        values: ["Brushed Silver", "Matte Obsidian"],
      },
    ],
    priceRange: {
      minVariantPrice: money(6499),
      maxVariantPrice: money(6499),
    },
    compareAtPriceRange: {
      minVariantPrice: money(7999),
      maxVariantPrice: money(7999),
    },
    variants: [
      {
        id: "var_lamp_silver",
        title: "Brushed Silver",
        availableForSale: true,
        selectedOptions: [{ name: "Finish", value: "Brushed Silver" }],
        price: money(6499),
        compareAtPrice: money(7999),
        image: {
          url: "/images/products/arc-desk-lamp.svg",
          altText: "Illustration of the LED task lamp",
          width: 900,
          height: 1200,
        },
      },
      {
        id: "var_lamp_obsidian",
        title: "Matte Obsidian",
        availableForSale: true,
        selectedOptions: [{ name: "Finish", value: "Matte Obsidian" }],
        price: money(6499),
        compareAtPrice: money(7999),
        image: {
          url: "/images/products/arc-desk-lamp.svg",
          altText: "Illustration of the LED task lamp",
          width: 900,
          height: 1200,
        },
      },
    ],
  },
  {
    id: "prod_gan_charging_station",
    handle: "compact-gan-charging-hub",
    title: "Compact GaN Charging Hub",
    description:
      "High-efficiency Gallium Nitride desktop charger with intelligent power distribution for laptops, tablets, and phones in an anodized slate enclosure.",
    availableForSale: true,
    productType: "Power",
    vendor: "VoltCraft",
    tags: ["charger", "gan", "usb-c", "power"],
    categoryHandles: ["lighting-power"],
    createdAt: "2026-10-16T10:00:00Z",
    bestsellerScore: 94,
    seo: {
      title: "Compact GaN Charging Hub",
      description: "Anodized slate USB-C GaN desktop charging station.",
    },
    featuredImage: {
      url: "/images/products/gan-charging-hub.svg",
      altText: "Illustration of the charging hub",
      width: 900,
      height: 1200,
    },
    images: [
      {
        url: "/images/products/gan-charging-hub.svg",
        altText: "Illustration of the charging hub",
        width: 900,
        height: 1200,
      },
    ],
    options: [
      {
        id: "opt_gan_edition",
        name: "Output",
        values: ["65W Dual-Port", "100W Quad-Port"],
      },
    ],
    priceRange: {
      minVariantPrice: money(3899),
      maxVariantPrice: money(4999),
    },
    compareAtPriceRange: null,
    variants: [
      {
        id: "var_gan_65w",
        title: "65W Dual-Port",
        availableForSale: true,
        selectedOptions: [{ name: "Output", value: "65W Dual-Port" }],
        price: money(3899),
        compareAtPrice: null,
        image: {
          url: "/images/products/gan-charging-hub.svg",
          altText: "Illustration of the charging hub",
          width: 900,
          height: 1200,
        },
      },
      {
        id: "var_gan_100w",
        title: "100W Quad-Port",
        availableForSale: true,
        selectedOptions: [{ name: "Output", value: "100W Quad-Port" }],
        price: money(4999),
        compareAtPrice: null,
        image: {
          url: "/images/products/gan-charging-hub.svg",
          altText: "Illustration of the charging hub",
          width: 900,
          height: 1200,
        },
      },
    ],
  },
  {
    id: "prod_walnut_monitor_riser",
    handle: "solid-walnut-monitor-stand",
    title: "Solid Walnut Monitor Stand",
    description:
      "Hand-finished solid American walnut shelf paired with powder-coated steel legs to elevate displays to ergonomic eye level while keeping desk accessories organized underneath.",
    availableForSale: true,
    productType: "Workspace",
    vendor: "Timber & Steel",
    tags: ["monitor", "walnut", "desk", "stand"],
    categoryHandles: ["desk-stationery"],
    createdAt: "2026-10-14T10:00:00Z",
    bestsellerScore: 91,
    seo: {
      title: "Solid Walnut Monitor Stand",
      description: "Ergonomic solid walnut and steel monitor riser.",
    },
    featuredImage: {
      url: "/images/products/walnut-monitor-stand.svg",
      altText: "Illustration of the walnut monitor stand",
      width: 900,
      height: 1200,
    },
    images: [
      {
        url: "/images/products/walnut-monitor-stand.svg",
        altText: "Illustration of the walnut monitor stand",
        width: 900,
        height: 1200,
      },
    ],
    options: [
      {
        id: "opt_riser_size",
        name: "Width",
        values: ["Standard 90cm", "Wide 115cm"],
      },
    ],
    priceRange: {
      minVariantPrice: money(5499),
      maxVariantPrice: money(6299),
    },
    compareAtPriceRange: null,
    variants: [
      {
        id: "var_riser_standard",
        title: "Standard 90cm",
        availableForSale: true,
        selectedOptions: [{ name: "Width", value: "Standard 90cm" }],
        price: money(5499),
        compareAtPrice: null,
        image: {
          url: "/images/products/walnut-monitor-stand.svg",
          altText: "Illustration of the walnut monitor stand",
          width: 900,
          height: 1200,
        },
      },
      {
        id: "var_riser_wide",
        title: "Wide 115cm",
        availableForSale: true,
        selectedOptions: [{ name: "Width", value: "Wide 115cm" }],
        price: money(6299),
        compareAtPrice: null,
        image: {
          url: "/images/products/walnut-monitor-stand.svg",
          altText: "Illustration of the walnut monitor stand",
          width: 900,
          height: 1200,
        },
      },
    ],
  },
  {
    id: "prod_machined_pen",
    handle: "precision-brass-rollerball-pen",
    title: "Precision Brass Rollerball Pen",
    description:
      "CNC-turned from solid C36000 brass with micro-grooved grip balance and a smooth Schmidt ceramic rollerball refill. Develops a natural patina with daily use.",
    availableForSale: true,
    productType: "Stationery",
    vendor: "Foundry Works",
    tags: ["pen", "brass", "stationery", "desk"],
    categoryHandles: ["desk-stationery"],
    createdAt: "2026-10-12T10:00:00Z",
    bestsellerScore: 95,
    seo: {
      title: "Precision Brass Rollerball Pen",
      description: "Machined solid brass rollerball pen with balanced weight.",
    },
    featuredImage: {
      url: "/images/products/brass-pen.svg",
      altText: "Illustration of the brass rollerball pen",
      width: 900,
      height: 1200,
    },
    images: [
      {
        url: "/images/products/brass-pen.svg",
        altText: "Illustration of the brass rollerball pen",
        width: 900,
        height: 1200,
      },
    ],
    options: [
      {
        id: "opt_pen_finish",
        name: "Finish",
        values: ["Raw Brass", "Anodized Slate"],
      },
    ],
    priceRange: {
      minVariantPrice: money(1999),
      maxVariantPrice: money(1999),
    },
    compareAtPriceRange: {
      minVariantPrice: money(2499),
      maxVariantPrice: money(2499),
    },
    variants: [
      {
        id: "var_pen_brass",
        title: "Raw Brass",
        availableForSale: true,
        selectedOptions: [{ name: "Finish", value: "Raw Brass" }],
        price: money(1999),
        compareAtPrice: money(2499),
        image: {
          url: "/images/products/brass-pen.svg",
          altText: "Illustration of the brass rollerball pen",
          width: 900,
          height: 1200,
        },
      },
      {
        id: "var_pen_slate",
        title: "Anodized Slate",
        availableForSale: true,
        selectedOptions: [{ name: "Finish", value: "Anodized Slate" }],
        price: money(1999),
        compareAtPrice: money(2499),
        image: {
          url: "/images/products/brass-pen.svg",
          altText: "Illustration of the brass rollerball pen",
          width: 900,
          height: 1200,
        },
      },
    ],
  },
  {
    id: "prod_structured_tote",
    handle: "structured-leather-work-tote",
    title: "Structured Leather Work Tote",
    description:
      "Full-grain vegetable-tanned leather work tote with a padded 16-inch laptop compartment, reinforced base studs, and discreet internal zip pockets.",
    availableForSale: true,
    productType: "Bags",
    vendor: "Atelier Carry",
    tags: ["tote", "leather", "bag", "work"],
    categoryHandles: ["bags-luggage"],
    createdAt: "2026-10-10T10:00:00Z",
    bestsellerScore: 90,
    seo: {
      title: "Structured Leather Work Tote",
      description: "Full-grain leather commuter tote with 16-inch laptop sleeve.",
    },
    featuredImage: {
      url: "/images/products/leather-work-tote.svg",
      altText: "Illustration of the leather work tote",
      width: 900,
      height: 1200,
    },
    images: [
      {
        url: "/images/products/leather-work-tote.svg",
        altText: "Illustration of the leather work tote",
        width: 900,
        height: 1200,
      },
    ],
    options: [
      {
        id: "opt_tote_color",
        name: "Color",
        values: ["Espresso", "Charcoal"],
      },
    ],
    priceRange: {
      minVariantPrice: money(7999),
      maxVariantPrice: money(7999),
    },
    compareAtPriceRange: null,
    variants: [
      {
        id: "var_tote_espresso",
        title: "Espresso",
        availableForSale: true,
        selectedOptions: [{ name: "Color", value: "Espresso" }],
        price: money(7999),
        compareAtPrice: null,
        image: {
          url: "/images/products/leather-work-tote.svg",
          altText: "Illustration of the leather work tote",
          width: 900,
          height: 1200,
        },
      },
      {
        id: "var_tote_charcoal",
        title: "Charcoal",
        availableForSale: true,
        selectedOptions: [{ name: "Color", value: "Charcoal" }],
        price: money(7999),
        compareAtPrice: null,
        image: {
          url: "/images/products/leather-work-tote.svg",
          altText: "Illustration of the leather work tote",
          width: 900,
          height: 1200,
        },
      },
    ],
  },
  {
    id: "prod_hardshell_carryon",
    handle: "polycarbonate-cabin-carryon",
    title: "Polycarbonate Cabin Carry-On",
    description:
      "38L aerospace-grade Makrolon polycarbonate shell with silent 360-degree Hinomoto spinner wheels, TSA-approved lock, and modular interior compression panels.",
    availableForSale: true,
    productType: "Luggage",
    vendor: "Transit Studio",
    tags: ["luggage", "carry-on", "travel", "suitcase"],
    categoryHandles: ["bags-luggage"],
    createdAt: "2026-10-08T10:00:00Z",
    bestsellerScore: 92,
    seo: {
      title: "Polycarbonate Cabin Carry-On",
      description: "Lightweight 38L hardshell cabin carry-on suitcase.",
    },
    featuredImage: {
      url: "/images/products/cabin-carryon.svg",
      altText: "Illustration of the cabin carry-on",
      width: 900,
      height: 1200,
    },
    images: [
      {
        url: "/images/products/cabin-carryon.svg",
        altText: "Illustration of the cabin carry-on",
        width: 900,
        height: 1200,
      },
    ],
    options: [
      {
        id: "opt_carryon_color",
        name: "Color",
        values: ["Sand Stone", "Graphite"],
      },
    ],
    priceRange: {
      minVariantPrice: money(11499),
      maxVariantPrice: money(11499),
    },
    compareAtPriceRange: {
      minVariantPrice: money(13999),
      maxVariantPrice: money(13999),
    },
    variants: [
      {
        id: "var_carryon_sand",
        title: "Sand Stone",
        availableForSale: true,
        selectedOptions: [{ name: "Color", value: "Sand Stone" }],
        price: money(11499),
        compareAtPrice: money(13999),
        image: {
          url: "/images/products/cabin-carryon.svg",
          altText: "Illustration of the cabin carry-on",
          width: 900,
          height: 1200,
        },
      },
      {
        id: "var_carryon_graphite",
        title: "Graphite",
        availableForSale: true,
        selectedOptions: [{ name: "Color", value: "Graphite" }],
        price: money(11499),
        compareAtPrice: money(13999),
        image: {
          url: "/images/products/cabin-carryon.svg",
          altText: "Illustration of the cabin carry-on",
          width: 900,
          height: 1200,
        },
      },
    ],
  },
  {
    id: "prod_stoneware_carafe",
    handle: "matte-stoneware-water-carafe",
    title: "Matte Stoneware Water Carafe",
    description:
      "Wheel-thrown 900ml stoneware bedside carafe paired with an interlocking drinking tumbler lid. Fired at high temperature for a durable, satin-matte glaze.",
    availableForSale: true,
    productType: "Tableware",
    vendor: "Kiln & Form",
    tags: ["carafe", "stoneware", "ceramic", "home"],
    categoryHandles: ["home-objects"],
    createdAt: "2026-10-06T10:00:00Z",
    bestsellerScore: 87,
    seo: {
      title: "Matte Stoneware Water Carafe",
      description: "Minimalist stoneware carafe with matching tumbler lid.",
    },
    featuredImage: {
      url: "/images/products/stoneware-carafe.svg",
      altText: "Illustration of the stoneware carafe",
      width: 900,
      height: 1200,
    },
    images: [
      {
        url: "/images/products/stoneware-carafe.svg",
        altText: "Illustration of the stoneware carafe",
        width: 900,
        height: 1200,
      },
    ],
    options: [
      {
        id: "opt_carafe_color",
        name: "Glaze",
        values: ["Chalk White", "Pebble Grey"],
      },
    ],
    priceRange: {
      minVariantPrice: money(1699),
      maxVariantPrice: money(1699),
    },
    compareAtPriceRange: null,
    variants: [
      {
        id: "var_carafe_chalk",
        title: "Chalk White",
        availableForSale: true,
        selectedOptions: [{ name: "Glaze", value: "Chalk White" }],
        price: money(1699),
        compareAtPrice: null,
        image: {
          url: "/images/products/stoneware-carafe.svg",
          altText: "Illustration of the stoneware carafe",
          width: 900,
          height: 1200,
        },
      },
      {
        id: "var_carafe_pebble",
        title: "Pebble Grey",
        availableForSale: true,
        selectedOptions: [{ name: "Glaze", value: "Pebble Grey" }],
        price: money(1699),
        compareAtPrice: null,
        image: {
          url: "/images/products/stoneware-carafe.svg",
          altText: "Illustration of the stoneware carafe",
          width: 900,
          height: 1200,
        },
      },
    ],
  },
  {
    id: "prod_merino_throw",
    handle: "woven-merino-wool-throw",
    title: "Woven Merino Wool Throw",
    description:
      "Fine 100% Australian merino wool throw woven in a subtle herringbone pattern. Breathable, naturally temperature-regulating, and finished with hand-twisted fringe.",
    availableForSale: true,
    productType: "Textiles",
    vendor: "Loom & Grain",
    tags: ["wool", "throw", "blanket", "home"],
    categoryHandles: ["home-objects"],
    createdAt: "2026-10-04T10:00:00Z",
    bestsellerScore: 89,
    seo: {
      title: "Woven Merino Wool Throw",
      description: "100% merino wool herringbone throw blanket.",
    },
    featuredImage: {
      url: "/images/products/merino-throw.svg",
      altText: "Illustration of the folded merino throw",
      width: 900,
      height: 1200,
    },
    images: [
      {
        url: "/images/products/merino-throw.svg",
        altText: "Illustration of the folded merino throw",
        width: 900,
        height: 1200,
      },
    ],
    options: [
      {
        id: "opt_throw_size",
        name: "Size",
        values: ["Standard", "Oversized"],
      },
    ],
    priceRange: {
      minVariantPrice: money(4299),
      maxVariantPrice: money(4299),
    },
    compareAtPriceRange: null,
    variants: [
      {
        id: "var_throw_standard",
        title: "Standard",
        availableForSale: true,
        selectedOptions: [{ name: "Size", value: "Standard" }],
        price: money(4299),
        compareAtPrice: null,
        image: {
          url: "/images/products/merino-throw.svg",
          altText: "Illustration of the folded merino throw",
          width: 900,
          height: 1200,
        },
      },
      {
        id: "var_throw_oversized",
        title: "Oversized",
        availableForSale: false,
        selectedOptions: [{ name: "Size", value: "Oversized" }],
        price: money(4299),
        compareAtPrice: null,
        image: {
          url: "/images/products/merino-throw.svg",
          altText: "Illustration of the folded merino throw",
          width: 900,
          height: 1200,
        },
      },
    ],
  },
];

export function filterAndSortProducts(
  products = DEFAULT_PRODUCTS,
  { query = "", category = "", sort = "CREATED_AT" } = {}
) {
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedCategory = category.trim().toLowerCase();

  let list = [...products];

  if (normalizedCategory && normalizedCategory !== "all") {
    list = list.filter((product) =>
      product.categoryHandles?.some(
        (handle) => handle.toLowerCase() === normalizedCategory
      )
    );
  }

  if (normalizedQuery) {
    list = list.filter((product) => {
      const searchable = [
        product.title,
        product.description,
        product.vendor,
        product.productType,
        ...(product.tags || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return searchable.includes(normalizedQuery);
    });
  }

  if (sort === "PRICE_ASC" || sort === "PRICE_DESC") {
    const priceById = new Map(
      list.map((p) => [p, Number(p.priceRange?.minVariantPrice?.amount || 0)])
    );
    list.sort((a, b) =>
      sort === "PRICE_ASC"
        ? priceById.get(a) - priceById.get(b)
        : priceById.get(b) - priceById.get(a)
    );
  } else if (sort === "BEST_SELLING") {
    list.sort((a, b) => (b.bestsellerScore || 0) - (a.bestsellerScore || 0));
  } else if (sort === "TITLE") {
    list.sort((a, b) => a.title.localeCompare(b.title));
  } else {
    const timeByProduct = new Map(
      list.map((p) => [p, new Date(p.createdAt || 0).getTime()])
    );
    list.sort((a, b) => timeByProduct.get(b) - timeByProduct.get(a));
  }

  return list;
}

export function getProductByHandleFromList(
  handle,
  products = DEFAULT_PRODUCTS
) {
  if (!handle) return null;
  return products.find((p) => p.handle === handle) || null;
}

export function getRecommendationsForProduct(
  product,
  products = DEFAULT_PRODUCTS,
  limit = 4
) {
  if (!product) return [];
  const categories = new Set(product.categoryHandles || []);
  const others = products.filter((p) => p.id !== product.id);
  const scored = others.map((candidate) => {
    const sharedCategories = (candidate.categoryHandles || []).filter((c) =>
      categories.has(c)
    ).length;
    return {
      product: candidate,
      score: sharedCategories * 100 + (candidate.bestsellerScore || 0),
    };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.product);
}

const DEFAULT_VARIANT_MAP = new Map();
for (const product of DEFAULT_PRODUCTS) {
  for (const variant of product.variants || []) {
    DEFAULT_VARIANT_MAP.set(variant.id, { product, variant });
  }
}

export function findVariantById(
  variantId,
  products = DEFAULT_PRODUCTS
) {
  if (!variantId) return null;
  if (products === DEFAULT_PRODUCTS) {
    return DEFAULT_VARIANT_MAP.get(variantId) || null;
  }
  for (const product of products) {
    const variant = (product.variants || []).find((v) => v.id === variantId);
    if (variant) {
      return { product, variant };
    }
  }
  return null;
}
