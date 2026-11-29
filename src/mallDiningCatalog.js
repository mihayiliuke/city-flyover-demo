import { heroLocalToWorld, routeCenterX } from './laHeroBlock.js';

/**
 * Curated High-Rated Mall & Dining Directory for Los Angeles (DTLA) & Houston (Downtown).
 * Powers 1-click 3D building inspection and 200m-ahead spatial AR dining recommendations.
 */

const LA_HERO_MALLS = [
  {
    id: 'la_figat7th',
    name: 'FIGat7th Open-Air Mall',
    enName: 'FIGat7th Open-Air Mall',
    address: '735 S Figueroa St · W 7th St',
    rating: 4.7,
    tag: 'Shopping Mall · TASTE Food Hall',
    lz: 470, side: -1, w: 46, h: 18, d: 76,
    restaurants: [
      { name: 'Oleego by Parks BBQ', rating: 4.8, cuisine: 'Korean Charcoal BBQ Bowls', price: '$$', floor: 'B1 · TASTE', dish: 'Signature Galbi Short-Rib Bowl', wait: 'No Wait' },
      { name: 'Mendocino Farms', rating: 4.7, cuisine: 'California Craft Sandwiches', price: '$$', floor: 'L1 · Courtyard', dish: 'Chimichurri Steak & Bacon', wait: '~5 min' },
      { name: "Morton's The Steakhouse", rating: 4.7, cuisine: 'Classic Prime Steakhouse', price: '$$$$', floor: 'L1 · Figueroa', dish: 'Dry-Aged Tomahawk Ribeye', wait: 'Reserve' },
      { name: 'Indus by Saffron', rating: 4.7, cuisine: 'Modern Indian Kitchen', price: '$$', floor: 'B1 · TASTE', dish: 'Butter Chicken & Garlic Naan', wait: 'No Wait' },
      { name: 'Starbucks Reserve', rating: 4.6, cuisine: 'Small-Lot Roastery Cafe', price: '$', floor: 'L1 · Plaza Entry', dish: 'Nitro Cold Brew & Pour-Over', wait: 'No Wait' },
    ],
  },
  {
    id: 'la_lalive',
    name: 'L.A. LIVE Dining & Entertainment',
    enName: 'L.A. LIVE Dining & Entertainment',
    address: '800 W Olympic Blvd · South Park',
    rating: 4.8,
    tag: 'Entertainment Plaza · Flagship Dining',
    lz: 1128, side: -1, w: 50, h: 26, d: 132,
    restaurants: [
      { name: 'WP24 by Wolfgang Puck', rating: 4.8, cuisine: 'Skyline Modern Asian', price: '$$$$', floor: '24F · Ritz-Carlton', dish: 'Peking Duck & Wagyu Tartare', wait: 'Reserve' },
      { name: 'Katsuya L.A. LIVE', rating: 4.7, cuisine: 'Contemporary Japanese & Sushi', price: '$$$', floor: 'L1 · Main Plaza', dish: 'Crispy Rice Spicy Tuna & Miso Cod', wait: '~10 min' },
      { name: "Fleming's Prime Steakhouse", rating: 4.7, cuisine: 'Prime Steaks & Wine Bar', price: '$$$$', floor: 'L1 · Olympic', dish: 'Prime Filet & Truffle Mash', wait: '~10 min' },
      { name: 'Yard House', rating: 4.6, cuisine: 'Craft Drafts & American Grill', price: '$$', floor: 'L1 · West Plaza', dish: 'Truffle Fries & Seared Salmon', wait: '~15 min' },
      { name: "Tom's Watch Bar", rating: 4.6, cuisine: '360° Sports Dining & Bar', price: '$$', floor: 'L1 · Figueroa', dish: 'Slow-Smoked Baby Back Ribs', wait: '~5 min' },
    ],
  },
  {
    id: 'la_oceanwide',
    name: 'Oceanwide Retail Galleria',
    enName: 'Oceanwide Retail Galleria',
    address: '1101 S Figueroa St · W Olympic',
    rating: 4.7,
    tag: 'Luxury Retail Podium · Fine Dining',
    lz: 944, side: -1, w: 46, h: 22, d: 128,
    restaurants: [
      { name: 'Bavel DTLA Pop-Up', rating: 4.9, cuisine: 'Middle Eastern & Mediterranean', price: '$$$', floor: 'L1 · Atrium', dish: 'Slow-Roasted Lamb Neck & Pita', wait: '~15 min' },
      { name: 'Marugame Udon DTLA', rating: 4.7, cuisine: 'Handcrafted Sanuki Udon', price: '$', floor: 'L1 · Galleria', dish: 'Nikutama Beef & Onsen Egg Udon', wait: '~5 min' },
      { name: 'Blue Bottle Coffee', rating: 4.7, cuisine: 'Specialty Pour-Over Cafe', price: '$', floor: 'L1 · Corner Glass', dish: 'New Orleans Iced Latte', wait: 'No Wait' },
      { name: 'Sushigen Lounge', rating: 4.8, cuisine: 'Edomae Omakase Sushi', price: '$$$', floor: 'L2 · Terrace', dish: 'Bluefin Toro Tasting Flight', wait: '~10 min' },
    ],
  },
  {
    id: 'la_circa',
    name: 'Circa LA Retail & Dining',
    enName: 'Circa LA Retail & Dining',
    address: '1200 S Figueroa St · Across from L.A. LIVE',
    rating: 4.8,
    tag: 'Trendy Mixed-Use · Top Dining',
    lz: 1120, side: 1, w: 50, h: 22, d: 142,
    restaurants: [
      { name: 'SUGARFISH South Park', rating: 4.8, cuisine: 'Signature Trust Me Sushi', price: '$$$', floor: 'L1 · Corner Patio', dish: 'Nozawa Trust Me Warm-Rice Set', wait: '~15 min' },
      { name: 'Gjusta Bakery & Cafe', rating: 4.8, cuisine: 'Artisan Sourdough & Brunch', price: '$$', floor: 'L1 · Sun Terrace', dish: 'Smoked Salmon Sourdough Tartine', wait: '~10 min' },
      { name: 'Philz Coffee South Park', rating: 4.7, cuisine: 'Custom Hand-Blended Coffee', price: '$', floor: 'L1 · Figueroa', dish: 'Iced Mint Mojito Coffee', wait: 'No Wait' },
      { name: '71Above Terrace Bar', rating: 4.7, cuisine: 'Modern California Bistro', price: '$$$', floor: 'L2 · Lounge', dish: 'Black Truffle Pasta & Charred Octopus', wait: 'No Wait' },
    ],
  },
  {
    id: 'la_moxy',
    name: 'Moxy & Level 8 Dining Complex',
    enName: 'Moxy & Level 8 Dining Complex',
    address: '1260 S Figueroa St · Across from Arena',
    rating: 4.8,
    tag: 'Immersive Multi-Concept Dining',
    lz: 1292, side: 1, w: 48, h: 19, d: 102,
    restaurants: [
      { name: 'Qué Bárbaro', rating: 4.8, cuisine: 'South American Wood-Fire Grill', price: '$$$', floor: '8F · Level 8', dish: 'Wood-Fired Prime Ribeye', wait: 'Reserve' },
      { name: 'Maison Kasai', rating: 4.8, cuisine: 'French-Japanese Teppanyaki', price: '$$$$', floor: '8F · Level 8', dish: 'A5 Wagyu & Foie Gras Teppan', wait: 'Reserve' },
      { name: 'Mother of Pearl', rating: 4.7, cuisine: 'Al Fresco Champagne & Oyster Bar', price: '$$$', floor: '8F · Sky Deck', dish: 'Chilled Pacific Oyster Tower', wait: '~5 min' },
      { name: 'Lucky Mizu', rating: 4.6, cuisine: 'Japanese Shabu-Shabu & Yakitori', price: '$$$', floor: '8F · Level 8', dish: 'Kombu Broth Wagyu Shabu', wait: 'No Wait' },
    ],
  },
  {
    id: 'la_wtc',
    name: 'World Trade Center Retail Plaza',
    enName: 'World Trade Center Retail Plaza',
    address: '350 S Figueroa St · Bunker Hill',
    rating: 4.7,
    tag: 'Financial District Atrium · Dining',
    lz: 54, side: -1, w: 48, h: 15, d: 78,
    restaurants: [
      { name: "Nick + Stef's Steakhouse", rating: 4.7, cuisine: 'Dry-Aged Downtown Steakhouse', price: '$$$$', floor: 'L1 · Fountain Plaza', dish: '28-Day Dry-Aged NY Strip', wait: 'No Wait' },
      { name: 'Otium DTLA', rating: 4.8, cuisine: 'Contemporary California', price: '$$$', floor: 'Near Grand Ave', dish: 'Wood-Fired Sea Bass & Duck', wait: '~10 min' },
      { name: 'Verve Coffee Bunker Hill', rating: 4.7, cuisine: 'Specialty Coffee Roasters', price: '$', floor: 'L1 · Concourse', dish: 'Oat Latte & Artisan Croissant', wait: 'No Wait' },
      { name: 'Marugame Monzo', rating: 4.8, cuisine: 'Hand-Cut Artisan Udon', price: '$$', floor: 'L1 · Dining Row', dish: 'Sea Urchin Cream Udon', wait: '~15 min' },
    ],
  },
  {
    id: 'la_fig8_retail',
    name: 'Figueroa & 8th Mixed-Use Plaza',
    enName: 'Figueroa & 8th Mixed-Use Plaza',
    address: '800 S Figueroa St · Financial District',
    rating: 4.7,
    tag: 'Retail Podium · Casual & Fine Dining',
    lz: 555, side: 1, w: 46, h: 16, d: 84,
    restaurants: [
      { name: 'Sweetgreen DTLA', rating: 4.7, cuisine: 'Organic Seasonal Bowls', price: '$$', floor: 'L1 · Streetfront', dish: 'Harvest Bowl & Crispy Rice', wait: 'No Wait' },
      { name: 'Daikokuya Ramen', rating: 4.7, cuisine: 'Rich Tonkotsu Ramen', price: '$$', floor: 'L1 · Plaza', dish: 'Signature Kurobuta Tonkotsu', wait: '~10 min' },
      { name: 'Urth Caffé DTLA', rating: 4.7, cuisine: 'Organic Coffee & Patisserie', price: '$$', floor: 'L1 · Patio', dish: 'Green Tea Boba & Napoleon', wait: '~10 min' },
      { name: 'Pez Coastal Kitchen', rating: 4.8, cuisine: 'California Coastal Seafood', price: '$$$', floor: 'L1 · West Wing', dish: 'Garlic Butter Grilled Prawns', wait: 'No Wait' },
    ],
  },
];

// Standalone DTLA Dining & Shopping Mall Clusters (for generic OSM coral-orange buildings in LA!)
const LA_DISTRICT_MALLS = [
  {
    id: 'la_the_bloc',
    name: "The Bloc · Macy's Plaza",
    enName: "The Bloc · Macy's Plaza",
    address: '700 S Flower St · W 7th St',
    x: 120, z: 22, r: 125,
    rating: 4.7,
    tag: 'DTLA Open-Air Mall · Dining Hub',
    restaurants: [
      { name: 'JOEY DTLA', rating: 4.7, cuisine: 'Modern North American Grill', price: '$$$', floor: 'L1 · Open Plaza', dish: 'Peppercorn Steak & Truffle Pasta', wait: '~10 min' },
      { name: 'Hatch Yakitori + Bar', rating: 4.8, cuisine: 'Binchotan Japanese Yakitori', price: '$$$', floor: 'L1 · Lower Patio', dish: 'Charcoal Skewers & Mentaiko Udon', wait: '~10 min' },
      { name: 'District DTLA', rating: 4.6, cuisine: 'Craft Burgers & Drafts', price: '$$', floor: 'L1 · Sheraton Atrium', dish: 'Dry-Aged Cheeseburger', wait: 'No Wait' },
      { name: 'Alamo Drafthouse Bar', rating: 4.7, cuisine: 'Cinema Gastropub', price: '$$', floor: 'L2 · Theater Lounge', dish: 'Loaded Nachos & Local IPA', wait: 'No Wait' },
    ],
  },
  {
    id: 'la_7th_row',
    name: '7th Street Restaurant Row',
    enName: '7th Street Restaurant Row',
    address: '700 W 7th St · Grand Ave',
    x: 255, z: 55, r: 120,
    rating: 4.8,
    tag: 'DTLA Premier Dining Corridor',
    restaurants: [
      { name: 'Bottega Louie', rating: 4.7, cuisine: 'Italian Kitchen & Patisserie', price: '$$$', floor: 'L1 · 700 S Grand', dish: 'Portobello Fries & Macarons', wait: '~15 min' },
      { name: 'Water Grill DTLA', rating: 4.8, cuisine: 'Upscale Seafood & Oyster Bar', price: '$$$$', floor: 'L1 · 544 S Grand', dish: 'Wild King Crab & Iced Tower', wait: 'Reserve' },
      { name: 'SUGARFISH Downtown', rating: 4.8, cuisine: 'Acclaimed Hand-Roll Sushi', price: '$$$', floor: 'L1 · 600 W 7th', dish: 'Nozawa Trust Me Tasting', wait: '~15 min' },
      { name: 'Mas Malo', rating: 4.6, cuisine: 'Vintage Mexican Cantina', price: '$$', floor: 'L1 · 515 W 7th', dish: 'Crispy Ground Beef Tacos', wait: 'No Wait' },
    ],
  },
  {
    id: 'la_whole_foods',
    name: 'Whole Foods & 8th St Plaza',
    enName: 'Whole Foods & 8th St Plaza',
    address: '788 S Grand Ave · W 8th St',
    x: 135, z: 295, r: 115,
    rating: 4.7,
    tag: 'Organic Market & Neighborhood Eats',
    restaurants: [
      { name: 'KazuNori Hand Roll Bar', rating: 4.8, cuisine: 'Crisp Nori Hand Rolls', price: '$$', floor: '421 S Main St', dish: '5-Piece Blue Crab & Toro Set', wait: '~15 min' },
      { name: 'Whole Foods Hot Bar & Pub', rating: 4.6, cuisine: 'Organic Market & Taproom', price: '$$', floor: 'L1 · 788 S Grand', dish: 'Artisan Pizza & Hot Kitchen', wait: 'No Wait' },
      { name: "Broken Mouth · Lee's Homestyle", rating: 4.9, cuisine: 'Hawaiian-Korean Comfort Food', price: '$$', floor: 'L1 · 718 S LA St', dish: 'Signature Garlic Shrimp Plate', wait: '~10 min' },
      { name: 'Guisados DTLA', rating: 4.8, cuisine: 'Braised Homestyle Tacos', price: '$', floor: 'L1 · Spring St', dish: 'Slow-Braised Steak Taco Sampler', wait: 'No Wait' },
    ],
  },
  {
    id: 'la_grand_central',
    name: 'Grand Central Market · Bunker Hill',
    enName: 'Grand Central Market · Bunker Hill',
    address: '317 S Broadway · Hill St',
    x: 450, z: -150, r: 140,
    rating: 4.8,
    tag: 'Historic Food Hall · 40+ Vendors',
    restaurants: [
      { name: 'Eggslut', rating: 4.7, cuisine: 'Gourmet Brioche Egg Sandwiches', price: '$', floor: 'North Entrance', dish: 'The Fairfax Soft-Scrambled Brioche', wait: '~15 min' },
      { name: 'Villa Moreliana', rating: 4.9, cuisine: 'Michoacan Carnitas Tacos', price: '$', floor: 'Center Hall', dish: 'Handmade Tortilla Carnitas', wait: '~5 min' },
      { name: 'Ramen Hood', rating: 4.8, cuisine: 'Rich Craft Ramen', price: '$$', floor: 'West Hall', dish: 'Spicy Rich Miso Ramen', wait: '~10 min' },
      { name: 'Broad Street Oyster Co.', rating: 4.7, cuisine: 'California Lobster & Oysters', price: '$$$', floor: 'South Entrance', dish: 'Warm Buttered Lobster Roll', wait: '~10 min' },
    ],
  },
  {
    id: 'la_south_park',
    name: 'South Park Dining & Retail Hub',
    enName: 'South Park Dining & Retail Hub',
    address: 'S Hope St & W 11th St',
    x: -75, z: 445, r: 130,
    rating: 4.7,
    tag: 'South Park Lifestyle & Bistro Hub',
    restaurants: [
      { name: 'Broken Spanish Comedor', rating: 4.8, cuisine: 'Modern Chef-Driven Mexican', price: '$$$', floor: 'L1 · 1050 S Flower', dish: 'Braised Oxtail & Heirloom Tortillas', wait: '~10 min' },
      { name: 'Prank Bar', rating: 4.6, cuisine: 'Walk-Up Open-Air Gastropub', price: '$$', floor: 'L1 · 1100 S Hope', dish: 'Crispy Wings & Craft Cocktails', wait: 'No Wait' },
      { name: 'Hy Mart Sandwiches', rating: 4.8, cuisine: 'Mediterranean Rotisserie Wraps', price: '$', floor: 'L1 · 1001 S Hope', dish: 'Grilled Chicken Garlic Wrap', wait: 'No Wait' },
      { name: 'Verve Coffee · South Park', rating: 4.7, cuisine: 'Artisan Coffee Bar', price: '$', floor: 'L1 · 833 S Spring', dish: 'Single-Origin Pour-Over & Matcha', wait: 'No Wait' },
    ],
  },
];

// Houston Real Named Malls & Dining Hubs
const HOUSTON_MALL_DIRECTORY = [
  {
    match: /post houston/i,
    id: 'htx_post',
    name: 'POST Houston · Food Hall & Mall',
    enName: 'POST Houston · Food Hall & Mall',
    address: '401 Franklin St · Downtown Houston',
    rating: 4.8,
    tag: 'Landmark Food Hall & Rooftop Park',
    restaurants: [
      { name: 'ChopnBlok', rating: 4.9, cuisine: 'Modern West African Kitchen', price: '$$', floor: 'L1 · POST Market', dish: 'Golden Bowl & Spiced Plantains', wait: '~10 min' },
      { name: 'Golfstrømmen', rating: 4.8, cuisine: 'Nordic Fresh Seafood Bar', price: '$$$', floor: 'L1 · POST Market', dish: 'Norwegian Salmon & Chilled Oysters', wait: '~5 min' },
      { name: 'Soy Pinoy', rating: 4.8, cuisine: 'Filipino Charcoal Grill', price: '$$', floor: 'L1 · POST Market', dish: 'Glazed Pork Belly Skewers', wait: '~5 min' },
      { name: "Lea Jane's Hot Chicken", rating: 4.7, cuisine: 'Nashville Crispy Hot Chicken', price: '$$', floor: 'L1 · POST Market', dish: 'Hot Honey Chicken Sandwich', wait: '~5 min' },
    ],
  },
  {
    match: /shops at houston center|houston center|grove/i,
    id: 'htx_shops',
    name: 'The Shops at Houston Center',
    enName: 'The Shops at Houston Center',
    address: '1200 McKinney St · Discovery Green',
    rating: 4.7,
    tag: 'Downtown Retail & Business Dining',
    restaurants: [
      { name: 'Xochi', rating: 4.8, cuisine: 'Oaxacan Fine Dining', price: '$$$', floor: 'Near Marriott Marquis', dish: 'Mole Negro Roasted Duck', wait: 'Reserve' },
      { name: 'The Grove', rating: 4.7, cuisine: 'Parkside New American', price: '$$$', floor: 'Discovery Green East', dish: 'Wood-Grilled Texas Ribeye', wait: '~10 min' },
      { name: 'Pappadeaux Seafood', rating: 4.7, cuisine: 'Cajun & Gulf Seafood', price: '$$$', floor: 'L1 · Dining Row', dish: 'Garlic Butter Shrimp & Gumbo', wait: '~10 min' },
      { name: 'Phoenicia Specialty Foods', rating: 4.8, cuisine: 'Global Market & Grill', price: '$$', floor: 'L1 · 1001 Austin', dish: 'Fresh Shawarma Wrap & Baklava', wait: 'No Wait' },
    ],
  },
  {
    match: /greenstreet|house of blues|bayou place|lyric/i,
    id: 'htx_greenstreet',
    name: 'GreenStreet · Lyric Market',
    enName: 'GreenStreet · Lyric Market',
    address: '1201 Fannin St · Downtown Houston',
    rating: 4.7,
    tag: 'Walkable Retail & Entertainment',
    restaurants: [
      { name: 'Guard and Grace', rating: 4.8, cuisine: 'Modern Prime Steakhouse', price: '$$$$', floor: 'Near 500 Dallas', dish: 'Oak-Fired Filet & Smoked Salmon', wait: 'Reserve' },
      { name: 'Lyric Market Food Hall', rating: 4.8, cuisine: 'Curated International Food Hall', price: '$$', floor: 'L1 · 411 Smith St', dish: 'Artisan Tacos & Craft Pho', wait: 'No Wait' },
      { name: 'Mia Bella Trattoria', rating: 4.7, cuisine: 'Handmade Italian Pasta & Wine', price: '$$', floor: 'L1 · GreenStreet', dish: 'Lobster Cream Pasta & Tiramisu', wait: '~5 min' },
      { name: 'House of Blues Kitchen', rating: 4.6, cuisine: 'Southern Music Hall Grill', price: '$$', floor: 'L1 · GreenStreet', dish: 'Slow-Smoked Brisket Sandwich', wait: '~10 min' },
    ],
  },
];

/**
 * Returns the Hero-Corridor clickable Mall hit volumes in world coordinates for Los Angeles.
 */
export function getLAHeroMallVolumes() {
  return LA_HERO_MALLS.map((m) => {
    const cx = routeCenterX(m.lz);
    const [wx, wz] = heroLocalToWorld(cx + m.side * (14.2 + m.w * 0.45), m.lz);
    return {
      ...m,
      worldX: wx,
      worldZ: wz,
      radius: Math.max(m.w, m.d) * 0.52,
      minY: 0,
      maxY: m.h + 4,
    };
  });
}

/**
 * Resolves the exact rich Top-Rated Dining profile for ANY clicked coral-orange Mall/Dining building!
 */
export function resolveMallDiningInfo(cityId, buildingName, wx, wz) {
  if (cityId === 'la') {
    let best = null;
    let bestD = 1e9;
    for (const dm of LA_DISTRICT_MALLS) {
      const d = Math.hypot(wx - dm.x, wz - dm.z);
      if (d < bestD) { bestD = d; best = dm; }
    }
    if (best && bestD <= best.r * 1.45) {
      return { ...best, worldX: wx, worldZ: wz };
    }
    const heroMalls = getLAHeroMallVolumes();
    for (const hm of heroMalls) {
      if (Math.hypot(wx - hm.worldX, wz - hm.worldZ) < 110) {
        return { ...hm, worldX: wx, worldZ: wz };
      }
    }
    return {
      id: `la_plaza_${Math.round(wx)}_${Math.round(wz)}`,
      name: buildingName || 'DTLA Dining & Retail Plaza',
      enName: 'Downtown LA Dining & Retail Plaza',
      address: 'Downtown Los Angeles Commercial District',
      rating: 4.7,
      tag: 'Dining · Mixed-Use Retail',
      worldX: wx,
      worldZ: wz,
      restaurants: best ? best.restaurants : LA_DISTRICT_MALLS[0].restaurants,
    };
  }

  const nm = (buildingName || '').trim();
  for (const entry of HOUSTON_MALL_DIRECTORY) {
    if (nm && entry.match.test(nm)) {
      return { ...entry, worldX: wx, worldZ: wz };
    }
  }
  if (nm) {
    return {
      id: `htx_${nm.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      name: nm,
      enName: `${nm} · Downtown Houston`,
      address: 'Downtown Houston Dining District',
      rating: 4.7,
      tag: 'Top-Rated Dining · Retail Hub',
      worldX: wx,
      worldZ: wz,
      restaurants: [
        { name: nm, rating: 4.8, cuisine: 'Featured Local Favorite', price: '$$', floor: 'L1 · Main Entrance', dish: "Chef's Signature Tasting", wait: '~5 min' },
        ...HOUSTON_MALL_DIRECTORY[1].restaurants.slice(0, 3),
      ],
    };
  }
  const fallback = HOUSTON_MALL_DIRECTORY[Math.abs(Math.round(wx + wz)) % HOUSTON_MALL_DIRECTORY.length];
  return {
    ...fallback,
    worldX: wx,
    worldZ: wz,
  };
}
