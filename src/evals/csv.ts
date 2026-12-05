export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let started = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[index + 1] === '"') {
        field += char;
        index++;
      } else quoted = false;
    } else if (char === '"' && !started) {
      quoted = true;
      started = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
      started = false;
    } else if (char === "\n" || (char === "\r" && text[index + 1] === "\n")) {
      if (started || row.length) rows.push([...row, field]);
      row = [];
      field = "";
      started = false;
      if (char === "\r") index++;
    } else {
      field += char;
      started = true;
    }
  }
  if (started || row.length) rows.push([...row, field]);
  const [header = [], ...body] = rows;
  return body.map((values) =>
    Object.fromEntries(header.map((key, index) => [key, values[index] ?? ""])),
  );
}
