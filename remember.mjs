// Revocable, expiring device sign-in token. Only its SHA-256 digest is stored on the server.
import crypto from 'node:crypto';
const TTL=30*24*3600*1000;
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
export const validRemember=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export function issueRemember(account,now=Date.now(),expires=now+TTL){
 const token=crypto.randomBytes(32).toString('hex');
 account.remember={hash:digest(token),expires};return {rememberToken:token,rememberExpires:expires};
}
export function matchesRemember(account,token,now=Date.now()){
 const r=account?.remember;
 return !!r&&r.expires>now&&validRemember(token)&&validRemember(r.hash)&&crypto.timingSafeEqual(Buffer.from(r.hash,'hex'),Buffer.from(digest(token),'hex'));
}
export function rotateRemember(account,token,now=Date.now()){
 if(!matchesRemember(account,token,now))return null;
 return issueRemember(account,now,account.remember.expires);
}
export function revokeRemember(account){if(account?.remember){delete account.remember;return true;}return false;}
