import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { link, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { CartUpdateRequest } from "./cart";

export const CART_SESSION_COOKIE = "naemonemo_cart";

const SESSION_TOKEN = /^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})(?:\.([0-9a-f]{64}))?$/;
const initialCart: CartUpdateRequest[] = [
  { productNo: 2155131, count: 1 },
  { productNo: 2262076, count: 1 },
  { productNo: 2265519, count: 3 },
];
// shortcut: one Node process owns the directory; use atomic shared storage for multiple instances.
const pendingByFile = new Map<string, Promise<unknown>>();
let cachedSigningKey: { directory: string; key: Promise<Buffer> } | undefined;

type ChangeCart = (cart: CartUpdateRequest[]) => CartUpdateRequest[];
export type CartSession = { cart: CartUpdateRequest[]; sessionId?: string };

function ignoreMissingFile(error: NodeJS.ErrnoException) {
  if (error.code !== "ENOENT") throw error;
}

async function loadSigningKey(directory: string) {
  const file = resolve(directory, ".session-key");
  let key = await readFile(file).catch(ignoreMissingFile);
  if (!key) {
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const candidate = randomBytes(32);
    const temporaryFile = `${file}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryFile, candidate, { flag: "wx", mode: 0o600 });
      await link(temporaryFile, file);
      key = candidate;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      key = await readFile(file);
    } finally {
      await rm(temporaryFile, { force: true }).catch(() => {});
    }
  }
  if (key.length !== 32) throw new Error("Invalid cart session signing key");
  return key;
}

function getSigningKey(directory: string) {
  if (cachedSigningKey?.directory === directory) return cachedSigningKey.key;
  const key = loadSigningKey(directory).catch((error: unknown) => {
    if (cachedSigningKey?.key === key) cachedSigningKey = undefined;
    throw error;
  });
  cachedSigningKey = { directory, key };
  return key;
}

function signInitialSession(key: Buffer, id: string) {
  return createHmac("sha256", key).update(id).digest();
}

async function readCart(file: string): Promise<CartUpdateRequest[] | undefined> {
  const source = await readFile(file, "utf8").catch(ignoreMissingFile);
  return source === undefined ? undefined : JSON.parse(source);
}

async function saveCart(file: string, cart: CartUpdateRequest[]) {
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  const temporaryFile = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryFile, JSON.stringify(cart), { flag: "wx", mode: 0o600 });
    await rename(temporaryFile, file);
  } catch (error) {
    await rm(temporaryFile, { force: true }).catch(() => {});
    throw error;
  }
}

export async function accessCartSession(cookie: string | undefined, change?: ChangeCart): Promise<CartSession> {
  const directory = resolve(/* turbopackIgnore: true */ process.env.CART_SESSION_DIR || ".data/cart-sessions");

  async function createSession() {
    const id = randomUUID();
    const key = await getSigningKey(directory);
    const sessionId = `${id}.${signInitialSession(key, id).toString("hex")}`;
    const cart = change ? change(initialCart) : initialCart;
    if (cart !== initialCart) await saveCart(resolve(directory, `${sessionId}.json`), cart);
    return { cart, sessionId };
  }

  const token = cookie?.match(SESSION_TOKEN);
  if (!cookie || !token) return createSession();

  const [, id, signature] = token;
  const file = resolve(directory, `${cookie}.json`);
  const next = (pendingByFile.get(file) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const previous = await readCart(file);
    if (!previous) {
      if (!signature) return createSession();
      const key = await getSigningKey(directory);
      if (!timingSafeEqual(signInitialSession(key, id), Buffer.from(signature, "hex"))) return createSession();
    }

    const source = previous ?? initialCart;
    const cart = change ? change(source) : source;
    if (cart !== source) await saveCart(file, cart);
    return { cart };
  });
  pendingByFile.set(file, next);
  try {
    return await next;
  } finally {
    if (pendingByFile.get(file) === next) pendingByFile.delete(file);
  }
}
