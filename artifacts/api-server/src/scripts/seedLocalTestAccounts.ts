import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pool } from "@workspace/db";
import { hashPassword } from "../lib/test-auth";

export async function seedLocalTestAccounts() {
  if (process.env.NODE_ENV === "production" || process.env.REPLIT_DEPLOYMENT === "1") throw Error("Development only");
  const dir = ".local/outputs";
  const credentialsPath = `${dir}/local-test-logins.json`;
  await mkdir(dir, { recursive: true, mode: 0o700 });
  type Entry = { loginId: string; password: string; role: string };
  let credentials: Entry[] = [];
  try { credentials = JSON.parse(await readFile(credentialsPath, "utf8")); }
  catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const role of ["chef", "customer"]) for (let i = 1; i <= 5; i++) {
      const loginId = `${role}${i}`;
      const existing = await client.query("SELECT user_id FROM test_auth_accounts WHERE login_id=$1", [loginId]);
      if (existing.rowCount) {
        if (!credentials.some(c => c.loginId === loginId)) throw Error("Existing account credentials unavailable; refusing to reset");
        continue;
      }
      const entry = credentials.find(c => c.loginId === loginId) ?? { loginId, role, password: randomBytes(15).toString("base64url") };
      if (!credentials.includes(entry)) credentials.push(entry);
      await writeFile(credentialsPath, JSON.stringify(credentials, null, 2), { mode: 0o600 });
      const id = `localtest_${randomUUID()}`;
      const name = `Test ${role === "chef" ? "Chef" : "Customer"} ${i}`;
      await client.query("INSERT INTO test_auth_accounts (user_id,login_id,name,role,password_hash) VALUES ($1,$2,$3,$4,$5)",
        [id, loginId, name, role, await hashPassword(entry.password)]);
      await client.query("INSERT INTO market_profiles (user_id,name,phone) VALUES ($1,$2,'')", [id, name]);
      if (role === "chef") await client.query(
        `INSERT INTO chefs (clerk_user_id,name,kitchen_name,status,bio,contact_email,pickup_area,address,lat,lng,approx_lat,approx_lng)
         VALUES ($1,$2,$3,'approved','Development test kitchen — not a real food business.',$4,
         'Dadar, Mumbai','Test pickup location — do not travel',19.0176,72.8562,19.018,72.856)`,
        [id, name, `Test Kitchen ${i}`, `${loginId}@example.invalid`]);
    }
    await client.query("COMMIT");
  } catch(e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
  await writeFile(`${dir}/Cook-Next-Door-Local-Test-Logins.txt`, [
    "COOK NEXT DOOR — PRIVATE DEVELOPMENT TEST LOGINS",
    "Use Login ID and password on the website or mobile sign-in screen.",
    "No Clerk or OTP required. Preview only; disabled in production.",
    "These are test accounts, not real food businesses. No real payments or payouts.",
    "Chef menus start empty; add test dishes and availability through the chef portal.",
    "Do not post these passwords publicly.",
    "",
    ...credentials.map(c => `${c.role.toUpperCase()}\nLogin ID: ${c.loginId}\nPassword: ${c.password}\n`),
  ].join("\n"), { mode: 0o600 });
  console.log("Created or verified 5 local chef and 5 local customer accounts. Credentials saved privately.");
}
