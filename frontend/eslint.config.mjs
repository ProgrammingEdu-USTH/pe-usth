import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // không chèn `eslint-disable` vào file vendor: file vendor phải giữ đúng
    "public/pyodide/**",
    "public/monaco/**",
    "public/lab-sql/vendor/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
