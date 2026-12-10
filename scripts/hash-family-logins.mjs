// Input: one JSON line on stdin: {roomId, users:[{familyId,name,username,password}]}.
// Output: the private runtime configuration with salts and password digests.
// Actual account values must never be written to a tracked file.
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {createInterface} from 'node:readline';
console.log('Ready for family credentials JSON on stdin (input is hidden).');
const input=createInterface({input:process.stdin,terminal:false});
input.once('line',line=>{
  const payload=JSON.parse(line);
  const users=payload.users.map(({password,...account})=>{const salt=randomBytes(24).toString('hex');return {...account,salt,digest:pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex')};});
  console.log(JSON.stringify({roomId:payload.roomId,users}));input.close();process.exit(0);
});
