import { expect, test } from "vitest";
import districts from "../../data/fixtures/bulletin-landslide.records.json";
import type {
  DisruptionRecord,
  Order,
  PlaybookContext,
} from "../../src/lib/types";
import { meta, propose } from "../../src/playbooks/road-closure";
import { context, order, record, relocated } from "../engine/fixtures";

const bulletinId =
  "ba4dbe83c11711c1f18b550b9117bd364b301d852e98e31f8bf55e40c7150da5";
const jeli: DisruptionRecord = {
  ...record,
  type: "road_closure",
  id: "aaff973aa777e64aea67428b1fc8e3e022806d27fde1c50654fa5b3136b797cb",
  level: "warning",
  district: "Jeli",
  state: "KELANTAN",
  expires_at: "2026-11-19T18:00:00.000Z",
  source_refs: [bulletinId],
  status: "active",
};
const destination: Order = {
  ...order,
  address: { ...order.address, state: "KELANTAN", district: "Jeli" },
};
const policy: PlaybookContext = {
  ...context,
  config: {
    ...context.config,
    promise: { ...context.config.promise, handling_days: 1, max_hold_days: 5 },
  },
};

test("identifies version 1 and cites the supplied bulletin", () => {
  expect(meta).toMatchObject({
    id: "road-closure",
    version: 1,
    disruption_types: ["road_closure"],
    citations: [bulletinId],
  });
});

test.each(districts)(
  "holds a parcel in $district without asking a question",
  (district) => {
    const closure = {
      ...jeli,
      state: district.state,
      district: district.district,
      quote: district.quote,
      expires_at: district.expires_at,
    };
    const parcel = {
      ...destination,
      address: {
        ...destination.address,
        state: district.state.toUpperCase(),
        district: district.district,
      },
    };
    expect(
      propose(parcel, [closure], { ...policy, latest_reply: relocated }),
    ).toMatchObject({
      order_id: parcel.id,
      disruption_ids: [closure.id],
      action: "hold_at_hub",
      status: "held",
      level: "warning",
      promise_date: "2026-11-20",
      needs_buyer_reply: false,
      message_template_id: "new_promise_date",
      playbook_id: "road-closure",
      playbook_version: 1,
    });
  },
);

test.each([
  ["another district", { district: "Klang" }],
  ["another state", { state: "PERAK" }],
  ["a state-wide record", { district: null }],
  ["a missing state", { state: null }],
  ["a corridor", { district: "Gerik–Jeli", quote: "Jeli" }],
  ["another disruption type", { type: "flood" }],
  ["an unconfirmed record", { status: "needs_review" }],
  ["an expired record status", { status: "expired" }],
  ["expiry at the current instant", { expires_at: jeli.starts_at }],
  ["a future start", { starts_at: "2026-11-17T07:30:01Z" }],
] satisfies [string, Partial<DisruptionRecord>][])(
  "returns null for %s",
  (_, changes) => {
    expect(propose(destination, [{ ...jeli, ...changes }], policy)).toBeNull();
  },
);

test.each(["2026-11-21", "2026-11-22"])(
  "keeps the current promise %s without a message",
  (promise_date) => {
    const proposal = propose({ ...destination, promise_date }, [jeli], policy);
    expect(proposal).toMatchObject({
      action: "hold_at_hub",
      promise_date,
      needs_buyer_reply: false,
    });
    expect(proposal).not.toHaveProperty("message_template_id");
  },
);

test("uses the latest active district expiry and cites only closure records", () => {
  const later = {
    ...jeli,
    id: "later",
    level: "danger",
    expires_at: "2026-11-20T08:00:00Z",
  } satisfies DisruptionRecord;
  const storm = {
    ...jeli,
    id: "storm",
    type: "storm",
    expires_at: "2026-11-21T08:00:00Z",
  } satisfies DisruptionRecord;
  const foreign = {
    ...later,
    district: "Klang",
    expires_at: "2026-11-30T08:00:00Z",
  };
  expect(
    propose(destination, [jeli, later, storm, foreign], policy),
  ).toMatchObject({
    disruption_ids: [jeli.id, later.id],
    level: "danger",
    promise_date: "2026-11-22",
    message_template_id: "new_promise_date",
  });
});

test("leaves an over-limit hold for the engine guard without a message", () => {
  const withBaseline = { ...policy, original_promise_date: "2026-11-15" };
  const proposal = propose(
    { ...destination, promise_date: "2026-11-20" },
    [jeli],
    withBaseline,
  );
  expect(proposal).toMatchObject({
    action: "hold_at_hub",
    promise_date: "2026-11-21",
    needs_buyer_reply: false,
  });
  expect(proposal).not.toHaveProperty("message_template_id");
});

test("returns null after expiry so the engine can release the hold", () => {
  expect(propose({ ...destination, status: "held" }, [], policy)).toBeNull();
});

test("accepts a record without optional status and a move exactly at the cap", () => {
  const closure = { ...jeli, status: undefined };
  const parcel = { ...destination, promise_date: "2026-11-16" };
  const first = propose(parcel, [closure], policy);
  expect(first).toMatchObject({
    action: "hold_at_hub",
    promise_date: "2026-11-21",
    message_template_id: "new_promise_date",
  });
  expect(propose(parcel, [closure], policy)).toEqual(first);

  const held: Order = {
    ...parcel,
    status: "held",
    promise_date: "2026-11-21",
  };
  const withBaseline = { ...policy, original_promise_date: parcel.promise_date };
  expect(propose(held, [closure], withBaseline)).not.toHaveProperty(
    "message_template_id",
  );
});
