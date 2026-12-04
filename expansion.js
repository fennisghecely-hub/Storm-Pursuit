
(() => {
"use strict";

// STORM PURSUIT REALISM EXPANSION

const limit = (v,a,b) =>
    Math.max(a,Math.min(b,v));

let clock = 0;
let weatherType = "Supercell";
let region = 0;
let cinematic = false;
let soundEnabled = false;

const regions = [
    {name:"Oklahoma",terrain:"plains"},
    {name:"Texas",terrain:"plains"},
    {name:"Kansas",terrain:"farmland"},
    {name:"Colorado",terrain:"mountains"},
    {name:"Louisiana",terrain:"coastal"},
    {name:"Florida",terrain:"coastal"},
    {name:"Mississippi",terrain:"forest"},
    {name:"Nebraska",terrain:"farmland"}
];

let career = {
    xp:0,
    credits:0,
    missions:0,
    measurements:0,
    maxWind:0,
    distance:0
};

try {
    const old = JSON.parse(
        localStorage.getItem("SPCareer")
    );
    if(old) career = {...career,...old};
} catch(e){}

function saveCareer(){
    try {
        localStorage.setItem(
            "SPCareer",
            JSON.stringify(career)
        );
    } catch(e){}
}

const ranks = [
    [0,"Weather Observer"],
    [500,"Storm Spotter"],
    [1500,"Researcher"],
    [3500,"Radar Specialist"],
    [7500,"Interceptor Operator"],
    [15000,"Lead Meteorologist"],
    [30000,"Extreme Weather Scientist"]
];

function rank(){
    return ranks.filter(
        r=>career.xp>=r[0]
    ).pop()[1];
}

const world = new Map();
const water = new Map();
const debris = [];
const scars = [];
const measurements = [];
const lightning = [];

let rainRate = 0;
let stormSurge = 0;
let powerFlash = 0;
let lastSample = 0;
let lastPosition = car.x;
let lastSave = 0;

function randomSeed(n){
    const x = Math.sin(n*127.1+311.7)*43758.5453;
    return x-Math.floor(x);
}

function getChunk(index){
    if(world.has(index)){
        return world.get(index);
    }

    const objects = [];

    for(let i=0;i<6;i++){
        const seed = index*19+i;
        const r = randomSeed(seed);

        objects.push({
            x:index*700+i*110+30,
            type:r>.8?"pole":
                r>.48?"house":"tree",
            width:45+randomSeed(seed+3)*50,
            height:35+randomSeed(seed+7)*65,
            health:100,
            roof:true,
            fallen:false,
            angle:0
        });
    }

    world.set(index,objects);

    return objects;
}

function addDebris(x,y,size,color){
    if(debris.length>=450) return;

    debris.push({
        x,y,size,color,
        vx:(Math.random()-.5)*160,
        vy:-40-Math.random()*100,
        rotation:Math.random()*6,
        spin:(Math.random()-.5)*8,
        life:8+Math.random()*8
    });
}

function localWeatherWind(x){
    if(weatherType==="Hurricane"){
        const d = Math.abs(x-storm.x);
        const eye = 130;

        return storm.wind *
            Math.exp(
                -Math.pow((d-eye)/420,2)
            );
    }

    return localWind(x);
}

// WORLD DESTRUCTION

function updateWorld(dt){
    const first = Math.floor(
        (storm.x-900)/700
    );

    const last = Math.floor(
        (storm.x+900)/700
    );

    for(let c=first;c<=last;c++){
        getChunk(c).forEach(o=>{
            const wind = localWeatherWind(o.x);

            if(o.health<=0) return;

            const resistance =
                o.type==="house"?105:
                o.type==="tree"?85:75;

            const damage = Math.max(
                0,wind-resistance
            )*.13*dt;

            o.health = Math.max(
                0,o.health-damage
            );

            if(o.type==="house"){
                if(o.health<70 && o.roof){
                    o.roof=false;

                    addDebris(
                        o.x,ground-o.height,
                        o.width*.65,"#56423a"
                    );
                }
            }

            if(o.health<35 && !o.fallen){
                o.fallen=true;

                if(o.type==="pole"){
                    powerFlash=1;
                }

                if(scars.length<1500){
                    scars.push({
                        x:o.x,
                        width:o.width,
                        strength:wind
                    });
                }

                for(let i=0;i<7;i++){
                    addDebris(
                        o.x,
                        ground-Math.random()*o.height,
                        3+Math.random()*13,
                        "#665c50"
                    );
                }
            }

            if(o.fallen){
                o.angle = Math.min(
                    Math.PI/2,o.angle+dt
                );
            }
        });
    }

    for(let i=debris.length-1;i>=0;i--){
        const d=debris[i];

        const wind=localWeatherWind(d.x);

        d.vx += (
            d.x<storm.x?1:-1
        )*wind*.18*dt;

        d.vy += 55*dt;

        if(wind>100){
            d.vy -= wind*.45*dt;
        }

        d.x += d.vx*dt;
        d.y += d.vy*dt;
        d.rotation += d.spin*dt;
        d.life -= dt;

        if(d.y>ground){
            d.y=ground;
            d.vy*=-.2;
            d.vx*=.7;
        }

        if(d.life<=0){
            debris.splice(i,1);
        }
    }

    powerFlash=Math.max(
        0,powerFlash-dt*3
    );
}

// WATER ACCUMULATION AND DRAINAGE

function updateWater(dt){
    rainRate = weatherType==="Hurricane"
        ?65:Math.max(0,storm.wind*.18);

    const center = Math.floor(storm.x/100);

    for(let i=center-10;i<=center+10;i++){
        const wind=localWeatherWind(i*100);

        const rain=rainRate*
            Math.min(1,wind/80);

        const depth=water.get(i)||0;

        water.set(i,limit(
            depth+rain/3600*dt,
            0,30
        ));
    }

    const transfers=[];

    water.forEach((depth,i)=>{
        let remaining=Math.max(
            0,depth-dt*.002
        );

        const neighbor=water.get(i+1)||0;

        if(remaining>neighbor+.02){
            const flow=(remaining-neighbor)*
                dt*.025;

            remaining-=flow;
            transfers.push([i+1,flow]);
        }

        if(remaining<.001){
            water.delete(i);
        } else {
            water.set(i,remaining);
        }
    });

    transfers.forEach(([i,amount])=>{
        water.set(i,(water.get(i)||0)+amount);
    });

    const coastal =
        regions[region].terrain==="coastal";

    const targetSurge =
        weatherType==="Hurricane"&&coastal
        ?storm.wind/50:0;

    stormSurge += (
        targetSurge-stormSurge
    )*dt*.025;
}

// HURRICANE MODE

function updateCyclone(dt){
    if(weatherType!=="Hurricane") return;

    const coastal =
        regions[region].terrain==="coastal";

    const targetWind=coastal?145:65;

    storm.wind += (
        targetWind-storm.wind
    )*dt*.035;

    storm.width=4200;

    storm.forward=18;

    if(Math.random()<dt*.3){
        lightning.push({
            x:storm.x+
                (Math.random()-.5)*800,
            life:.15
        });
    }
}

// CAREER AND RESEARCH

function researchSample(){
    const wind=localWeatherWind(car.x);

    measurements.push({
        time:Math.round(clock),
        region:regions[region].name,
        wind:Math.round(wind),
        pressure:Math.round(
            Math.max(850,1010-wind*wind*.0018)
        ),
        rain:Math.round(rainRate)
    });

    if(measurements.length>2000){
        measurements.shift();
    }

    career.measurements++;
    career.maxWind=Math.max(
        career.maxWind,Math.round(wind)
    );

    if(wind>40){
        career.xp+=5;
    }
}

const oldProbeE=dropProbe;

dropProbe=function(){
    const before=probes.length;

    oldProbeE();

    if(probes.length>before){
        const wind=localWeatherWind(car.x);

        career.xp+=Math.round(wind*2);
        career.credits+=Math.round(wind*4);

        researchSample();
        saveCareer();
    }
};

let mission={
    title:"Record winds above 100 mph",
    goal:100,
    reward:500,
    complete:false
};

function checkMission(){
    if(!mission.complete &&
       career.maxWind>=mission.goal){
        mission.complete=true;
        career.xp+=mission.reward;
        career.credits+=mission.reward*2;
        career.missions++;

        saveCareer();
    }
}

// ENGINE UPDATE

const oldUpdateE=update;

update=function(dt){
    oldUpdateE(dt);

    if(!playing) return;

    dt=Math.min(dt,.05);

    clock+=dt;

    career.distance+=Math.abs(
        car.x-lastPosition
    );

    lastPosition=car.x;

    updateCyclone(dt);
    updateWorld(dt);
    updateWater(dt);

    if(clock-lastSample>5){
        lastSample=clock;
        researchSample();
        checkMission();
        refreshHUD();
    }

    if(clock-lastSave>20){
        lastSave=clock;
        saveCareer();
    }

    lightning.forEach(l=>l.life-=dt);

    for(let i=lightning.length-1;i>=0;i--){
        if(lightning[i].life<=0){
            lightning.splice(i,1);
        }
    }

    updateAudio();
};

// TERRAIN AND ENVIRONMENT

const oldTerrainE=drawTerrain;

drawTerrain=function(){
    oldTerrainE();

    const terrain=regions[region].terrain;

    if(terrain==="mountains"){
        ctx.save();

        for(let i=-2;i<8;i++){
            const x=i*240-
                (camera*.15%240);

            ctx.fillStyle="#424c55";

            ctx.beginPath();
            ctx.moveTo(x,ground);
            ctx.lineTo(x+120,ground-220);
            ctx.lineTo(x+260,ground);
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();
    }

    // Persistent ground scouring.
    scars.forEach(s=>{
        const x=s.x-camera;

        if(x<-200||x>W+200) return;

        ctx.fillStyle="rgba(65,45,30,.6)";

        ctx.fillRect(
            x-s.width/2,
            ground-2,
            s.width,7
        );
    });

    // Floodwater.
    water.forEach((depth,i)=>{
        const x=i*100-camera;

        if(x<-100||x>W+100) return;

        const h=Math.min(28,depth*4);

        ctx.fillStyle="rgba(68,113,132,.65)";

        ctx.fillRect(
            x,ground-h,
            101,h+5
        );

        ctx.strokeStyle=
            "rgba(180,210,220,.3)";

        ctx.beginPath();

        ctx.moveTo(
            x,ground-h+
            Math.sin(clock*3+i)
        );

        ctx.lineTo(x+100,ground-h);
        ctx.stroke();
    });

    if(stormSurge>.1){
        ctx.fillStyle="rgba(57,106,130,.5)";

        ctx.fillRect(
            0,ground-stormSurge*12,
            W,stormSurge*12+10
        );
    }
};

// BUILDINGS AND TREES

const oldTreesE=drawTrees;

drawTrees=function(){
    oldTreesE();

    const first=Math.floor(camera/700)-1;
    const last=Math.floor((camera+W)/700)+1;

    for(let c=first;c<=last;c++){
        getChunk(c).forEach(o=>{
            const x=o.x-camera;

            ctx.save();

            ctx.translate(x,ground);

            if(o.type==="tree"){
                const sway=Math.sin(
                    clock*5+o.x
                )*localWeatherWind(o.x)*.0015;

                ctx.rotate(o.angle+sway);

                ctx.fillStyle="#554638";

                ctx.fillRect(
                    -4,-o.height,8,o.height
                );

                ctx.fillStyle=o.health>40
                    ?"#3e5939":"#514e3d";

                ctx.beginPath();

                ctx.ellipse(
                    0,-o.height,
                    23,31,0,0,Math.PI*2
                );

                ctx.fill();
            }

            if(o.type==="house"){
                const h=o.height*.65*
                    Math.max(.12,o.health/100);

                ctx.fillStyle="#a39886";

                ctx.fillRect(
                    -o.width/2,-h,
                    o.width,h
                );

                if(o.roof){
                    ctx.fillStyle="#57443d";

                    ctx.beginPath();
                    ctx.moveTo(-o.width*.6,-h);
                    ctx.lineTo(0,-h-25);
                    ctx.lineTo(o.width*.6,-h);
                    ctx.closePath();
                    ctx.fill();
                }

                if(o.health>30){
                    ctx.fillStyle="#334550";

                    ctx.fillRect(
                        -o.width*.3,-h*.7,
                        13,15
                    );

                    ctx.fillRect(
                        o.width*.15,-h*.7,
                        13,15
                    );
                }
            }

            if(o.type==="pole"){
                ctx.rotate(o.angle);

                ctx.fillStyle="#62564a";

                ctx.fillRect(-3,-95,6,95);
                ctx.fillRect(-20,-85,40,5);
            }

            ctx.restore();
        });
    }
};

// CYCLONE VISUALS

const oldTornadoE=drawTornado;

drawTornado=function(){
    if(weatherType!=="Hurricane"){
        oldTornadoE();
        return;
    }

    const x=storm.x-camera;

    ctx.save();

    // Broad rotating cloud bands.
    for(let i=0;i<35;i++){
        const angle=clock*.3+i*.45;

        const radius=160+i*24;

        const px=x+Math.cos(angle)*radius;

        ctx.fillStyle=
            "rgba(42,48,54,.16)";

        ctx.beginPath();

        ctx.ellipse(
            px,
            ground*.25+
                Math.sin(angle)*65,
            210,50,0,0,Math.PI*2
        );

        ctx.fill();
    }

    // Eye and eyewall rain curtains.
    for(let i=0;i<100;i++){
        const side=i%2?1:-1;

        const px=x+side*(
            130+(i*29+clock*80)%550
        );

        ctx.strokeStyle=
            "rgba(155,175,185,.18)";

        ctx.beginPath();

        ctx.moveTo(px,ground*.2);

        ctx.lineTo(
            px+side*85,ground
        );

        ctx.stroke();
    }

    ctx.restore();
};

// FLYING DEBRIS AND LIGHTNING

const oldRainE=drawRain;

drawRain=function(){
    oldRainE();

    debris.forEach(d=>{
        const x=d.x-camera;

        if(x<-100||x>W+100) return;

        ctx.save();

        ctx.translate(x,d.y);
        ctx.rotate(d.rotation);

        ctx.fillStyle=d.color;

        ctx.fillRect(
            -d.size/2,-d.size/3,
            d.size,d.size*.65
        );

        ctx.restore();
    });

    lightning.forEach(l=>{
        const x=l.x-camera;

        ctx.strokeStyle="#e6eeff";
        ctx.lineWidth=2;

        ctx.beginPath();
        ctx.moveTo(x,0);

        for(let i=1;i<=8;i++){
            ctx.lineTo(
                x+Math.sin(i*12.4)*35,
                ground*i/8
            );
        }

        ctx.stroke();
    });

    if(powerFlash>0){
        ctx.fillStyle=
            `rgba(90,180,255,${powerFlash*.3})`;

        ctx.fillRect(0,0,W,H);
    }
};

// PROCEDURAL WEATHER AUDIO

let audioContext=null;
let windGain=null;
let windFilter=null;

function startAudio(){
    if(audioContext){
        audioContext.resume();
        return;
    }

    const AudioClass=
        window.AudioContext||
        window.webkitAudioContext;

    if(!AudioClass) return;

    audioContext=new AudioClass();

    const length=audioContext.sampleRate*3;

    const buffer=audioContext.createBuffer(
        1,length,audioContext.sampleRate
    );

    const data=buffer.getChannelData(0);

    for(let i=0;i<length;i++){
        data[i]=Math.random()*2-1;
    }

    const source=audioContext.createBufferSource();

    source.buffer=buffer;
    source.loop=true;

    windFilter=audioContext.createBiquadFilter();

    windFilter.type="lowpass";
    windFilter.frequency.value=300;

    windGain=audioContext.createGain();
    windGain.gain.value=0;

    source.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(audioContext.destination);

    source.start();
}

function updateAudio(){
    if(!audioContext||!windGain) return;

    const wind=localWeatherWind(car.x);

    windGain.gain.setTargetAtTime(
        soundEnabled&&playing
            ?Math.min(.16,wind/1500)
            :0,
        audioContext.currentTime,.15
    );

    windFilter.frequency.setTargetAtTime(
        180+wind*5,
        audioContext.currentTime,.2
    );
}

// EXPANSION MENU

const panel=document.createElement("div");

panel.style.cssText=`
 position:fixed;
 inset:0;
 background:#101b25;
 color:white;
 padding:20px;
 overflow:auto;
 z-index:1000;
 display:none;
 font-family:Arial,sans-serif;
 touch-action:pan-y;
`;

document.body.appendChild(panel);

const hudE=document.createElement("div");

hudE.style.cssText=`
 position:fixed;
 bottom:8px;
 left:8px;
 background:#101820dd;
 color:white;
 padding:8px;
 border:1px solid #657785;
 font:11px monospace;
 z-index:40;
 display:none;
 pointer-events:none;
`;

document.body.appendChild(hudE);

function textE(tag,text,parent){
    const e=document.createElement(tag);
    e.textContent=text;
    parent.appendChild(e);
    return e;
}

function buttonE(text,fn,parent){
    const b=textE("button",text,parent);

    b.style.cssText=`
     background:#263c4c;
     color:white;
     border:1px solid #627787;
     padding:11px;
     margin:4px;
     border-radius:5px;
    `;

    b.onclick=fn;
    return b;
}

function renderExpansion(){
    panel.innerHTML="";

    textE("h1","STORM PURSUIT EXPANSION",panel);

    buttonE("BACK",()=>{
        panel.style.display="none";
    },panel);

    textE("h2","Research Career",panel);

    textE("p","Rank: "+rank(),panel);
    textE("p","XP: "+career.xp,panel);

    textE("p",
        "Career credits: $"+career.credits,
        panel
    );

    textE("p",
        "Highest wind: "+career.maxWind+" mph",
        panel
    );

    textE("p",
        "Measurements: "+career.measurements,
        panel
    );

    textE("h2","Research Mission",panel);

    textE("p",
        mission.title+
        (mission.complete?" — COMPLETE":""),
        panel
    );

    if(mission.complete){
        buttonE("NEXT MISSION",()=>{
            mission={
                title:"Record winds above "+
                    (mission.goal+25)+" mph",
                goal:mission.goal+25,
                reward:mission.reward+250,
                complete:false
            };

            renderExpansion();
        },panel);
    }

    textE("h2","Choose Region",panel);

    regions.forEach((r,i)=>{
        buttonE(
            r.name+(i===region?" ✓":""),
            ()=>{
                region=i;
                renderExpansion();
            },panel
        );
    });

    textE("h2","Weather Scenarios",panel);

    buttonE("SUPERCELL",()=>{
        weatherType="Supercell";
        storm.wind=165;
        storm.width=1200;
        storm.forward=32;
        renderExpansion();
    },panel);

    buttonE("EXTREME WEDGE",()=>{
        weatherType="Supercell";
        storm.wind=280;
        storm.width=2400;
        storm.forward=25;
        renderExpansion();
    },panel);

    buttonE("SLOW MOVING TORNADO",()=>{
        weatherType="Supercell";
        storm.wind=230;
        storm.width=1600;
        storm.forward=5;
        renderExpansion();
    },panel);

    buttonE("TRAVELING HURRICANE",()=>{
        weatherType="Hurricane";
        storm.wind=145;
        storm.width=4200;
        storm.forward=18;
        renderExpansion();
    },panel);

    textE("p","Selected: "+weatherType,panel);

    textE("h2","Storm Direction",panel);

    buttonE("EAST →",()=>{
        storm.direction=1;
    },panel);

    buttonE("← WEST",()=>{
        storm.direction=-1;
    },panel);

    textE("h2","Audio and Camera",panel);

    buttonE(
        "WEATHER AUDIO: "+
        (soundEnabled?"ON":"OFF"),
        ()=>{
            soundEnabled=!soundEnabled;

            if(soundEnabled) startAudio();

            renderExpansion();
        },panel
    );

    buttonE("CINEMATIC MODE [F1]",()=>{
        toggleCinematic();
    },panel);

    textE("h2","Research Reports",panel);

    buttonE("EXPORT CSV",()=>{
        const rows=[
            "Time,Region,Wind mph,Pressure hPa,Rain mm per hour",
            ...measurements.map(m=>[
                m.time,m.region,m.wind,
                m.pressure,m.rain
            ].join(","))
        ];

        const blob=new Blob(
            [rows.join("\n")],
            {type:"text/csv"}
        );

        const url=URL.createObjectURL(blob);

        const a=document.createElement("a");

        a.href=url;
        a.download="storm-research.csv";
        a.click();

        setTimeout(
            ()=>URL.revokeObjectURL(url),1000
        );
    },panel);

    textE("h2","World Management",panel);

    buttonE("REBUILD WORLD",()=>{
        world.clear();
        scars.length=0;
        debris.length=0;
    },panel);

    buttonE("DRAIN FLOODWATER",()=>{
        water.clear();
        stormSurge=0;
    },panel);
}

const menuE=buttonE(
    "WORLD & RESEARCH CENTER",
    ()=>{
        panel.style.display="block";
        renderExpansion();
    },
    document.getElementById("menu")
);

menuE.className="menuButton";

function refreshHUD(){
    hudE.textContent=
        regions[region].name+
        " | "+weatherType+
        " | "+rank()+
        " | XP "+career.xp+
        " | Rain "+Math.round(rainRate)+
        " mm/h";
}

function toggleCinematic(){
    cinematic=!cinematic;
}

document.addEventListener("keydown",e=>{
    if(!playing) return;

    if(e.key==="F1"){
        e.preventDefault();
        toggleCinematic();
    }
});

const hiddenElements=new Map();

setInterval(()=>{
    hudE.style.display=
        playing&&!cinematic?"block":"none";

    [
        "hud",
        "advancedRadar",
        "realismControls",
        "realismInstruments"
    ].forEach(id=>{
        const e=document.getElementById(id);

        if(!e) return;

        if(cinematic&&playing){
            if(!hiddenElements.has(id)){
                hiddenElements.set(
                    id,e.style.visibility
                );
            }

            e.style.visibility="hidden";
        } else if(hiddenElements.has(id)){
            e.style.visibility=
                hiddenElements.get(id);

            hiddenElements.delete(id);
        }
    });

    if(!playing&&windGain){
        windGain.gain.setTargetAtTime(
            0,audioContext.currentTime,.1
        );
    }
},200);

console.log(
    "Storm Pursuit Realism Expansion loaded"
);

})();
<script src="interceptor-pack.js"></script>
<script src="realism.js"></script>
<script src="radar.js"></script>
<script src="expansion.js"></script>
</body>
</html>
