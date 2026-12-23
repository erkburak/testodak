// Birden çok görseli yan yana koyar: node scripts/montaj.mjs cikti.jpg genislik a.jpg b.jpg ...
import sharp from "sharp"; const [o,w,...f]=process.argv.slice(2);
const b=await Promise.all(f.map(x=>sharp(x).resize({width:+w,withoutEnlargement:false}).flatten({background:"#fff"}).toBuffer({resolveWithObject:true})));
await sharp({create:{width:f.length*(+w+10),height:Math.max(...b.map(x=>x.info.height)),channels:3,background:"#888"}}).composite(b.map((x,i)=>({input:x.data,left:i*(+w+10),top:0}))).jpeg({quality:80}).toFile(o);
