import { performance } from "node:perf_hooks";
import { findLivelockCycleWitness } from "./tarjan-scc.mjs";

const DEFAULT_MAX_STATES = 50_000;

export function canonicalize(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item)).join(",")}]`;
  }
  const keys = Object.keys(value).sort();
  const pairs = keys.map(
    (key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`,
  );
  return `{${pairs.join(",")}}`;
}

function normalizeTransitions(raw, actionName) {
  if (!Array.isArray(raw)) return [];
  return raw.map((entry) => {
    if (
      entry &&
      typeof entry === "object" &&
      "state" in entry &&
      "label" in entry
    ) {
      return { label: String(entry.label), state: entry.state };
    }
    return { label: actionName, state: entry };
  });
}

function expandState(state, actions) {
  const transitions = [];
  for (const action of actions) {
    const raw = action.next(state);
    for (const step of normalizeTransitions(raw, action.name)) {
      transitions.push(step);
    }
  }
  return transitions;
}

function buildTrace(visited, targetKey) {
  const chain = [];
  let cursor = targetKey;
  while (cursor !== null) {
    const node = visited.get(cursor);
    chain.push({ action: node.actionLabel, state: node.state });
    cursor = node.parentKey;
  }
  chain.reverse();
  return chain.map((item, step) => ({
    step,
    action: item.action,
    state: item.state,
  }));
}

function checkInvariantsForState(invariants, state, key, ctx) {
  let violated = false;
  for (const inv of invariants) {
    if (inv.check(state)) continue;
    violated = true;
    const tag = `invariant:${inv.name}`;
    if (!ctx.seenViolations.has(tag)) {
      ctx.seenViolations.add(tag);
      ctx.violations.push({
        kind: "invariant",
        property: inv.name,
        state,
        trace: buildTrace(ctx.visited, key),
      });
    }
  }
  return violated;
}

function recordViolation(ctx, kind, property, key) {
  const tag = `${kind}:${property}`;
  if (ctx.seenViolations.has(tag)) return;
  ctx.seenViolations.add(tag);
  const node = ctx.visited.get(key);
  ctx.violations.push({
    kind,
    property,
    state: node.state,
    trace: buildTrace(ctx.visited, key),
  });
}

function reverseReachable(targetKeys, reverseEdges) {
  const reached = new Set(targetKeys);
  const queue = [...targetKeys];
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    for (const prev of reverseEdges.get(current) ?? []) {
      if (!reached.has(prev)) {
        reached.add(prev);
        queue.push(prev);
      }
    }
  }
  return reached;
}

function checkEventualProgress(prop, ctx, checkFrom, targetSet) {
  const fromKeys = [];
  const nonTargetKeys = new Set();
  for (const [key, node] of ctx.visited.entries()) {
    if (!targetSet.has(key)) nonTargetKeys.add(key);
    if (checkFrom(node.state)) fromKeys.push(key);
  }
  const witness = findLivelockCycleWitness(
    fromKeys,
    nonTargetKeys,
    ctx.forwardEdges,
  );
  if (witness !== null) {
    recordViolation(ctx, "liveness", prop.name, witness);
  }
}

function checkLivenessProperty(prop, ctx, allowTerminal) {
  const targetKeys = [];
  for (const [key, node] of ctx.visited.entries()) {
    if (prop.target(node.state)) targetKeys.push(key);
  }
  if (prop.kind === "reachableGoal") {
    if (targetKeys.length === 0 && ctx.initialKeys.length > 0) {
      recordViolation(ctx, "liveness", prop.name, ctx.initialKeys[0]);
    }
    return;
  }
  const canReach = reverseReachable(targetKeys, ctx.reverseEdges);
  const checkFrom = prop.from ?? ((s) => !allowTerminal(s));
  for (const [key, node] of ctx.visited.entries()) {
    if (checkFrom(node.state) && !canReach.has(key)) {
      recordViolation(ctx, "liveness", prop.name, key);
      return;
    }
  }
  if (prop.kind === "eventualProgress") {
    checkEventualProgress(prop, ctx, checkFrom, new Set(targetKeys));
  }
}

function addEdge(edgeMap, fromKey, toKey) {
  let list = edgeMap.get(fromKey);
  if (!list) {
    list = [];
    edgeMap.set(fromKey, list);
  }
  list.push(toKey);
}

function seedInitialStates(spec, ctx) {
  for (const state of spec.initialStates()) {
    const key = canonicalize(state);
    if (ctx.visited.has(key)) continue;
    ctx.visited.set(key, {
      state,
      parentKey: null,
      actionLabel: "INIT",
      depth: 0,
    });
    ctx.initialKeys.push(key);
    ctx.frontier.push(key);
    checkInvariantsForState(spec.invariants, state, key, ctx);
  }
}

function processSuccessors(key, transitions, spec, ctx, maxStates) {
  for (const step of transitions) {
    ctx.transitionsExplored += 1;
    const nextKey = canonicalize(step.state);
    addEdge(ctx.forwardEdges, key, nextKey);
    addEdge(ctx.reverseEdges, nextKey, key);
    if (ctx.visited.has(nextKey)) continue;
    if (ctx.visited.size >= maxStates) {
      recordViolation(ctx, "state-space-limit", "MaxStatesBound", key);
      return true;
    }
    const parent = ctx.visited.get(key);
    ctx.visited.set(nextKey, {
      state: step.state,
      parentKey: key,
      actionLabel: step.label,
      depth: parent.depth + 1,
    });
    checkInvariantsForState(spec.invariants, step.state, nextKey, ctx);
    ctx.frontier.push(nextKey);
  }
  return false;
}

function exploreStateSpace(spec, ctx, config) {
  let head = 0;
  while (head < ctx.frontier.length) {
    const key =
      config.strategy === "dfs" ? ctx.frontier.pop() : ctx.frontier[head++];
    const { state } = ctx.visited.get(key);
    const transitions = expandState(state, spec.actions);
    if (transitions.length === 0) {
      if (config.allowTerminal(state)) {
        ctx.terminalStates += 1;
      } else {
        recordViolation(ctx, "deadlock", "DeadlockFreedom", key);
      }
      continue;
    }
    if (processSuccessors(key, transitions, spec, ctx, config.maxStates)) {
      break;
    }
  }
}

export function checkModel(spec, options = {}) {
  const startedAt = performance.now();
  const config = {
    maxStates: options.maxStates ?? spec.maxStates ?? DEFAULT_MAX_STATES,
    strategy: options.strategy ?? spec.strategy ?? "bfs",
    allowTerminal: spec.allowTerminal ?? (() => false),
  };
  const ctx = {
    visited: new Map(),
    forwardEdges: new Map(),
    reverseEdges: new Map(),
    initialKeys: [],
    frontier: [],
    violations: [],
    seenViolations: new Set(),
    transitionsExplored: 0,
    terminalStates: 0,
  };
  seedInitialStates(spec, ctx);
  exploreStateSpace(spec, ctx, config);
  for (const prop of spec.livenessProperties ?? []) {
    checkLivenessProperty(prop, ctx, config.allowTerminal);
  }
  return {
    name: spec.name,
    ok: ctx.violations.length === 0,
    statesExplored: ctx.visited.size,
    transitionsExplored: ctx.transitionsExplored,
    terminalStates: ctx.terminalStates,
    violations: ctx.violations,
    bounds: spec.bounds ?? {},
    assumptions: spec.assumptions ?? [],
    durationMs: Number((performance.now() - startedAt).toFixed(2)),
  };
}

export function replayTrace(spec, trace) {
  if (!Array.isArray(trace) || trace.length === 0) {
    return { valid: false, reason: "Empty trace" };
  }
  const initKeys = new Set(spec.initialStates().map((s) => canonicalize(s)));
  if (!initKeys.has(canonicalize(trace[0].state))) {
    return { valid: false, reason: "Step 0 is not a valid initial state" };
  }
  for (let i = 1; i < trace.length; i += 1) {
    const prev = trace[i - 1].state;
    const expectedKey = canonicalize(trace[i].state);
    const expectedAction = trace[i].action;
    const transitions = expandState(prev, spec.actions);
    const matched = transitions.some(
      (t) =>
        t.label === expectedAction && canonicalize(t.state) === expectedKey,
    );
    if (!matched) {
      return {
        valid: false,
        reason: `Invalid transition at step ${i}: ${expectedAction}`,
      };
    }
  }
  return { valid: true };
}
