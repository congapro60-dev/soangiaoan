// Ghép lại thành 1 file HTML duy nhất
import fs from 'node:fs';
const out = process.argv[2];
const images = JSON.parse(fs.readFileSync('images.json', 'utf8'));
const put = (t) => t.replace(/@@IMG(\d+)@@/g, (_, i) => images[Number(i) - 1]);
let page = fs.readFileSync('page.html', 'utf8');
const parts = [fs.readFileSync('vendor1.js', 'utf8'), fs.readFileSync('vendor2.js', 'utf8'), put(fs.readFileSync('game.js', 'utf8'))];
page = put(page);
page = page.replace(/@@SCRIPT(\d)@@/g, (_, i) => parts[Number(i) - 1]);
fs.writeFileSync(out, page);
console.log('build', out, page.length);
