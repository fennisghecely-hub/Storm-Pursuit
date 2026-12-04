
(() => {
    "use strict";

    const vehicles = [
        {
            name: "Dominator 2",
            file: "DOMINATOR 2.webp",
            airbags: true,
            spikes: true,
            price: 65000
        },
        {
            name: "Dominator 3",
            file: "DOMINATOR 3.webp",
            airbags: true,
            spikes: true,
            price: 95000
        },
        {
            name: "SCTI 1",
            file: "SCTI 1.webp",
            airbags: true,
            spikes: false,
            price: 35000
        },
        {
            name: "SCTI 2",
            file: "SCTI63+.webp",
            airbags: true,
            spikes: false,
            price: 55000
        },
        {
            name: "SCTI V",
            file: "SCTI V.webp",
            airbags: true,
            spikes: true,
            price: 85000,
            reverse: true
        },
        {
            name: "TIV 2",
            file: "TIV 2.webp",
            airbags: false,
            spikes: true,
            price: 85000
        }
    ];

    let selected = 2;
    let shakeStrength = 0.7;
    let money = 150000;
    let owned = [2];
    let garageOpen = false;

    try {
        const saved = JSON.parse(
            localStorage.getItem("stormGarage") || "null"
        );

        if (saved) {
            selected = saved.selected ?? 2;
            money = saved.money ?? 150000;
            owned = saved.owned ?? [2];
        }
    } catch (e) {}

    function saveGarage() {
        try {
            localStorage.setItem(
                "stormGarage",
                JSON.stringify({
                    selected,
                    money,
                    owned
                })
            );
        } catch (e) {}
    }

    function loadSprite(vehicle) {
        const img = new Image();

        img.onload = () => {
            const temp = document.createElement("canvas");

            temp.width = img.width;
            temp.height = img.height;

            const c = temp.getContext("2d");
            c.drawImage(img, 0, 0);

            const pixels = c.getImageData(
                0, 0, temp.width, temp.height
            );

            const data = pixels.data;

            // Remove white background.
            for (let i = 0; i < data.length; i += 4) {
                if (
                    data[i] > 235 &&
                    data[i + 1] > 235 &&
                    data[i + 2] > 235
                ) {
                    data[i + 3] = 0;
                }
            }

            c.putImageData(pixels, 0, 0);

            // Isolate the main vehicle artwork.
            let top = 0;
            let bottom = temp.height;

            if (vehicle.name === "SCTI 1") {
                top = Math.floor(temp.height * 0.38);
            }

            if (vehicle.name === "SCTI 2") {
                top = Math.floor(temp.height * 0.30);
            }

            if (vehicle.name === "SCTI V") {
                bottom = Math.floor(temp.height * 0.81);
            }

            let minX = temp.width;
            let minY = temp.height;
            let maxX = 0;
            let maxY = 0;

            for (let y = top; y < bottom; y++) {
                for (let x = 0; x < temp.width; x++) {
                    const a = data[
                        (y * temp.width + x) * 4 + 3
                    ];

                    if (a > 20) {
                        minX = Math.min(minX, x);
                        maxX = Math.max(maxX, x);
                        minY = Math.min(minY, y);
                        maxY = Math.max(maxY, y);
                    }
                }
            }

            if (maxX <= minX || maxY <= minY) return;

            const sprite = document.createElement("canvas");

            sprite.width = maxX - minX + 1;
            sprite.height = maxY - minY + 1;

            sprite.getContext("2d").drawImage(
                temp,
                minX, minY,
                sprite.width, sprite.height,
                0, 0,
                sprite.width, sprite.height
            );

            vehicle.sprite = sprite;

            // Extract separately drawn equipment.
            if (
                vehicle.name === "SCTI 1" ||
                vehicle.name === "SCTI 2" ||
                vehicle.name === "SCTI V"
            ) {
                let start = 0;
                let end = top;

                if (vehicle.name === "SCTI V") {
                    start = Math.floor(temp.height * .84);
                    end = temp.height;
                }

                if (end > start) {
                    const equipment =
                        document.createElement("canvas");

                    equipment.width = temp.width;
                    equipment.height = end - start;

                    equipment.getContext("2d").drawImage(
                        temp,
                        0, start,
                        temp.width, end - start,
                        0, 0,
                        temp.width, end - start
                    );

                    vehicle.equipment = equipment;
                }
            }

            if (garageOpen) renderGarage();
        };

        img.onerror = () => {
            console.warn("Missing sprite:", vehicle.file);
        };

        img.src = encodeURI(vehicle.file);
    }

    vehicles.forEach(v => {     v.file = v.file.replace(".webp", ".png");     loadSprite(v); });

    // Garage interface.

    const style = document.createElement("style");

    style.textContent = `
        #advancedGarage {
            position: fixed;
            inset: 0;
            z-index: 100;
            background: #111b24;
            color: white;
            padding: 20px;
            overflow-y: auto;
            display: none;
            touch-action: pan-y;
        }

        #advancedGarage * {
            touch-action: pan-y;
        }

        .garageGrid {
            display: grid;
            grid-template-columns:
                repeat(auto-fit,minmax(220px,1fr));
            gap: 14px;
        }

        .vehicleCard {
            background: #22313c;
            border: 1px solid #536572;
            padding: 15px;
            border-radius: 10px;
        }

        .vehicleCard img {
            width: 100%;
            height: 130px;
            object-fit: contain;
        }

        .vehicleCard button {
            width: 100%;
            margin-top: 8px;
        }

        #advancedGarage input {
            touch-action: auto;
        }
    `;

    document.head.appendChild(style);

    const garage = document.createElement("div");

    garage.id = "advancedGarage";

    document.body.appendChild(garage);

    function renderGarage() {
        garage.innerHTML = `
            <h2>INTERCEPTOR DEALERSHIP</h2>
            <p>Balance: $${money.toLocaleString()}</p>
            <button id="closeGarage">BACK</button>
            <h3>Available Interceptors</h3>
            <div class="garageGrid" id="vehicleGrid"></div>
            <h3>Camera Shake</h3>
            <input id="shakeSlider" type="range"
                min="0" max="100"
                value="${shakeStrength * 100}">
        `;

        document.getElementById("closeGarage")
            .onclick = () => {
                garageOpen = false;
                garage.style.display = "none";
            };

        document.getElementById("shakeSlider")
            .oninput = e => {
                shakeStrength = Number(e.target.value) / 100;
            };

        const grid = document.getElementById("vehicleGrid");

        vehicles.forEach((v, i) => {
            const card = document.createElement("div");

            card.className = "vehicleCard";

            const purchased = owned.includes(i);

            card.innerHTML = `
                <img src="${
                    v.sprite
                    ? v.sprite.toDataURL()
                    : encodeURI(v.file)
                }">
                <h3>${v.name}</h3>
                <p>$${v.price.toLocaleString()}</p>
                <p>Airbags: ${v.airbags ? "YES" : "NO"}</p>
                <p>Spikes: ${v.spikes ? "YES" : "NO"}</p>
                <button>
                    ${
                        selected === i
                        ? "SELECTED"
                        : purchased
                        ? "USE VEHICLE"
                        : "PURCHASE"
                    }
                </button>
            `;

            card.querySelector("button").onclick = () => {
                if (!purchased) {
                    if (money < v.price) {
                        alert("Insufficient funds");
                        return;
                    }

                    money -= v.price;
                    owned.push(i);
                }

                selected = i;

                saveGarage();
                renderGarage();
            };

            grid.appendChild(card);
        });
    }

    const garageButton = document.createElement("button");

    garageButton.className = "menuButton";
    garageButton.textContent = "INTERCEPTOR GARAGE";

    garageButton.onclick = () => {
        garageOpen = true;
        garage.style.display = "block";
        renderGarage();
    };

    document.getElementById("menu")
        .appendChild(garageButton);

    // Replace the original vehicle renderer.

    const originalVehicle = drawVehicle;

    drawVehicle = function () {
        const v = vehicles[selected];

        if (!v || !v.sprite) {
            originalVehicle();
            return;
        }

        const x = car.x - camera;
        const y = ground + 5;

        const width = 190;
        const height =
            width * v.sprite.height / v.sprite.width;

        const deploy = car.deployment;

        const lowering = v.airbags
            ? deploy * 13
            : deploy * 5;

        const wind = localWind(car.x);

        const vibration =
            Math.min(wind / 100, 3) *
            shakeStrength;

        ctx.save();

        ctx.translate(
            x + Math.sin(time * 65) * vibration,
            y + Math.cos(time * 47) * vibration
        );

        ctx.scale(
            car.facing * (v.reverse ? -1 : 1),
            1
        );

        // Independent rotating wheels.

        [-width * .28, width * .28].forEach(wx => {
            ctx.save();

            ctx.translate(wx, -13);
            ctx.rotate(car.wheel);

            ctx.fillStyle = "#15191d";

            ctx.beginPath();
            ctx.arc(0, 0, 13, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#8b9298";

            ctx.beginPath();
            ctx.arc(0, 0, 6, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        });

        // Airbag suspension lowering.

        ctx.drawImage(
            v.sprite,
            -width / 2,
            -height - 12 + lowering,
            width,
            height
        );

        // Additional deployable ground skirt.

        ctx.fillStyle = "#343a3e";

        ctx.fillRect(
            -width * .47,
            -13 + lowering,
            width * .94,
            3 + deploy * 6
        );

        // SCTI V and other spike-equipped vehicles.

        if (v.spikes) {
            [-width * .37, width * .37]
            .forEach(px => {
                ctx.fillStyle =
                    v.name === "SCTI V"
                    ? "#d51c1c"
                    : "#737b81";

                ctx.fillRect(
                    px - 3,
                    -23 + deploy * 9,
                    6,
                    8 + deploy * 10
                );

                ctx.fillStyle = "#a8afb5";

                ctx.beginPath();
                ctx.moveTo(px - 2, -15 + deploy * 19);
                ctx.lineTo(px + 2, -15 + deploy * 19);
                ctx.lineTo(px, -15 + deploy * 24);
                ctx.closePath();
                ctx.fill();
            });
        }

        ctx.restore();
    };

    // Wind-based camera shake.

    const originalUpdate = update;

    update = function (dt) {
        originalUpdate(dt);

        const wind = localWind(car.x);

        const intensity =
            Math.max(0, wind - 35) / 25;

        camera += Math.sin(time * 47) *
            intensity * shakeStrength;
    };

    // Draw tornado condensation in front
    // of the interceptor when inside it.

    const spriteRenderer = drawVehicle;

    drawVehicle = function () {
        spriteRenderer();

        const distance = Math.abs(car.x - storm.x);

        const radius = Math.max(
            65,
            Math.min(240, storm.width * .09)
        );

        if (distance < radius + 95) {
            ctx.save();

            ctx.globalAlpha = Math.max(
                0,
                Math.min(
                    .85,
                    (radius + 95 - distance) / 95 * .85
                )
            );

            drawTornado();

            ctx.restore();
        }
    };

    // Use extracted probe artwork.

    const originalDropProbe = dropProbe;

    dropProbe = function () {
        originalDropProbe();

        if (probes.length) {
            probes[probes.length - 1].model = selected;
        }
    };

    const originalDrawProbes = drawProbes;

    drawProbes = function () {
        originalDrawProbes();

        probes.forEach(p => {
            const v = vehicles[p.model];

            if (!v || !v.equipment) return;

            // SCTI 2 equipment is a radar module,
            // not a ground probe.
            if (v.name === "SCTI 2") return;

            ctx.drawImage(
                v.equipment,
                p.x - camera - 30,
                ground - 65,
                60,
                65
            );
        });
    };

    console.log("Storm Pursuit Interceptor Pack loaded");
vehicles.forEach(v => {
    v.file = v.file.replace(/\.webp$/i, ".png");
    loadSprite(v);
});
})();
