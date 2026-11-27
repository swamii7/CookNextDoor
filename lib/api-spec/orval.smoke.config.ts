// Exercise the real generators without rewriting checked-in clients.
import config from "./orval.config";
import { tmpdir } from "node:os";
import { mkdtempSync } from "node:fs";
import path from "node:path";

const workspace = mkdtempSync(path.join(tmpdir(), "cooknextdoor-codegen-"));
export default Object.fromEntries(
  Object.entries(config).map(([name, project]) => [
    name,
    {
      ...project,
      output: {
        ...project.output,
        workspace: path.join(workspace, name),
      },
    },
  ]),
);
