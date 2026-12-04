
(() => {
"use strict";

// STORM PURSUIT REALISM ENGINE
// Phase 1.0

const clampR = (v,a,b) => Math.max(a,Math.min(b,v));
const mix = (a,b,t) => a+(b-a)*t;

const models = [
    {name:"Dominator 2",mass:3600,airbags:true,spikes:true},
    {name:"Dominator 3",mass:4500,airbags:true,spikes:true},
    {name:"SCTI 1",mass:3200,airbags:true,spikes:false},
    {name:"SCTI 2",mass:4100,airbags:true,spikes:false},
    {name:"SCTI V",mass:5800,airbags:true,spikes:true},
    {name:"TIV 2",mass:6500,airbags:false,spikes:true}
];

let settings = {
    credits:50000,
    research:0,
    builds:{},
    probes:5,
    quality:"auto",
    shake:true
};

try {
    const old = JSON.parse(
        localStorage.getItem("SPRealism")
    );
    if(old) settings = {...settings,...old};
} catch(e){}

function save(){
    try {
        localStorage.setItem(
            "SPRealism",
            JSON.stringify(settings)
        );
    } catch(e){}
}

function modelID(){
    try {
        return clampR(
            JSON.parse(
                localStorage.getItem("stormGarage")
            ).selected || 0,0,5
        );
    } catch(e){
        return 2;
    }
}

function build(){
    const id = modelID();
    const model = models[id];

    if(!settings.builds[id]){
        settings.builds[id] = {
            name:model.name,
            ballast:0,
            color:"#a32929",
            airbags:model.airbags,
            spikes:model.spikes,
            skirt:true,
            armor:0,
            skirtType:"Standard",
            spikeType:"Standard",
            parts:[]
        };
    }

    return settings.builds[id];
}

const physics = {
    pressure:1008,
    wind:0,
    gust:0,
    turbulence:0,
    roll:0,
    slide:0,
    damage:0,
    age:0,
    phase:"Developing",
    air:0,
    skirt:0,
    spike:0,
    rain:0,
    visibility:100,
    cape:3200,
    srh:250,
    shear:45
};

const target = {
    air:false,
    skirt:false,
    spike:false
};

let manual = false;
let elapsed = 0;
let frameAverage = 60;
let lastUI = 0;
let stormAge = 0;
let stormIdentity = null;

const vortices = Array.from(
    {length:5},(_,i)=>({
        angle:i*Math.PI*2/5,
        radius:.45+Math.random()*.35,
        speed:1.4+Math.random()*2,
        strength:.4+Math.random()*.6
    })
);

const particles = Array.from(
    {length:650},()=>({
        angle:Math.random()*Math.PI*2,
        height:Math.random(),
        radius:Math.random(),
        speed:.5+Math.random()*2,
        size:1+Math.random()*4
    })
);

// ENVIRONMENT AND WIND

function windField(x){
    const distance = Math.abs(x-storm.x);
    const radius = Math.max(40,storm.width*.09);

    const core = storm.wind *
        Math.exp(-Math.pow(distance/(radius*1.6),1.6));

    const inflow = 18 *
        Math.exp(-distance/900);

    const gust = Math.sin(elapsed*7+x*.015) *
        core*.13;

    return Math.max(0,core+inflow+gust);
}

function stormEvolution(dt){
    stormAge += dt;

    const cycle = stormAge % 240;

    if(cycle<35){
        physics.phase = "Developing";
    } else if(cycle<160){
        physics.phase = "Mature";
    } else if(cycle<205){
        physics.phase = "Occluding";
    } else {
        physics.phase = "Rope-out";
    }

    if(!sandbox){
        const life = clampR(
            Math.sin(cycle/240*Math.PI),
            .15,1
        );

        const potential =
            75 + physics.cape*.035 +
            physics.srh*.12;

        storm.wind = mix(
            storm.wind,
            potential*life,
            dt*.025
        );

        storm.width = mix(
            storm.width,
            150+2200*life*life,
            dt*.035
        );
    }

    vortices.forEach(v=>{
        v.angle += dt*v.speed;
    });
}

// INTERCEPTOR PHYSICS

const originalUpdateR = update;

update = function(dt){
    dt = Math.min(dt,.05);

    elapsed += dt;

    const b = build();
    const model = models[modelID()];

    const previousArmor = car.armor;

    originalUpdateR(dt);

    if(!playing) return;

    stormEvolution(dt);

    if(!manual){
        target.air = car.deployed && b.airbags;
        target.skirt = car.deployed && b.skirt;
        target.spike = car.deployed && b.spikes;
    }

    if(Math.abs(car.speed)>1){
        target.air = false;
        target.skirt = false;
        target.spike = false;
    }

    physics.air = mix(
        physics.air,target.air?1:0,dt*1.7
    );

    physics.skirt = mix(
        physics.skirt,target.skirt?1:0,dt*2.2
    );

    physics.spike = mix(
        physics.spike,target.spike?1:0,dt*1.3
    );

    car.deployment = physics.air;

    physics.wind = windField(car.x);

    physics.gust = physics.wind *
        (1+.14*Math.sin(elapsed*11));

    physics.pressure = Math.max(
        850,1008-physics.wind*physics.wind*.0018
    );

    const windMS = physics.gust*.44704;

    const mass = model.mass+b.ballast;

    const area = 7-physics.air*1.7;

    const drag = .5*1.225*windMS*windMS*area;

    const anchor =
        physics.spike*18000+
        physics.skirt*3500;

    const traction = mass*9.81*.45+anchor;

    const force = Math.max(0,drag-traction);

    const direction =
        car.x<storm.x?-1:1;

    physics.slide = mix(
        physics.slide,
        direction*force/mass,
        dt*2
    );

    car.x += physics.slide*dt*5;

    const rollForce =
        drag*1.3/(mass*9.81*1.05+anchor);

    physics.roll = mix(
        physics.roll,
        clampR(
            (rollForce-.6)*.8,
            0,1.55
        )*direction,
        dt*1.5
    );

    const protection = clampR(
        physics.air*.12+
        physics.skirt*.18+
        physics.spike*.30+
        b.armor*.05,
        0,.85
    );

    const damage = Math.max(
        0,physics.wind-100
    )*.008*(1-protection)*dt;

    car.armor = clampR(
        Math.min(previousArmor,car.armor)-damage,
        0,100
    );

    physics.damage = 100-car.armor;

    physics.rain = clampR(
        physics.wind/150,0,1
    );

    physics.visibility = clampR(
        100-physics.wind*.38,3,100
    );

    physics.turbulence =
        physics.wind*.025;

    if(settings.shake){
        camera +=
            Math.sin(elapsed*39)*
            physics.turbulence;
    }

    frameAverage = mix(
        frameAverage,1/Math.max(dt,.001),.02
    );

    if(elapsed-lastUI>.2){
        lastUI = elapsed;
        updateInstruments();
    }
};

// CINEMATIC TORNADO RENDERING

drawTornado = function(){
    const x = storm.x-camera;
    const radius = clampR(
        storm.width*.09,45,270
    );

    if(x<-radius*4 || x>W+radius*4) return;

    const top = ground*.15;
    const height = ground-top;

    const bend =
        Math.sin(elapsed*.35)*radius*.25;

    ctx.save();

    // Rotating wall cloud.
    for(let i=0;i<9;i++){
        const offset = (i-4)*radius*.45;

        ctx.fillStyle =
            "rgba(45,49,51,0.24)";

        ctx.beginPath();

        ctx.ellipse(
            x+offset,
            top+Math.sin(i+elapsed*.2)*14,
            radius*.9,
            34,
            0,0,Math.PI*2
        );

        ctx.fill();
    }

    // Dense condensation funnel.
    const gradient = ctx.createLinearGradient(
        x-radius,0,x+radius,0
    );

    gradient.addColorStop(0,"rgba(100,100,94,.18)");
    gradient.addColorStop(.25,"rgba(72,74,71,.92)");
    gradient.addColorStop(.55,"rgba(35,39,39,.99)");
    gradient.addColorStop(.8,"rgba(75,77,73,.95)");
    gradient.addColorStop(1,"rgba(120,117,106,.22)");

    ctx.fillStyle = gradient;

    ctx.beginPath();

    ctx.moveTo(x-radius*1.35,top);

    ctx.bezierCurveTo(
        x-radius*.9+bend,top+height*.35,
        x-radius*.55,ground-height*.2,
        x-radius*.75,ground
    );

    ctx.lineTo(x+radius*.75,ground);

    ctx.bezierCurveTo(
        x+radius*.6,ground-height*.2,
        x+radius+bend,top+height*.35,
        x+radius*1.35,top
    );

    ctx.closePath();
    ctx.fill();

    // Rotating condensation bands.
    for(let i=0;i<42;i++){
        const f = i/42;
        const y = top+f*height;

        const r = radius*(
            1.35-.65*f
        );

        const shift =
            Math.sin(elapsed*3+i*.5)*r*.12;

        ctx.strokeStyle =
            "rgba(175,175,165,.10)";

        ctx.lineWidth = 2+f*5;

        ctx.beginPath();

        ctx.ellipse(
            x+shift,y,r,5+f*6,
            -.04,0,Math.PI
        );

        ctx.stroke();
    }

    // Independent suction vortices.
    if(storm.wind>130){
        vortices.forEach(v=>{
            const vx =
                x+Math.cos(v.angle)*
                radius*v.radius;

            const vh =
                height*(.15+v.strength*.25);

            const vr =
                radius*.10*v.strength;

            ctx.fillStyle =
                "rgba(67,60,49,.65)";

            ctx.beginPath();

            ctx.moveTo(vx-vr*1.5,ground-vh);

            ctx.quadraticCurveTo(
                vx+vr,ground-vh*.4,
                vx-vr,ground
            );

            ctx.lineTo(vx+vr,ground);

            ctx.quadraticCurveTo(
                vx+vr*2,ground-vh*.5,
                vx+vr*1.5,ground-vh
            );

            ctx.fill();
        });
    }

    // Ground debris cloud.
    for(let i=0;i<20;i++){
        const angle = i*.65+elapsed*2;

        ctx.fillStyle =
            "rgba(85,72,54,.16)";

        ctx.beginPath();

        ctx.ellipse(
            x+Math.sin(angle)*radius,
            ground-12-Math.cos(angle)*10,
            radius*.65,
            16,
            0,0,Math.PI*2
        );

        ctx.fill();
    }

    let count = particles.length;

    if(settings.quality==="low"){
        count = 180;
    }

    if(settings.quality==="auto" &&
       frameAverage<40){
        count = 250;
    }

    // Orbiting debris and condensation.
    for(let i=0;i<count;i++){
        const p = particles[i];

        const angle =
            p.angle+elapsed*p.speed;

        const h =
            (p.height+elapsed*.025)%1;

        const r =
            radius*(.3+p.radius);

        const px =
            x+Math.cos(angle)*r;

        const py =
            ground-h*height;

        ctx.fillStyle = h<.3
            ?"rgba(45,37,29,.7)"
            :"rgba(170,170,163,.18)";

        ctx.fillRect(
            px,py,
            p.size*1.8,
            p.size
        );
    }

    ctx.restore();
};

// VEHICLE CUSTOMIZATION RENDERER

const originalVehicleR = drawVehicle;

drawVehicle = function(){
    const b = build();

    const x = car.x-camera;
    const y = ground;

    ctx.save();

    ctx.translate(x,y);
    ctx.rotate(physics.roll);
    ctx.translate(-x,-y);

    originalVehicleR();

    ctx.translate(x,y);
    ctx.scale(car.facing,1);

    // Independent skirt assembly.
    if(b.skirt){
        ctx.fillStyle =
            b.skirtType==="Fireproof"
            ?"#55565b":"#343b41";

        ctx.fillRect(
            -87,
            -17+physics.skirt*9,
            174,
            4+physics.skirt*6
        );
    }

    // Independent spike actuators.
    if(b.spikes){
        [-72,72].forEach(px=>{
            ctx.fillStyle =
                modelID()===4
                ?"#a82222":"#666e74";

            ctx.fillRect(
                px-4,-24,
                8,12+physics.spike*15
            );

            ctx.fillStyle = "#aeb4b8";

            ctx.fillRect(
                px-2,-12,
                4,physics.spike*18
            );
        });
    }

    // Custom paint accent.
    ctx.fillStyle = b.color;
    ctx.fillRect(-65,-42,130,3);

    // Custom components.
    b.parts.forEach(p=>{
        ctx.save();

        ctx.translate(
            p.x,
            p.y+physics.skirt*10
        );

        ctx.fillStyle = p.color;

        ctx.fillRect(
            0,0,p.width,p.height
        );

        ctx.restore();
    });

    ctx.restore();
};

// Foreground condensation.
const previousRainR = drawRain;

drawRain = function(){
    previousRainR();

    if(!playing) return;

    const distance = Math.abs(
        car.x-storm.x
    );

    const radius = clampR(
        storm.width*.09,45,270
    );

    if(distance<radius*1.3){
        ctx.save();

        ctx.globalAlpha = clampR(
            1-distance/(radius*1.3),
            .1,.95
        );

        drawTornado();

        ctx.restore();
    }
};

// PROBE ECONOMY

const previousProbeR = dropProbe;

dropProbe = function(){
    if(!sandbox && settings.probes<=0){
        alert("No probes remaining!");
        return;
    }

    const count = probes.length;

    previousProbeR();

    if(probes.length>count){
        if(!sandbox) settings.probes--;

        const reward = Math.round(
            physics.wind*5
        );

        settings.credits += reward;
        settings.research += Math.round(
            physics.wind/5
        );

        save();
    }
};

// WORKSHOP AND INTERFACE

const css = document.createElement("style");

css.textContent = `
#realismWorkshop {
 position:fixed;
 inset:0;
 background:#111a23;
 color:white;
 z-index:999;
 padding:20px;
 overflow:auto;
 display:none;
 touch-action:pan-y;
 font-family:Arial,sans-serif;
}
#realismWorkshop button,
#realismControls button {
 background:#263d4d;
 border:1px solid #71818d;
 color:white;
 padding:10px;
 margin:4px;
 border-radius:5px;
}
#realismWorkshop input,
#realismWorkshop select {
 background:#22313d;
 color:white;
 padding:9px;
 margin:5px;
 max-width:90%;
}
#realismWorkshop h2 {
 color:#a7c9df;
}
#realismInstruments {
 position:fixed;
 top:185px;
 left:10px;
 background:#101a22dd;
 border:1px solid #657785;
 padding:9px;
 color:white;
 font:12px monospace;
 z-index:20;
 pointer-events:none;
 display:none;
}
#realismControls {
 position:fixed;
 right:10px;
 bottom:120px;
 background:#101a22dd;
 padding:5px;
 z-index:25;
 display:none;
}
#realismControls button {
 display:block;
 width:110px;
 font-size:11px;
}
`;

document.head.appendChild(css);

const workshop = document.createElement("div");
workshop.id = "realismWorkshop";
document.body.appendChild(workshop);

const instruments = document.createElement("div");
instruments.id = "realismInstruments";
document.body.appendChild(instruments);

const controls = document.createElement("div");
controls.id = "realismControls";
document.body.appendChild(controls);

function node(tag,text,parent){
    const n = document.createElement(tag);
    n.textContent = text;
    parent.appendChild(n);
    return n;
}

function btn(text,fn,parent){
    const n = node("button",text,parent);
    n.onclick = fn;
    return n;
}

function input(label,type,value,parent){
    node("p",label,parent);

    const n = document.createElement("input");
    n.type = type;
    n.value = value;

    parent.appendChild(n);
    return n;
}

function buy(price,fn){
    if(!sandbox && settings.credits<price){
        alert("Insufficient credits");
        return;
    }

    if(!sandbox) settings.credits-=price;

    fn();
    save();
    renderWorkshop();
}

function renderWorkshop(){
    workshop.innerHTML = "";

    const b = build();

    node("h1","REALISM WORKSHOP",workshop);

    node("p",
        "Credits: $"+settings.credits+
        " | Research: "+settings.research,
        workshop
    );

    btn("BACK",()=>{
        save();
        workshop.style.display="none";
    },workshop);

    node("h2","Your Interceptor",workshop);

    const name = input(
        "Vehicle name","text",b.name,workshop
    );

    name.oninput=()=>{
        b.name=name.value;
        save();
    };

    const color = input(
        "Paint accent","color",b.color,workshop
    );

    color.oninput=()=>{
        b.color=color.value;
        save();
    };

    const ballast = input(
        "Ballast: "+b.ballast+" kg",
        "range",b.ballast,workshop
    );

    ballast.min=0;
    ballast.max=2500;
    ballast.step=50;

    ballast.oninput=()=>{
        b.ballast=Number(ballast.value);

        ballast.previousElementSibling.textContent=
            "Ballast: "+b.ballast+" kg";

        save();
    };

    node("h2","Deployment Systems",workshop);

    ["airbags","skirt","spikes"].forEach(k=>{
        btn(
            k.toUpperCase()+": "+
            (b[k]?"INSTALLED":"REMOVED"),
            ()=>{
                b[k]=!b[k];
                save();
                renderWorkshop();
            },workshop
        );
    });

    node("h2","Parts Store",workshop);

    [
        ["TIV 2 Skirt",4500,()=>{
            b.skirt=true;
            b.skirtType="TIV 2";
        }],
        ["Fireproof Skirt",6500,()=>{
            b.skirt=true;
            b.skirtType="Fireproof";
        }],
        ["Metal Skirt",8000,()=>{
            b.skirt=true;
            b.skirtType="Metal";
        }],
        ["Titus Spikes",7000,()=>{
            b.spikes=true;
            b.spikeType="Titus";
        }],
        ["TIV 2 Spikes",8500,()=>{
            b.spikes=true;
            b.spikeType="TIV 2";
        }],
        ["Heavy Duty Airbags",9000,()=>{
            b.airbags=true;
        }],
        ["Armor Upgrade",12000,()=>{
            b.armor=Math.min(5,b.armor+1);
        }],
        ["Titus Integrated Rear",10000,()=>{
            b.parts.push({
                name:"Titus Integrated Rear",
                x:-100,y:-40,
                width:35,height:30,
                color:"#303940"
            });
        }]
    ].forEach(([name,price,fn])=>{
        btn(
            name+" — $"+price,
            ()=>buy(price,fn),
            workshop
        );
    });

    node("h2","Research Equipment",workshop);

    node("p",
        "Probes available: "+settings.probes,
        workshop
    );

    btn("Buy Wind Probe — $500",
        ()=>buy(500,()=>settings.probes++),
        workshop
    );

    btn("Buy 5 Probes — $2500",
        ()=>buy(2500,()=>settings.probes+=5),
        workshop
    );

    node("h2","Custom Part Creator",workshop);

    const pn = input(
        "Part name","text","Custom Rear",workshop
    );

    const pw = input(
        "Width","number",40,workshop
    );

    const ph = input(
        "Height","number",25,workshop
    );

    const px = input(
        "Horizontal position","number",-90,workshop
    );

    const py = input(
        "Vertical position","number",-40,workshop
    );

    const pc = input(
        "Part color","color","#353d43",workshop
    );

    btn("CREATE AND INSTALL",()=>{
        b.parts.push({
            name:pn.value,
            width:clampR(Number(pw.value)||40,5,190),
            height:clampR(Number(ph.value)||25,5,100),
            x:clampR(Number(px.value)||0,-120,120),
            y:clampR(Number(py.value)||0,-150,0),
            color:pc.value
        });

        save();
        renderWorkshop();
    },workshop);

    b.parts.forEach((p,i)=>{
        node("p",p.name,workshop);

        btn("REMOVE",()=>{
            b.parts.splice(i,1);
            save();
            renderWorkshop();
        },workshop);
    });

    node("h2","Atmospheric Laboratory",workshop);

    [
        ["CAPE", "cape",0,8000,100],
        ["SRH", "srh",0,800,10],
        ["Wind shear","shear",0,100,5]
    ].forEach(([label,key,min,max,step])=>{
        const n = input(
            label+": "+physics[key],
            "range",physics[key],workshop
        );

        n.min=min;
        n.max=max;
        n.step=step;

        n.oninput=()=>{
            physics[key]=Number(n.value);

            n.previousElementSibling.textContent=
                label+": "+n.value;
        };
    });

    node("h2","Graphics Settings",workshop);

    ["auto","low","high"].forEach(q=>{
        btn(
            q.toUpperCase()+
            (settings.quality===q?" ✓":""),
            ()=>{
                settings.quality=q;
                save();
                renderWorkshop();
            },workshop
        );
    });

    btn(
        "Camera shake: "+
        (settings.shake?"ON":"OFF"),
        ()=>{
            settings.shake=!settings.shake;
            save();
            renderWorkshop();
        },workshop
    );
}

const menuButton = document.createElement("button");

menuButton.textContent = "REALISM WORKSHOP";
menuButton.className = "menuButton";

menuButton.onclick=()=>{
    workshop.style.display="block";
    renderWorkshop();
};

document.getElementById("menu")
    .appendChild(menuButton);

function toggleDeployment(key){
    if(Math.abs(car.speed)>1) return;

    const b=build();

    if(key==="air"&&!b.airbags) return;
    if(key==="skirt"&&!b.skirt) return;
    if(key==="spike"&&!b.spikes) return;

    manual=true;
    target[key]=!target[key];
}

btn("AIRBAGS [B]",
    ()=>toggleDeployment("air"),controls);

btn("SKIRTS [K]",
    ()=>toggleDeployment("skirt"),controls);

btn("SPIKES [X]",
    ()=>toggleDeployment("spike"),controls);

btn("AUTO [G]",()=>{
    manual=false;
    deploy();
},controls);

btn("PROBE [P]",
    ()=>dropProbe(),controls);

document.addEventListener("keydown",e=>{
    if(!playing||e.repeat) return;

    const k=e.key.toLowerCase();

    if(k==="b") toggleDeployment("air");
    if(k==="k") toggleDeployment("skirt");
    if(k==="x") toggleDeployment("spike");
    if(k==="g") manual=false;
});

function updateInstruments(){
    instruments.style.display =
        playing?"block":"none";

    controls.style.display =
        playing?"block":"none";

    instruments.innerHTML = [
        "ATMOSPHERIC DATA",
        "Wind: "+Math.round(physics.wind)+" mph",
        "Gust: "+Math.round(physics.gust)+" mph",
        "Pressure: "+Math.round(physics.pressure)+" hPa",
        "Visibility: "+Math.round(physics.visibility)+"%",
        "Stage: "+physics.phase,
        "CAPE: "+physics.cape+" J/kg",
        "Airbags: "+Math.round(physics.air*100)+"%",
        "Skirts: "+Math.round(physics.skirt*100)+"%",
        "Spikes: "+Math.round(physics.spike*100)+"%",
        "Probes: "+settings.probes,
        "FPS: "+Math.round(frameAverage)
    ].join("<br>");
}

setInterval(()=>{
    if(!playing){
        instruments.style.display="none";
        controls.style.display="none";
    }
},250);

console.log("Storm Pursuit Realism Edition loaded");

})();
