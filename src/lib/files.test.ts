import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

registerHooks({ resolve: (name, context, next) => (name === "server-only" ? { url: "data:text/javascript,", shortCircuit: true } : next(name, context)) });
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "";
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "djw-"));
process.on("exit", () => rmSync(process.env.DATA_DIR!, { recursive: true, force: true }));
const { query } = await import("./db.ts");
const { cleanFiles, saveImage } = await import("./files.ts");

test("hanya unggahan lama yang tidak dirujuk di mana pun yang dihapus", async () => {
  const png = Buffer.alloc(32); Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png); png.writeUInt32BE(9, 16); png.writeUInt32BE(9, 20);
  const add = async () => (await saveImage(new File([png], "a.png"), 1)).id, onDisk = (id: string) => existsSync(path.join(process.env.DATA_DIR!, "files", id));
  const fresh = await add(), stray = await add(), design = await add(), receipt = await add(), proof = await add(), kit = await add(), photo = await add(), draft = await add();
  await query("UPDATE files SET created_at=NOW() - INTERVAL '8 days' WHERE id <> $1", [fresh]);
  const user = randomUUID(), order = randomUUID(), item = randomUUID();
  await query("INSERT INTO users (id) VALUES ($1)", [user]);
  await query("INSERT INTO orders (id,order_number,user_id,segment,target_date,total_budget,total_price,qty,packaging,receipt) VALUES ($1,$2,$3,'WEDDING','2030-01-01',1,1,1,(SELECT code FROM packagings LIMIT 1),$4)", [order, `F-${user.slice(0, 8)}`, user, JSON.stringify({ photos: [receipt] })]);
  await query("INSERT INTO order_items (id,order_id,position,sku_id,technique,size,design) SELECT $1,$2,0,id,techniques->0->>'code','M',$3 FROM skus LIMIT 1", [item, order, JSON.stringify({ logo: { id: design } })]);
  await query("INSERT INTO design_proofs (id,order_id,item_id,prompt_context,mockup_url,print_file_url,qa_score,qa_flags,spelling_approved,is_locked) VALUES ($1,$2,$3,'{}','',$4,100,'[]',TRUE,TRUE)", [randomUUID(), order, item, `/api/v1/files/${proof}`]);
  await query("INSERT INTO brand_kits (id,user_id,name,logo_id,ink,accent,font) VALUES ($1,$2,'Uji',$3,'#000000','#000000','serif')", [randomUUID(), user, kit]);
  await query("UPDATE skus SET image=$1 WHERE code='mug'", [`/api/v1/files/${photo}`]);
  await query("INSERT INTO content (section,draft) VALUES ('uji',$1)", [JSON.stringify({ image: `/api/v1/files/${draft}` })]);
  try {
    await cleanFiles();
    assert.equal(onDisk(stray), false); assert.equal((await query("SELECT 1 FROM files WHERE id=$1", [stray])).length, 0);
    for (const [name, id] of Object.entries({ fresh, design, receipt, proof, kit, photo, draft })) { assert.ok(onDisk(id), name); assert.equal((await query("SELECT 1 FROM files WHERE id=$1", [id])).length, 1, name); }
  } finally { await query("DELETE FROM content WHERE section='uji'"); await query("UPDATE skus SET image=NULL WHERE code='mug'"); }
});
