import assert from "node:assert/strict";
import test from "node:test";
import { addressLine, mapPoint, shipping } from "./shipping.ts";

const DI = "https://www.google.com/maps/search/?api=1&query=-6.914744%2C107.60981";
test("berbagai bentuk titik menjadi tautan yang sama", async () => {
  globalThis.fetch = (async () => { throw new Error("tidak boleh menghubungi siapa pun"); }) as typeof fetch;
  for (const v of ["-6.914744, 107.609810", "(-6.914744,107.609810)", "https://www.google.com/maps?q=-6.914744,107.609810", "https://www.google.com/maps/@0,0,17z/data=!3d-6.914744!4d107.609810", "https://www.google.co.id/maps/search/-6.914744,+107.609810", "https://maps.google.com/?q=loc:-6.914744%2C107.609810", DI]) assert.equal((await mapPoint(v)).url, DI, v);
});
test("tautan pendek dibuka, tetapi tidak pernah keluar dari Google Maps", async () => {
  const jalan: string[] = [], ke = (to: string | null, status = 302) => { jalan.length = 0; globalThis.fetch = (async (u: any) => { jalan.push(String(u)); return new Response(null, { status, headers: to ? { location: to } : {} }); }) as typeof fetch; };
  ke("https://www.google.com/maps/place/X/@-6.914744,107.609810,17z"); assert.equal((await mapPoint("Rumah Raka\nhttps://maps.app.goo.gl/abc")).url, DI);
  ke("https://maps.google.com?q=Gedung+Sate,+Bandung&ftid=0x1:0x2"); assert.deepEqual(await mapPoint("https://maps.app.goo.gl/abc"), { url: "https://maps.app.goo.gl/abc", q: "Gedung Sate, Bandung" });
  ke("http://169.254.169.254/latest/meta-data"); await mapPoint("https://maps.app.goo.gl/abc"); assert.deepEqual(jalan, ["https://maps.app.goo.gl/abc"]);
  ke(null, 404); await assert.rejects(mapPoint("https://maps.app.goo.gl/salah"), /tidak ditemukan/);
  globalThis.fetch = (async () => { throw new Error("putus"); }) as typeof fetch; assert.equal((await mapPoint("https://maps.app.goo.gl/abc")).q, "");
});
test("yang bukan titik Google Maps di Indonesia ditolak", async () => {
  for (const v of ["", null, "rumah saya", "https://jahat.id/maps?q=-6.9,107.6", "https://google.com.jahat.id/maps?q=-6.9,107.6", "https://www.google.com/search?q=-6.9,107.6", "https://www.google.com/maps", "javascript:alert(1)", "107.6, -6.9", "40.7,-74.0"]) await assert.rejects(mapPoint(v), (e: any) => e.status === 400, String(v));
});
test("alamat harus lengkap", () => {
  const b = { street: "Jl. Melati No. 8", district: "Coblong", city: "Bandung", province: "Jawa Barat", postal: "40132", landmark: "Pagar hijau" };
  assert.equal(addressLine(shipping(b)), "Jl. Melati No. 8, Kec. Coblong, Bandung, Jawa Barat 40132 (Patokan: Pagar hijau)");
  for (const over of [{ street: "Jl." }, { district: "" }, { city: undefined }, { province: "Atlantis" }, { postal: "0123" }, { postal: "4013a" }]) assert.throws(() => shipping({ ...b, ...over }), (e: any) => e.status === 400);
});
