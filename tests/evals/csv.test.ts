import { expect, it } from "vitest";
import { parseCsv } from "../../src/evals/csv";

it("reads quoted commas and doubled quotes with CRLF endings", () => {
  expect(parseCsv('id,text\r\n1,"rain, wind"\r\n2,"a ""quote"""\r\n')).toEqual([
    { id: "1", text: "rain, wind" },
    { id: "2", text: 'a "quote"' },
  ]);
});
