import { defineConfig } from "orval";

export default defineConfig({
  expenseApi: {
    input: {
      target: "./openapi.json",
    },
    output: {
      mode: "split",
      target: "./src/api/generated/endpoints.ts",
      schemas: "./src/api/model",
      client: "react-query",
      httpClient: "axios",
      clean: true,
      override: {
        mutator: {
          path: "./src/lib/api-client.ts",
          name: "customInstance",
        },
        query: {
          signal: true,
        },
      },
    },
  },
});
