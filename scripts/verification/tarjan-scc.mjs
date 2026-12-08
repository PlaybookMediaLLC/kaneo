function computeReachable(startKeys, forwardEdges, allowed) {
  const reached = new Set();
  const queue = [];
  for (const key of startKeys) {
    if (allowed.has(key) && !reached.has(key)) {
      reached.add(key);
      queue.push(key);
    }
  }
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    for (const next of forwardEdges.get(current) ?? []) {
      if (allowed.has(next) && !reached.has(next)) {
        reached.add(next);
        queue.push(next);
      }
    }
  }
  return reached;
}

function pushNode(state, node, forwardEdges) {
  state.indices.set(node, state.nextIndex);
  state.lowlink.set(node, state.nextIndex);
  state.nextIndex += 1;
  state.tarjanStack.push(node);
  state.onStack.add(node);
  state.callStack.push({ node, edges: forwardEdges.get(node) ?? [], i: 0 });
}

function popSccComponent(state, rootNode) {
  const component = [];
  while (state.tarjanStack.length > 0) {
    const member = state.tarjanStack.pop();
    state.onStack.delete(member);
    component.push(member);
    if (member === rootNode) break;
  }
  state.sccs.push(component);
}

function stepTarjanFrame(state, nodes, forwardEdges) {
  const frame = state.callStack[state.callStack.length - 1];
  if (frame.i < frame.edges.length) {
    const next = frame.edges[frame.i++];
    if (!nodes.has(next)) return;
    if (!state.indices.has(next)) {
      pushNode(state, next, forwardEdges);
    } else if (state.onStack.has(next)) {
      const curLow = state.lowlink.get(frame.node);
      state.lowlink.set(frame.node, Math.min(curLow, state.indices.get(next)));
    }
    return;
  }
  state.callStack.pop();
  if (state.callStack.length > 0) {
    const parent = state.callStack[state.callStack.length - 1].node;
    const parentLow = state.lowlink.get(parent);
    state.lowlink.set(
      parent,
      Math.min(parentLow, state.lowlink.get(frame.node)),
    );
  }
  if (state.lowlink.get(frame.node) === state.indices.get(frame.node)) {
    popSccComponent(state, frame.node);
  }
}

function tarjanSccs(nodes, forwardEdges) {
  const state = {
    nextIndex: 0,
    indices: new Map(),
    lowlink: new Map(),
    onStack: new Set(),
    tarjanStack: [],
    callStack: [],
    sccs: [],
  };
  for (const root of nodes) {
    if (state.indices.has(root)) continue;
    pushNode(state, root, forwardEdges);
    while (state.callStack.length > 0) {
      stepTarjanFrame(state, nodes, forwardEdges);
    }
  }
  return state.sccs;
}

function hasCycle(component, forwardEdges) {
  if (component.length > 1) return true;
  const [only] = component;
  return (forwardEdges.get(only) ?? []).includes(only);
}

/**
 * Returns a witness state key inside a reachable non-target cycle (livelock)
 * where the system can loop forever without reaching a target state, or null.
 */
export function findLivelockCycleWitness(
  fromKeys,
  nonTargetKeys,
  forwardEdges,
) {
  const reachableNonTarget = computeReachable(
    fromKeys,
    forwardEdges,
    nonTargetKeys,
  );
  if (reachableNonTarget.size === 0) return null;
  const sccs = tarjanSccs(reachableNonTarget, forwardEdges);
  for (const component of sccs) {
    if (hasCycle(component, forwardEdges)) {
      return component[0];
    }
  }
  return null;
}
