/**
 * The app also works as one HTML file opened from disk (file://). That copy
 * has no network-only extras: no Google sign-in (Google accepts sign-in only
 * from registered web addresses), and links to the site's own pages point to
 * the online version.
 */
export const ONLINE_URL = "https://jupe.github.io/address-labels/";
/** File name of the offline copy written next to index.html by the build. */
export const OFFLINE_FILE = "address-labels.html";

/** The offline copy exists only in a build, and is not offered from inside itself. */
export const offersOfflineCopy = () => import.meta.env.PROD && !isLocalFile();

export const isLocalFile = () => typeof location !== "undefined" && location.protocol === "file:";

/** A page of the site (privacy.html…): relative online, absolute in the offline copy. */
export const siteUrl = (path: string) => (isLocalFile() ? new URL(path, ONLINE_URL).href : path);
