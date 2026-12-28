import assert from "node:assert/strict";
import test from "node:test";
import { pieces, replyOf } from "./chat.ts";

test("bentuk jawaban n8n yang umum terbaca, sisanya dianggap kosong", () => {
  for (const raw of ['{"output":" Halo "}', '[{"output":"Halo"}]', '{"text":"Halo"}', '"Halo"', "Halo"]) assert.equal(replyOf(raw), "Halo", raw);
  for (const raw of ["", "{}", "[]", "null", "42", '{"output":{"a":1}}']) assert.equal(replyOf(raw), "", raw);
  assert.equal(replyOf("a".repeat(9000)).length, 4000);
});
test("tautan aman saja yang bisa diklik", () => {
  assert.deepEqual(pieces("Lihat [katalog](/catalog) atau https://merch.dijiwa.web.id/terms. **Penting**"), [{ text: "Lihat " }, { text: "katalog", href: "/catalog" }, { text: " atau " }, { text: "https://merch.dijiwa.web.id/terms", href: "https://merch.dijiwa.web.id/terms" }, { text: ". " }, { text: "Penting", bold: true }]);
  for (const s of ["[x](javascript:alert(1))", "[x](//jahat.id)", "[x](http://jahat.id)", "<img src=x onerror=alert(1)>"]) assert.ok(pieces(s).every((p) => !p.href), s);
});
