// JSONL object filter (Node 22, standard library only).
//
// Grader mode (no arguments): read the sole /input/<id>.in file and write
// /output/<id>.out. Brief mode (one path argument): read that file and write
// to stdout. In both modes a line is kept iff it parses per RFC 8259 as a
// single JSON value whose top level is an object; kept lines are written
// byte-for-byte unchanged, each followed by a single LF.

import * as fs from "node:fs";
import * as path from "node:path";

const LF = Buffer.from([0x0a]);

function filterJsonlObjects(input) {
  const kept = [];
  let start = 0;
  // Lines end only at LF (0x0A). A final line without LF is still a line;
  // a file ending in LF has no extra line; an empty file has no lines.
  while (start < input.length) {
    const lfIndex = input.indexOf(0x0a, start);
    const end = lfIndex === -1 ? input.length : lfIndex;
    const line = input.subarray(start, end);

    // Prefilter: skip only JSON whitespace that can occur inside a line
    // (space, tab, CR). A top-level object must then start with '{' and,
    // after trailing JSON whitespace, end with '}' (RFC 8259 allows only
    // whitespace after the closing brace). Anything else (including
    // NBSP / form feed / U+2028 around the braces, or trailing junk
    // after '}') cannot be an object and is dropped without parsing.
    let i = 0;
    while (i < line.length && (line[i] === 0x20 || line[i] === 0x09 || line[i] === 0x0d)) {
      i += 1;
    }
    let j = line.length - 1;
    while (j > i && (line[j] === 0x20 || line[j] === 0x09 || line[j] === 0x0d)) {
      j -= 1;
    }
    if (i < line.length && line[i] === 0x7b && j > i && line[j] === 0x7d) {
      let value;
      let parsed = true;
      try {
        value = JSON.parse(line.toString("utf8"));
      } catch {
        parsed = false;
      }
      if (parsed && typeof value === "object" && value !== null && !Array.isArray(value)) {
        kept.push(line, LF);
      }
    }

    if (lfIndex === -1) break;
    start = lfIndex + 1;
  }
  return Buffer.concat(kept);
}

const argPath = process.argv[2];
if (argPath !== undefined) {
  // Brief mode: path argument -> stdout.
  const output = filterJsonlObjects(fs.readFileSync(argPath));
  fs.writeSync(1, output);
} else {
  // Grader mode: sole /input/<id>.in -> /output/<id>.out, always written
  // (even when empty), synchronously, before exit.
  const inputName = fs
    .readdirSync("/input")
    .filter((name) => name.endsWith(".in"))
    .sort()[0];
  if (inputName === undefined) {
    throw new Error("no /input/*.in file found");
  }
  const id = inputName.slice(0, -".in".length);
  const output = filterJsonlObjects(fs.readFileSync(path.join("/input", inputName)));
  fs.mkdirSync("/output", { recursive: true });
  const outputPath = path.join("/output", `${id}.out`);
  fs.writeFileSync(outputPath, output, { mode: 0o644 });
  fs.chmodSync(outputPath, 0o644);
}
