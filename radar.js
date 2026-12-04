
(() => {
"use strict";

const modes = [
    "Reflectivity",
    "Base Velocity",
    "Storm Relative Velocity",
    "Correlation Coefficient",
    "Differential Reflectivity",
    "Spectrum Width",
    "Infrared Satellite",
    "Visible Satellite",
    "Pressure",
    "Temperature",
    "Moisture",
    "Vorticity",
    "Jet Stream",
    "Sea Surface Temperature",
    "Ocean Currents",
    "Terrain",
    "Damage Track"
];

let mode = 0;
let zoom = 1;
let expanded = false;
let history = [];
let lastTrack = 0;

const panel = document.createElement("div");

panel.id = "advancedRadar";

panel.style.cssText = `
    position:fixed;
    top:8px;
    left:8px;
    width:190px;
    background:#071119ed;
    border:1px solid #526774;
    border-radius:6px;
    padding:6px;
    color:white;
    z-index:45;
    display:none;
    font:11px monospace;
`;

const heading = document.createElement("div");
heading.textContent = "STORM PURSUIT RADAR";
panel.appendChild(heading);

const screen = document.createElement("canvas");

screen.width = 240;
screen.height = 240;
screen.style.width = "100%";
screen.style.display = "block";

panel.appendChild(screen);

const rctx = screen.getContext("2d");

const selector = document.createElement("select");

selector.style.cssText = `
    width:100%;
    background:#14232e;
    color:white;
    padding:5px;
`;

modes.forEach((name,i)=>{
    const option = document.createElement("option");
    option.value = i;
    option.textContent = name;
    selector.appendChild(option);
});

selector.onchange = ()=>{
    mode = Number(selector.value);
};

panel.appendChild(selector);

const info = document.createElement("div");
info.style.padding = "5px";
panel.appendChild(info);

function button(text,fn){
    const b = document.createElement("button");

    b.textContent = text;

    b.style.cssText = `
        background:#263c49;
        color:white;
        border:1px solid #647b89;
        padding:6px;
        margin:2px;
    `;

    b.onclick = fn;
    panel.appendChild(b);
}

function resizeRadar(){
    expanded = !expanded;

    panel.style.width = expanded
        ? "min(85vw,540px)"
        : "190px";
}

button("+",()=>{
    zoom = Math.min(5,zoom*1.25);
});

button("-",()=>{
    zoom = Math.max(.4,zoom/1.25);
});

button("MAP",resizeRadar);

document.body.appendChild(panel);

document.addEventListener("keydown",e=>{
    if(!playing || e.repeat) return;

    if(e.key.toLowerCase()==="r"){
        resizeRadar();
    }

    if(e.key==="Tab"){
        e.preventDefault();
        mode = (mode+1)%modes.length;
        selector.value = mode;
    }
});

function clamp(v,a,b){
    return Math.max(a,Math.min(b,v));
}

function reflectivity(v){
    if(v<5) return "#08131b";
    if(v<15) return "#165c83";
    if(v<25) return "#18a448";
    if(v<35) return "#09672e";
    if(v<45) return "#d8d52b";
    if(v<55) return "#ed8c19";
    if(v<65) return "#d52323";
    if(v<75) return "#a91c8f";
    return "#eee9ff";
}

function velocity(v){
    const strength = clamp(
        Math.abs(v)/160,0,1
    );

    const c = Math.round(45+210*strength);

    return v<0
        ? `rgb(0,${c},65)`
        : `rgb(${c},25,35)`;
}

function field(x,y,t){
    const d = Math.hypot(x,y);

    const angle = Math.atan2(y,x);

    const main = 65*Math.exp(
        -((x+.25)**2+(y+.35)**2)*2.8
    );

    const hookRadius = .42;

    const hook = 48*Math.exp(
        -((d-hookRadius)**2)*100
    ) * (
        .5+.5*Math.sin(angle+t*.2)
    );

    const noise =
        Math.sin(x*29+y*17+t)*2.8+
        Math.cos(x*19-y*31)*2.2;

    const dbz = clamp(
        main+hook+noise,0,80
    );

    const rotation =
        storm.wind*Math.exp(-d*d*5);

    const vel =
        x/(d+.08)*rotation;

    return {
        d,angle,dbz,vel,rotation,noise
    };
}

function getColor(f,x,y,t){
    switch(mode){
        case 0:
            return reflectivity(f.dbz);

        case 1:
            return velocity(
                f.vel+storm.forward*.3
            );

        case 2:
            return velocity(f.vel);

        case 3:
            return `hsl(${
                f.d<.2?270:110
            },75%,${clamp(
                35+f.d*15,25,65
            )}%)`;

        case 4:
            return `hsl(${
                220-f.dbz*2
            },85%,45%)`;

        case 5:
            return `hsl(45,90%,${
                clamp(f.rotation/3,5,75)
            }%)`;

        case 6:
            return `hsl(${
                260-f.dbz*2
            },70%,45%)`;

        case 7:
            return `rgb(${
                Math.round(f.dbz*3)
            },${
                Math.round(f.dbz*3)
            },${
                Math.round(f.dbz*3)
            })`;

        case 8:
            return `hsl(${
                250-f.rotation*.7
            },80%,40%)`;

        case 9:
            return `hsl(${
                30+f.dbz*2
            },75%,45%)`;

        case 10:
            return `hsl(190,80%,${
                clamp(f.dbz,10,75)
            }%)`;

        case 11:
            return `hsl(${
                280-f.rotation
            },90%,45%)`;

        case 12:
            return `hsl(35,85%,${
                25+20*Math.sin(y*3+x)
            }%)`;

        case 13:
            return `hsl(${
                180+30*Math.sin(y)
            },75%,45%)`;

        case 14:
            return `hsl(195,80%,${
                25+15*Math.sin(x*5+y*3)
            }%)`;

        case 15:
            return `hsl(95,25%,${
                25+10*Math.sin(x*7)*
                Math.cos(y*5)
            }%)`;

        case 16:
            return "#14251c";

        default:
            return "#08131b";
    }
}

function renderRadar(){
    panel.style.display =
        playing?"block":"none";

    if(!playing) return;

    const size = screen.width;
    const center = size/2;
    const scale = 1100/zoom;

    const sx = center+
        (storm.x-car.x)/scale*center;

    const sy = center-20;

    const t = performance.now()/1000;

    if(t-lastTrack>1){
        lastTrack = t;

        if(storm.wind>65){
            history.push({
                x:storm.x,
                wind:storm.wind
            });
        }

        if(history.length>600){
            history.shift();
        }
    }

    rctx.fillStyle = "#08131b";
    rctx.fillRect(0,0,size,size);

    // Simulated radar field.
    const step = expanded?3:5;

    for(let py=0;py<size;py+=step){
        for(let px=0;px<size;px+=step){

            const x = (px-sx)/(70*zoom);
            const y = (py-sy)/(70*zoom);

            const f = field(x,y,t);

            rctx.fillStyle =
                getColor(f,x,y,t);

            rctx.fillRect(
                px,py,step,step
            );
        }
    }

    // Range rings.
    rctx.strokeStyle =
        "rgba(190,220,230,.22)";

    for(let r=30;r<=120;r+=30){
        rctx.beginPath();
        rctx.arc(
            center,center,r,
            0,Math.PI*2
        );
        rctx.stroke();
    }

    // Historical storm path.
    if(mode===16){
        history.forEach(p=>{
            const px = center+
                (p.x-car.x)/scale*center;

            rctx.fillStyle =
                reflectivity(p.wind/4);

            rctx.fillRect(
                px-3,sy-4,6,8
            );
        });
    }

    // Projected storm track.
    const direction =
        storm.direction || 1;

    rctx.strokeStyle = "#ffda68";
    rctx.setLineDash([5,4]);

    rctx.beginPath();
    rctx.moveTo(sx,sy);
    rctx.lineTo(
        sx+direction*65,sy
    );
    rctx.stroke();

    rctx.setLineDash([]);

    // Simulated tornado warning polygon.
    if(storm.wind>90){
        rctx.strokeStyle = "#ff3535";
        rctx.lineWidth = 2;

        rctx.beginPath();
        rctx.moveTo(sx-25,sy-30);
        rctx.lineTo(
            sx+direction*80,sy-42
        );
        rctx.lineTo(
            sx+direction*80,sy+42
        );
        rctx.lineTo(sx-25,sy+30);
        rctx.closePath();
        rctx.stroke();

        rctx.lineWidth = 1;
    }

    // Tornado location.
    rctx.strokeStyle = "#fff";

    rctx.beginPath();
    rctx.arc(sx,sy,5,0,Math.PI*2);
    rctx.stroke();

    // Player location.
    rctx.fillStyle = "#ffffff";

    rctx.beginPath();
    rctx.moveTo(center,center-6);
    rctx.lineTo(center-5,center+5);
    rctx.lineTo(center+5,center+5);
    rctx.closePath();
    rctx.fill();

    // North indicator.
    rctx.font = "11px monospace";
    rctx.fillText("N",center-3,12);

    info.textContent =
        "WIND "+Math.round(storm.wind)+
        " mph | "+zoom.toFixed(1)+"x"+
        (storm.wind>90
            ?" | TORNADO WARNING"
            :"");

    const oldRadar =
        document.getElementById("radarBox");

    if(oldRadar){
        oldRadar.style.display = "none";
    }
}

// Limited refresh rate to reduce lag.
setInterval(renderRadar,150);

console.log("Advanced radar loaded");

})();
