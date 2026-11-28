import {
  imports,
  exportedNames,
  kebab,
  nameOf,
  resolveImport,
} from "./ast.mjs";
export function check({ documents, operations, report }) {
  for (const d of documents)
    for (const { node } of d.nodes) {
      if (
        node.type === "Property" &&
        node.key?.name === "operationId" &&
        typeof node.value?.value === "string" &&
        !operations.has(node.value.value)
      )
        report(
          "C11",
          d,
          node,
          `Unknown OpenAPI operation ${node.value.value}.`,
        );
    }
  const byName = new Map(
    [...operations].map(([id, op]) => [id.replace("Quills", ""), { id, op }]),
  );
  for (const d of documents.filter((d) => d.kind === "operation")) {
    const fn = exportedNames(d.ast).find((n) => byName.has(n));
    if (!fn || !d.file.endsWith(`/${kebab(fn)}.ts`))
      report("C11", d, 1, "Use the generated operation ID/name from OpenAPI.");
  }
  for (const meta of documents.filter((d) => d.kind === "meta")) {
    const folder = meta.file.slice(0, -7);
    const pageSources = documents.filter(
      (d) =>
        d.file.startsWith(folder) && ["page", "part", "form"].includes(d.kind),
    );
    // A page can compose generated hooks in a local controller. Follow only runtime
    // imports reachable from its rendered parts, never unrelated helpers or tests.
    const visited = new Set(pageSources.map((source) => source.file));
    for (let index = 0; index < pageSources.length; index += 1) {
      for (const dependency of imports(pageSources[index]).filter(
        (item) => !item.typeOnly,
      )) {
        const resolved = resolveImport(
          pageSources[index].file,
          dependency.source,
        );
        const helper = documents.find(
          (source) =>
            source.kind === "helper" &&
            source.file.startsWith(folder) &&
            [resolved, `${resolved}.ts`, `${resolved}.tsx`].includes(
              source.file,
            ),
        );
        if (helper && !visited.has(helper.file)) {
          visited.add(helper.file);
          pageSources.push(helper);
        }
      }
    }
    for (const id of meta.meta?.operations ?? []) {
      if (!operations.has(id)) {
        report("C11", meta, 1, `Unknown OpenAPI operation ${id}.`);
        continue;
      }
      const hook = `use${id.replace("Quills", "").replace(/^./, (c) => c.toUpperCase())}`;
      if (
        !pageSources.some(
          (d) =>
            imports(d).some((i) => i.imported.includes(hook)) &&
            d.nodes.some(
              ({ node }) =>
                node.type === "CallExpression" && nameOf(node.callee) === hook,
            ),
        )
      )
        report(
          "C11",
          meta,
          1,
          `Use the generated ${hook} hook in this page or its parts.`,
        );
    }
  }
}
