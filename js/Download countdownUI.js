/** Countdown screen for Soper Dart Comp. Mount separately from Around the World. */
import {createCountdownGame, recordCountdownDart, recordCountdownQuick, undoCountdown, getCountdownTurn} from './countdownRules.js';
const KEY = 'soper_countdown_active_v1';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read = () => { try { const x=JSON.parse(localStorage.getItem(KEY)); return x?.type==='countdown' ? x : null; } catch { return null; } };
const store = g => { if(g) localStorage.setItem(KEY,JSON.stringify(g)); else localStorage.removeItem(KEY); };
export function mountCountdown(root, players, {onExit=()=>{}, onComplete=()=>{}}={}) {
  let game=read(), selected=[], start=301, checkout='double', bestOf=1, mode='darts', number=20, multiplier=1, quickValue='';
  const button=(label,attr,extra='')=>`<button type="button" class="btn btn-secondary" ${attr} ${extra}>${label}</button>`;
  function draw() {
    if (!game) {
      root.innerHTML=`<section class="card stack-md"><h2>Countdown Darts</h2><p>Choose 301 or 501, then select your players in throwing order.</p>
      <label>Starting score <select id="cd-start" class="input"><option value="301" ${start===301?'selected':''}>301</option><option value="501" ${start===501?'selected':''}>501</option></select></label>
      <label>Finish <select id="cd-checkout" class="input"><option value="double" ${checkout==='double'?'selected':''}>Double Out</option><option value="straight" ${checkout==='straight'?'selected':''}>Straight Out</option></select></label>
      <label>Match <select id="cd-legs" class="input">${[1,3,5,7].map(n=>`<option value="${n}" ${bestOf===n?'selected':''}>${n===1?'Single leg':`Best of ${n}`}</option>`).join('')}</select></label>
      <h3>Players (${selected.length}/10)</h3><div class="pool-grid">${players.map(p=>button(`${selected.includes(p.id)?'✓ ':''}${esc(p.name)}`,`data-cd-player="${esc(p.id)}"`)).join('')}</div>
      <p>Order: ${selected.map(id=>esc(players.find(p=>p.id===id)?.name)).join(' → ')||'Select at least one player'}</p>
      <div class="btn-row">${button('Back','data-cd-exit')}${button('Start Match','data-cd-start',selected.length?'':'disabled')}</div></section>`;
      return;
    }
    const done=game.status==='completed'; const turn=getCountdownTurn(game);
    const scoreboard=game.players.map(p=>`<div class="live-player-row ${turn?.player.id===p.id?'is-current':''}"><strong>${esc(p.name)}</strong><span style="margin-left:auto">${game.scores[p.id]} remaining · ${game.legsWon[p.id]} legs</span></div>`).join('');
    if(done){ const winner=game.players.find(p=>p.id===game.winnerId); root.innerHTML=`<section class="card stack-md"><h2>Match complete!</h2><h3>🏆 ${esc(winner?.name)}</h3><p>${game.startingScore}, ${game.checkout==='double'?'Double Out':'Straight Out'}, best of ${game.bestOf}</p>${scoreboard}<p id="cd-save-note">Match complete. Saving result…</p>${button('New Match','data-cd-new')}${button('Home','data-cd-exit')}</section>`;return; }
    root.innerHTML=`<section class="card stack-md"><h2>${game.startingScore} · Leg ${game.legNumber} · ${game.checkout==='double'?'Double Out':'Straight Out'}</h2>${scoreboard}
      <h3>${esc(turn.player.name)} to throw · ${turn.remaining} remaining</h3><p>Dart ${turn.dartNumber} of 3 · ${game.currentDarts.map(d=>d.points).join(' + ')||'No darts entered'}</p>
      <div class="segmented"><button type="button" class="segmented-btn ${mode==='darts'?'is-active':''}" data-cd-mode="darts">Individual Darts</button><button type="button" class="segmented-btn ${mode==='quick'?'is-active':''}" data-cd-mode="quick">Quick Score</button></div>
      ${mode==='darts'?`<label>Number <select id="cd-number" class="input"><option value="0" ${number===0?'selected':''}>Miss</option>${Array.from({length:20},(_,i)=>i+1).map(n=>`<option value="${n}" ${number===n?'selected':''}>${n}</option>`).join('')}<option value="25" ${number===25?'selected':''}>Bull (25)</option></select></label>
      <label>Ring <select id="cd-multiplier" class="input"><option value="1" ${multiplier===1?'selected':''}>Single</option><option value="2" ${multiplier===2?'selected':''}>Double</option>${number!==25?`<option value="3" ${multiplier===3?'selected':''}>Triple</option>`:''}</select></label>${button('Record Dart','data-cd-dart')}`:
      `<label>Turn total (0 to 180) <input class="input" id="cd-quick" type="number" min="0" max="180" step="1" value="${esc(quickValue)}"></label>${button('Record Turn','data-cd-quick')}`}
      <div class="btn-row">${button('Undo','data-cd-undo',game.history.length?'':'disabled')}${button('Save & Home','data-cd-exit')}${button('Discard Match','data-cd-discard')}</div>
      <p class="text-sm text-muted">Unfinished matches are saved on this device. Quick scores assume a completed three dart turn.</p></section>`;
  }
  function update(g){const wasDone=game?.status==='completed';game=g;store(game);draw();if(game.status==='completed'&&!wasDone){Promise.resolve(onComplete(game)).then(()=>{const note=root.querySelector('#cd-save-note');if(note)note.textContent='Result submitted for saving.'}).catch(err=>{const note=root.querySelector('#cd-save-note');if(note)note.textContent='Cloud save failed: '+err.message;});}}
  const click=event=>{
    const b=event.target.closest('button');if(!b||!root.contains(b))return;
    try{
      if(b.hasAttribute('data-cd-exit')){onExit();return;}
      if(b.hasAttribute('data-cd-player')){const id=b.dataset.cdPlayer;selected=selected.includes(id)?selected.filter(x=>x!==id):selected.length<10?[...selected,id]:selected;draw();return;}
      if(b.hasAttribute('data-cd-start')){game=createCountdownGame(selected.map(id=>players.find(p=>p.id===id)),{startingScore:start,checkout,bestOf});update(game);return;}
      if(b.hasAttribute('data-cd-mode')){if(game.currentDarts.length&&b.dataset.cdMode==='quick'){alert('Finish this turn or undo the darts before switching to Quick Score.');return;}mode=b.dataset.cdMode;draw();return;}
      if(b.hasAttribute('data-cd-dart')){update(recordCountdownDart(game,number,multiplier));return;}
      if(b.hasAttribute('data-cd-quick')){const total=Number(quickValue);if(quickValue===''||!Number.isInteger(total)||total<0||total>180)throw Error('Enter a whole number from 0 to 180');const remaining=game.scores[game.players[game.turnPlayerIndex].id]-total;let finalDartDouble=false;if(remaining===0&&game.checkout==='double')finalDartDouble=confirm('Did the final dart hit a DOUBLE (including inner bull)? Press OK for yes, Cancel for no.');update(recordCountdownQuick(game,total,{finalDartDouble}));quickValue='';return;}
      if(b.hasAttribute('data-cd-undo')){const prior=undoCountdown(game);if(prior)update(prior);return;}
      if(b.hasAttribute('data-cd-discard')){if(confirm('Discard this unfinished match?')){game=null;store(null);draw();}return;}
      if(b.hasAttribute('data-cd-new')){game=null;store(null);draw();return;}
    }catch(err){alert(err.message);}
  };
  const change=event=>{const e=event.target;if(!root.contains(e))return;switch(e.id){case 'cd-start':start=Number(e.value);break;case 'cd-checkout':checkout=e.value;break;case 'cd-legs':bestOf=Number(e.value);break;case 'cd-number':number=Number(e.value);if(number===25&&multiplier===3)multiplier=1;draw();break;case 'cd-multiplier':multiplier=Number(e.value);break;case 'cd-quick':quickValue=e.value;break;}};
  root.addEventListener('click',click);root.addEventListener('change',change);root.addEventListener('input',change);draw();
  return ()=>{root.removeEventListener('click',click);root.removeEventListener('change',change);root.removeEventListener('input',change);};
}
