// Safe arithmetic evaluator for calculated metrics.
// Formula references other metrics by name in brackets, e.g.
//   "[NAMER – Revenue] + [EMEA – Revenue] + [APAC – Revenue]"
// Supports + - * / and parentheses. No eval / Function.

export function extractRefs(formula: string): string[] {
  const out: string[] = [];
  const re = /\[([^\]]+)\]/g;
  let m;
  while ((m = re.exec(formula))) out.push(m[1].trim());
  return [...new Set(out)];
}

export function evalFormula(formula: string, values: Record<string, number>): number | null {
  // substitute [Name] -> number
  const substituted = formula.replace(/\[([^\]]+)\]/g, (_, name) => {
    const v = values[name.trim()];
    return v === undefined || v === null ? "null" : String(v);
  });
  if (substituted.includes("null")) return null;
  return evalArithmetic(substituted);
}

// Tokenize + shunting-yard to RPN + evaluate. Only numbers and + - * / ( ).
function evalArithmetic(expr: string): number | null {
  const tokens = expr.match(/(\d+\.?\d*|[()+\-*/])/g);
  if (!tokens) return null;
  const out: string[] = [];
  const ops: string[] = [];
  const prec: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2 };
  for (const t of tokens) {
    if (/^\d/.test(t)) out.push(t);
    else if (t === "(") ops.push(t);
    else if (t === ")") { while (ops.length && ops[ops.length - 1] !== "(") out.push(ops.pop()!); ops.pop(); }
    else { while (ops.length && prec[ops[ops.length - 1]] >= prec[t]) out.push(ops.pop()!); ops.push(t); }
  }
  while (ops.length) out.push(ops.pop()!);
  const st: number[] = [];
  for (const t of out) {
    if (/^\d/.test(t)) st.push(parseFloat(t));
    else { const b = st.pop()!, a = st.pop()!; st.push(t === "+" ? a + b : t === "-" ? a - b : t === "*" ? a * b : a / b); }
  }
  return st.length === 1 ? st[0] : null;
}
