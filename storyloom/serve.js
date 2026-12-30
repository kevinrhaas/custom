import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import sirv from "sirv";
import { api } from "./server.js";
const files = sirv(
  fileURLToPath(new URL("../site/storyloom/", import.meta.url)),
  { etag: true },
);
createServer((req, res) => api(req, res, () => files(req, res))).listen(
  5184,
  "localhost",
  () => console.log("Storyloom running at http://localhost:5184"),
);
