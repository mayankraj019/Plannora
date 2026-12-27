import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DESTINATIONS = [
  { name: "paris", url: "https://images.pexels.com/photos/532826/pexels-photo-532826.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { name: "tokyo", url: "https://images.pexels.com/photos/2506923/pexels-photo-2506923.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { name: "newyork", url: "https://images.pexels.com/photos/466685/pexels-photo-466685.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { name: "rome", url: "https://images.pexels.com/photos/532263/pexels-photo-532263.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { name: "bali", url: "https://images.pexels.com/photos/2166553/pexels-photo-2166553.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { name: "dubai", url: "https://images.pexels.com/photos/1470502/pexels-photo-1470502.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { name: "london", url: "https://images.pexels.com/photos/460672/pexels-photo-460672.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { name: "sydney", url: "https://images.pexels.com/photos/1878293/pexels-photo-1878293.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { name: "kyoto", url: "https://images.pexels.com/photos/1440476/pexels-photo-1440476.jpeg?auto=compress&cs=tinysrgb&w=800" },
  { name: "barcelona", url: "https://images.pexels.com/photos/1388030/pexels-photo-1388030.jpeg?auto=compress&cs=tinysrgb&w=800" },
];

const destDir = path.join(__dirname, "..", "public", "destinations");
if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

function download(item) {
  return new Promise((resolve, reject) => {
    const filePath = path.join(destDir, `${item.name}.jpg`);
    const file = fs.createWriteStream(filePath);

    https
      .get(item.url, { headers: { "User-Agent": "Mozilla/5.0" } }, (response) => {
        if (response.statusCode === 301 || response.statusCode === 302) {
          https
            .get(response.headers.location, { headers: { "User-Agent": "Mozilla/5.0" } }, (redirectRes) => {
              redirectRes.pipe(file);
              file.on("finish", () => {
                file.close();
                resolve(item.name);
              });
            })
            .on("error", reject);
        } else {
          response.pipe(file);
          file.on("finish", () => {
            file.close();
            resolve(item.name);
          });
        }
      })
      .on("error", reject);
  });
}

async function run() {
  console.log("Downloading static destination images to public/destinations/...");
  for (const item of DESTINATIONS) {
    try {
      await download(item);
      console.log(`Saved: ${item.name}.jpg`);
    } catch (err) {
      console.error(`Failed ${item.name}:`, err.message);
    }
  }
}

run();
