import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { CartUpdateRequest } from "./cart";

export const CART_SESSION_COOKIE = "naemonemo_cart";

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const initialCart: CartUpdateRequest[] = [
  { productNo: 2155131, count: 1 },
  { productNo: 2262076, count: 1 },
  { productNo: 2265519, count: 3 },
];
// shortcut: one Node process owns the directory; use atomic shared storage for multiple instances.
const pendingByFile = new Map<string, Promise<unknown>>();

type ChangeCart = (cart: CartUpdateRequest[]) => CartUpdateRequest[];
export type CartSession = { cart: CartUpdateRequest[]; sessionId?: string };

async function readCart(file: string): Promise<CartUpdateRequest[] | undefined> {
  const source = await readFile(file, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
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
    const sessionId = randomUUID();
    const cart = change ? change(initialCart) : initialCart;
    await saveCart(resolve(directory, `${sessionId}.json`), cart);
    return { cart, sessionId };
  }

  if (!cookie || !SESSION_ID.test(cookie)) return createSession();

  const file = resolve(directory, `${cookie}.json`);
  const next = (pendingByFile.get(file) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const previous = await readCart(file);
    if (!previous) return createSession();

    if (!change) return { cart: previous };
    const cart = change(previous);
    await saveCart(file, cart);
    return { cart };
  });
  pendingByFile.set(file, next);
  try {
    return await next;
  } finally {
    if (pendingByFile.get(file) === next) pendingByFile.delete(file);
  }
}
