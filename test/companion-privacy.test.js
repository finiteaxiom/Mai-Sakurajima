'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {forPrompt, contactExclusion} = require('../src/memory/visibility');
const {monthReel} = require('../src/life/living-space');
const {createMemoryService} = require('../src/memory/memory-service');
const {normalizeMemoryState} = require('../src/persistence/memory-schema');
const {memoryCandidateIsBlocked} = require('../src/life/shared-life');
const {registerChatIpc} = require('../src/chat/chat-ipc');
const {createChatRequestLifecycle} = require('../src/chat/chat-request-lifecycle');

function fixture(saveMemory = () => {}) {
  const state = normalizeMemoryState({ facts: [{id:'a',text:'我喜欢薄荷茶',sourceMessageId:'m'}] });
  const {correctMemory} = createMemoryService({ getMemoryState:()=>state, publicMemories:()=>state.facts, saveMemory });
  return {state,correctMemory};
}
test('memory policy survives normalization and applies to traceable sources without removing originals', () => {
  const {state,correctMemory} = fixture();
  correctMemory('a','visibility',{excludeReply:true,excludeReel:true});
  const restored = normalizeMemoryState(JSON.parse(JSON.stringify(state)));
  assert.equal(restored.facts[0].excludeReply,true);
  restored.episodes = [{pinned:true,createdAt:'2026-10-10',sourceMessageId:'m',title:'秘密'}, {pinned:true,createdAt:'2026-10-10',title:'公开'}];
  restored.projects = [{status:'completed',updatedAt:'2026-10-10',title:'我喜欢薄荷茶'}];
  assert.equal(forPrompt(restored,false).facts.length,0);
  const reel = monthReel(restored,'2026-10');
  assert.deepEqual(reel.highlights.map(h=>h.title),['公开']);
  assert.equal(reel.completed.length,0);
  assert.equal(restored.episodes.length,2);
  assert.equal(restored.facts.length,1);
});
test('24 hour quiet period applies only to contact and expires', () => {
  const {state,correctMemory} = fixture();
  correctMemory('a','visibility',{quiet:true});
  assert.equal(forPrompt(state,false).facts.length,1);
  assert.equal(forPrompt(state,true).facts.length,0);
  assert.equal(contactExclusion(state)({id:'m'}),true);
  assert.equal(forPrompt(state,true,state.facts[0].quietUntil).facts.length,1);
});
test('privacy toggle rolls back on failed persistence', () => {
  const {state,correctMemory} = fixture(()=>{throw Error('disk')});
  assert.throws(()=>correctMemory('a','visibility',{excludeReply:true}),/disk/);
  assert.ok(!state.facts[0].excludeReply);
});
test('delete stores a digest rather than the original memory and blocks exact automatic replay', () => {
  const {state,correctMemory} = fixture();
  correctMemory('a','delete');
  const restored = normalizeMemoryState(state);
  assert.equal(restored.facts.length,0);
  assert.ok(!JSON.stringify(restored.memoryCorrections).includes('薄荷茶'));
  assert.ok(memoryCandidateIsBlocked({text:'我喜欢薄荷茶。'},restored.memoryCorrections));
  assert.ok(!memoryCandidateIsBlocked({text:'我喜欢奶茶'},restored.memoryCorrections));
});
test('custom quiet deadline persists and expires without disabling normal replies', () => {
  const { state, correctMemory } = fixture();
  const until = Date.now() + 7200000;
  for (const quietUntil of [0, -1, 'tomorrow', Date.now() - 1, Number.MAX_SAFE_INTEGER])
    assert.throws(() => correctMemory('a', 'visibility', { quietUntil }), /将来/);
  correctMemory('a', 'visibility', { quietUntil: until });
  const saved = normalizeMemoryState(JSON.parse(JSON.stringify(state)));
  assert.equal(forPrompt(saved, true, until - 1).facts.length, 0);
  assert.equal(forPrompt(saved, true, until).facts.length, 1);
  assert.equal(forPrompt(saved, false, until - 1).facts.length, 1);
});

test('undo restores the deleted record and its previous correction policy once', () => {
  const { state, correctMemory } = fixture();
  const original = structuredClone(state.facts);
  correctMemory('a', 'delete');
  const rules = normalizeMemoryState(JSON.parse(JSON.stringify(state))).memoryCorrections;
  for (const text of ['我爱喝薄荷茶','用户偏爱薄荷茶', '我很喜欢喝薄荷茶。', '本人喜爱薄荷茶'])
    assert.ok(memoryCandidateIsBlocked({ text }, rules), text);
  for (const text of ['我不喜欢薄荷茶', '朋友喜欢薄荷茶', '我喜欢薄荷茶和牛奶', '我喜欢绿茶'])
    assert.ok(!memoryCandidateIsBlocked({ text }, rules), text);
  assert.ok(!JSON.stringify(rules).includes('薄荷茶'));
  correctMemory('a', 'undo');
  assert.deepEqual(state.facts, original);
  assert.equal(state.memoryCorrections.length, 0);
  assert.throws(() => correctMemory('a', 'undo'), /撤销/);
});

test('undo cannot overwrite a later change or survive expiry', t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1700000000000 });
  const { state, correctMemory } = fixture();
  correctMemory('a', 'visibility', { excludeReply: true });
  state.facts[0].pinned = !state.facts[0].pinned;
  assert.throws(() => correctMemory('a', 'undo'), /撤销/);
  correctMemory('a', 'delete');
  t.mock.timers.tick(30001);
  assert.throws(() => correctMemory('a', 'undo'), /撤销/);
  assert.equal(state.facts.length, 0);
});

test('temporary requests enforce sender, reject attachments and use independent cancellation',async()=>{
  const handlers = {};
  const event = {sender:{id:23}};
  const lifecycle = createChatRequestLifecycle({createId:()=> 'sample'});
  const send = registerChatIpc({
    ipcMain:{handle:(k,f)=>{handlers[k]=f}},chatRequestLifecycle:lifecycle,
    isChatAttachmentSender:e=>e===event,sanitizeMessages:m=>m,createLlmDiagnostic:()=>({}),
    publicSessions:()=>[],getChatService:()=>({ send:({signal})=>new Promise(resolve=>signal.addEventListener('abort',()=>resolve({cancelled:true}))) })
  });
  const payload={temporary:true,messages:[{role:'user',content:'test'}]};
  await assert.rejects(send({},payload));
  await assert.rejects(send(event,{...payload,attachmentId:'file'}));
  const pending=send(event,payload);
  assert.ok(lifecycle.hasSession('temporary-23'));
  assert.ok(handlers['chat:cancel-current-request'](event,'temporary').cancelled);
  await pending;
  assert.ok(!lifecycle.hasSession('temporary-23'));
});

const {createQuietHours, nextMorning, followUpDue} = require('../src/life/quiet-hours');
test('quiet hours survive restart, cross a year boundary and skip overdue follow-ups', t => {
  const start = new Date(2026,11,31,23,58).getTime();
  const end = new Date(2027,0,1,8,0).getTime();
  assert.equal(nextMorning(start),end);
  t.mock.timers.enable({apis:['Date','setTimeout'],now:start});
  const events = [];
  let settings = {};
  const options = {settings:()=>settings, save:()=>{}, reschedule:()=>{}, notify:value=>events.push(value)};
  const first = createQuietHours(options);
  first.set(true);
  assert.equal(settings.quietUntil,end);
  const saved = JSON.stringify(settings);
  first.set(false);
  settings = JSON.parse(saved);
  const restored = createQuietHours(options);
  restored.sync();
  assert.equal(events.at(-1),end);
  t.mock.timers.tick(end-start);
  assert.equal(events.at(-1),0);
  assert.equal(followUpDue(start,20,end),end+1200000);
  assert.equal(followUpDue(end+5000,20,end),end+1205000);
});
test('a failed quiet hours change does not alter existing scheduling', () => {
  const settings = { quietUntil:100 };
  const service = createQuietHours({ settings:()=>settings, save:()=>{throw Error('disk')},
    notify:()=>assert.fail('unexpected change'),reschedule:()=>assert.fail('unexpected schedule') });
  assert.throws(()=>service.set(false),/disk/);
  assert.equal(settings.quietUntil,100);
});
test('reel exclusions also apply to the original message and same-day keepsakes', () => {
  const {keepsakeDetail,dayFacts}=require('../src/life/room-journal');
  const day='2026-12-12', createdAt=day+'T12:00:00';
  const state={facts:[{excludeReel:true,sourceMessageId:'private'}],
    sessions:[{messages:[{id:'private',role:'user',content:'hidden',createdAt}]}],
    episodes:['private','public'].map(id=>({title:id,sourceMessageId:id,pinned:true,createdAt}))};
  assert.equal(keepsakeDetail(state,'photo',day).title,'public');
  assert.equal(keepsakeDetail(state,'letter',day),null);
  assert.doesNotMatch(dayFacts(state,day),/private/);
});
