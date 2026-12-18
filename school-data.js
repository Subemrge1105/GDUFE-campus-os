'use strict';
// School records are imported into this visitor's storage, never bundled in the Site.
const schoolDays=['一','二','三','四','五','六','日'];
const schoolTime=t=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short'}).format(new Date(t));
const schoolDate=new Intl.DateTimeFormat('zh-CN',{timeZone:'UTC',month:'numeric',day:'numeric'});
const calendarDayMs=86400000;
function validSchoolWeekAnchor(anchor){
 if(!anchor||!Number.isInteger(anchor.week)||anchor.week<1||anchor.week>30||typeof anchor.monday!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(anchor.monday)||typeof anchor.source!=='string'||!anchor.source||anchor.source.length>100)return false;
 const date=new Date(anchor.monday+'T00:00:00Z');
 return Number.isFinite(date.getTime())&&date.getUTCDay()===1&&date.toISOString().slice(0,10)===anchor.monday;
}
function schoolWeekDates(timetable,week){
 const anchor=timetable.weekAnchor;
 if(!week||!anchor)return [];
 const monday=Date.parse(anchor.monday+'T00:00:00Z')+(week-anchor.week)*7*calendarDayMs;
 return schoolDays.map((_,i)=>schoolDate.format(monday+i*calendarDayMs));
}
function schoolCurrentWeek(timetable){
 const anchor=timetable.weekAnchor;
 if(!anchor)return 0;
 const day=Date.parse(today()+'T00:00:00Z');
 const week=anchor.week+Math.floor((day-Date.parse(anchor.monday+'T00:00:00Z'))/(7*calendarDayMs));
 const lastWeek=Math.max(anchor.week,schoolLastTeachingWeek(timetable));
 return week>=1&&week<=lastWeek?week:0;
}
function parseSchoolWeeks(text){
 const match=/^([\d,，、\-\s]+)[(（](单周|双周|周)[)）]$/.exec(text);if(!match)throw Error('无法识别教学周');
 const out=new Set();for(const part of match[1].replace(/[，、]/g,',').split(',')){const r=/^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(part);if(!r)throw Error('教学周格式错误');const first=+r[1],last=+(r[2]||r[1]);if(first<1||last>30||last<first)throw Error('教学周超出范围');for(let w=first;w<=last;w++)if(match[2]==='周'||(match[2]==='单周'&&w%2===1)||(match[2]==='双周'&&w%2===0))out.add(w)}return [...out].sort((a,b)=>a-b);
}
function validateSchoolTimetable(v){
 try{if(v?.schema!=='campus-school-timetable'||v.version!==1||!/^\d{4}-\d{4}-[12]$/.test(v.semester)||v.mode!=='authenticated-page-snapshot'||!Number.isFinite(Date.parse(v.capturedAt))||typeof v.source!=='string'||v.source.length>200||!Array.isArray(v.meetings)||v.meetings.length>500)return false;
 if(v.weekAnchor!==undefined&&!validSchoolWeekAnchor(v.weekAnchor))return false;
 if(v.scheduleAdjustments!==undefined&&!validSchoolScheduleAdjustments(v.scheduleAdjustments))return false;
 const ids=new Set();return v.meetings.every(m=>{if(!m||['id','title','teacher','room','weeksText'].some(k=>typeof m[k]!=='string'||m[k].length>250)||!m.id||!m.title||ids.has(m.id)||!Number.isInteger(m.day)||m.day<1||m.day>7||!Number.isInteger(m.startSection)||!Number.isInteger(m.endSection)||m.startSection<1||m.endSection>12||m.startSection>m.endSection)return false;ids.add(m.id);return JSON.stringify(parseSchoolWeeks(m.weeksText))===JSON.stringify(m.weeks)})}catch{return false}
}
function validateSchoolAcademic(v){return Boolean(v?.schema==='campus-academic-record'&&v.version===1&&typeof v.source==='string'&&v.source.length<200&&Number.isFinite(Date.parse(v.capturedAt))&&v.program&&(!v.program.tables||validDegreeTables(v.program.tables))&&typeof v.program.title==='string'&&v.program.title.length<200&&Array.isArray(v.program.requirements)&&v.program.requirements.length<=30&&v.program.requirements.every(r=>typeof r.name==='string'&&r.name.length<200&&Number.isFinite(r.credits)&&r.credits>=0&&r.credits<1000)&&Array.isArray(v.program.notes)&&v.program.notes.length<=30&&v.program.notes.every(x=>typeof x==='string'&&x.length<=3000));}
if(db.schoolTimetable&&!validateSchoolTimetable(db.schoolTimetable))delete db.schoolTimetable;
if(db.schoolAcademic&&!validateSchoolAcademic(db.schoolAcademic))delete db.schoolAcademic;
const schoolCourses=()=>[...new Set((db.schoolTimetable?.meetings||[]).map(m=>m.title))];
function schoolCourseCount(){return new Set(['改革开放史',...schoolCourses(),...db.courses.map(c=>c.title)]).size}
function meetingText(m){return `周${schoolDays[m.day-1]} · 第 ${m.startSection}—${m.endSection} 节 · ${m.weeksText} · ${m.room||'地点待定'}`}
function schoolHomePanel(){const s=db.schoolTimetable;return s?`<div style="margin-top:18px"><span class="tag green">已读入真实课表</span><h3 style="margin-top:14px">${esc(s.semester)} · ${schoolCourses().length} 门课程</h3><p class="muted">${s.meetings.length} 条安排，保留单双周和分段周次。</p><button data-go="schedule">查看我的课表</button><p class="small-note">读取于 ${esc(schoolTime(s.capturedAt))} · 当前为课表快照</p></div>`:empty('calendar','连接个人教务数据','课表、课程与学业数据，从学校账号开始。','connect-school','查看教务连接')}
function schoolImportDialog(){modal('导入教务资料',`<p class="muted">可导入本人的课表、培养方案或教学计划。资料仅保存在当前浏览器。</p><label class="field">选择数据文件<input id="school-file" type="file" accept=".json,application/json"></label><details style="margin-top:15px"><summary>粘贴数据内容</summary><label class="field" style="margin-top:12px">JSON 数据<textarea id="school-json" rows="7" spellcheck="false" maxlength="1000000"></textarea></label><button data-act="school-paste">读取内容</button></details><p id="school-import-error" role="alert" class="small-note"></p>`)}
function normalizedMeeting(m){return JSON.stringify([m.title,m.day,m.startSection,m.endSection,m.room,m.teacher,m.weeks])}
function compareSchoolSchedules(before,after){
 if(!before||before.semester!==after.semester)return [];
 const old=before.meetings.slice(),fresh=[];for(const m of after.meetings){const i=old.findIndex(x=>normalizedMeeting(x)===normalizedMeeting(m));if(i>=0)old.splice(i,1);else fresh.push(m)}
 const changes=[];for(const m of fresh){const candidates=old.map((x,i)=>({x,i,score:(x.day===m.day?4:0)+(x.startSection===m.startSection?3:0)+(x.room===m.room?2:0)+(x.teacher===m.teacher?1:0)})).filter(x=>x.x.title===m.title).sort((a,b)=>b.score-a.score);const found=candidates[0];if(found){old.splice(found.i,1);changes.push({type:'调整',title:m.title,before:meetingText(found.x),after:meetingText(m)})}else changes.push({type:'新增',title:m.title,before:'',after:meetingText(m)})}
 for(const m of old)changes.push({type:'移除',title:m.title,before:meetingText(m),after:''});return changes;
}
function acceptSchoolRecord(raw){
 try{const v=typeof raw==='string'?JSON.parse(raw):raw;
 if(v?.schema==='campus-degree-tables')return addDegreeTables(v);
 if(validateSchoolAcademic(v)){const clean={schema:v.schema,version:1,source:v.source,capturedAt:v.capturedAt,program:{title:v.program.title,requirements:v.program.requirements.map(r=>({name:r.name,credits:r.credits})),notes:v.program.notes.slice()}};const tables=v.program.tables||(v.program.title===db.schoolAcademic?.program.title?db.schoolAcademic.program.tables:null);if(tables)clean.program.tables=copyDegreeTables(tables);db.schoolAcademic=clean;save();$('#modal').close();go('learning/academic');return toast('培养方案已读入个人资料')}
 if(!validateSchoolTimetable(v))throw Error('文件不是有效的教务课表或培养方案数据。');
 // Reconstruct an allowlist so imported files cannot retain passwords, cookies or unrelated identifiers.
 const clean={schema:v.schema,version:1,semester:v.semester,source:v.source,capturedAt:v.capturedAt,mode:v.mode,meetings:v.meetings.map(m=>({id:m.id,title:m.title,teacher:m.teacher,room:m.room,day:m.day,startSection:m.startSection,endSection:m.endSection,weeksText:m.weeksText,weeks:m.weeks.slice()}))};
 const previous=db.schoolTimetable;
 const anchor=v.weekAnchor||(previous?.semester===clean.semester?previous.weekAnchor:undefined);
 if(anchor)clean.weekAnchor={week:anchor.week,monday:anchor.monday,source:anchor.source};
 const adjustments=v.scheduleAdjustments||(previous?.semester===clean.semester?previous.scheduleAdjustments:undefined);
 if(adjustments)clean.scheduleAdjustments=copySchoolScheduleAdjustments(adjustments);
 if(previous?.semester===clean.semester&&Date.parse(clean.capturedAt)<Date.parse(previous.capturedAt))throw Error('这份课表比当前记录更旧，已保留现有数据。');
 const changes=compareSchoolSchedules(previous,clean);const identical=previous&&previous.semester===clean.semester&&changes.length===0;
 const batch={id:uid(),semester:clean.semester,at:new Date().toISOString(),capturedAt:clean.capturedAt,changes};
 db.schoolTimetable=clean;db.schoolWeek=schoolCurrentWeek(clean);
 if(!identical){db.schoolHistory=[batch,...(db.schoolHistory||[])].slice(0,30);if(changes.length){const summary=changes.map(c=>`${c.type}：${c.title}\n${c.before?'原安排：'+c.before+'\n':''}${c.after?'新安排：'+c.after:''}`).join('\n\n');db.notices.unshift({id:'timetable:'+batch.id,title:`课表更新 · ${changes.length} 条变更`,note:summary,deadline:''})}}
 save();$('#modal').close();go('schedule/saved');
 const addedNotice=adjustments&&JSON.stringify(previous?.scheduleAdjustments)!==JSON.stringify(adjustments);
 toast(addedNotice?'已读入课表及补课通知':identical?'课表内容一致，已更新读取时间':previous?.semester===clean.semester?`已更新课表，发现 ${changes.length} 条变更`:`已读入 ${schoolCourses().length} 门课程、${clean.meetings.length} 条安排`);
 }catch(e){const out=$('#school-import-error');if(out)out.textContent=e.message||'数据读取失败，未修改当前课表。';else toast(e.message)}
}
function schoolStatusCard(){const s=db.schoolTimetable;return `<section class="card school-status"><div class="row between"><div class="row"><div class="tile-icon">${icon('shield')}</div><div><b>广财数字一体化服务平台</b><p class="muted" style="margin:3px 0 0">${s?`已读取课表 · ${esc(schoolTime(s.capturedAt))}`:'学校主账号 · 待接通持续同步'}</p></div></div><span class="tag ${s?'green':''}">${s?'真实页面快照':'尚未绑定'}</span></div><p class="small-note">学校账号作为个人教务数据的基础；第二课堂后续单独连接。当前后台账号绑定与自动检查尚未启用。</p></section>`}
const manualSchedulePage=pages.schedule;
pages.schedule=()=>{
 const s=db.schoolTimetable;
 if(!s)return title('我的课表','独立查看上课安排，与学习中心共用个人课程。',button('连接广财教务','connect-school','primary'))+schoolStatusCard()+`<section class="card">${empty('calendar','读入你的真实课表','已登录学校教务时，可由助理读取本人课表并接入这里。','school-import','读入教务数据')}</section>`+(db.lessons.length?`<details style="margin-top:20px"><summary>个人手动安排</summary>${manualSchedulePage()}</details>`:'');
 const week=db.schoolWeek??schoolCurrentWeek(s);
 const dates=schoolWeekDates(s,week);
 const filtered=schoolMeetingsForWeek(s,week);
 const history=(db.schoolHistory||[]).filter(b=>b.changes?.length);
 const courses=schoolCourses();
 const summary=week?`第 ${week} 周${dates.length?` · ${dates[0]}至${dates[6]}`:''} · ${filtered.length} 条安排`:'学期总览 · 显示所有周次';
 const notice=s.scheduleAdjustments;
 const relevantMove=notice?.moves.find(move=>move.toWeek===week||move.fromWeek===week);
 const makeupNotes=relevantMove?`<p class="callout">${week===relevantMove.toWeek?'本周的补课按通知匹配原课表。教室显示为原排教室，请以任课老师通知为准。':`受假期调课影响，相关上课安排已移至第 ${relevantMove.toWeek} 周。`}<br><small>${esc(notice.source)}</small></p>`:'';
 const deadlines=notice?.deadlines.map(item=>`<span>${esc(item.title)}截止 ${esc(item.date)}</span>`).join(' · ')||'';
 const headers=schoolDays.map((day,i)=>`<div class="cal-cell head" role="columnheader"><span>周${day}${dates[i]?`<br><small class="muted">${dates[i]}</small>`:''}</span></div>`).join('');
 const rows=Array.from({length:6},(_,j)=>`<div class="cal-cell time" role="rowheader">${j*2+1}—${j*2+2}</div>${schoolDays.map((_,i)=>{
  const meetings=filtered.filter(m=>m.day===i+1&&Math.floor((m.startSection-1)/2)===j);
  return `<div class="cal-cell" role="cell">${meetings.map(m=>{
   const fromDate=m.makeupFromWeek&&schoolWeekDates(s,m.makeupFromWeek)[i];
   const label=m.makeupFromWeek?`补课 · ${fromDate?`原 ${fromDate}`:`原第 ${m.makeupFromWeek} 周`}`:esc(m.weeksText);
   return `<button class="school-lesson course-color-${courses.indexOf(m.title)%5}" data-act="school-meeting" data-id="${esc(m.id)}"><b>${esc(m.title)}</b><span>${m.makeupFromWeek?'原排教室：':''}${esc(m.room)}</span><span>${label} · ${m.startSection}—${m.endSection}节</span></button>`;
  }).join('')}</div>`;
 }).join('')}`).join('');
 return title('我的课表',`${s.semester} · ${courses.length} 门课程 · ${s.meetings.length} 条上课安排`,`<div class="row">${button('数据与连接','connect-school')}${button('更新课表文件','school-import','primary')}</div>`)+schoolStatusCard()+`
 <div class="toolbar school-toolbar"><label class="row"><b>教学周</b><select id="school-week" aria-label="选择教学周"><option value="0">全部教学周</option>${Array.from({length:30},(_,i)=>`<option value="${i+1}" ${week===i+1?'selected':''}>第 ${i+1} 周</option>`).join('')}</select></label>
 <span class="muted">${summary}</span><button data-act="school-changes">${icon('clock')}变更记录${history.length?' · '+history.length:''}</button><button data-go="learning">${icon('book')}进入学习中心</button></div>${makeupNotes}
 <div class="calendar-wrap"><div class="school-calendar" role="table" aria-label="${esc(s.semester)}课表"><div class="cal-cell head" role="columnheader">节次</div>${headers}${rows}</div></div>
 <p class="small-note">课程来源：${esc(s.source)}。${s.weekAnchor?`日期按${esc(s.weekAnchor.source)}校准。`:'请选择教学周。'}</p>${deadlines?`<p class="small-note">活动提醒 · ${deadlines}</p>`:''}${db.lessons.length?`<section class="card" style="margin-top:20px"><h2>个人补充安排</h2>${db.lessons.map(l=>`<button data-act="lesson-detail" data-id="${esc(l.id)}">${esc(l.title)} · 周${schoolDays[Number(l.day)-1]} 第${esc(l.period)}节</button>`).join('')}</section>`:''}`;
};
const schoolGateway='https://sec.gdufe.edu.cn/webvpn/LjIwMy4yMTUuMTY1LjE2MQ==/LjIwNS4yMTguMTY5LjE2NS45NC4xNTMuMTk5LjE2NS4xOTkuMTUxLjk0LjE1OC4xNTEuMjE5Ljk5LjE0OS4yMTE=';
const academicSources=[['教师信息查询','/jsxsd/jsxx/jsxx_query','教师查询'],['人才培养方案','/jsxsd/jspyfa/pyfa_find','培养方案'],['我的培养方案','/jsxsd/pyfa/pyfazd_query','培养方案'],['学业进度查询','/jsxsd/pyfa/xyjdcx','培养方案'],['执行计划','/jsxsd/pyfa/pyfa_query','培养方案'],['填写教学计划','/jsxsd/pyfa/txxxjh_query.do','教学计划'],['学生选课中心','/jsxsd/xsxk/xklc_list','选课管理']];
function academicPage(){const p=db.schoolAcademic?.program;return title('教务与学业','课表、成绩、培养要求与学业进度，归入同一份个人资料。',"<div class='row'>"+button('导入教务资料','school-import')+button('数据与连接','connect-school')+"</div>")+studyTabs()+`<div class="stats">${[['本学期课程',schoolCourses().length||'—'],['培养方案',p?'已读取':'待同步'],['个人成绩','待同步'],['学业进度','待同步']].map(x=>`<div class="stat"><div class="stat-top">${x[0]}</div><strong style="font-size:25px">${x[1]}</strong></div>`).join('')}</div>${p?`<section class="card"><div class="row between"><div><span class="tag green">本人教务页面已读取</span><h2 style="margin-top:12px">${esc(p.title)}</h2></div><span class="source-text">${esc(schoolTime(db.schoolAcademic.capturedAt))}</span></div><div class="requirement-grid">${p.requirements.map(r=>`<div><b>${r.credits}</b><span>${esc(r.name)}</span></div>`).join('')}</div><ul class="program-notes">${p.notes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="small-note">${p.tables?esc(p.tables.courses.filter(r=>r.length>=12&&/^[0-9A-Z]{8}$/.test(r.at(-12))).length)+" 条课程明细 · 已导入八学期教学计划。":""}上方数字为培养要求，不代表你已经取得的学分。第二课堂实得素拓分需要后续连接二课账号。</p></section>`:`<section class="card">${empty('book','以个人培养方案安排学习','从本人教务读取培养要求后，与课程、成绩和学业进度一起查看。','school-import','读入已读取的数据')}</section>`}<div class="section-head"><h2>学校教务查询</h2><span>当前保留官方查询入口</span></div><div class="three-col">${academicSources.map((x,i)=>`<article class="card"><span class="tag">${x[2]}</span><h3 style="margin-top:12px">${x[0]}</h3><p class="muted">${x[0]==='我的培养方案'&&p?'已读取培养要求，可在上方查看。':'该项详情尚未同步到个人资料。'}</p><a class="external-button secondary" href="${schoolGateway+x[1]}?vpn-0" target="_blank" rel="noopener noreferrer">在学校系统查询</a></article>`).join('')}</div><p class="small-note">学校登录状态和访问权限仍以学校系统为准。个人成绩与学业进度尚未读入。</p>`}
const oldLearningPage=pages.learning;
pages.learning=()=>{
 if(subtab==='academic')return academicPage();if(subtab||!db.schoolTimetable)return oldLearningPage();
 return title('学习中心','按真实课表建立课程空间，关联复习、作业与资料。',button('添加课程','add-course'))+studyTabs()+`<div class="callout">${esc(db.schoolTimetable.semester)} · 从个人教务课表读入 ${schoolCourses().length} 门课程。<a href="#schedule">查看独立课表</a></div><div class="course-list">${schoolCourses().map((name,i)=>{const meetings=db.schoolTimetable.meetings.filter(m=>m.title===name);const reform=name==='改革开放史',kb=campusLibrary[name];return `<article class="card school-course"><div class="row between"><div class="tile-icon ${i%2?'blue':'green'}">${icon('book')}</div><span class="tag ${kb?'green':''}">${kb?kb[1]+' 题':'教务课程'}</span></div><h2>${esc(name)}</h2><p class="muted">${esc([...new Set(meetings.map(m=>m.teacher))].join('、'))}</p><p class="small-note">${meetings.map(m=>`周${schoolDays[m.day-1]} ${m.startSection}—${m.endSection}节`).join(' · ')}</p><div class="row">${kb?'<button class="primary" data-go="learning/bank-'+kb[0]+'">进入题库</button><button data-act="school-course" data-index="'+i+'">课程安排</button>':`<button class="primary" data-act="school-course" data-index="${i}">课程安排</button>`}<button data-act="school-course-task" data-index="${i}">添加待办</button></div></article>`}).join('')}${db.courses.filter(c=>!schoolCourses().includes(c.title)).map(c=>`<article class="card"><span class="tag">个人添加</span><h2 style="margin-top:14px">${esc(c.title)}</h2><p class="muted">${esc(c.note)}</p><button data-act="course-task" data-id="${esc(c.id)}">添加课程待办</button></article>`).join('')}</div>`;
};
function showSchoolCourse(index){const name=schoolCourses()[index];if(!name)return;const meetings=db.schoolTimetable.meetings.filter(m=>m.title===name);modal(name,`<span class="tag green">${esc(db.schoolTimetable.semester)} · 教务课表</span>${meetings.map(m=>`<div class="course-arrangement"><b>${esc(m.teacher)}</b><p>${esc(meetingText(m))}</p></div>`).join('')}<div class="row"><button class="primary" data-act="school-course-task" data-index="${index}">添加课程待办</button><button data-go="schedule">查看完整课表</button>${campusLibrary[name]?'<button data-go="learning/bank-'+campusLibrary[name][0]+'">进入题库</button>':''}</div>`)}
schoolConnection=function(){const s=db.schoolTimetable;modal('广财主账号与个人数据',`<div class="row"><div class="tile-icon">${icon('shield')}</div><div><b>数字一体化服务平台 / 教务</b><div class="muted">主账号绑定与持续同步：尚未接通</div></div></div><p style="margin-top:18px">以学校身份建立个人资料，关联课表、成绩、培养方案、学业进度与课程；第二课堂后续独立连接，读取素拓分。</p><div class="callout">${s?`已从本人登录页读取 ${esc(s.semester)} 课表，包含 ${schoolCourses().length} 门课程、${s.meetings.length} 条安排。当前数据保存在本机，尚未建立云端个人数据库。`:'当前还没有读入本人教务数据。'}</div><p>持续同步需要接通学校认证、有效会话与后台检查。此功能尚未运行，课表快照不表示账号已经绑定。</p><div class="row"><a class="external-button" href="https://sec.gdufe.edu.cn/" target="_blank" rel="noopener noreferrer">打开学校统一认证</a><button data-act="school-import">读入已读取的数据</button></div><p class="small-note">后续更新会保留新增、调整、移除记录。学校系统未录入的群通知，仍需补充导入。</p>`)};
const priorSchoolAction=window.portalAction;
window.portalAction=(action,b)=>{
 if(action==='school-import')return schoolImportDialog();
 if(action==='school-paste')return acceptSchoolRecord($('#school-json').value);
 if(action==='school-meeting'){const m=db.schoolTimetable.meetings.find(x=>x.id===b.dataset.id);if(m)return showSchoolCourse(schoolCourses().indexOf(m.title));return}
 if(action==='school-course')return showSchoolCourse(Number(b.dataset.index));
 if(action==='school-course-task'){const name=schoolCourses()[Number(b.dataset.index)];if(name)formModal('添加课程待办','task',field('要完成什么','title','text',name+' · ')+field('截止日期','due','date')+selectField('分类','category',['课程作业','考试复习','个人待办']));return}
 if(action==='school-changes'){const all=(db.schoolHistory||[]).filter(x=>x.changes?.length);return modal('课表变更记录',all.length?all.map(x=>`<section class="change-batch"><b>${esc(x.semester)} · ${esc(schoolTime(x.at))}</b>${x.changes.map(c=>`<div class="course-arrangement"><span class="tag">${esc(c.type)}</span> <b>${esc(c.title)}</b>${c.before?`<p class="muted">原安排：${esc(c.before)}</p>`:''}${c.after?`<p>新安排：${esc(c.after)}</p>`:''}</div>`).join('')}</section>`).join(''):'<p>当前尚无变更记录。更新同一学期的课表文件后，会对比新增、调整和移除，并写入通知收件箱。</p><p class="small-note">后台自动检查尚未运行。</p>')}
 return priorSchoolAction(action,b);
};
document.addEventListener('change',async e=>{if(e.target.id==='school-week'){db.schoolWeek=Number(e.target.value);save();render()}else if(e.target.id==='school-file'&&e.target.files[0]){if(e.target.files[0].size>1000000)return toast('文件过大，请选择 1MB 以内的数据文件');try{acceptSchoolRecord(await e.target.files[0].text())}catch{toast('文件无法读取')}}});
render();
