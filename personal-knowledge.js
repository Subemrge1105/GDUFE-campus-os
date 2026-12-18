(function personalKnowledge(){
 'use strict';
 const previous=pages.learning;
 const normalized=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
 const academic=()=>db.schoolAcademic?.program;
 const programTables=()=>academic()?.tables;
 const isCode=r=>r.length>=12&&/^[A-Z0-9]{8}$/.test(r.at(-12));
 const lookupBank=name=>Object.hasOwn(campusLibrary,name)?campusLibrary[name]:null;
 const filters={query:'',choice:'all',term:0,category:'全部',planQuery:''};
 const ownNotes=()=>Array.isArray(db.knowledgeNotes)?db.knowledgeNotes:[];
 const nav=(label,route,i='',style='')=>`<button class="${style}" data-go="${esc(route)}">${i?icon(i):''}${esc(label)}</button>`;
 const attr=(name,value)=>`data-${name}="${esc(value)}"`;
 function courseRows(){
  const rows=[];let category='',kind='',module='';
  const table=programTables()?.courses||[];
  const limits=(table.at(-1)||[]).join('').split('限选课要求').at(-1).split('为专业限选')[0];
  for(const row of table){
   if(!isCode(row))continue;
   const prefix=row.slice(0,-12);
   if(prefix.length>=3)category=prefix.at(-3);
   if(prefix.length>=2)kind=prefix.at(-2);
   if(prefix.length>=1)module=prefix.at(-1);
   const [code,name,credits,weeks,hours,theory,exp,intern,other,terms,minor,exam]=row.slice(-12);
   const group=category==='学科基础课'?category:category.replace(/课$/,'')+kind+'课';
   rows.push({code,name,credits,weeks,hours,theory,exp,intern,other,terms,minor,exam,group,module,
    limited:kind==='选修'&&limits.includes(name)&&table.at(-1).join('').includes('限选课要求')});
  }
  return rows;
 }
 function rules(){
  return (programTables()?.courses||[]).filter(r=>r.length===2&&r[1].length>20&&!/学时/.test(r[0]));
 }
 function related(name,rows){
  const direct=rows.find(c=>normalized(c.name)===normalized(name));
  if(direct)return direct;
  for(const [label,text] of rules()){
   const line=normalized(text);
   const pos=line.indexOf(normalized(name)+'(');
   if(pos<0)continue;
   const code=line.slice(pos+normalized(name).length+1).match(/^[a-z0-9]{8}/)?.[0]?.toUpperCase();
   if(label==='思政二类'&&text.includes('各2学分'))return {name,code,group:'通识必修课',module:label,credits:'2',rule:'“四史”四选一，本门课为 2 学分。'};
   return {name,code,group:'通识必修课',module:label,rule:'方案按模块列出学分，本门课程学分待核对。'};
  }
 }
 function entries(){
  const s=db.schoolTimetable,rows=courseRows(),week=s&&schoolCurrentWeek(s);
  const weekly=week?schoolMeetingsForWeek(s,week):[];
  const courses=schoolCourses();
  const names=[...new Set([...Object.keys(campusLibrary).filter(n=>courses.includes(n)),...courses,...db.courses.map(c=>c.title),...Object.keys(campusLibrary),...ownNotes().map(n=>n.course)])];
  return names.map(name=>{
   const meetings=(s?.meetings||[]).filter(m=>m.title===name);
   const staff=[...new Set(meetings.flatMap(m=>m.teacher.split(/[,，、]/)).map(t=>t.trim()).filter(Boolean))].join('、');
   const notes=ownNotes().filter(n=>n.course===name);
   const personalNote=db.courses.find(c=>c.title===name)?.note||'';
   const meta=related(name,rows),kb=lookupBank(name);
   const haystack=normalized([name,staff,personalNote,meta?.code,meta?.group,meta?.module,...meetings.map(m=>meetingText(m)),...notes.map(n=>[n.title,n.text,n.url].join(' '))].join(' '));
   return {name,staff,meetings,personalNote,notes,kb,meta,haystack,schoolIndex:courses.indexOf(name),weekly:weekly.filter(m=>m.title===name)};
  });
 }
 function academicStrip(){
  const p=academic();
  const main=p?.requirements.find(r=>r.name.startsWith('主修要求')),second=p?.requirements.find(r=>r.name.startsWith('第二课堂'));
  const count=courseRows().length;
  return `<section class="pk-overview">
  <div><small>${icon('book')}我的培养方案</small><h2>${esc(p?.title||'导入培养方案')}</h2>
  <p>${p?[main&&`主修 ${main.credits} 学分`,second&&`第二课堂另计 ${second.credits} 学分`,count?`八学期 · ${count} 条课程明细`:''].filter(Boolean).join('　 /　 '):'按学校方案查看学分与选课要求'}</p></div>
  <div class="row">${p?nav('查看方案',p.tables?'learning/plan':'learning/academic','right','pk-light'):button('导入资料','school-import','pk-light')}</div></section>`;
 }
 const tag=(s,t='')=>`<span class="tag ${t}">${esc(s)}</span>`;
 const credit=c=>c?.credits?`${c.credits} 学分`:'';
 function courseCards(all){
  const items=all.filter(c=>c.haystack.includes(normalized(filters.query))&&(filters.choice==='all'||(filters.choice==='weekly'&&c.weekly.length)||(filters.choice==='bank'&&c.kb)||(filters.choice==='notes'&&c.notes.length)));
  return `<div class="pk-count" role="status">${items.length===all.length?'全部课程':`找到 ${items.length} 门课程`}</div><div class="pk-grid">${items.map(c=>{
   const {name,staff,meta,notes,kb,weekly,meetings}=c;
   const schedule=weekly.length?weekly:meetings;
   const classes=schedule.map(m=>`周${schoolDays[m.day-1]} ${m.startSection}–${m.endSection} 节`).join('、');
   const type=meta?.group||(meetings.length?'课表课程':kb?'复习题库':'个人课程');
   return `<article class="pk-course${kb?' has-bank':''}">
   <div class="row between">${tag(type,meta?'green':'')}${kb?`<b class="pk-qty">${kb[1]} 题</b>`:`<span class="pk-sub">${notes.length?notes.length+' 篇笔记':weekly.length?'本周有课':'课程笔记'}</span>`}</div>
   <h3><button data-pk="course" ${attr('name',name)}>${esc(name)}</button></h3>
   <p>${esc([staff,credit(meta),meta?.exam].filter(Boolean).join('  ·  ')||'个人学习资料')}</p>
   <p class="pk-when">${icon('calendar')}${esc(classes?`${weekly.length?'本周':'学期'} · ${classes}`:'未列入本学期课表')}</p>
   <div class="pk-actions"><button data-pk="course" ${attr('name',name)}>课程资料${notes.length?' · '+notes.length:''}${icon('right')}</button>${kb?nav('去刷题','learning/bank-'+kb[0],'','primary'):`<button data-pk="note" ${attr('name',name)}>${icon('plus')}记笔记</button>`}</div></article>`}).join('')}</div>${items.length?'':'<div class="pk-nothing">没有匹配的课程或笔记。<button data-pk="reset">查看全部课程</button></div>'}`;
 }
 function library(){
  const s=db.schoolTimetable,all=entries();
  const stats=s?`${s.semester}　·　${schoolCourses().length} 门课　·　${s.meetings.length} 条上课安排`:'本机学习资料';
  const tabs=[['all','全部',all.length],['weekly','本周有课',all.filter(c=>c.weekly.length).length],['bank','有题库',all.filter(c=>c.kb).length],['notes','有笔记',all.filter(c=>c.notes.length).length]];
  return title('个人知识库',stats,nav('我的课表','schedule','calendar'))+studyTabs()+
   `<div class="pk">${academicStrip()}<div class="pk-label"><h2>课程与笔记</h2><small>${campusQCount} 道题 · ${Object.keys(campusLibrary).length} 门课</small></div>
    <div class="pk-bar"><label class="pk-search">${icon('search')}<input type="search" id="pk-find" placeholder="搜索课程、老师、教室或笔记" aria-label="搜索个人知识库" value="${esc(filters.query)}"></label>
    <div class="pk-choices">${tabs.map(([key,label,num])=>`<button data-pk="filter" data-value="${key}" aria-pressed="${filters.choice===key}">${label} <span>${num}</span></button>`).join('')}</div></div>
    <div id="pk-courses">${courseCards(all)}</div></div>`;
 }
 function openCourse(name){
  const c=entries().find(c=>c.name===name);
  if(!c)return;
  const m=c.meta;
  const tasks=db.todos.filter(t=>t.title.startsWith(name+' · '));
  modal(name,`<div class="pk pk-detail">
   <div class="row">${m?[m.group,m.module,credit(m),m.exam,m.code].filter(Boolean).map(t=>tag(t,'green')).join(''):tag('未匹配到单门课程学分')}${c.kb?nav(`进入题库 · ${c.kb[1]} 题`,'learning/bank-'+c.kb[0],'','primary'):''}</div>
   ${m?.rule?`<p class="small-note">${esc(m.rule)}</p>`:''}
   ${m?.hours?`<p class="small-note">方案建议第 ${esc(m.terms)} 学期修读，共 ${esc(m.hours)} 学时。</p>`:''}
   ${c.meetings.length?`<h3>上课安排</h3>${c.meetings.map(v=>`<p class="pk-slot"><strong>${esc([...new Set(v.teacher.split(/[,，、]/))].join('、'))}</strong><br>${esc(meetingText(v))}</p>`).join('')}`:''}
   <div class="row">${nav('我的课表','schedule','calendar')}${c.schoolIndex>=0?`<button data-act="school-course-task" data-index="${c.schoolIndex}">${icon('plus')}添加待办</button>`:''}</div>
   ${tasks.length?taskRows(tasks):''}
   ${c.kb?`<h3>课程复习资料</h3><div class="row">${['pdf','docx'].map(ext=>`<a href="downloads/${encodeURIComponent(name)}-${c.kb[0]==='bay'?'专题复习册':'学习通题集'}.${ext}" download>${icon('download')} ${ext==='pdf'?'PDF':'Word'} 题集</a>`).join('')}${c.kb[0]==='reform'?nav('时间线与人物','learning/materials'):''}${c.kb[0]==='bay'?`${nav('第1–14章复习','learning/bank-bay-chapter')}<a href="downloads/${encodeURIComponent(name+'-题号与教材定位.csv')}" download>${icon('download')} 教材定位</a>`:''}</div>`:''}
   <div class="pk-label"><h3>我的笔记与资料</h3><button data-pk="note" ${attr('name',name)}>${icon('plus')}记笔记</button></div>
   ${c.personalNote?`<p>${esc(c.personalNote)}</p>`:''}
   ${c.notes.map(n=>`<section class="pk-note"><div class="row between"><strong>${esc(n.title)}</strong><button data-pk="note" ${attr('name',name)} ${attr('id',n.id)}>编辑</button></div><div class="pk-copy">${esc(n.text)}</div>${n.url&&safeUrl(n.url)?`<a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">打开资料链接 ${icon('link')}</a>`:''}<p class="small-note">${esc(n.date)}</p></section>`).join('')||'<p class="small-note">可以把本门课的课堂笔记、复习重点和资料链接保存在这里。</p>'}
   </div>`);
 }
 function editNote(name,id){
  const n=ownNotes().find(n=>n.id===id&&n.course===name);
  modal((n?'编辑笔记':'记笔记')+' · '+name,`<form id="pk-editor" ${attr('course',name)} ${attr('id',n?.id||'')}>
   ${field('标题','title','text',n?.title||'')}
   <label class="field">笔记内容<textarea rows="6" name="text" maxlength="18000" placeholder="写下要点，或记录下次要弄懂的问题">${esc(n?.text||'')}</textarea></label>
   ${field('资料链接（可选）','url','url',n?.url||'')}
   <p id="pk-note-error" role="alert"></p><div class="form-actions"><button type="button" data-pk="course" ${attr('name',name)}>取消</button><button class="primary" type="submit">保存笔记</button></div></form>`);
 }
 document.addEventListener('submit',e=>{
  const f=e.target;if(f.id!=='pk-editor')return;e.preventDefault();
  const {course,id}=f.dataset,values=new FormData(f);
  const [t,text,url]=['title','text','url'].map(k=>String(values.get(k)||'').trim());
  if(!t||(!text&&!url)||(url&&!safeUrl(url))){$('#pk-note-error').textContent='请填写标题和笔记内容，或填写有效的 HTTP / HTTPS 资料链接。';return}
  const rec={id:id||uid(),course,title:t,text,url,date:today()};
  const notes=[rec,...ownNotes().filter(n=>n.id!==rec.id)];
  try{localStorage.setItem('gufe-campus-os-v1',JSON.stringify({...db,knowledgeNotes:notes}))}catch{$('#pk-note-error').textContent='保存空间不足，请先备份数据。';return}
  db.knowledgeNotes=notes;render();openCourse(course);toast('已保存至本机课程笔记');
 });
 
 function semesterDistribution(){
  const d=programTables();
  const values=d.terms.find(r=>r[0]==='合计').slice(1,9).map(Number);
  const names=['通识必修','通识选修','学科基础','专业必修','专业选修'];
  const lines=d.terms.filter(r=>r.length>=10&&r[0]!=='合计');
  const selected=filters.term;
  return `<div class="pk-label"><h2>建议修读学分</h2><button data-pk="term" data-value="0" aria-pressed="${!selected}">全部学期</button></div>
    <div class="pk-chart">${values.map((v,i)=>`<button class="pk-bar-term" aria-label="第 ${i+1} 学期，建议 ${v} 学分" aria-pressed="${selected===i+1}" data-pk="term" data-value="${i+1}"><strong>${v}</strong><span class="pk-chart-track"><i style="height:${v/Math.max(1,...values)*100}%"></i></span><span>第${i+1}学期</span></button>`).join('')}</div>
    <div class="pk-distribution"><b>${selected?`第 ${selected} 学期`:'主修合计'}</b>${lines.map((r,i)=>`<span>${esc(names[i]||r[0])} <strong>${esc(Number(r.slice(-9)[selected?selected-1:8]))}</strong></span>`).join('')}</div>
    <p class="small-note">点选学期可筛选下方课程。学分按培养方案的建议分布列示，选修课提供多种选择，不能把所有可选课程的学分相加。</p>`;
 }
 function courseTable(){
  const rows=courseRows(),names=schoolCourses().map(normalized);
  const keyword=normalized(filters.planQuery);
  const matchedRules=keyword&&filters.category==='全部'?rules().filter(r=>normalized(r.join('')).includes(keyword)):[];
  const supplement=matchedRules.map(([kind,body])=>`<details class="pk-source"><summary>另见 · ${esc(kind==='选修'?'通识选修':kind)}修读说明</summary><p>${esc(body)}</p></details>`).join('');
  const filtered=rows.filter(c=>(!filters.term||c.terms.split(',').includes(String(filters.term)))&&
   (filters.category==='全部'||c.group===filters.category||(filters.category==='限选课'&&c.limited))&&
   normalized([c.name,c.group,c.module,c.code,c.exam].join(' ')).includes(normalized(filters.planQuery)));
  return `<p class="pk-count" role="status">${filters.term?'第 '+filters.term+' 学期 · ':''}${filtered.length} / ${rows.length} 条课程明细</p>`+supplement+
  (filtered.length?`<div class="pk-table">${filtered.map(c=>`<details class="pk-line"><summary>
   <span><b>${esc(c.name)}</b> ${c.limited?tag('限选','gold'):''}${names.includes(normalized(c.name))?tag('本学期课表','green'):''}<small>${esc(c.group)} · ${esc(c.module)}</small></span>
   <span>第 ${esc(c.terms.replace(',','、'))} 学期</span><strong>${esc(c.credits)} 学分</strong><span>${esc(c.exam)}</span>${icon('right')}</summary>
   <div class="pk-line-body">课程代码 ${esc(c.code)}　·　授课 ${esc(c.weeks)} 周　·　${esc(c.hours)} 学时　·　${c.minor==='是'?'适用辅修':'不适用辅修'}<br>理论 ${esc(c.theory)}　实验 ${esc(c.exp)}　实习 ${esc(c.intern)}　其他 ${esc(c.other)}
   ${names.includes(normalized(c.name))?`<button data-pk="course" ${attr('name',schoolCourses()[names.indexOf(normalized(c.name))])}>查看我的课程</button>`:''}</div></details>`).join('')}</div>`:supplement?'':'<div class="pk-nothing">该筛选条件下没有课程。<button data-pk="plan-reset">清除筛选</button></div>');
 }
 function matchedCourses(){
  const list=entries().filter(c=>c.meetings.length);
  if(!list.length)return '';
  const matched=list.filter(c=>c.meta&&!c.meta.rule),modules=list.filter(c=>c.meta?.rule),other=list.filter(c=>!c.meta);
  return `<details class="pk-source pk-matches"><summary>本学期 ${list.length} 门课的对应情况</summary>
  ${[['按课程名称匹配',matched],['按模块说明匹配',modules],['未列出单门学分，待核对',other]].filter(([,cs])=>cs.length).map(([label,cs])=>`<p>${label} · ${cs.length} 门</p><div class="row">${cs.map(c=>`<button data-pk="course" ${attr('name',c.name)}>${esc(c.name)}</button>`).join('')}</div>`).join('')}</details>`;
 }
 function referenceMatrix(rows){
  let carry='';
  return `<div class="pk-matrix"><table>${rows.map((r,i)=>{
   const row=r.length<rows[0].length?[carry,...r]:r;
   carry=row[0];return `<tr>${row.map(v=>i?`<td>${esc(v)}</td>`:`<th>${esc(v)}</th>`).join('')}</tr>`;
  }).join('')}</table></div>`;
 }
 function plan(){
  const p=academic(),d=programTables();
  if(!d)return previousAcademic();
  const introduction=d.intro.split(/(?=[一二三四五六七八]、)/g).filter(t=>t.trim()).map(line=>`<p>${esc(line.trim())}</p>`).join('');
  const more=d.courses.at(-1).length===1?d.courses.at(-1)[0]:'';
  const summary=p.requirements.map(r=>`<div><strong>${esc(r.credits)}</strong><span>${esc(r.name.replace('（不含第二课堂）','').replace('（另计）',' · 另计'))}</span></div>`).join('');
  const restricted=courseRows().filter(c=>c.limited).map(c=>c.name);
  return title('我的培养方案',p.title,nav('我的课表','schedule','calendar'))+studyTabs()+`<div class="pk">
  <section class="card pk-program"><div class="row between"><h2>毕业学分要求</h2><button data-pk="export">${icon('download')}保存方案</button></div>
  <div class="pk-require">${summary}</div>
  <p class="small-note">以上为培养要求。个人成绩、已修学分和第二课堂实得分尚未同步。</p>
  ${restricted.length?`<div class="pk-rule"><b>专业限选</b>　${esc(restricted.join('、'))}。<br>${esc(p.notes.find(n=>n.includes('商法融合'))||'')} ${esc(p.notes.find(n=>n.includes('文学与艺术'))||'')}</div>`:''}
  <details class="pk-source"><summary>学制、学位与毕业条件</summary>${p.notes.slice(0,6).map(n=>`<p>${esc(n)}</p>`).join('')}</details>
  ${matchedCourses()}
  </section>
  <section class="card pk-program" id="pk-distribute">${semesterDistribution()}</section>
  <section class="card pk-program"><div class="pk-label"><h2>教学进度计划</h2><small>点开课程查看学时与代码</small></div>
  <div class="pk-bar"><label class="pk-search">${icon('search')}<input type="search" id="pk-plan-search" aria-label="查找培养方案课程" placeholder="查课程、模块或代码" value="${esc(filters.planQuery)}"></label>
  <select id="pk-category" aria-label="筛选课程性质">${['全部',...new Set(courseRows().map(r=>r.group)),'限选课'].map(x=>`<option value="${esc(x)}" ${x===filters.category?'selected':''}>${x==='全部'?'全部类别':esc(x)}</option>`).join('')}</select></div>
  <div id="pk-results">${courseTable()}</div></section>
  <section class="card pk-program"><h2>单列修读要求与原文</h2>
  ${rules().map(([name,body])=>`<details class="pk-source"><summary>${esc(name==='选修'?'通识选修':name)}</summary><p>${esc(body)}</p></details>`).join('')}
  <details class="pk-source"><summary>辅修、港澳台学生及选课说明</summary>${more.split(/(?=\d\.\s*[辅港专校])/).map(r=>`<p>${esc(r)}</p>`).join('')}</details>
  <details class="pk-source"><summary>培养目标、毕业要求与专业核心课程</summary>${introduction}</details>
  <details class="pk-source"><summary>培养目标与毕业要求关联矩阵</summary>${referenceMatrix(d.goals)}</details>
  <details class="pk-source"><summary>课程对毕业要求的支撑矩阵</summary>${referenceMatrix(d.support)}</details>
  <p class="small-note">${esc(db.schoolAcademic.source)} · ${esc(schoolTime(db.schoolAcademic.capturedAt))} 读取概要。以教务系统的最新安排为准。</p></section></div>`;
 }
 function previousAcademic(){return academicPage()}
 function planCta(){
  return `<section class="pk pk-cta"><div><strong>四年教学计划</strong><p>8 个学期 · ${courseRows().length} 条课程明细 · ${rules().length} 组单列要求</p></div>${nav('查看培养方案','learning/plan','right','primary')}</section>`;
 }
 function updateCourses(){
  if(!$('#pk-courses'))return;
  $('#pk-courses').innerHTML=courseCards(entries());
  document.querySelectorAll('[data-pk="filter"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===filters.choice)));
 }
 function updatePlan(){
  if(!$('#pk-results'))return;
  $('#pk-results').innerHTML=courseTable();
 }
 document.addEventListener('input',e=>{
  if(e.target.id==='pk-find'){filters.query=e.target.value;updateCourses()}
  if(e.target.id==='pk-plan-search'){filters.planQuery=e.target.value;updatePlan()}
 });
 document.addEventListener('change',e=>{
  if(e.target.id==='pk-category'){filters.category=e.target.value;updatePlan()}
 });
 document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-pk]');if(!btn)return;
  const {pk,name,id,value}=btn.dataset;
  switch(pk){
   case 'filter':filters.choice=value;updateCourses();break;
   case 'reset':filters.query='';filters.choice='all';$('#pk-find').value='';updateCourses();break;
   case 'course':openCourse(name);break;
   case 'note':editNote(name,id);break;
   case 'plan-reset':
    filters.category='全部';filters.planQuery='';$('#pk-category').value='全部';$('#pk-plan-search').value='';
    filters.term=0;$('#pk-distribute').innerHTML=semesterDistribution();updatePlan();break;
   case 'term':
    filters.term=Number(value);$('#pk-distribute').innerHTML=semesterDistribution();updatePlan();break;
   case 'export':{
    const file=new Blob([JSON.stringify(db.schoolAcademic,null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='广财-'+academic().title+'-教学计划.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);break;
   }
  }
 });
 pages.learning=()=>{
  if(subtab==='bank')return library();
  if(subtab==='plan')return plan();
  const base=previous();
  if(subtab==='academic'&&programTables()){
    const idx=base.indexOf('<div class="stats">');
    return idx>=0?base.slice(0,idx)+planCta()+base.slice(idx):base+planCta();
  }
  if(!subtab&&db.schoolTimetable)return base.replace('<div class="course-list">',`<div class="pk-home-entry">${nav('查看个人知识库','learning/bank','book')}${programTables()?nav('查看培养方案','learning/plan','file'):''}</div><div class="course-list">`);
  return base;
 };
 if(section==='learning'||section==='home')render();

})();
