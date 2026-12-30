// Where releases are downloaded from (the app's Software Update and the
// installer). The app comes from the latest release; its signature from
// the release with the version stamped in that download. "latest" is looked
// up afresh for each download, and just after a release is published GitHub
// can answer two downloads differently, which paired a new app with the
// previous release's signature ("Not signed"). release.yml checks a
// release's stamp matches its tag.
const RELEASES = "https://github.com/Ezuharad/habit-tracker/releases";
export const APP_URL = `${RELEASES}/latest/download/Groutine.js`;
/** @param {string} version from the download's stamp line, e.g. "2.17.0" */
export const sigUrl = version => `${RELEASES}/download/v${version}/Groutine.js.sig`;
