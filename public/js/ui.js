/* Tool tabs: one group of tools is shown at a time in the right half. */
(function(){
  var tabs=[].slice.call(document.querySelectorAll(".tab")),panes=[].slice.call(document.querySelectorAll(".pane"));
  function show(id,focus){
    tabs.forEach(function(t){var on=t.dataset.tab===id;t.setAttribute("aria-selected",String(on));t.tabIndex=on?0:-1;if(on&&focus)t.focus()});
    panes.forEach(function(p){p.hidden=p.dataset.pane!==id});
    try{localStorage.setItem("LikhDenge:tab",id)}catch(e){}
  }
  tabs.forEach(function(t,i){
    t.addEventListener("click",function(){show(t.dataset.tab)});
    t.addEventListener("keydown",function(e){
      var d=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0;if(!d)return;
      e.preventDefault();show(tabs[(i+d+tabs.length)%tabs.length].dataset.tab,true);
    });
  });
  var saved=null;try{saved=localStorage.getItem("LikhDenge:tab")}catch(e){}
  show(tabs.some(function(t){return t.dataset.tab===saved})?saved:"source");
})();
