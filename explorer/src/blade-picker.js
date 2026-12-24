const plan=(first,size,columns,terminal=false)=>({
  first,columns,destinations:Array.from({length:size},(_,i)=>
    terminal&&i===size-1?'Terminal':'Level '+(first+i)),
});
const plans=new Map([[41,plan(1,42,7,true)],[16,plan(18,17,5)],[18,plan(18,19,5)]]);

function planFor(choices){
  const type=plans.get(choices?.length);
  if(type&&new Set(choices).size===choices.length&&choices.every(choice=>type.destinations.includes(choice)))return type;
}

export function bladePicker({walk,choose,release}){
  const opener=document.getElementById('chooseDeck');
  const dialog=document.createElement('dialog');
  dialog.id='bladePicker';
  dialog.setAttribute('aria-labelledby','bladePickerTitle');
  dialog.setAttribute('aria-describedby','bladePickerDeck');
  dialog.innerHTML=`
    <div class="blade-picker-head">
      <h2 id="bladePickerTitle">Choose a deck</h2>
      <button type="button" class="blade-picker-close" autofocus>Close</button>
    </div>
    <p id="bladePickerDeck"></p>
    <div class="blade-picker-decks" role="group" aria-label="Lift destinations"></div>
  `;
  const deck=dialog.querySelector('#bladePickerDeck'),grid=dialog.querySelector('.blade-picker-decks');
  document.body.append(dialog);
  opener.hidden=true;
  opener.setAttribute('aria-haspopup','dialog');
  opener.setAttribute('aria-controls',dialog.id);
  opener.setAttribute('aria-keyshortcuts','U');
  opener.title='Choose a deck (U)';
  let available=false,shown,buttons=[];

  function options(){
    if(!available||walk.moving)return;
    return walk.choices;
  }

  function render(type){
    if(shown===type)return;
    shown=type;
    buttons=type.destinations.map((destination,i)=>{
      const button=document.createElement('button');
      button.type='button';
      const number=String(type.first+i);
      button.dataset.level=number;
      button.textContent=number;
      if(destination==='Terminal'){
        const word=document.createElement('small');
        word.textContent=destination;
        button.append(word);
      }
      return button;
    });
    grid.dataset.columns=String(type.columns);
    grid.replaceChildren(...buttons);
  }

  function open(){
    if(dialog.open)return false;
    const choices=options(),type=planFor(choices);
    if(!type)return false;
    render(type);
    const current=type.destinations.find(destination=>!choices.includes(destination));
    deck.textContent='Current deck · '+(current==='Terminal'?'Terminal (42)':current);
    buttons.forEach((button,i)=>{
      const destination=type.destinations[i];
      button.disabled=destination===current;
      button.setAttribute('aria-label',button.disabled?destination+' (current deck)':destination);
    });
    grid.scrollTop=0;
    release();
    dialog.showModal();
    return true;
  }

  opener.addEventListener('click',open);
  dialog.querySelector('.blade-picker-close').addEventListener('click',()=>dialog.close());
  grid.addEventListener('click',event=>{
    const button=event.target.closest('[data-level]');
    if(!dialog.open||!button||button.disabled)return;
    const choices=options();
    if(planFor(choices)!==shown)return;
    const destination=shown.destinations[Number(button.dataset.level)-shown.first];
    const slot=choices.indexOf(destination);
    if(slot<0)return;
    dialog.close();
    choose(slot);
  });
  grid.addEventListener('keydown',event=>{
    const level=Number(event.target.dataset.level);
    if(!shown||!level)return;
    const {first,columns}=shown;
    const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[event.key];
    if(!step)return;
    event.preventDefault();
    const index=level-first,row=Math.floor(index/columns)*columns;
    const low=Math.abs(step)===1?row:0;
    const high=Math.abs(step)===1?Math.min(row+columns,buttons.length):buttons.length;
    for(let i=index+step;i>=low&&i<high;i+=step){
      if(!buttons[i].disabled){
        buttons[i].focus();
        break;
      }
    }
  });

  return {
    open,
    get active(){return dialog.open;},
    update(show){
      if(show===available)return;
      available=show;
      opener.hidden=!show;
    }
  };
}
