import config from "../../config/seed.json";
import type { Db } from "../db";
import { now } from "../lib/clock";
import type { Order } from "../lib/types";
import { addressSampler } from "./geography";

export const defaultSeed = 42;

const firstNames = [
  "Aina",
  "Amir",
  "Hana",
  "Irfan",
  "Maya",
  "Sara",
  "Adam",
  "Nadia",
];
const lastNames = [
  "Hakim",
  "Azmi",
  "Lee",
  "Kumar",
  "Lim",
  "Yusof",
  "Tan",
  "Ravi",
];
const items = [
  "Buku nota",
  "Beg kanvas",
  "Botol air",
  "Kabel USB",
  "Tuala dapur",
];

function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function dayOffset(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

export function generateOrders(seed = defaultSeed): Order[] {
  const random = createRandom(seed);
  const int = (min: number, max: number) =>
    min + Math.floor(random() * (max - min + 1));
  const choose = <T>(values: T[]) => values[int(0, values.length - 1)];
  const sampleAddress = addressSampler();
  const at = now();
  const idSuffix = (id: number) => String(id).padStart(4, "0");
  let malay = Math.round(config.orders * config.ms_share);
  let inTransit = Math.round(config.orders * config.in_transit_share);

  return Array.from({ length: config.orders }, (_, index): Order => {
    const suffix = idSuffix(index + 1);
    const remaining = config.orders - index;
    const isMalay = int(1, remaining) <= malay;
    const dispatched = int(1, remaining) <= inTransit;
    malay -= Number(isMalay);
    inTransit -= Number(dispatched);
    const createdAt = dayOffset(
      at,
      -random() * config.dispatch_days,
    ).toISOString();
    const address = sampleAddress(random, `No. ${index + 1}, Jalan Contoh`);
    return {
      id: `o-${suffix}`,
      seller_id: `s-${idSuffix(int(1, config.sellers))}`,
      buyer_id: `b-${suffix}`,
      buyer_name: `${choose(firstNames)} ${choose(lastNames)}`,
      buyer_lang: isMalay ? "ms" : "en",
      buyer_phone_masked: `01*-***-${suffix.slice(-4)}`,
      address,
      hub_id: `hub-${address.state.toLowerCase().replaceAll(" ", "-")}`,
      items_summary: choose(items),
      value_rm: int(1000, 20000) / 100,
      cod: Boolean(int(0, 1)),
      status: dispatched ? "in_transit" : "open",
      promise_date: dayOffset(
        at,
        int(config.promise_min_days, config.promise_max_days),
      )
        .toISOString()
        .slice(0, 10),
      dispatched_at: dispatched ? createdAt : null,
      created_at: createdAt,
      pickup_point_id: null,
    };
  });
}

export function seedOrders(db: Db, seed = defaultSeed): Order[] {
  const orders = generateOrders(seed);
  const insert = db.prepare(`INSERT INTO orders (
    id, seller_id, buyer_id, buyer_name, buyer_lang, buyer_phone_masked,
    address, hub_id, items_summary, value_rm, cod, status, promise_date,
    dispatched_at, created_at, pickup_point_id
  ) VALUES (
    @id, @seller_id, @buyer_id, @buyer_name, @buyer_lang, @buyer_phone_masked,
    @address, @hub_id, @items_summary, @value_rm, @cod, @status, @promise_date,
    @dispatched_at, @created_at, @pickup_point_id
  )`);
  db.transaction(() => {
    db.exec(`
      DELETE FROM audit_entries;
      DELETE FROM proposals;
      DELETE FROM messages;
      DELETE FROM escalations;
      DELETE FROM orders;
    `);
    for (const order of orders) {
      insert.run({
        ...order,
        address: JSON.stringify(order.address),
        cod: Number(order.cod),
      });
    }
  })();
  return orders;
}
