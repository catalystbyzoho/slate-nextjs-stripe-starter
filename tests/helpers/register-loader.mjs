import * as nodeModule from "node:module";
import { load, resolve } from "./loader-hooks.mjs";

if (typeof nodeModule.registerHooks === "function") {
  nodeModule.registerHooks({ resolve, load });
} else {
  nodeModule.register(new URL("./loader-hooks.mjs", import.meta.url));
}
