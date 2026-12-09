import fs from "node:fs";

const html = fs.readFileSync("scripts/crm-public.html", "utf8");

// Find where header ends and footer begins
// Let's search for header and footer tags or IDs
const headerEndIdx = html.indexOf("</header>");
const footerStartIdx = html.indexOf("<footer");

console.log("Header end index:", headerEndIdx);
console.log("Footer start index:", footerStartIdx);

if (headerEndIdx !== -1 && footerStartIdx !== -1) {
  const bodyContent = html.substring(headerEndIdx + 9, footerStartIdx);
  console.log("Body content length:", bodyContent.length);
  fs.writeFileSync("scripts/crm-body-content.html", bodyContent, "utf8");
  console.log("Saved crm-body-content.html!");
} else {
  console.log("Could not find header/footer cleanly");
}
