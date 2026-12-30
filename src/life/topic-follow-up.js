'use strict';

const { localDateKey } = require('./world-engine');

// 从明确的近况中找一个适合再问的时间。这个时间只供联系策略使用，不推断事件的准确时刻。
const occasion = /面试|复试|笔试|答辩|考试|高考|考研|出成绩|查成绩|比赛|演出|汇报|复诊|体检|搬家|入职/;
const day = /大后天|后天|明天|明早|明晚|今天|今晚|今早|(?:下|这|本)?(?:星期|周)[一二三四五六日天]/;
const stop = /(?:不用|不必|不要|不想|别)(?:你|再|继续|主动|总|多|过后|到时|来|和我)*(?:问|追问|提|聊|关心|提醒|记|跟进)|先不聊|不想说/;
const finished = /取消|改期|推迟|延期|不去了|不参加了|没去成|考完|考过了|面完|结束了|完成了|通过了|没通过|没过|成功了|失败了|搞定了|告一段落/;
const calendarRequest = /提醒我|别忘了提醒|帮我记下|加入日程|加到日程|设个提醒|设个闹钟|记到日历|记个待办|我(?:答应|保证|承诺)/;

function dayOffset(token, date) {
  if (token.startsWith('今')) return 0;
  if (token.startsWith('明')) return 1;
  if (token.endsWith('后天')) return token === '后天' ? 2 : 3;
  const weekday = '一二三四五六日'.indexOf(token.at(-1).replace('天', '日'));
  const delta = weekday - (date.getDay() + 6) % 7;
  if (token.startsWith('下')) return delta + 7;
  return /^[这本]/.test(token) ? delta : (delta + 7) % 7;
}

function isDatedTopic(topic) {
  return topic?.key?.startsWith('care/') === true;
}

function datedTopic(text, now) {
  if (!text || text.length > 240 || stop.test(text) || calendarRequest.test(text)
      || /如果|假如|要是|假设|可能|也许|不一定|还没定|不去|不考|不参加|不用|不是|取消|不想去|[“”「」"？?]|吗[。！]?$/.test(text)) return null;
  const statement = text.split(/(?<=[。！？!；;])/).map(s => s.trim()).find(s => day.test(s) && occasion.test(s));
  if (!statement || /模拟|练习|准备材料|面试题|考试题|面试官|已经|结束了|考完|面完|通过了|完了|没通过/.test(statement)) return null;
  const title = statement.match(occasion)[0];
  const token = statement.match(day)[0];
  // 只接受本人或省略主语的短陈述，避免把朋友的安排、引用和练习题当成用户经历。
  const lead = statement.slice(0, statement.indexOf(title)).replace(token, '')
    .replace(/上午|中午|早上|清晨|下午|傍晚|晚上|夜里/, '')
    .replace(/[零一二两三四五六七八九十\d]{1,3}(?:点半?|[:：]\d{2})/, '').replace(/\s/g, '');
  if (!/^(?:麻衣[，, ]*)?(?:我[的们]?)?[，, ]*(?:就|还|又)?(?:有|要|得|将要|准备|打算)?(?:去|参加|做)?(?:一[个场次门]|个)?(?:重要的|毕业|论文|期末|期中|工作|公司|校园|英语|数学|项目)?$/.test(lead.trim())) return null;
  if (statement.indexOf(token) > statement.indexOf(title) && !/(?:在|是|改到|推迟到|改成|定在|安排在)/.test(statement)) return null;
  const date = new Date(now);
  const offset = dayOffset(token, date);
  if (offset < 0) return null;
  date.setDate(date.getDate() + offset);
  const dateKey = localDateKey(date);
  const morning = /上午|早上|明早|今早|清晨/.test(statement);
  const evening = /晚上|明晚|今晚|夜里/.test(statement);
  const hour = statement.match(/(\d{1,2})(?:点|[:：]\d{2})/);
  let after = morning ? 13 : evening ? 22 : 19;
  if (hour) {
    const start = Number(hour[1]) + (Number(hour[1]) < 12 && /下午|傍晚|晚上|明晚|今晚/.test(statement) ? 12 : 0);
    after = Math.max(after, start + 3);
  }
  if (after > 22) {
    date.setDate(date.getDate() + 1);
    after = 10;
  }
  date.setHours(after, 0, 0, 0);
  if (+date <= now) return null;
  return {
    key: 'care/' + dateKey + '/' + title,
    title, evidence: statement,
    summary: dateKey + ' 的安排是' + title + '。',
    status: 'active', nextFollowUpAt: +date
  };
}

function dueTopic(topic, now) {
  return ['active', 'waiting'].includes(topic.status) && !!topic.evidence &&
    !topic.followUpCount && topic.nextFollowUpAt > 0 && topic.nextFollowUpAt <= now &&
    now - topic.nextFollowUpAt < 36 * 3600000;
}

module.exports = { datedTopic, isDatedTopic, dueTopic, stop, finished, calendarRequest };
