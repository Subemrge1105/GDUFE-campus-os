'use strict';

function validSchoolScheduleAdjustments(value){
 if(!value||typeof value.source!=='string'||!value.source||value.source.length>200)return false;
 if(!Array.isArray(value.moves)||value.moves.length>30||!Array.isArray(value.deadlines)||value.deadlines.length>30)return false;
 const validWeek=week=>Number.isInteger(week)&&week>=1&&week<=30;
 return value.moves.every(move=>move&&validWeek(move.fromWeek)&&validWeek(move.toWeek)&&validWeek(move.latestTeachingWeek)&&
  move.fromWeek<=move.latestTeachingWeek&&move.toWeek>move.latestTeachingWeek&&
  Array.isArray(move.days)&&move.days.length>=1&&move.days.length<=7&&
  move.days.every(day=>Number.isInteger(day)&&day>=1&&day<=7))&&
  value.deadlines.every(item=>item&&typeof item.title==='string'&&item.title.length>0&&item.title.length<=100&&
   typeof item.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.date)&&Number.isFinite(Date.parse(item.date)));
}

function copySchoolScheduleAdjustments(value){
 if(!value)return undefined;
 return {
  source:value.source,
  moves:value.moves.map(({fromWeek,toWeek,days,latestTeachingWeek})=>({fromWeek,toWeek,days:[...days],latestTeachingWeek})),
  deadlines:value.deadlines.map(({title,date})=>({title,date})),
 };
}

function schoolMeetingsForWeek(timetable,week){
 if(!week)return timetable.meetings;
 const moves=timetable.scheduleAdjustments?.moves||[];
 return timetable.meetings.flatMap(meeting=>{
  const applicable=moves.filter(move=>move.days.includes(meeting.day)&&meeting.weeks.includes(move.fromWeek)&&
   meeting.weeks.every(regularWeek=>regularWeek<=move.latestTeachingWeek||regularWeek===move.toWeek));
  const makeup=applicable.find(move=>move.toWeek===week);
  if(makeup)return [{...meeting,makeupFromWeek:makeup.fromWeek}];
  if(applicable.some(move=>move.fromWeek===week))return [];
  return meeting.weeks.includes(week)?[meeting]:[];
 });
}

function schoolLastTeachingWeek(timetable){
 return Math.max(1,...timetable.meetings.map(meeting=>Math.max(...meeting.weeks)),
  ...(timetable.scheduleAdjustments?.moves||[]).map(move=>move.toWeek));
}
