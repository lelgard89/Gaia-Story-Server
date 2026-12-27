import assert from 'node:assert/strict';
import {recover} from './recover-character.mjs';
const current={accounts:{alice:{hash:'keep-current',characters:[]},bob:{characters:[{name:'Other'}]}},usedInvites:['preserve']};
const backup={accounts:{alice:{hash:'old',characters:[{name:'LostHero',job:0,level:12,look:[],extra:[],gold:17}]}},usedInvites:[]};
const next=recover(current,backup,'alice','LostHero');
assert.equal(next.accounts.alice.hash,'keep-current');assert.equal(next.accounts.alice.characters[0].gold,17);assert.deepEqual(next.accounts.bob,current.accounts.bob);assert.deepEqual(next.usedInvites,current.usedInvites);assert.equal(current.accounts.alice.characters.length,0);
assert.throws(()=>recover(next,backup,'alice','LostHero'));assert.throws(()=>recover(current,backup,'bob','LostHero'));
console.log('PASS offline recovery candidate preserves current login and other accounts, refuses duplication and cross-account recovery.');
