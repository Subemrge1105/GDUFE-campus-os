'use strict';
// Only the printed curriculum tables and their accompanying guidance belong here.
function validDegreeTables(d) {
  const grid = (v,n,m) => Array.isArray(v) && v.length>0 && v.length<=n &&
    v.every(r=>Array.isArray(r)&&r.length<=m&&r.every(x=>typeof x==='string'&&x.length<=12000));
  return !!d && d.version===1 && typeof d.title==='string' && d.title.length<130 &&
    grid(d.terms,30,22) && grid(d.courses,500,24) && grid(d.goals,30,30) && grid(d.support,500,32) &&
    typeof d.intro==='string' && d.intro.length<26000 &&
    d.courses.some(r=>r.includes('课程名称')) && d.courses.some(r=>r.length>=12&&/^[0-9A-Z]{8}$/.test(r.at(-12))) &&
    d.terms.some(r=>r[0]==='合计' && r.length===10 && r.slice(1).every(x=>Number.isFinite(parseFloat(x))));
}
function copyDegreeTables(d) {
  if (!validDegreeTables(d)) throw Error('教学计划的表头或课程明细无法识别，请检查数据。');
  const out={version:1,title:d.title,intro:d.intro};
  for(const k of ['terms','courses','goals','support'])out[k]=d[k].map(r=>r.slice());
  return out;
}
function addDegreeTables(d) {
  const rec=db.schoolAcademic;
  if(!rec || rec.program.title!==d.title)throw Error('教学计划与当前培养方案不匹配，已保留现有资料。');
  const tables=copyDegreeTables(d);
  const total=tables.terms.find(r=>r[0]==='合计').slice(1).map(Number);
  if(Math.abs(total.slice(0,8).reduce((x,y)=>x+y,0)-total[8])>0.001)throw Error('学分分布与合计不一致。');
  const next={...rec,program:{...rec.program,tables}};
  try{localStorage.setItem('gufe-campus-os-v1',JSON.stringify({...db,schoolAcademic:next}))}catch{throw Error('本机空间不足，未保存教学计划。')}
  db.schoolAcademic=next;
  $('#modal').close();go('learning/academic');toast('八学期教学计划已保存到个人培养方案');
}
