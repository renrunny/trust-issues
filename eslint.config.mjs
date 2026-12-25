import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "Literal[regex.pattern=/\\(\\?<[=!]/]", message: "iPhones before iOS 16.4 can't read a regular expression that looks behind, and then the whole file fails. For sentences there is sentences() in @/hub/kit." },
        ...["Property > Literal[value=/\\dcq[a-z]/]", "Property > TemplateLiteral > TemplateElement[value.raw=/^cq[a-z]|\\dcq[a-z]/]"].map((selector) => ({
          selector,
          message: "iPhones before iOS 16 have no container units. In a style attribute, write cq(\"22cqw\") with cq from @/hub/kit.",
        })),
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
