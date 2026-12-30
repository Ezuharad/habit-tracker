// The interactive mock: npm run mock → http://localhost:4175
// (PORT=5000 npm run mock for another port).
//
// The mock itself is shared with the other Scriptable apps and lives next to
// this project, in ../scriptable-mock; mock/plugin.js says what's particular
// to this one.
const path = require("path");
const fs = require("fs");

const SHARED = path.join(__dirname, "..", "..", "scriptable-mock", "server.js");
if (!fs.existsSync(SHARED)) {
  console.error("The mock needs the shared scriptable-mock folder next to this project:\n  " + path.dirname(SHARED));
  process.exit(1);
}
process.env.PORT = process.env.PORT || "4175";
require(SHARED).start({ appRoot: path.join(__dirname, "..") });
