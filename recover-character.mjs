/* Offline candidate generator. Never modifies either input, never prints private records. */
import fs from 'node:fs';
import path from 'node:path';
export function recover(current,backup,account,name){
 if(!current?.accounts||!backup?.accounts||!Array.isArray(current.usedInvites)||!Array.isArray(backup.usedInvites))throw Error('Invalid world files');
 if(!/^[a-z0-9_]{3,16}$/.test(account)||! /^[A-Za-z0-9_]{3,16}$/.test(name)||['__proto__','constructor','prototype'].includes(account))throw Error('Invalid account or character');
 if(!Object.hasOwn(current.accounts,account)||!Object.hasOwn(backup.accounts,account))throw Error('Same account must exist in both copies');
 const a=current.accounts[account],b=backup.accounts[account];
 if(!a||!b||!Array.isArray(a.characters)||!Array.isArray(b.characters)||a.characters.length>=3)throw Error('Missing account characters or no free slot');
 const matches=b.characters.filter(c=>c?.name===name);
 if(matches.length!==1)throw Error('Exactly one matching character must exist in backup');
 const c=matches[0];
 if(!Number.isInteger(c.job)||c.job<0||c.job>5||!Number.isInteger(c.level)||c.level<1||c.level>200||!Array.isArray(c.look)||!Array.isArray(c.extra))throw Error('Backup character fails basic validation');
 for(const row of Object.values(current.accounts))if(row.characters?.some(x=>String(x?.name||'').toLowerCase()===name.toLowerCase()))throw Error('Character name already present; refusing replacement or duplication');
 const next=structuredClone(current);next.accounts[account].characters.push(structuredClone(c));return next;
}
if(process.argv[1]&&path.resolve(process.argv[1])===new URL(import.meta.url).pathname){
 try{
  const [liveCopy,backupCopy,account,name,output]=process.argv.slice(2);
  if(!output||path.basename(output)==='world.json')throw Error('Usage: node recover-character.mjs CURRENT_COPY BACKUP_COPY ACCOUNT CHARACTER NEW_CANDIDATE.json (never world.json)');
  const current=JSON.parse(fs.readFileSync(liveCopy,'utf8')),backup=JSON.parse(fs.readFileSync(backupCopy,'utf8'));
  const candidate=recover(current,backup,account,name);
  fs.writeFileSync(output,JSON.stringify(candidate),{flag:'wx',mode:0o600});
  console.log('Candidate created. Inputs unchanged. Review offline before any stopped-server restoration.');
 }catch(e){console.error('Recovery refused: '+e.message);process.exitCode=1;}
}
