import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT_DIR = process.cwd();
const SRC_DIR = path.join(ROOT_DIR, "src");
const REAL_STRIPE_URL = pathToFileURL(
  path.join(ROOT_DIR, "node_modules/stripe/cjs/stripe.cjs.node.js")
).href;

const VIRTUAL_MODULES = {
  "server-only": pathToFileURL(path.join(ROOT_DIR, "tests/__virtual__/server-only.mjs")).href,
  "next/image": pathToFileURL(path.join(ROOT_DIR, "tests/__virtual__/next-image.mjs")).href,
  "next/link": pathToFileURL(path.join(ROOT_DIR, "tests/__virtual__/next-link.mjs")).href,
  "next/navigation": pathToFileURL(path.join(ROOT_DIR, "tests/__virtual__/next-navigation.mjs")).href,
  stripe: pathToFileURL(path.join(ROOT_DIR, "tests/__virtual__/stripe.mjs")).href,
};

const VIRTUAL_BY_URL = Object.fromEntries(
  Object.entries(VIRTUAL_MODULES).map(([name, url]) => [url, name])
);

function resolveWithExtensions(basePath) {
  const candidates = [
    basePath,
    `${basePath}.js`,
    `${basePath}.jsx`,
    `${basePath}.mjs`,
    path.join(basePath, "index.js"),
    path.join(basePath, "index.jsx"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

export function resolve(specifier, context, nextResolve) {
  if (VIRTUAL_MODULES[specifier]) {
    return { url: VIRTUAL_MODULES[specifier], shortCircuit: true };
  }
  if (specifier === "next/server") {
    return nextResolve("next/server.js", context);
  }

  if (specifier.startsWith("@/")) {
    const target = path.join(SRC_DIR, specifier.slice(2));
    const resolvedUrl = resolveWithExtensions(target);
    if (resolvedUrl) {
      return { url: resolvedUrl, shortCircuit: true };
    }
  }

  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL?.startsWith("file://")
  ) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const target = path.resolve(parentDir, specifier);
    const resolvedUrl = resolveWithExtensions(target);
    if (resolvedUrl) {
      return { url: resolvedUrl, shortCircuit: true };
    }
  }

  return nextResolve(specifier, context);
}

export function load(url, context, nextLoad) {
  const virtualName = VIRTUAL_BY_URL[url];
  if (virtualName === "server-only") {
    return { format: "module", source: "export {};", shortCircuit: true };
  }

  if (virtualName === "next/image") {
    return {
      format: "module",
      source: `
        import React from "react";
        export default function Image({ src, alt, fill, priority, preload, unoptimized, sizes, ...rest }) {
          return React.createElement("img", { src, alt: alt || "", ...rest });
        }
      `,
      shortCircuit: true,
    };
  }

  if (virtualName === "next/link") {
    return {
      format: "module",
      source: `
        import React from "react";
        export default function Link({ href, children, prefetch, replace, scroll, ...rest }) {
          return React.createElement("a", { href: typeof href === "string" ? href : String(href || ""), ...rest }, children);
        }
      `,
      shortCircuit: true,
    };
  }

  if (virtualName === "next/navigation") {
    return {
      format: "module",
      source: `
        export function useRouter() {
          return {
            push: globalThis.__mockRouterPush || (() => {}),
            replace: () => {},
            back: () => {},
            prefetch: () => {},
          };
        }
        export function useSearchParams() {
          const raw = globalThis.__mockSearchParams ?? "";
          return new URLSearchParams(raw);
        }
        export function usePathname() {
          return globalThis.__mockPathname ?? "/";
        }
        export function notFound() {
          const err = new Error("NEXT_NOT_FOUND");
          err.digest = "NEXT_NOT_FOUND";
          throw err;
        }
      `,
      shortCircuit: true,
    };
  }

  if (virtualName === "stripe") {
    return {
      format: "module",
      source: `
        import RealStripe from ${JSON.stringify(REAL_STRIPE_URL)};
        export default class StripeProxy {
          constructor(secretKey, config) {
            if (typeof globalThis.__mockStripeFactory === "function") {
              return globalThis.__mockStripeFactory(secretKey, config);
            }
            return new RealStripe(secretKey, config);
          }
        }
      `,
      shortCircuit: true,
    };
  }

  if (url.startsWith("file://")) {
    const filePath = fileURLToPath(url);
    if (
      filePath.startsWith(SRC_DIR) &&
      (filePath.endsWith(".js") || filePath.endsWith(".jsx"))
    ) {
      const raw = fs.readFileSync(filePath, "utf8");
      const transpiled = ts.transpileModule(raw, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
          allowJs: true,
        },
      });
      return {
        format: "module",
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
  }

  return nextLoad(url, context);
}
