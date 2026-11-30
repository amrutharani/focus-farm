export const treeKinds = ['apple','orange','peach'];
export const harvestSeconds = 25 * 60;
export class FocusFarm {
  constructor(saved={}) {
    if(!saved||typeof saved!=='object')saved={};
    this.kind=treeKinds.includes(saved.kind)?saved.kind:null;
    this.seconds=Number.isSafeInteger(saved.seconds)&&saved.seconds>=0?saved.seconds:0;
    this.creditedId=typeof saved.creditedId==='string'?saved.creditedId:'';
    this.creditedSeconds=Number.isSafeInteger(saved.creditedSeconds)&&saved.creditedSeconds>=0?saved.creditedSeconds:0;
    this.harvested=Number.isSafeInteger(saved.harvested)&&saved.harvested>=0?Math.min(saved.harvested,Math.floor(this.seconds/harvestSeconds)):0;
    this.fruit=Number.isSafeInteger(saved.fruit)&&saved.fruit>=0?saved.fruit:0;
  }
  plant(kind,current=null){if(this.kind||!treeKinds.includes(kind))return false;this.kind=kind;this.creditedId=current?.id||'';this.creditedSeconds=Math.max(0,Math.floor(current?.focusedSeconds||0));return true;}
  credit(session){
    if(!this.kind||!session||typeof session.id!=='string'||!Number.isFinite(session.focusedSeconds))return;
    const seconds=Math.max(0,Math.min(7200,Math.floor(session.focusedSeconds)));
    const previous=session.id===this.creditedId?this.creditedSeconds:0;
    this.seconds+=Math.max(0,seconds-previous);this.creditedId=session.id;this.creditedSeconds=Math.max(previous,seconds);
  }
  get stage(){return !this.kind?-1:this.seconds<60?0:this.seconds<300?1:this.seconds<900?2:this.seconds<1500?3:4;}
  get ready(){return Math.max(0,Math.floor(this.seconds/harvestSeconds)-this.harvested);}
  get untilHarvest(){return harvestSeconds-this.seconds%harvestSeconds;}
  harvest(){const amount=this.ready;if(!amount)return 0;this.harvested+=amount;this.fruit+=amount;return amount;}
  snapshot(){return {kind:this.kind,seconds:this.seconds,creditedId:this.creditedId,creditedSeconds:this.creditedSeconds,harvested:this.harvested,fruit:this.fruit};}
}
