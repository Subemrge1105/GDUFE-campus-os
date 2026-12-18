(()=>{
const original=pages.learning;
pages.learning=()=>{
 const assessmentRoute=subtab.match(/^bank-bay-(homework|chapter)$/);
 if(!assessmentRoute&&subtab!=='bank'&&!Object.values(campusLibrary).some(([id])=>subtab==='bank-'+id)){
  const markup=original();
  if(!db.schoolTimetable&&!subtab){
   const banner='<div class="callout"><b>'+Object.keys(campusLibrary).length+' 门课程，共 '+campusQCount+' 道练习题</b><div class="row" style="margin-top:10px">'+Object.entries(campusLibrary).map(([name,k])=>'<button data-go="learning/bank-'+k[0]+'">'+esc(name)+' · '+k[1]+' 题</button>').join('')+'</div></div>';
   return markup.replace('<div class="course-list">',banner+'<div class="course-list">');
  }
  return markup
 }
 const selected=subtab.split('-')[1]||'reform';
 const source=assessmentRoute?.[1]||(selected==='bay'?'chapter':'');
 const link='learning/knowledge.html#'+selected+(source?'/'+source:'');
 return title('学习中心','课程知识库与本地练习','<a class="external-button secondary" href="'+link+'" target="_blank" rel="noopener">全屏学习</a>')+studyTabs().replace('class="" data-go="learning/bank"','class="active" data-go="learning/bank"')+'<iframe style="display:block;width:100%;border:0;border-radius:16px;height:max(620px,calc(100dvh - 220px))" title="广财课程知识库" src="'+link+'"></iframe>'
};
if(section==='learning'||section==='home')render()
})();
