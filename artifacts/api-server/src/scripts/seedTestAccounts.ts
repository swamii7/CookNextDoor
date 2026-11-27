import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "@workspace/db";

const fixture = "cooknextdoor-development-accounts";
type Credentials = { role: string; name: string; email: string; password: string };
type ClerkUser = { id: string; password_enabled: boolean; private_metadata?: Record<string, unknown> };

export async function seedTestAccounts() {
  const key = process.env.CLERK_SECRET_KEY;
  if (!key?.startsWith("sk_test_") || process.env.NODE_ENV === "production" || process.env.REPLIT_DEPLOYMENT === "1") {
    throw new Error("This seed requires development Clerk keys and a development environment.");
  }
  // Run from the workspace root. Credentials remain excluded from Git and deployment.
  const outputDir = path.resolve(".local/outputs");
  await mkdir(outputDir, { recursive: true, mode: 0o700 });
  const credentialsPath = path.join(outputDir, "cooknextdoor-test-accounts.json");
  let credentials: Credentials[] = [];
  try { credentials = JSON.parse(await readFile(credentialsPath, "utf8")); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }

  async function clerk(endpoint: string, body?: unknown) {
    const response = await fetch(`https://api.clerk.com/v1/${endpoint}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) {
      // Do not log bodies, keys, passwords, or identity-provider response payloads.
      const error = await response.json() as { errors?: { code: string }[] };
      throw new Error(`Clerk request failed (${response.status}): ${error.errors?.map(e => e.code).join(", ") ?? "unknown"}`);
    }
    return response.json();
  }

  const accountIds: string[] = [];
  for (const role of ["chef", "customer"]) {
    for (let number = 1; number <= 5; number++) {
      const email = `cnd.${role}${number}+clerk_test@example.com`;
      const name = `Test ${role === "chef" ? "Chef" : "Customer"} ${number}`;
      const users = await clerk(`users?email_address=${encodeURIComponent(email)}`) as ClerkUser[];
      if (users.length > 1) throw new Error("Ambiguous fixture identity; stopped without modifying it.");
      let user = users[0];
      if (user && user.private_metadata?.fixture !== fixture) {
        throw new Error("An existing non-fixture identity uses the test address; refusing to modify it.");
      }
      if (!user) {
        const entry = { role, name, email, password: `${randomBytes(24).toString("base64url")}!aA7` };
        // Save before creating the identity so a later database failure is recoverable.
        credentials = credentials.filter(row => row.email !== email);
        credentials.push(entry);
        await writeFile(credentialsPath, JSON.stringify(credentials, null, 2), { mode: 0o600 });
        user = await clerk("users", {
          email_address: [email], password: entry.password,
          first_name: "Test", last_name: `${role === "chef" ? "Chef" : "Customer"} ${number}`,
          private_metadata: { fixture, testRole: role },
        }) as ClerkUser;
      }
      if (!user.password_enabled || !credentials.some(row => row.email === email)) {
        throw new Error("Fixture login credentials unavailable; no password or ownership changes made.");
      }
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          "INSERT INTO market_profiles (user_id, name, phone) VALUES ($1, $2, '') ON CONFLICT (user_id) DO NOTHING",
          [user.id, name],
        );
        if (role === "chef") {
          await client.query(
            `INSERT INTO chefs (clerk_user_id, name, kitchen_name, status, bio, contact_email,
              pickup_area, address, lat, lng, approx_lat, approx_lng)
             VALUES ($1, $2, $3, 'approved', 'Development test kitchen — not a real food business.',
              $4, 'Dadar, Mumbai', 'Test pickup location — do not travel', 19.0176, 72.8562, 19.018, 72.856)
             ON CONFLICT (clerk_user_id) DO NOTHING`,
            [user.id, name, `Test Kitchen ${number}`, email],
          );
        }
        await client.query("COMMIT");
      } catch (error) { await client.query("ROLLBACK"); throw error; }
      finally { client.release(); }
      accountIds.push(user.id);
    }
  }
  const result = await pool.query(
    `SELECT (SELECT count(*)::int FROM market_profiles WHERE user_id = ANY($1::text[])) AS profiles,
            (SELECT count(*)::int FROM chefs WHERE clerk_user_id = ANY($1::text[])) AS chefs`,
    [accountIds],
  );
  if (result.rows[0].profiles !== 10 || result.rows[0].chefs !== 5) throw new Error("Fixture verification failed.");
  const guide = [
    "COOK NEXT DOOR — DEVELOPMENT TEST ACCOUNTS",
    "Private test credentials. Do not share publicly or use on the published app.",
    "Use email/password sign-in. On mobile, choose Sign in with email or Google.",
    "If Clerk requests an email test code for these +clerk_test addresses, use 424242.",
    "This code belongs to Clerk development testing, not the unfinished SMS login.",
    "Chef profiles have no menu dishes yet. Add dishes through each chef portal.",
    "Phone numbers are blank. No payments, payouts, or real food fulfilment are enabled.",
    "",
    ...credentials.map(row => `${row.name} (${row.role})\nEmail: ${row.email}\nPassword: ${row.password}\n`),
  ].join("\n");
  await writeFile(path.join(outputDir, "Cook-Next-Door-Test-Accounts.txt"), guide, { mode: 0o600 });
  console.log("Verified 10 password-enabled development identities, 10 profiles and 5 linked chef profiles. Credentials saved privately in .local/outputs.");
}
