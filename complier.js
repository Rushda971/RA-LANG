// RA Lang: a small, intentionally restricted compiler prototype.
const KEYWORDS = new Set(["spawn", "stash", "shout", "ask", "probe", "else", "loop", "forge", "give", "stop", "try", "catch", "guard", "track"]);
const BLOCKED_NAMES = new Set(["eval", "Function", "process", "require", "globalThis", "window", "document", "constructor", "__proto__", "prototype"]);

function lexer(input) {
  if (typeof input !== "string") throw new TypeError("Source code must be a string");
  const tokens = [];
  const pattern = /\s+|[A-Za-z_$][A-Za-z0-9_$]*|\d+(?:\.\d+)?|[+*=\-{}();]|./gy;
  let cursor = 0;
  while (cursor < input.length) {
    pattern.lastIndex = cursor;
    const match = pattern.exec(input);
    if (!match) throw new SyntaxError(`Unable to read source at position ${cursor}`);
    const value = match[0]; cursor = pattern.lastIndex;
    if (/^\s+$/.test(value)) continue;
    if (/^[A-Za-z_$]/.test(value)) tokens.push({ type: KEYWORDS.has(value) ? "keyword" : "identifier", value });
    else if (/^\d/.test(value)) tokens.push({ type: "number", value: Number(value) });
    else if (/^[+*=\-]$/.test(value)) tokens.push({ type: "operator", value });
    else if (/^[{}();]$/.test(value)) tokens.push({ type: "punctuation", value });
    else throw new SyntaxError(`Unsupported character ${JSON.stringify(value)} at position ${match.index}`);
  }
  return tokens;
}

function parser(tokens) {
  let i = 0;
  const body = [];
  const peek = () => tokens[i];
  const take = () => tokens[i++];
  const expressionUntil = (stop) => {
    const parts = [];
    while (peek() && !stop(peek())) parts.push(String(take().value));
    if (!parts.length) throw new SyntaxError("Expected an expression");
    const expression = parts.join(" ");
    if (!/^[A-Za-z_$][A-Za-z0-9_$]*(?:\s*[+*\-]\s*(?:[A-Za-z_$][A-Za-z0-9_$]*|\d+(?:\.\d+)?))*$|^\d+(?:\.\d+)?$/.test(expression)) {
      throw new SyntaxError(`Unsafe or invalid expression: ${expression}`);
    }
    for (const name of expression.match(/[A-Za-z_$][A-Za-z0-9_$]*/g) || []) {
      if (BLOCKED_NAMES.has(name)) throw new Error(`Blocked identifier: ${name}`);
    }
    return expression;
  };
  while (i < tokens.length) {
    const token = take();
    if (token.type !== "keyword" || !["spawn", "shout"].includes(token.value)) {
      throw new SyntaxError(`Unexpected token: ${token.value}`);
    }
    if (token.value === "spawn") {
      const name = take();
      if (!name || name.type !== "identifier") throw new SyntaxError("spawn needs a variable name");
      if (BLOCKED_NAMES.has(name.value)) throw new Error(`Blocked identifier: ${name.value}`);
      let value = null;
      if (peek()?.value === "=") { take(); value = expressionUntil(t => t.type === "keyword"); }
      body.push({ type: "Declaration", name: name.value, value });
    } else {
      body.push({ type: "Print", expression: expressionUntil(t => t.type === "keyword") });
    }
  }
  return { type: "Program", body };
}

function codeGen(node) {
  if (node.type === "Program") return node.body.map(codeGen).join("\n");
  if (node.type === "Declaration") return `let ${node.name}${node.value === null ? "" : ` = ${node.value}`};`;
  if (node.type === "Print") return `console.log(${node.expression});`;
  throw new Error(`Unknown AST node: ${node.type}`);
}

function compile(input) {
  const tokens = lexer(input);
  const ast = parser(tokens);
  return { tokens, ast, code: codeGen(ast) };
}
function complier(input) { return compile(input).code; }

// Security report for the deliberately limited RA Lang syntax.
function securityCheck(input) {
  try {
    const result = compile(input);
    return { safe: true, issues: [], checkedTokens: result.tokens.length };
  } catch (error) {
    return { safe: false, issues: [error.message], checkedTokens: 0 };
  }
}

// Inspectable stages for editors, CLI tooling, or a future visualizer.
function visualizeFlow(input) {
  const result = compile(input);
  return [
    { stage: "Source", detail: input },
    { stage: "Lexer", detail: result.tokens },
    { stage: "Parser / AST", detail: result.ast },
    { stage: "Code generation", detail: result.code },
  ];
}

// Execute the parsed language directly; never eval generated or user supplied JavaScript.
function runner(input) {
  const { ast } = compile(input);
  const variables = Object.create(null);
  const outputs = [];
  const evaluate = (expr) => {
    const parts = expr.match(/[A-Za-z_$][A-Za-z0-9_$]*|\d+(?:\.\d+)?|[+*\-]/g);
    let value = Number(parts[0]) || 0;
    for (let j = 1; j < parts.length; j += 2) {
      const rhs = /^\d/.test(parts[j + 1]) ? Number(parts[j + 1]) : variables[parts[j + 1]];
      if (typeof rhs !== "number") throw new Error(`Unknown or non-numeric variable: ${parts[j + 1]}`);
      if (parts[j] === "+") value += rhs;
      else if (parts[j] === "-") value -= rhs;
      else value *= rhs;
    }
    if (parts.length === 1 && /^[A-Za-z_$]/.test(parts[0])) {
      if (typeof variables[parts[0]] !== "number") throw new Error(`Unknown or non-numeric variable: ${parts[0]}`);
      return variables[parts[0]];
    }
    return value;
  };
  for (const node of ast.body) {
    if (node.type === "Declaration") variables[node.name] = node.value === null ? undefined : evaluate(node.value);
    else outputs.push(evaluate(node.expression));
  }
  return outputs;
}

if (typeof module !== "undefined") module.exports = { lexer, parser, codeGen, compile, complier, runner, securityCheck, visualizeFlow };

if (typeof require !== "undefined" && require.main === module) {
  const sample = "spawn x = 10\nspawn y = 20\nspawn sum = x + y\nshout sum";
  const report = securityCheck(sample);
  console.log("Security:", report.safe ? "safe" : report.issues.join(", "));
  console.log("Flow:", visualizeFlow(sample).map(step => step.stage).join(" → "));
  console.log("Generated code:\n" + complier(sample));
  console.log("Output:", runner(sample).join("\n"));
}

