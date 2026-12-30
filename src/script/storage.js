import { FOLDER } from "./config.js";

// Reading and backing up data.json (iCloud, or the phone if iCloud is off).
export let fm;
try { fm = FileManager.iCloud(); fm.documentsDirectory(); }
catch (e) { fm = FileManager.local(); }
export const DIR = fm.joinPath(fm.documentsDirectory(), FOLDER);
export const PATH = fm.joinPath(DIR, "data.json");
// data.json as this run last read or wrote it, to notice when something else
// (a Shortcut, a widget's +, another device) changed it.
/** @type {string | null} */
let known = null;
const BACKUP = fm.joinPath(DIR, "data-backup.json");

const EMPTY = { version: 1, habits: [], questions: [], vacations: [], settings: {} };
/** @returns {Promise<import("../shared/types").Data>} */
export async function loadData(backup = true) {
  if (!fm.fileExists(DIR)) fm.createDirectory(DIR, true);
  if (fm.fileExists(PATH)) {
    if (fm.isFileStoredIniCloud(PATH)) await fm.downloadFileFromiCloud(PATH);
    const raw = fm.readString(PATH);
    known = raw;
    try {
      const d = JSON.parse(raw);
      if (backup) fm.writeString(BACKUP, raw);
      return { ...EMPTY, ...d };
    } catch (e) {
      fm.writeString(fm.joinPath(DIR, `data-corrupt-${Date.now()}.json`), raw);
    }
  }
  return { ...EMPTY };
}

/** @param {import("../shared/types").Data} d */
export function saveData(d) {
  const raw = JSON.stringify(d);
  fm.writeString(PATH, raw);
  known = raw;
}
/** Whether something else has written data.json since. */
export function changedElsewhere() {
  try { return known !== null && fm.fileExists(PATH) && fm.readString(PATH) !== known; }
  catch (e) { return false; }
}
