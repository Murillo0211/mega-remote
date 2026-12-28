import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const file=process.argv[2];
let reference;
if(file) {
  const original=readFileSync(file,'utf8').split('\n').slice(0,556).join('\n');
  if(createHash('sha256').update(original).digest('hex')!=='03792b1ab2890dd58b95f56746d1dc8c25bef424bc572b8538b4f94784ecd730') throw Error('Incorrect reference revision');
  ({btCore:reference}=await import('data:text/javascript;base64,'+Buffer.from(original+'\nexport {btCore};').toString('base64')));
}
export {reference};
