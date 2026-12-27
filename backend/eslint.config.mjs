import js from "@eslint/js";
import nest from "@darraghor/eslint-plugin-nestjs-typed";
import globals from "globals";
import tseslint from "typescript-eslint";

const generatedFiles = [
  "**/node_modules/**",
  "**/dist/**",
  "**/build/**",
  "**/coverage/**",
  "**/generated/**",
  "**/*.generated.*",
];

export default tseslint.config(
  { ignores: generatedFiles },
  {
    ...js.configs.recommended,
    languageOptions: {
      ...js.configs.recommended.languageOptions,
      globals: globals.node,
    },
  },
  ...tseslint.configs.recommended.map((config) => ({
    ...config,
    files: ["**/*.{ts,mts,cts}"],
  })),
  {
    files: ["**/*.{ts,mts,cts}"],
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  ...nest.configs.flatRecommended.map((config) => ({
    ...config,
    files: ["src/**/*.ts"],
    ignores: ["src/**/*.spec.ts"],
  })),
  ...nest.configs.flatNoSwagger.map((config) => ({
    ...config,
    files: ["src/**/*.ts"],
    ignores: ["src/**/*.spec.ts"],
  })),
);
