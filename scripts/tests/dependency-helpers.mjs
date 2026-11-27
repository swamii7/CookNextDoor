import { createRequire } from "node:module";
import { resolve } from "node:path";

// Resolve through the actual consumer, never a stale virtual-store directory.
export function consumerRequire(artifact, ...parents) {
  let require = createRequire(resolve(`artifacts/${artifact}/package.json`));
  for (const parent of parents) require = createRequire(require.resolve(parent));
  return require;
}

export const apiRequire = consumerRequire("api-server");
export const mobileRequire = consumerRequire("cooknextdoor-mobile");
export const forgeRequire = consumerRequire("cooknextdoor-mobile", "@expo/cli");
export const bracesRequire = consumerRequire("api-server", "http-proxy-middleware", "micromatch");
export const sprintfRequire = consumerRequire(
  "cooknextdoor-mobile", "react-native", "babel-jest",
  "babel-plugin-istanbul", "@istanbuljs/load-nyc-config", "js-yaml", "argparse",
);

export function isolatedCall(require, packageName, body) {
  return `const dependency = require(${JSON.stringify(require.resolve(packageName))});\n${body}`;
}
