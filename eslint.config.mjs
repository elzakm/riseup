import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // JSONB columns (lesson_steps.content, session_events.payload, etc.)
      // and embedded Supabase query results are legitimately loosely typed
      // throughout this codebase — keep this advisory rather than blocking.
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
];

export default eslintConfig;
