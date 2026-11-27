import { and, eq, isNull, sql } from "drizzle-orm";
import { db, chefsTable, dishesTable, communityPostsTable } from "@workspace/db";
import { seedChefs } from "../seed-chefs";

const kitchens = [
  { name: "Demo · Asha's Marathi Kitchen", area: "Dadar West, Mumbai", lat: 19.018, lng: 72.843, cuisine: "Maharashtrian" },
  { name: "Demo · Meera's Breakfast Kitchen", area: "Matunga, Mumbai", lat: 19.027, lng: 72.855, cuisine: "South Indian" },
  { name: "Demo · Hetal's Home Kitchen", area: "Ghatkopar, Mumbai", lat: 19.086, lng: 72.909, cuisine: "Gujarati" },
  { name: "Demo · Arjun's Punjabi Kitchen", area: "Bandra West, Mumbai", lat: 19.060, lng: 72.836, cuisine: "North Indian" },
  { name: "Demo · Ayesha's Biryani Kitchen", area: "Andheri West, Mumbai", lat: 19.136, lng: 72.829, cuisine: "Hyderabadi" },
];
const meals = [
  { kitchen: 0, name: "Kanda Poha", price: 80, image: "india-poha.jpg", spice: "Mild", vegan: true, allergens: ["Peanuts"], description: "Light, fluffy poha with onion, peanuts, curry leaves and a squeeze of lime. A Mumbai breakfast favourite.", ingredients: "Flattened rice, onion, peanuts, curry leaves, turmeric, lime", portion: "One breakfast portion" },
  { kitchen: 0, name: "Mumbai Pav Bhaji", price: 140, image: "india-pav-bhaji.jpg", spice: "Medium", vegan: false, allergens: ["Wheat", "Milk"], description: "Slow-mashed vegetable bhaji with buttery pav, chopped onion and lime.", ingredients: "Potato, tomato, peas, cauliflower, butter, wheat pav, spices", portion: "Bhaji with two pav" },
  { kitchen: 1, name: "Idli Sambar", price: 100, image: "india-idli-sambar.jpg", spice: "Mild", vegan: true, allergens: [], description: "Soft steamed idlis served with vegetable sambar and coconut chutney.", ingredients: "Rice, urad dal, toor dal, vegetables, coconut, curry leaves", portion: "Four idlis with sambar and chutney" },
  { kitchen: 2, name: "Khaman Dhokla", price: 120, image: "india-dhokla.jpg", spice: "Mild", vegan: true, allergens: ["Mustard"], description: "Fluffy Gujarati khaman with a mustard-seed tempering and fresh green chutney.", ingredients: "Gram flour, mustard seeds, curry leaves, coriander, green chilli", portion: "Six pieces with chutney" },
  { kitchen: 3, name: "Butter Chicken", price: 260, image: "meal-butter-chicken.png", spice: "Medium", vegan: false, allergens: ["Milk", "Cashews", "Wheat"], description: "Tender chicken in a rich tomato, butter and cream gravy, served with two rotis.", ingredients: "Chicken, tomato, butter, cream, cashews, spices, wheat roti", portion: "One portion with two rotis" },
  { kitchen: 4, name: "Chicken Dum Biryani", price: 240, image: "meal-biryani.png", spice: "Hot", vegan: false, allergens: ["Milk"], description: "Fragrant basmati rice and marinated chicken cooked dum-style, with cooling raita.", ingredients: "Basmati rice, chicken, yoghurt, onion, mint, whole spices", portion: "One generous portion with raita" },
];

/** Non-destructive migration: archive only canonical unowned demos, never orders. */
export async function seedMumbaiPreview() {
  await db.transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(48219371)`);
    // Old demo chef records remain intact for historic order references.
    for (const old of seedChefs) {
      const archived = await tx.update(chefsTable).set({ status: "archived" }).where(and(
        eq(chefsTable.id, old.id!), eq(chefsTable.name, old.name), isNull(chefsTable.clerkUserId),
        eq(chefsTable.status, "approved"),
      )).returning({ id: chefsTable.id });
      if (archived.length) {
        await tx.update(dishesTable).set({ published: false }).where(eq(dishesTable.chefId, archived[0].id));
      }
    }
    // Seed identities are not real users; retire their old US community examples.
    await tx.update(communityPostsTable).set({ status: "removed" })
      .where(sql`${communityPostsTable.clerkUserId} IN ('seed_demo_1', 'seed_demo_2', 'seed_demo_3', 'seed_demo_4', 'seed_demo_5')`);
    for (const table of ["chefs", "dishes"]) {
      await tx.execute(sql.raw(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1), EXISTS(SELECT 1 FROM ${table}))`));
    }
    for (let i = 0; i < kitchens.length; i++) {
      const kitchen = kitchens[i];
      let [chef] = await tx.select().from(chefsTable).where(and(eq(chefsTable.name, kitchen.name), isNull(chefsTable.clerkUserId)));
      if (!chef) {
        [chef] = await tx.insert(chefsTable).values({
          name: kitchen.name, tagline: `${kitchen.cuisine} home-style food · Sample kitchen`,
          bio: "A fictional kitchen for the Mumbai launch preview. Not a real seller. Ordering is not open.",
          pickupArea: kitchen.area, address: `Sample location only — ${kitchen.area}`,
          lat: kitchen.lat, lng: kitchen.lng, approxLat: kitchen.lat, approxLng: kitchen.lng,
          status: "approved", verified: false, kitchenVerified: false, idVerified: false, foodHandlerCertified: false,
          coverImage: "images/kitchen.png", pickupInstructions: "Demo only — do not travel to this location.",
        }).returning();
      }
      for (const meal of meals.filter(item => item.kitchen === i)) {
        const [existing] = await tx.select({ id: dishesTable.id }).from(dishesTable)
          .where(and(eq(dishesTable.chefId, chef.id), eq(dishesTable.name, meal.name)));
        const category = meal.name === "Kanda Poha" || meal.name === "Idli Sambar" ? "Breakfast"
          : meal.name === "Mumbai Pav Bhaji" ? "Fast Food"
          : meal.name === "Khaman Dhokla" ? "Snacks" : "Meals";
        if (existing) {
          await tx.update(dishesTable).set({ category }).where(eq(dishesTable.id, existing.id));
          continue;
        }
        await tx.insert(dishesTable).values({
          chefId: chef.id, name: meal.name, description: `${meal.description} Demo menu — indicative pricing.`,
          price: meal.price, currency: "INR", image: `images/${meal.image}`, cuisine: kitchen.cuisine,
          spiceLevel: meal.spice, allergens: meal.allergens, isVegan: meal.vegan,
          category,
          dietaryLabels: meal.vegan ? ["Vegan", "Vegetarian"] : meal.kitchen <= 2 ? ["Vegetarian"] : ["Non-vegetarian"],
          ingredients: meal.ingredients, portionSize: meal.portion,
          quantityAvailable: 10, quantityTotal: 10, published: true,
          availabilityText: "Mumbai launch preview", readyTime: "Ordering opens soon",
        });
      }
    }
  });
}
