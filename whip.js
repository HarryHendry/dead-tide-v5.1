const whipPractice=(typeof location!=='undefined'&&location.search==='?trial=whip')||typeof testScenario!=='undefined'&&testScenario.search==='?practice=whip'
const whipSound=effectSound('whip.wav?v=73',.48)
function whipHandle(){
  path(g,'M-6 -1L-5 -2H4L7 -3V3L4 2H-5L-6 1Z','#384154',ink,1)
  for(const x of [-4,-2,0])line(x,-1.5,x,1.5,'#97a3b7',.8)
  line(4,-2,4,2,'#ffce20',1.5)
  disc(2,0,1,'#fff797')
}
function drawWhipPickup(a){
  g.save()
  pickupBase(a)
  g.rotate(-.68);g.scale(.7,.7)
  // Dormant hilt. Only the active whip draws an energy trail.
  path(g,'M-13 -3H-10L-9 -2.5H5L8 -4H12V4H8L5 2.5H-9L-10 3H-13Z','#aab6c2',ink,1.35)
  line(-12,1.9,11,1.9,'#526071',1.25)
  path(g,'M-10 -2.6H0V2.6H-10Z','#222937',ink,.7)
  for(const x of [-9,-7,-5,-3,-1])line(x,-2,x,1.5,'#677987',.9)
  line(-12,-2,5,-2,'#f2f6ff',.9)
  line(-11,-2.5,-11,2.5,'#495569',1)
  line(6,-2.8,6,2.8,ink,1.4)
  line(8,-3,8,3,'#ba8340',1.6)
  line(9,-3,11,-3,'#f3f6ff',1)
  oval(g,12,0,1.25,3.6,'#19212c',ink,.9)
  disc(3,-.3,1.6,ink);disc(3,-.3,1,'#ba452d')
  g.restore()
}
class LazerWhip{
  constructor(){
    this.at=t
    this.base=p.running?p.runAngle:p.a||0
    this.aim()
    this.damage=p.gear.whip
    this.struck=new Set()
    this.reach=clamp(W*.35,206,340)
    this.last=0
    this.trail=[]
    whipSound.play()
  }
  // Hold the pickup target through the backswing, independent of movement.
  aim(){
    if(!this.target||!visibleZombie(this.target)||!enemies.includes(this.target)){
      this.target=null
      let nearest=Infinity
      for(const z of enemies){
        if(!visibleZombie(z))continue
        const distance=dist(p,z)
        if(distance<nearest){this.target=z;nearest=distance}
      }
    }
    if(this.target)this.base=Math.atan2(this.target.y-p.y,this.target.x-p.x)
    p.a=this.base
  }
  // A travelling bend turns successive fixed-length links over.
  // The hand leads the cast, then brakes as the last links straighten.
  pose(age){
    const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
    const back=ease(age/.225),cast=ease((age-.23)/.112)
    const brake=ease((age-.334)/.118),snap=ease((age-.412)/.098)
    const settle=ease((age-.51)/.18)
    const arm=this.base+2.84*back-3.18*cast+.37*brake+.54*settle
    // Check the handle as the loop runs out. The tip overtakes the hand.
    const grip=16+7*cast-9*brake
    let x=p.x+grip*Math.cos(arm),y=p.y+grip*Math.sin(arm)
    const points=[{x,y}]
    for(let i=0;i<48;i++){
      const s=(i+.5)/48
      // The turn arrives at progressively shorter intervals and tightens
      // from a broad fold at the grip to a small loop at the cracker.
      const arrival=.25+.22*s+.09*s*(1-s)
      const turn=ease((age-arrival)/(.10-.06*s))
      const trailing=1.16+1.96*ease((age-.094*s)/.18)+.32*Math.sin(5*s+age*9)
      const rebound=Math.sin(Math.PI*settle)*s*s*s
      const forward=(-.44+.53*s)*(1-snap)-1.3*rebound+settle*(.33+1.3*s)
      const angle=this.base+trailing*(1-turn)+forward*turn
      const step=this.reach*(.18+.82*back)/48
      x+=step*Math.cos(angle);y+=step*Math.sin(angle)
      points.push({x,y})
    }
    return {arm,points,grip}
  }
  hit(points){
    const dx=Math.cos(this.base),dy=Math.sin(this.base)
    for(const z of enemies){
      if(!visibleZombie(z)||this.struck.has(z))continue
      const x=z.x-p.x,y=z.y-p.y
      if(x*dx+y*dy<=0||Math.hypot(x,y)>this.reach+50)continue
      const width=z.boss?26:z.big?14:10
      for(let i=1;i<points.length;i++){
        if(bladeDistance(z,points[i-1],points[i])>width)continue
        this.struck.add(z)
        if(z.boss)z.hit(this.damage)
        else headshotKill(z,dx,dy,false)
        burst(z,'#fff254')
        break
      }
    }
  }
  update(){
    const age=t-this.at
    if(age<=.23)this.aim()
    p.a=this.base
    // Sample the actual cord between frames so a fast tip cannot skip a target.
    for(let a=Math.max(.25,this.last);a<Math.min(age,.515);){
      a=Math.min(a+.0015,age,.515)
      this.hit(this.pose(a).points)
    }
    this.last=age
    if(age>=.69){p.whip=null;return}
    this.trail.unshift(this.pose(age))
    this.trail.length=Math.min(3,this.trail.length)
  }
  draw(){
    if(!this.trail.length)return
    const age=t-this.at
    g.save()
    g.globalAlpha=clamp((.69-age)/.13,0,1)*clamp(age/.045,0,1)
    g.lineCap=g.lineJoin='round'
    for(let j=this.trail.length-1;j>=0;j--){
      const {points,arm,grip}=this.trail[j]
      g.beginPath()
      for(const [i,q] of points.entries())i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y)
      for(const [w,c] of j?[[3,'#ffe45333']]:[[14,'#ffac0028'],[7,'#ffce0055'],[4,'#ffdb00'],[1.6,'#ffffde']]){
        g.strokeStyle=c;g.lineWidth=w;g.stroke()
      }
      if(j)continue
      const tip=points[48],flash=clamp(1-Math.abs(age-.51)/.07,0,1)
      glow(g,tip.x,tip.y,10+flash*26,'#ffef66dd')
      if(flash)for(let i=0;i<8;i++)line(tip.x,tip.y,tip.x+Math.cos(i*PI/4)*flash*22,tip.y+Math.sin(i*PI/4)*flash*22,'#fffbb5',1.7)
      g.translate(p.x,p.y);g.rotate(arm)
      const hand=grip-7*.7
      line(3,3,hand,0,ink,5);line(3,3,hand,0,'#ffac64',3)
      g.translate(hand,0);g.scale(.7,.7);whipHandle()
    }
    g.restore()
  }
}
