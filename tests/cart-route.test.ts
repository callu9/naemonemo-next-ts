import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import { NextRequest } from "next/server";
import { DELETE, GET, PUT } from "../src/app/api/cart/route";
import type { CartItem } from "../src/lib/cart";
import { getProducts } from "../src/lib/catalog";

const apiUrl = "https://demo.example/api/cart";
const jacket = 2160141;
const pajamas = 1866581;
const seed = 2155131;
const originalSessionDirectory = process.env.CART_SESSION_DIR;
let sessionDirectory: string;
const execFileAsync = promisify(execFile);

before(async () => {
  sessionDirectory = await mkdtemp(join(tmpdir(), "naemonemo-cart-route-"));
  process.env.CART_SESSION_DIR = sessionDirectory;
});

after(async () => {
  if (originalSessionDirectory === undefined) delete process.env.CART_SESSION_DIR;
  else process.env.CART_SESSION_DIR = originalSessionDirectory;
  await rm(sessionDirectory, { recursive: true, force: true });
});

function getCart(cookie?: string, query = "") {
  return GET(new NextRequest(apiUrl + query, { headers: cookie ? { cookie } : {} }));
}

function updateCart(cookie: string, body: string, contentType = "application/json") {
  return PUT(new NextRequest(apiUrl, {
    method: "PUT",
    headers: { cookie, "content-type": contentType },
    body,
  }));
}

function deleteItems(cookie: string, query: string) {
  return DELETE(new NextRequest(apiUrl + query, { method: "DELETE", headers: { cookie } }));
}

function sessionCookie(response: Response) {
  const header = response.headers.get("set-cookie");
  assert.ok(header);
  return header.split(";")[0];
}

async function openSession() {
  const response = await getCart();
  assert.equal(response.status, 200);
  return sessionCookie(response);
}

async function storedCarts() {
  return (await readdir(sessionDirectory)).filter((name) => name.endsWith(".json"));
}

test("a fresh session writes nothing until a cart change", async () => {
  const filesBefore = await storedCarts();
  const cookies = await Promise.all(Array.from({ length: 30 }, openSession));
  assert.equal(new Set(cookies).size, 30);

  const cookie = cookies[0];
  const response = await getCart(cookie, "?type=count");
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(await response.json(), 3);
  assert.equal((await updateCart(cookie, JSON.stringify({ productNo: seed, count: 1 }))).status, 200);
  assert.equal((await deleteItems(cookie, `?productNo=${jacket}`)).status, 200);
  assert.deepEqual(await storedCarts(), filesBefore);

  assert.equal((await updateCart(cookie, JSON.stringify({ productNo: jacket, count: 1 }))).status, 200);
  assert.equal((await storedCarts()).length, filesBefore.length + 1);
});

test("a read-only cookie from a previous process keeps both concurrent first changes", async () => {
  const filesBefore = await storedCarts();
  const { stdout } = await execFileAsync(process.execPath, ["--import", "tsx", "-e", `
    const { NextRequest } = require("next/server");
    const { GET } = require("./src/app/api/cart/route.ts");
    GET(new NextRequest("https://demo.example/api/cart")).then((response) => {
      process.stdout.write(response.headers.get("set-cookie").split(";")[0]);
    });
  `]);
  assert.deepEqual(await storedCarts(), filesBefore);

  const responses = await Promise.all([
    updateCart(stdout, JSON.stringify({ productNo: jacket, count: 2 })),
    updateCart(stdout, JSON.stringify({ productNo: pajamas, count: 3 })),
  ]);
  assert.ok(responses.every((response) => response.status === 200));
  assert.ok(responses.every((response) => response.headers.get("set-cookie") === null));
  assert.equal((await storedCarts()).length, filesBefore.length + 1);
  const cart: CartItem[] = await (await getCart(stdout)).json();
  assert.equal(cart.find((item) => item.productNo === jacket)?.count, 2);
  assert.equal(cart.find((item) => item.productNo === pajamas)?.count, 3);
});

test("a cart saved under an existing UUID cookie remains readable and updatable", async () => {
  const olderId = randomUUID();
  const cookie = `naemonemo_cart=${olderId}`;
  await writeFile(join(sessionDirectory, `${olderId}.json`), JSON.stringify([{ productNo: jacket, count: 2 }]));

  const previous = await getCart(cookie);
  assert.equal(previous.headers.get("set-cookie"), null);
  const persisted: CartItem[] = await previous.json();
  assert.equal(persisted.length, 1);
  assert.equal(persisted[0].count, 2);
  const changed = await updateCart(cookie, JSON.stringify({ productNo: jacket, count: 3 }));
  assert.equal(changed.headers.get("set-cookie"), null);
  const current: CartItem[] = await (await getCart(cookie)).json();
  assert.equal(current[0].count, 3);
});

test("cart route isolates independent sessions and reloads the same session's changes", async () => {
  const [first, second] = await Promise.all([getCart(), getCart()]);
  assert.equal(first.status, 200);
  assert.match(first.headers.get("cache-control") ?? "", /private.*no-store/);
  const header = first.headers.get("set-cookie") ?? "";
  assert.match(header, /HttpOnly/i);
  assert.match(header, /Secure/i);
  assert.match(header, /SameSite=Strict/i);
  assert.match(header, /Path=\/api\/cart/i);
  const firstCookie = sessionCookie(first);
  const secondCookie = sessionCookie(second);
  assert.notEqual(firstCookie, secondCookie);

  const initial: CartItem[] = await first.json();
  assert.equal(initial.length, 3);
  assert.deepEqual(await second.json(), initial);

  const added = await updateCart(firstCookie, JSON.stringify({ productNo: jacket, count: 2 }));
  assert.equal(added.status, 200);
  const expectedProduct = getProducts([152], 0, 100).data.find((product) => product.productNo === jacket);
  assert.ok(expectedProduct);
  assert.deepEqual((await added.json()).at(-1), { ...expectedProduct, count: 2 });

  const otherDeletion = await deleteItems(secondCookie, `?productNo=${jacket}`);
  assert.equal(otherDeletion.status, 200);
  assert.deepEqual(await otherDeletion.json(), initial);
  const reloaded = await getCart(firstCookie);
  assert.equal(reloaded.headers.get("set-cookie"), null);
  const current: CartItem[] = await reloaded.json();
  assert.equal(current.find((item) => item.productNo === jacket)?.count, 2);
  assert.equal(await (await getCart(firstCookie, "?type=count")).json(), 4);

  await deleteItems(firstCookie, `?productNo=${seed}`);
  const afterDeletion: CartItem[] = await (await getCart(firstCookie)).json();
  assert.equal(afterDeletion.length, 3);
  const deleteAll = new URLSearchParams(afterDeletion.map(({ productNo }) => ["productNo", String(productNo)]));
  assert.equal((await deleteItems(firstCookie, `?${deleteAll}`)).status, 200);
  assert.deepEqual(await (await getCart(firstCookie)).json(), []);
  assert.deepEqual(await (await getCart(secondCookie)).json(), initial);
});

test("an unrecognized cookie is rotated instead of accepting a caller-chosen session", async () => {
  const issued = await openSession();
  const unknown = `${issued.split("=")[0]}=${randomUUID()}`;
  const response = await getCart(unknown);
  assert.equal(response.status, 200);
  assert.notEqual(sessionCookie(response), unknown);
  assert.equal((await response.json()).length, 3);
});

test("an invalid initial signature cannot claim a session file", async () => {
  const issued = await openSession();
  const altered = issued.slice(0, -1) + (issued.at(-1) === "0" ? "1" : "0");
  const response = await updateCart(altered, JSON.stringify({ productNo: jacket, count: 1 }));
  assert.equal(response.status, 200);
  assert.notEqual(sessionCookie(response), altered);
  assert.equal((await (await getCart(issued)).json()).length, 3);
});

test("cart route rejects invalid input and missing products without changing the cart", async () => {
  const cookie = await openSession();
  const before = await (await getCart(cookie)).json();

  for (const body of [
    "{",
    "null",
    JSON.stringify({ productNo: "2160141", count: 1 }),
    JSON.stringify({ productNo: jacket, count: 0 }),
    JSON.stringify({ productNo: jacket, count: 1.5 }),
    JSON.stringify({ productNo: jacket, count: 1000 }),
    JSON.stringify({ productNo: jacket, count: 1, price: 1 }),
  ]) {
    assert.equal((await updateCart(cookie, body)).status, 400);
  }
  assert.equal((await updateCart(cookie, "{}", "text/plain")).status, 415);
  assert.equal((await updateCart(cookie, JSON.stringify({ productNo: 1, count: 1 }))).status, 404);
  assert.equal((await deleteItems(cookie, "")).status, 400);
  assert.equal((await deleteItems(cookie, "?productNo=1e3")).status, 400);
  assert.equal((await deleteItems(cookie, `?productNo=${seed}&productNo=1`)).status, 404);
  assert.equal((await getCart(cookie, "?type=invalid")).status, 400);
  assert.deepEqual(await (await getCart(cookie)).json(), before);
});

test("concurrent updates to one session preserve both products", async () => {
  const cookie = await openSession();
  const results = await Promise.all([
    updateCart(cookie, JSON.stringify({ productNo: jacket, count: 1 })),
    updateCart(cookie, JSON.stringify({ productNo: pajamas, count: 3 })),
  ]);
  assert.ok(results.every((response) => response.status === 200));
  const cart: CartItem[] = await (await getCart(cookie)).json();
  assert.equal(cart.find((item) => item.productNo === jacket)?.count, 1);
  assert.equal(cart.find((item) => item.productNo === pajamas)?.count, 3);
});
