import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      "validate:run": {
        command: "node scripts/validate-plugin.mjs",
        dependsOn: [
          { task: "build", from: ["dependencies", "devDependencies"] },
        ],
        cache: false,
      },
      "test:run": {
        command: "node --test scripts/validate-plugin.test.mjs",
        dependsOn: [
          { task: "build", from: ["dependencies", "devDependencies"] },
        ],
        cache: false,
      },
    },
  },
});
