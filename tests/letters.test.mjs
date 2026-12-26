import test from 'node:test';
import assert from 'node:assert/strict';
import { makeLetter, encodeLetter, decodeLetter, readPostbox, addToPostbox } from '../dist/letters.js';
import { createState, getMountain, MOUNTAINS } from '../dist/engine.js';

const make=(fields={})=>makeLetter({state:{cycle:2,height:30.6},route:'山涧小径',name:'松雨',message:'一起看日出吧！ 🌄',day:'2026-12-13',...fields});

test('postcards contain only the shared mountain snapshot, never the game save',()=>{
  const state=createState();state.cycle=1;state.height=775.3;state.power=990023;
  const snapshot=structuredClone(state);
  const letter=make({state});
  const code=encodeLetter(letter);
  assert.equal(letter.height,775);
  assert.deepEqual(decodeLetter('  '+code.slice(0,70)+'\n'+code.slice(70)),letter);
  assert.deepEqual(state,snapshot);
  assert.deepEqual(Object.keys(letter).sort(),['id','reply','cycle','legacy','day','height','name','message','route'].sort());
});

test('letters roundtrip through all landscapes, the legacy mountain and endless chapters',()=>{
  for(const cycle of [...MOUNTAINS.keys(),22,1000000]){
    const state={cycle,height:0};state.height=getMountain(state).height*.97;
    const card=make({state});assert.deepEqual(decodeLetter(encodeLetter(card)),card);
  }
  const card=make({state:{cycle:4,legacyMountain:'olympus',height:100}});
  assert.equal(decodeLetter(encodeLetter(card)).legacy,true);
});

test('broken, noncanonical and impossible postcards never enter the mailbox',()=>{
  const card=make(),code=encodeLetter(card);
  for(const malformed of [code+'x',code.replace('SIS1','SIS9'),code.slice(0,20),code.repeat(20),null,{},'SIS1.x.y',' ']){
    assert.equal(decodeLetter(malformed),null);
  }
  for(const overrides of [{day:'2026-02-30'},{height:5000},{cycle:-1},{cycle:1.5},{name:' '},{message:'你好\u202e'},{id:'invalid'},{reply:card.id},{legacy:true},{name:'x'.repeat(80)},{route:{}}]){
    const bad={...card,...overrides};
    assert.throws(()=>encodeLetter(bad));
    assert.equal(addToPostbox(readPostbox(),'received',bad),'invalid');
  }
  assert.throws(()=>make({message:'\t\n  '}));
  assert.equal(make({message:'  你好\n  旅人  '}).message,'你好 旅人');
});

test('a reply links to a single original across devices, survives reload and deduplicates',()=>{
  const a=readPostbox(),b=readPostbox();
  const original=make(),outgoing=encodeLetter(original);
  assert.equal(addToPostbox(a,'written',original),'added');
  assert.equal(addToPostbox(b,'received',decodeLetter(outgoing)),'added');
  assert.equal(addToPostbox(b,'received',decodeLetter(outgoing)),'duplicate');
  assert.equal(addToPostbox(a,'received',decodeLetter(outgoing)),'duplicate');
  const reply=make({reply:b.received[0].id,name:'山岚',message:'好啊，明天见！'});
  const incoming=encodeLetter(reply);
  const restored=readPostbox({name:a.name,received:[incoming,'junk',incoming],written:[outgoing]});
  assert.equal(restored.received.length,1);
  assert.equal(restored.received[0].reply,restored.written[0].id);
  assert.equal(restored.name,original.name);
});

test('mailbox capacity never discards an older keepsake to make room',()=>{
  const box=readPostbox({name:32,received:'bad',written:null});
  assert.equal(box.name,'');
  const first=make();addToPostbox(box,'received',first);
  for(let i=1;i<24;i++)assert.equal(addToPostbox(box,'received',make()),'added');
  assert.equal(addToPostbox(box,'received',make()),'full');
  assert.equal(box.received.at(-1),first);
  assert.equal(addToPostbox(box,'written',make()),'added');
});
