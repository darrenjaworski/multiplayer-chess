// @ts-check
import prettier from "eslint-config-prettier";
import { defineConfig } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  { ignores: ["dist/", "coverage/"] },
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Flags checks that can never change the result, such as `boolean ?? x`.
      "@typescript-eslint/no-unnecessary-condition": "error",
    },
  },
  {
    // Test fixtures use partial objects, and vi.hoisted() can't use import.
    files: ["src/**/__tests__/**", "src/test-config/**", "src/setupTests.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  // Formatting is Prettier's job.
  prettier,
);
