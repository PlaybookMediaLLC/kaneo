function skipSingleQuotedLiteral(sql, start) {
  let out = sql[start];
  let i = start + 1;
  while (i < sql.length) {
    const ch = sql[i];
    out += ch;
    if (ch === "'" && sql[i + 1] === "'") {
      out += "'";
      i += 2;
      continue;
    }
    i += 1;
    if (ch === "'") break;
  }
  return { out, nextIndex: i };
}

function skipDollarQuotedLiteral(sql, start) {
  const match = /^\$(?:[a-zA-Z_][a-zA-Z0-9_]*)?\$/.exec(sql.slice(start));
  if (!match) return null;
  const tag = match[0];
  const closeIdx = sql.indexOf(tag, start + tag.length);
  if (closeIdx === -1) {
    return { out: sql.slice(start), nextIndex: sql.length };
  }
  const end = closeIdx + tag.length;
  return { out: sql.slice(start, end), nextIndex: end };
}

function skipBlockComment(sql, start) {
  let depth = 1;
  let i = start + 2;
  while (i < sql.length && depth > 0) {
    if (sql[i] === "/" && sql[i + 1] === "*") {
      depth += 1;
      i += 2;
    } else if (sql[i] === "*" && sql[i + 1] === "/") {
      depth -= 1;
      i += 2;
    } else {
      i += 1;
    }
  }
  return i;
}

export function stripSqlComments(sql) {
  let out = "";
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === "'") {
      const lit = skipSingleQuotedLiteral(sql, i);
      out += lit.out;
      i = lit.nextIndex;
    } else if (ch === "$") {
      const dollar = skipDollarQuotedLiteral(sql, i);
      if (dollar) {
        out += dollar.out;
        i = dollar.nextIndex;
      } else {
        out += ch;
        i += 1;
      }
    } else if (ch === "-" && next === "-") {
      while (i < sql.length && sql[i] !== "\n") i += 1;
    } else if (ch === "/" && next === "*") {
      i = skipBlockComment(sql, i);
      out += " ";
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}
