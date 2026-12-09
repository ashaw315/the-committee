// Free probe of candidate public APIs from GitHub's runners (status and a byte count only).
const ua = "TheCommittee/1.0 (art project; https://github.com/ashaw315/the-committee)";
const urls = [
  "https://api.artic.edu/api/v1/artworks?limit=1&fields=id,title",
  "https://api.artic.edu/api/v1/artworks/27992?fields=id,title",
  "https://api.artic.edu/api/v1/artworks/search?limit=1&fields=id",
  "https://collectionapi.metmuseum.org/public/collection/v1/objects/45734",
  "https://collectionapi.metmuseum.org/public/collection/v1/objects",
  "https://openaccess-api.clevelandart.org/api/artworks/?cc0=1&has_image=1&limit=1&skip=500",
  "https://catalog.data.gov/api/action/package_search?rows=1",
  "https://catalog.data.gov/api/3/action/package_search?q=*:*&rows=1",
  "https://api.us.socrata.com/api/catalog/v1?only=dataset&limit=1&offset=500",
  "https://www.data.gov/",
  "https://commons.wikimedia.org/w/api.php?action=query&list=random&rnnamespace=6&rnlimit=1&format=json",
  "https://api.vam.ac.uk/v2/objects/search?page_size=1&page=50&images_exist=1",
];
for (const u of urls) {
  try { const r = await fetch(u, { headers: { "User-Agent": ua, "AIC-User-Agent": ua, Accept: "application/json" }, signal: AbortSignal.timeout(20000) }); const t = await r.text(); console.log(`${r.status} ${t.length}b ${u} | ${t.slice(0, 110).replace(/\s+/g, " ")}`); }
  catch (e) { console.log(`ERR ${u} ${e.message}`); }
}
