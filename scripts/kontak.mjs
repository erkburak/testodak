// Tüm kırpılmış soruları tek sayfada gösterir: node scripts/kontak.mjs <klasör> <çıktı> [atla] [adet]
import sharp from "sharp"; import fs from "fs"; const [d,o,s=0,n=20]=process.argv.slice(2);
const f=fs.readdirSync(d).filter(x=>/^t\d+-s\d+\.jpg$/.test(x)).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})).slice(+s,+s+ +n);
const b=await Promise.all(f.map(x=>sharp(d+"/"+x).resize({width:380,height:330,fit:"inside"}).toBuffer({resolveWithObject:true})));
await sharp({create:{width:5*390,height:Math.ceil(f.length/5)*340,channels:3,background:"#777"}}).composite(b.map((x,i)=>({input:x.data,left:(i%5)*390,top:Math.floor(i/5)*340}))).jpeg({quality:78}).toFile(o);
