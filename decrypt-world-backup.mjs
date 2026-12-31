import fs from 'node:fs';
import crypto from 'node:crypto';
const [source,output]=process.argv.slice(2);
if(!source||!output||!process.env.GAIA_BACKUP_ENCRYPTION_KEY?.match(/^[a-f0-9]{64}$/)){
 console.error('Usage: set GAIA_BACKUP_ENCRYPTION_KEY securely, then node decrypt-world-backup.mjs snapshot.encrypted.json recovered-world.json');process.exit(1);
}
try{
 const x=JSON.parse(fs.readFileSync(source,'utf8'));
 if(x.format!=='gaia-world-encrypted-v1'||!/^([a-f0-9]{24})$/.test(x.iv)||!/^([a-f0-9]{32})$/.test(x.tag))throw Error('Invalid encrypted snapshot.');
 const d=crypto.createDecipheriv('aes-256-gcm',Buffer.from(process.env.GAIA_BACKUP_ENCRYPTION_KEY,'hex'),Buffer.from(x.iv,'hex'));
 d.setAuthTag(Buffer.from(x.tag,'hex'));const raw=Buffer.concat([d.update(Buffer.from(x.data,'base64')),d.final()]);
 if(crypto.createHash('sha256').update(raw).digest('hex')!==x.sha256)throw Error('Checksum mismatch.');
 const world=JSON.parse(raw);if(!world.accounts||typeof world.accounts!=='object'||Array.isArray(world.accounts)||!Array.isArray(world.usedInvites))throw Error('Invalid realm database.');
 fs.writeFileSync(output,raw,{flag:'wx',mode:0o600});console.log('Verified snapshot written to a NEW private file. Accounts: '+Object.keys(world.accounts).length);
}catch(e){console.error('Recovery failed: '+e.message);process.exit(1)}
