import { sql, like } from "drizzle-orm";
import {
  db,
  pool,
  chefsTable,
  dishesTable,
  ordersTable,
  orderItemsTable,
  communityPostsTable,
  type InsertDish,
  type InsertCommunityPost,
} from "@workspace/db";
import { PLATFORM_FEE, DELIVERY_FEE, round2 } from "./lib/marketplace";
import { seedChefs as chefs } from "./seed-chefs";

const SEED_POST_PREFIX = "seed_demo_";

const img = (name: string) => `images/${name}`;

const dishes: (InsertDish & { id: number })[] = [
  {
    id: 1,
    chefId: 1,
    name: "Butter Chicken",
    description:
      "Rich, creamy, and packed with flavor. Slow-cooked marinated chicken in a spiced tomato and butter sauce. Comes with a side of freshly baked garlic naan and basmati rice.",
    price: 9.5,
    image: img("meal-butter-chicken.png"),
    cuisine: "Indian",
    spiceLevel: "Medium",
    allergens: ["Dairy", "Gluten", "Nuts"],
    dietaryLabels: [],
    isVegan: false,
    quantityAvailable: 3,
    quantityTotal: 12,
    availabilityText: "Only 3 left",
    readyTime: "6:00 PM",
    restaurantComparePct: 35,
    rating: 4.9,
    ratingCount: 128,
    published: true,
    ingredients:
      "Chicken thigh, tomato, butter, cream, ginger, garlic, garam masala, fenugreek, basmati rice, naan",
    portionSize: "Serves 1-2",
    calories: 720,
  },
  {
    id: 2,
    chefId: 1,
    name: "Chicken Biryani",
    description:
      "Fragrant layered basmati rice with marinated chicken, caramelized onions, and saffron. Served with cooling raita.",
    price: 11.0,
    image: img("meal-biryani.png"),
    cuisine: "Indian",
    spiceLevel: "Medium",
    allergens: ["Dairy"],
    dietaryLabels: [],
    isVegan: false,
    quantityAvailable: 6,
    quantityTotal: 10,
    availabilityText: "Ready now",
    readyTime: "5:30 PM",
    restaurantComparePct: 30,
    rating: 4.8,
    ratingCount: 96,
    published: true,
    ingredients:
      "Basmati rice, chicken, yogurt, saffron, onion, mint, whole spices, raita",
    portionSize: "Serves 1-2",
    calories: 810,
  },
  {
    id: 3,
    chefId: 2,
    name: "Street Tacos (3)",
    description:
      "Three soft corn tortillas with slow-braised carnitas, onion, cilantro, and salsa verde. Lime on the side.",
    price: 8.0,
    image: img("meal-tacos.png"),
    cuisine: "Mexican",
    spiceLevel: "Medium",
    allergens: [],
    dietaryLabels: ["Gluten Free"],
    isVegan: false,
    quantityAvailable: 8,
    quantityTotal: 15,
    availabilityText: "Ready now",
    readyTime: "12:30 PM",
    restaurantComparePct: 40,
    rating: 4.7,
    ratingCount: 64,
    published: true,
    ingredients: "Corn tortilla, pork shoulder, onion, cilantro, salsa verde, lime",
    portionSize: "3 tacos",
    calories: 560,
  },
  {
    id: 4,
    chefId: 2,
    name: "Homemade Lasagna",
    description:
      "Layers of fresh pasta, slow-simmered beef ragu, bechamel, and three cheeses. Baked to order.",
    price: 12.0,
    image: img("meal-lasagna.png"),
    cuisine: "Italian",
    spiceLevel: "Mild",
    allergens: ["Dairy", "Gluten", "Egg"],
    dietaryLabels: [],
    isVegan: false,
    quantityAvailable: 4,
    quantityTotal: 6,
    availabilityText: "Only 4 left",
    readyTime: "6:30 PM",
    restaurantComparePct: 25,
    rating: 4.9,
    ratingCount: 51,
    published: true,
    ingredients: "Fresh pasta, ground beef, tomato, bechamel, mozzarella, parmesan, ricotta",
    portionSize: "Serves 2",
    calories: 890,
  },
  {
    id: 5,
    chefId: 3,
    name: "Pork & Chive Dumplings (12)",
    description:
      "A dozen hand-folded dumplings with pork and chives, pan-fried crisp on the bottom. Served with black vinegar dip.",
    price: 7.5,
    image: img("meal-dumplings.png"),
    cuisine: "Chinese",
    spiceLevel: "Mild",
    allergens: ["Gluten", "Soy"],
    dietaryLabels: [],
    isVegan: false,
    quantityAvailable: 10,
    quantityTotal: 20,
    availabilityText: "Ready now",
    readyTime: "6:00 PM",
    restaurantComparePct: 45,
    rating: 4.9,
    ratingCount: 154,
    published: true,
    ingredients: "Flour, pork, chives, ginger, soy, sesame oil, black vinegar",
    portionSize: "12 dumplings",
    calories: 640,
  },
  {
    id: 6,
    chefId: 4,
    name: "Rainbow Buddha Bowl",
    description:
      "Roasted sweet potato, chickpeas, quinoa, avocado, and greens with a lemon-tahini drizzle. Fully plant-based.",
    price: 10.0,
    image: img("meal-buddha-bowl.png"),
    cuisine: "Vegan",
    spiceLevel: "Mild",
    allergens: ["Sesame"],
    dietaryLabels: ["Vegan", "Gluten Free"],
    isVegan: true,
    quantityAvailable: 5,
    quantityTotal: 10,
    availabilityText: "Ready now",
    readyTime: "12:00 PM",
    restaurantComparePct: 30,
    rating: 4.7,
    ratingCount: 73,
    published: true,
    ingredients: "Sweet potato, chickpeas, quinoa, avocado, kale, tahini, lemon",
    portionSize: "Serves 1",
    calories: 610,
  },
  {
    id: 7,
    chefId: 1,
    name: "Lamb Rogan Josh",
    description:
      "Slow-braised lamb in an aromatic Kashmiri chili gravy. Still perfecting the recipe before I list it.",
    price: 13.0,
    image: img("meal-biryani.png"),
    cuisine: "Indian",
    spiceLevel: "Hot",
    allergens: ["Dairy"],
    dietaryLabels: [],
    isVegan: false,
    quantityAvailable: 0,
    quantityTotal: 8,
    availabilityText: "Draft",
    readyTime: "",
    restaurantComparePct: 30,
    rating: 0,
    ratingCount: 0,
    published: false,
    ingredients: "Lamb, yogurt, Kashmiri chili, fennel, ginger, garlic",
    portionSize: "Serves 1-2",
    calories: 760,
  },
  {
    id: 8,
    chefId: 5,
    name: "Thai Green Curry",
    description:
      "Creamy coconut green curry with chicken, Thai eggplant, and basil. Served over jasmine rice. Fragrant and gently spicy.",
    price: 10.5,
    image: img("meal-green-curry.png"),
    cuisine: "Thai",
    spiceLevel: "Medium",
    allergens: ["Fish"],
    dietaryLabels: ["Gluten Free"],
    isVegan: false,
    quantityAvailable: 6,
    quantityTotal: 12,
    availabilityText: "Ready now",
    readyTime: "6:00 PM",
    restaurantComparePct: 35,
    rating: 4.8,
    ratingCount: 54,
    published: true,
    ingredients:
      "Coconut milk, green curry paste, chicken, Thai eggplant, basil, fish sauce, jasmine rice",
    portionSize: "Serves 1-2",
    calories: 680,
  },
  {
    id: 9,
    chefId: 5,
    name: "Pad Thai with Shrimp",
    description:
      "Stir-fried rice noodles with shrimp, egg, bean sprouts, and crushed peanuts. Lime wedge on the side.",
    price: 11.0,
    image: img("meal-pad-thai.png"),
    cuisine: "Thai",
    spiceLevel: "Mild",
    allergens: ["Shellfish", "Peanuts", "Egg", "Soy"],
    dietaryLabels: [],
    isVegan: false,
    quantityAvailable: 5,
    quantityTotal: 10,
    availabilityText: "Only 5 left",
    readyTime: "6:30 PM",
    restaurantComparePct: 30,
    rating: 4.7,
    ratingCount: 33,
    published: true,
    ingredients:
      "Rice noodles, shrimp, egg, bean sprouts, peanuts, tamarind, fish sauce, lime",
    portionSize: "Serves 1",
    calories: 720,
  },
  {
    id: 10,
    chefId: 6,
    name: "Pulled Pork Sandwich",
    description:
      "12-hour smoked pork shoulder piled on a brioche bun with tangy slaw and house BBQ sauce.",
    price: 9.0,
    image: img("meal-bbq.png"),
    cuisine: "American",
    spiceLevel: "Mild",
    allergens: ["Gluten", "Egg"],
    dietaryLabels: [],
    isVegan: false,
    quantityAvailable: 8,
    quantityTotal: 16,
    availabilityText: "Ready now",
    readyTime: "5:30 PM",
    restaurantComparePct: 40,
    rating: 4.9,
    ratingCount: 71,
    published: true,
    ingredients:
      "Pork shoulder, brioche bun, cabbage, carrot, BBQ sauce, dry rub spices",
    portionSize: "1 sandwich + slaw",
    calories: 780,
  },
  {
    id: 11,
    chefId: 7,
    name: "Chicken Gyro Plate",
    description:
      "Marinated chicken with warm pita, tzatziki, Greek salad, and lemon rice. Fresh and filling.",
    price: 10.0,
    image: img("meal-gyro.png"),
    cuisine: "Mediterranean",
    spiceLevel: "Mild",
    allergens: ["Dairy", "Gluten"],
    dietaryLabels: [],
    isVegan: false,
    quantityAvailable: 7,
    quantityTotal: 12,
    availabilityText: "Ready now",
    readyTime: "12:30 PM",
    restaurantComparePct: 35,
    rating: 4.7,
    ratingCount: 42,
    published: true,
    ingredients:
      "Chicken, pita, yogurt, cucumber, tomato, red onion, olive oil, lemon, rice",
    portionSize: "Serves 1",
    calories: 650,
  },
  {
    id: 12,
    chefId: 8,
    name: "Chicken Teriyaki Bento",
    description:
      "Glazed chicken teriyaki with steamed rice, seasonal vegetables, and a side of miso. Balanced and comforting.",
    price: 11.5,
    image: img("meal-teriyaki.png"),
    cuisine: "Asian",
    spiceLevel: "Mild",
    allergens: ["Soy", "Gluten"],
    dietaryLabels: [],
    isVegan: false,
    quantityAvailable: 6,
    quantityTotal: 10,
    availabilityText: "Ready now",
    readyTime: "6:00 PM",
    restaurantComparePct: 30,
    rating: 4.8,
    ratingCount: 58,
    published: true,
    ingredients:
      "Chicken thigh, soy, mirin, sugar, ginger, rice, broccoli, carrot, miso",
    portionSize: "Serves 1",
    calories: 700,
  },
  {
    id: 13,
    chefId: 9,
    name: "Bibimbap Bowl",
    description:
      "Warm rice bowl with seasoned vegetables, bulgogi beef, a fried egg, and gochujang. Comes with two homemade banchan.",
    price: 11.0,
    image: img("meal-teriyaki.png"),
    cuisine: "Asian",
    spiceLevel: "Medium",
    allergens: ["Soy", "Egg", "Sesame"],
    dietaryLabels: [],
    isVegan: false,
    quantityAvailable: 5,
    quantityTotal: 8,
    availabilityText: "Only 5 left",
    readyTime: "6:30 PM",
    restaurantComparePct: 35,
    rating: 4.9,
    ratingCount: 39,
    published: true,
    ingredients:
      "Rice, beef, spinach, carrot, bean sprouts, mushroom, egg, gochujang, sesame oil, banchan",
    portionSize: "Serves 1",
    calories: 690,
  },
];

type SeedItem = { dishId: number; qty: number };
type SeedOrder = {
  daysAgo: number;
  status: string;
  fulfillment: "pickup" | "delivery";
  scheduledTime: string;
  customerName: string;
  tip: number;
  rewardsDiscount: number;
  allergyNote?: string;
  items: SeedItem[];
};

const dishById = new Map(dishes.map((d) => [d.id, d]));

const seedOrders: SeedOrder[] = [
  { daysAgo: 0, status: "new", fulfillment: "pickup", scheduledTime: "Today, 6:00 PM", customerName: "Alex Rivera", tip: 0, rewardsDiscount: 0, items: [{ dishId: 1, qty: 1 }] },
  { daysAgo: 0, status: "new", fulfillment: "delivery", scheduledTime: "Today, 6:30 PM", customerName: "Priya Shah", tip: 3, rewardsDiscount: 0, allergyNote: "No nuts please", items: [{ dishId: 2, qty: 2 }] },
  { daysAgo: 0, status: "cooking", fulfillment: "pickup", scheduledTime: "Today, 7:00 PM", customerName: "Jordan Lee", tip: 2, rewardsDiscount: 0, items: [{ dishId: 1, qty: 1 }, { dishId: 2, qty: 1 }] },
  { daysAgo: 0, status: "ready", fulfillment: "pickup", scheduledTime: "Today, 5:30 PM", customerName: "Sam Carter", tip: 2, rewardsDiscount: 2, items: [{ dishId: 2, qty: 1 }] },
  { daysAgo: 0, status: "completed", fulfillment: "pickup", scheduledTime: "Today, 12:30 PM", customerName: "Dana Wu", tip: 3, rewardsDiscount: 0, items: [{ dishId: 1, qty: 2 }] },
  { daysAgo: 1, status: "completed", fulfillment: "delivery", scheduledTime: "Yesterday, 6:00 PM", customerName: "Chris Novak", tip: 2, rewardsDiscount: 0, items: [{ dishId: 1, qty: 1 }] },
  { daysAgo: 2, status: "completed", fulfillment: "pickup", scheduledTime: "6:00 PM", customerName: "Taylor Brooks", tip: 5, rewardsDiscount: 0, items: [{ dishId: 2, qty: 3 }] },
  { daysAgo: 3, status: "completed", fulfillment: "pickup", scheduledTime: "6:30 PM", customerName: "Morgan Diaz", tip: 4, rewardsDiscount: 2, items: [{ dishId: 1, qty: 1 }, { dishId: 2, qty: 2 }] },
  { daysAgo: 4, status: "completed", fulfillment: "delivery", scheduledTime: "7:00 PM", customerName: "Riley Green", tip: 3, rewardsDiscount: 0, items: [{ dishId: 1, qty: 2 }] },
  { daysAgo: 5, status: "declined", fulfillment: "pickup", scheduledTime: "6:00 PM", customerName: "Pat Kim", tip: 0, rewardsDiscount: 0, items: [{ dishId: 2, qty: 1 }] },
  { daysAgo: 9, status: "completed", fulfillment: "pickup", scheduledTime: "6:00 PM", customerName: "Jamie Fox", tip: 3, rewardsDiscount: 0, items: [{ dishId: 1, qty: 2 }] },
  { daysAgo: 12, status: "completed", fulfillment: "delivery", scheduledTime: "6:30 PM", customerName: "Casey Hall", tip: 5, rewardsDiscount: 0, items: [{ dishId: 2, qty: 3 }] },
];

const communityPosts: InsertCommunityPost[] = [
  {
    clerkUserId: `${SEED_POST_PREFIX}1`,
    posterName: "Hannah M.",
    title: "Extra pan of veggie lasagna",
    description:
      "Made way too much for a dinner party. Half a tray left, still warm. Vegetarian, has dairy. First come first served!",
    servings: 4,
    area: "Longfellow",
    pickupNote: "Porch pickup on 34th Ave — text when you're close.",
    lat: 44.9418,
    lng: -93.2231,
    status: "available",
  },
  {
    clerkUserId: `${SEED_POST_PREFIX}2`,
    posterName: "Devon",
    title: "Sourdough loaf (baked this morning)",
    description:
      "My starter went wild this week and I've got a spare loaf. Crusty and tangy. Happy to share with a neighbor.",
    servings: 6,
    area: "Northeast",
    pickupNote: "Leave a note and I'll set it on the front step.",
    lat: 45.0121,
    lng: -93.2468,
    status: "available",
  },
  {
    clerkUserId: `${SEED_POST_PREFIX}3`,
    posterName: "The Alvarez family",
    title: "Big pot of black bean soup",
    description:
      "Vegan, gluten-free, mildly spiced. Bring your own container and take as much as you'd like.",
    servings: 5,
    area: "Powderhorn",
    pickupNote: "Kitchen door on the alley side, ring the bell.",
    lat: 44.9403,
    lng: -93.2585,
    status: "available",
  },
  {
    clerkUserId: `${SEED_POST_PREFIX}4`,
    posterName: "Priya",
    title: "Homemade chocolate chip cookies",
    description:
      "Baked two dozen for a bake sale that got cancelled. Contains gluten, eggs, dairy. Come grab a bag!",
    servings: 8,
    area: "Uptown",
    pickupNote: "Apartment lobby — I'll meet you at the door.",
    lat: 44.9553,
    lng: -93.2977,
    status: "available",
  },
  {
    clerkUserId: `${SEED_POST_PREFIX}5`,
    posterName: "Sam & Kenji",
    title: "Garden tomatoes + fresh basil",
    description:
      "Our garden is overflowing. Bags of ripe tomatoes and a big bunch of basil to give away before they turn.",
    servings: 3,
    area: "Seward",
    pickupNote: "Set out on the bench by the front gate all afternoon.",
    lat: 44.9631,
    lng: -93.2321,
    status: "available",
  },
];

async function seed() {
  console.log("Clearing existing data...");
  await db.execute(
    sql`TRUNCATE TABLE ${orderItemsTable}, ${ordersTable}, ${dishesTable}, ${chefsTable} RESTART IDENTITY CASCADE`,
  );
  await db
    .delete(communityPostsTable)
    .where(like(communityPostsTable.clerkUserId, `${SEED_POST_PREFIX}%`));

  console.log(`Inserting ${chefs.length} chefs...`);
  await db.insert(chefsTable).values(chefs);

  console.log(`Inserting ${dishes.length} dishes...`);
  await db.insert(dishesTable).values(dishes);

  // Explicit IDs bypass the serial sequences — resync them so future
  // inserts (chef applications, new dishes) don't collide on the PK.
  await db.execute(
    sql`SELECT setval(pg_get_serial_sequence('chefs', 'id'), (SELECT COALESCE(MAX(id), 1) FROM chefs))`,
  );
  await db.execute(
    sql`SELECT setval(pg_get_serial_sequence('dishes', 'id'), (SELECT COALESCE(MAX(id), 1) FROM dishes))`,
  );

  console.log(`Inserting ${seedOrders.length} orders...`);
  for (const so of seedOrders) {
    const subtotal = round2(
      so.items.reduce((s, it) => {
        const dish = dishById.get(it.dishId)!;
        return s + dish.price * it.qty;
      }, 0),
    );
    const deliveryFee = so.fulfillment === "delivery" ? DELIVERY_FEE : 0;
    const total = round2(
      subtotal + PLATFORM_FEE + deliveryFee + so.tip - so.rewardsDiscount,
    );
    const placedAt = new Date();
    placedAt.setDate(placedAt.getDate() - so.daysAgo);
    placedAt.setHours(12, 0, 0, 0);

    const [order] = await db
      .insert(ordersTable)
      .values({
        chefId: 1,
        customerName: so.customerName,
        status: so.status,
        fulfillment: so.fulfillment,
        scheduledTime: so.scheduledTime,
        subtotal,
        platformFee: PLATFORM_FEE,
        deliveryFee,
        tip: so.tip,
        rewardsDiscount: so.rewardsDiscount,
        total,
        allergyNote: so.allergyNote ?? null,
        pickupArea: "Maple Grove",
        placedAt,
      })
      .returning();

    await db.insert(orderItemsTable).values(
      so.items.map((it) => {
        const dish = dishById.get(it.dishId)!;
        return {
          orderId: order.id,
          dishId: dish.id,
          name: dish.name,
          image: dish.image,
          quantity: it.qty,
          unitPrice: dish.price,
          spiceLevel: dish.spiceLevel,
        };
      }),
    );
  }

  console.log(`Inserting ${communityPosts.length} community posts...`);
  await db.insert(communityPostsTable).values(communityPosts);

  console.log("Seed complete.");
  await pool.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
