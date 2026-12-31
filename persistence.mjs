import fs from 'node:fs';
import path from 'node:path';
export function openStore(env=process.env){
 const railway=!!(env.RAILWAY_ENVIRONMENT_ID||env.RAILWAY_PROJECT_ID||env.RAILWAY_SERVICE_ID);
 const mount=env.RAILWAY_VOLUME_MOUNT_PATH;
 const dir=path.resolve(env.GAIA_DATA||mount||'./data');
 if(railway&&(!mount||!(dir===path.resolve(mount)||dir.startsWith(path.resolve(mount)+path.sep))||!fs.existsSync(mount))) throw Error('Persistent Railway volume required: mount a volume and set GAIA_DATA inside it.');
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const file=path.join(dir,'world.json'), backups=path.join(dir,'backups');
 const validate=d=>{if(!d||!d.accounts||typeof d.accounts!=='object'||Array.isArray(d.accounts)||!Array.isArray(d.usedInvites))throw Error('Invalid world database; restore a verified backup.');return d;};
 const exists=fs.existsSync(file);
 if(!exists&&railway&&env.GAIA_ALLOW_NEW_WORLD!=='1')throw Error('world.json missing. Restore existing data, or explicitly authorize a new world.');
 const db=exists?validate(JSON.parse(fs.readFileSync(file,'utf8'))):{accounts:{},usedInvites:[]};
 fs.mkdirSync(backups,{recursive:true,mode:0o700});
 function atomic(target,body){const temp=target+'.tmp';const fd=fs.openSync(temp,'w',0o600);try{fs.writeFileSync(fd,body);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(temp,target);const d=fs.openSync(path.dirname(target),'r');try{fs.fsyncSync(d);}finally{fs.closeSync(d);}}
 function backup(){const body=fs.readFileSync(file,'utf8');validate(JSON.parse(body));let stamp=Date.now(),name;do{name='world-'+new Date(stamp++).toISOString().replace(/[:.]/g,'-')+'.json';}while(fs.existsSync(path.join(backups,name)));atomic(path.join(backups,name),body);const files=fs.readdirSync(backups).filter(n=>/^world-.*\.json$/.test(n)).sort();for(const n of files.slice(0,-48))fs.unlinkSync(path.join(backups,n));return name;}
 function save(){atomic(file,JSON.stringify(validate(db)));}
 if(exists)backup();else save();
 return {db,save,backup,dir,mode:railway?'railway-volume':'local-file'};
}
