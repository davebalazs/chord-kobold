// Looks for the device around the kobold's screen. Each is a set of rules laid over app.css; the first one is app.css itself.
// sw = colours of the little picture in the chooser: case, key, pressed key, Spice key
export const SKINS = {
  workshop: { name: 'Workshop', sw: ['#2b2f20', '#cbbf98', '#e8a04a', '#7a5a9c'], css: '' },
  walnut: { name: 'Walnut', sw: ['#6b3a1a', '#f3e0b2', '#f0a23c', '#96392a'], css: `
:root{--ink:#2a160a;--cream:#ecd9ae;--cream-hi:#fbeecb;--cream-lo:#a8854c;--amber:#f0a23c;--violet:#7a4b2a;--text:#f3e3bd;--dim:#c9ab78;--panel:#2a160a;--opt:#4d2c16;--well:#150a04;--edge:#120802;--card:#573419}
#app{background:repeating-linear-gradient(91deg,#0000 0 7px,#2a120622 7px 8px,#0000 8px 19px,#ffb86a0d 19px 21px),repeating-linear-gradient(89.4deg,#3a1c0a33 0 2px,#0000 2px 31px),linear-gradient(#8a5128,#6b3a1a 40%,#4a2610)}
.tv{background:#24130a;box-shadow:0 0 0 2px #d9a854,0 0 0 4px #5a3412,inset 0 3px 8px #000;border-radius:14px}
.cap{background:linear-gradient(#fbe9bd,#dcc088)}.cap.sm{border-radius:50%;width:42px;height:42px}.cap[aria-pressed=true]{background:var(--amber)}
.cap.pad{background:linear-gradient(#fff3d2,#ead5a4);box-shadow:inset 0 2px 0 #fffbe8,inset 0 -7px 0 #cdb17a,0 5px 0 #8a672f,0 9px 10px #1a0a02aa;border-radius:12px}.cap.pad.top{background:linear-gradient(#f0dbaa,#d6bb82)}.pad small{color:#6b4c20}
.cap.pad.down{background:linear-gradient(#ffc266,#ee8f24)}
.cap.spice{background:linear-gradient(#a8452c,#7e2d1b);box-shadow:inset 0 2px 0 #d06a4a,0 4px 0 #45150a,0 7px 8px #1a0a0299;border-radius:12px}.spice small{color:#f5c9a8}
.bar button{background:linear-gradient(#3a2010,#27150a);box-shadow:inset 0 0 0 1.5px #c9964a,0 4px 6px #1a0a0288;border-radius:9px;color:#f6d798}.bar small{color:#e8cfa0}
.cap.rec{background:radial-gradient(circle at 40% 30%,#e0705a,#a3331f)}#btnCatch{background:radial-gradient(circle at 40% 30%,#b4cc74,#718f36)}#btnPlay.on{background:#9dbb5c}
.stick .ring{background:radial-gradient(#2d180b 55%,#1b0d05);box-shadow:0 0 0 2px #d9a854,inset 0 4px 8px #000}.stick .knob{background:radial-gradient(circle at 38% 30%,#ffe6a6,#c98f3a 48%,#74481a 80%);box-shadow:0 6px 8px #000a}.stick span{color:#d9b87c}
#mod{box-shadow:0 0 0 1.5px #d9a854}#mod i{background:linear-gradient(#ffe2a0,#b9812f)}.modbox em{color:#f0d49a}` },
  tiedye: { name: 'Tie-dye', sw: ['conic-gradient(#d9482b,#f08a24,#f7bf3e,#5f9a4c,#2c7f8c,#7a3f93,#d9482b)', '#fff1d0', '#ffb52e', '#c23f78'], css: `
:root{--ink:#2a1230;--cream:#fff1d0;--cream-hi:#fffbe9;--cream-lo:#c98a4b;--amber:#ffb52e;--violet:#8a47a3;--text:#fff1d0;--dim:#e6c3a6;--panel:#2a1230;--opt:#55295f;--well:#160718;--edge:#160718;--card:#6a3558}
#app{isolation:isolate;background:repeating-conic-gradient(from 20deg at 21% 30%,#d9482b 0 12deg,#f08a24 12deg 24deg,#f7bf3e 24deg 36deg,#5f9a4c 36deg 48deg,#2c7f8c 48deg 60deg,#7a3f93 60deg 72deg)}#app::before{content:"";position:absolute;inset:0;z-index:-1;background:#2a1230a8}
.tv{background:#2a1230;border-radius:20px;box-shadow:0 0 0 3px #ffcf5e}.panel{border-radius:18px}
.cap{border-radius:14px}.cap.pad{background:#fff1d0;border-radius:22px;box-shadow:inset 0 -6px 0 #f1cf94,0 5px 0 #b3502c}.cap.pad.top{background:#ffdf9f}.pad small{color:#a3461f}.pad b{color:#4b1c3d}
.cap.pad:nth-child(4n+1){box-shadow:inset 0 -6px 0 #f1cf94,0 5px 0 #2c7f8c}.cap.pad:nth-child(4n+2){box-shadow:inset 0 -6px 0 #f1cf94,0 5px 0 #5f9a4c}.cap.pad:nth-child(4n+3){box-shadow:inset 0 -6px 0 #f1cf94,0 5px 0 #d9862b}.cap.pad.down{background:#ffb52e}
.cap.spice{border-radius:22px;background:#b83570;box-shadow:inset 0 3px 0 #e673a3,0 4px 0 #6f1c49}.spice small{color:#ffe0ec}
.bar button{border-radius:16px;box-shadow:0 4px 0 #0006}.bar button:nth-child(1){background:#1f6f7a}.bar button:nth-child(2){background:#7d3c96}.bar button:nth-child(3){background:#a8560c}.bar button:nth-child(4){background:#b5332a}.bar button:nth-child(5){background:#477a30}.bar button:nth-child(6){background:#5b4a68}
.stick .ring{background:repeating-conic-gradient(#3b1a44 0 22.5deg,#4b2456 22.5deg 45deg);box-shadow:0 0 0 3px #ffcf5e}.stick span,.modbox em{color:#ffe3ab}.stick .knob{background:radial-gradient(circle,#fff1d0 0 16%,#ffb52e 17% 34%,#e4572e 35% 52%,#8a47a3 53%)}
#mod{border-radius:15px;background:#2a1230}#mod i{border-radius:12px;background:#ffb52e}` },
  pocket: { name: 'Pocket synth', sw: ['#e2dbc9', '#f8f5ec', '#ff7a1f', '#36352f'], css: `
:root { --n-low: #4f7a2c; }
:root{--ink:#d9d2bf;--text:#2d2b26;--dim:#5f5a4f;--cream-lo:#a9a18c;--amber:#ff7a1f;--violet:#4a483f;--panel:#e6dfce;--opt:#faf7ef;--well:#c4bca8;--edge:#b0a893;--card:#d3cbb8}
#app{background:radial-gradient(circle at 12px 12px,#8d8776 0 3px,#0000 4px),radial-gradient(circle at calc(100% - 12px) 12px,#8d8776 0 3px,#0000 4px),radial-gradient(circle at 12px calc(100% - 12px),#8d8776 0 3px,#0000 4px),radial-gradient(circle at calc(100% - 12px) calc(100% - 12px),#8d8776 0 3px,#0000 4px),linear-gradient(#ebe5d5,#d8d0bc)}
.lcd{color:#f3ead0}.tv{background:#26251f;border-radius:10px;box-shadow:0 1px 0 #fff,0 0 0 1px #b3ab96}.panel{box-shadow:0 0 0 1px #b9b19c}.card small{color:#5f5a4f}
.cap{background:#f8f5ec;border-radius:7px;box-shadow:0 0 0 1px #b9b19c,0 4px 0 #b0a893}.cap.pad{background:#f8f5ec;border-radius:7px;box-shadow:0 0 0 1px #b9b19c,0 4px 0 #b0a893,0 7px 7px #0002}.cap.pad.top{background:#cfc8b6}.pad b{color:#26251f;-webkit-text-stroke:0}.pad small{color:#5f5a4d}.cap.pad.down{background:#ff7a1f}
.cap.spice{background:#36352f;border-radius:7px;box-shadow:0 4px 0 #14130f,0 7px 7px #0003}.spice small{color:#ff9a55}
.bar button{background:#ebe5d5;color:#2d2b26;border-radius:6px;box-shadow:0 0 0 1px #b9b19c,inset 0 4px 0 var(--t),0 3px 0 #b0a893;padding-top:5px}
.cap.rec{background:#e2402b}#btnCatch{background:#36352f;color:#fff;box-shadow:0 4px 0 #14130f}
.stick .ring{background:#c9c2b0;box-shadow:inset 0 2px 5px #0004,0 1px 0 #fff}.stick span{color:#4b483e}.stick span.good{color:#a84200}.stick span.on{color:#c74e00}.stick .knob{background:radial-gradient(circle at 42% 32%,#55534a,#2a2924 60%);box-shadow:0 5px 8px #0006}.dpad i{background:#c9c2b0}
#mod{background:#b5ad99;box-shadow:inset 0 2px 4px #0005}#mod i{background:linear-gradient(#ff9a55 0 45%,#fff 45% 55%,#ff7a1f 55%);box-shadow:0 2px 2px #0005}` },
  night: { name: 'Night', sw: ['linear-gradient(120deg,#5a3423,#120d1c 60%,#33224f)', '#463e55', '#ffb45c', '#5c3a80'], css: `
:root{--ink:#120d1c;--text:#e9e4f5;--dim:#b3a9cc;--amber:#ffb45c;--violet:#7a4fa8;--panel:#1b1429f5;--opt:#352b48;--well:#0b0812;--edge:#0b0812;--card:#3b304f}
#app{background:radial-gradient(120% 90% at 18% 30%,#c8702f55,#0000 60%),radial-gradient(90% 90% at 90% 90%,#5b3c9a66,#0000 65%),radial-gradient(80% 70% at 75% 0,#2f7d6a4d,#0000 60%),#120d1c}
.tv{background:#0006;padding:3px;border-radius:18px;box-shadow:0 0 0 1px #ffffff24,0 0 40px #ff9a4a33}.glass{border-radius:15px}.panel{border-radius:18px;box-shadow:inset 0 0 0 1px #ffffff20}.opt{border-radius:10px}
.cap{background:#ffffff1c;color:#fff;border-radius:14px;box-shadow:inset 0 0 0 1px #ffffff2b}.cap[aria-pressed=true]{background:#ffb45c;color:#2a1204}
.cap.pad{background:linear-gradient(#ffffff24,#ffffff12);color:#fff;border-radius:18px;box-shadow:inset 0 0 0 1px #ffffff2b,0 6px 18px #0005}.cap.pad.top{background:linear-gradient(#ffffff17,#ffffff0a)}.pad small{color:#c9bfe0}.pad .tags{color:#ffc680}.pad:not([data-hint=""])::before{background:#ffb45c;box-shadow:0 0 10px #ffb45c;border-radius:3px}
.cap.pad.down{background:linear-gradient(#ffc070,#f0832a);color:#2a1204;box-shadow:0 0 34px #ff9a3caa}.pad.down small{color:#5d2b08}
.cap.spice{background:linear-gradient(#a86ae05c,#7a3fc03d);border-radius:18px;box-shadow:inset 0 0 0 1px #c79aff66,0 0 18px #9a5be033}.spice small{color:#d9bfff}
.bar button{background:#ffffff14;border-radius:14px;box-shadow:inset 0 0 0 1px #ffffff20}.bar small{color:#ffcf94}
.cap.rec{background:#e0503a;box-shadow:0 0 16px #e0503a66}#btnCatch,#btnPlay.on{background:#7fc45a;color:#10200a;box-shadow:0 0 16px #7fc45a55}
.stick .ring{background:#ffffff0d;box-shadow:inset 0 0 0 1px #ffffff26}.stick span{color:#b9aed4}.stick .knob{background:radial-gradient(circle at 38% 30%,#ffd9a0,#f08a35 45%,#a2439a 90%);box-shadow:0 0 30px #f08a3577}
#mod{background:#ffffff12;border-radius:15px;box-shadow:inset 0 0 0 1px #ffffff26}#mod i{border-radius:12px;background:#ffb45c;box-shadow:0 0 14px #ffb45c88}` },
  dotmatrix: { name: 'Dot matrix', sw: ['#c3c1b8', '#9bab2f', '#1d3a1c', '#8f1d53'], css: `
    :root { --n-hi: #173016; --n-mid: #7a1746; --n-low: #1f4416; --n-txt: #d2de6a; }
:root{--ink:#b9b7ae;--text:#17301a;--dim:#3a5a2a;--cream:#9bab2f;--cream-hi:#b8c64a;--cream-lo:#5d6f1f;--amber:#23461f;--violet:#8f1d53;--panel:#a3b334;--opt:#8a9b28;--well:#6d7f20;--edge:#5d6f1f;--card:#8a9b28;--onam:#d2de6a}
#app{background:linear-gradient(115deg,#0000 0 86%,#a19f96 86% 86.6%,#0000 86.6% 88%,#a19f96 88% 88.6%,#0000 88.6% 90%,#a19f96 90% 90.6%,#0000 90.6%),linear-gradient(#d2d0c7,#b9b7ae)}
.tv{background:#565662;border-radius:9px 9px 30px 9px;box-shadow:0 2px 0 #ecebe4}.lcd{color:#f0ecd0}.lcd #chord{color:#cfe05a}.panel{box-shadow:0 0 0 6px #565662;border-radius:3px}
.cap{background:#5b5b66;color:#eceae0;border-radius:18px;box-shadow:0 4px 0 #34343c}.cap[aria-pressed=true]{background:#8f1d53;color:#fff}
.cap.pad{background:repeating-linear-gradient(#0000 0 3px,#5d6f1f1f 3px 4px),#9bab2f;color:#17301a;border-radius:3px;box-shadow:inset 0 0 0 3px #17301a,inset 0 0 0 6px #b0c03e,0 5px 0 #6d6d63}.cap.pad.top{background:repeating-linear-gradient(#0000 0 3px,#17301a26 3px 4px),#8a9b28}.pad small,.pad .tags{color:#17301a}.pad:not([data-hint=""])::before{background:#17301a}
.cap.pad.down{background:#17301a;color:#c8d850;box-shadow:inset 0 0 0 3px #17301a,inset 0 0 0 6px #5d6f1f}.pad.down small{color:#c8d850}
.cap.spice{background:#8f1d53;border-radius:24px;box-shadow:inset 0 3px 0 #b8447b,0 4px 0 #561031}.spice small{color:#ffd3e6}.cap.spice.down{background:#17301a;color:#c8d850}.spice.down small{color:#c8d850}
.bar button{background:#5b5b66;color:#f2f0e6;border-radius:14px;box-shadow:0 4px 0 #34343c}.bar button[aria-expanded=true]{box-shadow:inset 0 0 0 3px #c8d850}
.cap.rec{background:#8f1d53;box-shadow:0 4px 0 #561031}#btnCatch,#btnPlay.on{background:#23461f;color:#d2de6a}.opt.go,.opt.idea{background:#23461f;color:#d2de6a}
.stick .ring{background:#a5a39a;box-shadow:inset 0 3px 5px #0005}.stick span,.modbox em{color:#26262c}.stick span.good{color:#7a1445}.stick span.on{color:#8f1d53}.stick .knob{background:radial-gradient(circle at 42% 32%,#5b5b66,#26262c 62%);box-shadow:0 5px 0 #17171b}.dpad i{background:#a5a39a}
.card.sel{background:#23461f;color:#d2de6a}.card small,.card.sel small{color:inherit}.card.lock small::after,.card.sel.lock small::after{color:inherit}#mod{background:#83827a}#mod i{background:#8f1d53}` },
  neon: { name: 'Neon grid', sw: ['linear-gradient(#0b0620 55%,#ff3d9a 56%,#2a0a4a 60%)', '#160b33', '#ff3d9a', '#0f4a5c'], css: `
:root{--ink:#0b0620;--text:#e6f7ff;--dim:#9fb6e0;--amber:#ff5cab;--violet:#4a1d8a;--panel:#100729f7;--opt:#24124a;--well:#050210;--edge:#050210;--card:#2b1656}
#app{background:linear-gradient(#0b0620 0 52%,#ff3d9a 52% 52.5%,#0000 52.5%),repeating-linear-gradient(90deg,#0000 0 46px,#ff3d9a40 46px 48px),repeating-linear-gradient(#0000 0 22px,#ff3d9a40 22px 24px),linear-gradient(#0b0620 50%,#320c55)}
.tv{background:#0b0620;border-radius:6px;box-shadow:0 0 0 2px #35e0ff,0 0 22px #35e0ff66}.lcd #chord{color:#ff8ac4}.panel{border-radius:4px;box-shadow:0 0 0 2px #35e0ff99}
.cap{background:#160b33;color:#bdf3ff;border-radius:4px;box-shadow:inset 0 0 0 2px #35e0ff}.cap[aria-pressed=true]{background:#35e0ff;color:#04202a}
.cap.pad{background:#140a30;color:#fff;border-radius:4px;box-shadow:inset 0 0 0 2px #ff5cab,0 0 14px #ff3d9a55}.cap.pad.top{background:#140a30;box-shadow:inset 0 0 0 2px #a56bff,0 0 14px #8a4dff55}.pad small{color:#b9c8f2}.pad .tags{color:#ffe45c}.pad:not([data-hint=""])::before{background:#ffe45c;box-shadow:0 0 9px #ffe45c}
.cap.pad.down{background:#ff5cab;color:#2b0418;box-shadow:0 0 34px #ff3d9acc}.pad.down small{color:#4d0a2e}
.cap.spice{background:#07222e;color:#c8f7ff;border-radius:4px;box-shadow:inset 0 0 0 2px #35e0ff,0 0 14px #35e0ff44}.spice small{color:#7fe6fa}.cap.spice.down{background:#35e0ff;color:#04202a}
.bar button{background:#160b33;border-radius:4px;box-shadow:inset 0 -3px 0 #a56bff}.bar small{color:#8feaff}
.cap.rec{background:#ff3355;color:#fff;box-shadow:0 0 14px #ff335588}#btnCatch,#btnPlay.on{background:#3dffa8;color:#03281a;box-shadow:0 0 14px #3dffa866}
.stick .ring{background:#0f0726;box-shadow:inset 0 0 0 2px #a56bff,0 0 16px #8a4dff66}.stick span{color:#c6b4f5}.stick span.good{color:#ffe45c}.stick .knob{background:linear-gradient(#ffe45c,#ff8a4c 45%,#ff3d9a 46% 54%,#0b0620 54% 58%,#ff3d9a 58% 68%,#0b0620 68% 72%,#c02bb0 72%);box-shadow:0 0 24px #ff3d9a88}
#mod{background:#0f0726;box-shadow:inset 0 0 0 2px #35e0ff}#mod i{background:#35e0ff;left:5px;right:5px}` },
  mushroom: { name: 'Mushroom', sw: ['#2f4526', '#f3e8cf', '#ffb73d', '#c5321f'], css: `
:root{--ink:#1f2f1a;--cream:#f3e8cf;--cream-hi:#fffaea;--cream-lo:#a08c62;--amber:#ffb73d;--violet:#8c3b2c;--text:#f3ead2;--dim:#b9c79c;--panel:#22331c;--opt:#3d5631;--well:#131f0f;--edge:#131f0f;--card:#4b5a34}
#app{background:radial-gradient(circle at 8% 92%,#5d7d3c 0 5%,#0000 5.3%),radial-gradient(circle at 34% 103%,#4a6a30 0 9%,#0000 9.3%),radial-gradient(circle at 97% 4%,#54743a 0 6%,#0000 6.3%),radial-gradient(#6b8c4433 1.5px,#0000 2px) 0 0/17px 17px,linear-gradient(#3b5530,#24371d)}
.tv{background:#4a3220;border-radius:26px 22px 24px 20px;box-shadow:0 0 0 3px #7b5735,0 0 0 5px #2b1c10}.glass{border-radius:18px}.panel{border-radius:18px;box-shadow:0 0 0 3px #7b5735}
.cap{border-radius:46% 46% 38% 38%}.cap.pad{background:repeating-linear-gradient(90deg,#0000 0 11px,#cdbb8f3d 11px 12px),#f3e8cf;border-radius:30px 30px 14px 14px;box-shadow:inset 0 4px 0 #fffaea,inset 0 -8px 0 #d6c597,0 5px 0 #8a7448}.cap.pad.top{background:repeating-linear-gradient(90deg,#0000 0 11px,#b39e6c3d 11px 12px),#e2d2aa}.pad small{color:#5b5a2c}.cap.pad.down{background:#ffb73d}
.cap.spice{background:radial-gradient(circle at 9% 34%,#fff3df 0 8px,#0000 9px),radial-gradient(circle at 17% 84%,#fff3df 0 5px,#0000 6px),radial-gradient(circle at 91% 30%,#fff3df 0 7px,#0000 8px),radial-gradient(circle at 84% 86%,#fff3df 0 6px,#0000 7px),#b52c1b;border-radius:40px 40px 14px 14px;box-shadow:inset 0 3px 0 #e0604a,0 4px 0 #6b160c}.spice small{color:#ffe3d4}.cap.spice.down{background:#ffb73d}
.bar button{background:#4a3220;border-radius:14px 14px 8px 8px;box-shadow:inset 0 5px 0 var(--t),0 4px 0 #1d1209;padding-top:5px}.bar small{color:#e9d6b0}
#btnCatch{background:#8fbf4f}.stick .ring{background:radial-gradient(circle,#0000 0 30%,#5d412933 30% 32%,#0000 32% 45%,#5d412966 45% 47%,#0000 47%),#38261a;box-shadow:0 0 0 3px #7b5735}.stick span{color:#d9c79c}
.stick .knob{background:radial-gradient(circle at 34% 28%,#fff3df 0 11%,#0000 12%),radial-gradient(circle at 70% 40%,#fff3df 0 8%,#0000 9%),radial-gradient(circle at 44% 70%,#fff3df 0 10%,#0000 11%),radial-gradient(circle at 40% 30%,#e8543c,#b0281a 70%);box-shadow:0 5px 0 #5e130a}
#mod{background:#38261a;box-shadow:0 0 0 2px #7b5735;border-radius:14px}#mod i{background:#c5321f;border-radius:12px 12px 5px 5px}.modbox em{color:#dbe3bd}` },
  zine: { name: 'Zine', sw: ['radial-gradient(#111 25%,#f4f1e8 27%) 0 0/5px 5px', '#fff', '#ffe14a', '#111'], css: `
    :root { --n-hi: #111; --n-mid: #c4402c; --n-low: #3f7a34; --n-txt: #fff; }
:root{--ink:#f4f1e8;--text:#111;--dim:#444;--cream:#fff;--cream-hi:#fff;--cream-lo:#111;--amber:#ffe14a;--violet:#111;--panel:#fff;--opt:#fff;--well:#cfcbc0;--edge:#111;--card:#e6e2d6}
#app{background:radial-gradient(#111 24%,#0000 26%) 0 0/7px 7px,#f4f1e8}
.tv{background:#111;border-radius:0;box-shadow:0 0 0 3px #fff,0 0 0 6px #111;transform:rotate(-.5deg)}.glass{border-radius:0}.lcd{color:#fff}.lcd #chord{color:#ffe14a}
.cap{background:#fff;color:#111;border-radius:2px;box-shadow:inset 0 0 0 3px #111,3px 4px 0 #111}.cap.down,.cap:active,.cap[aria-pressed=true]{box-shadow:inset 0 0 0 3px #111}
.cap.pad{background:#fff;border-radius:2px;box-shadow:inset 0 0 0 3px #111,4px 5px 0 #111}.cap.pad.top{background:repeating-linear-gradient(135deg,#e2ded2 0 2px,#fff 2px 6px)}.pad b{background:inherit;color:#111;font-weight:700}.pad small{color:#333}.pad .tags{color:#a5201a}.pad:not([data-hint=""])::before{background:#a5201a}
.cap.pad.down,.cap.spice.down{background:#ffe14a;color:#111;box-shadow:inset 0 0 0 3px #111}
.cap.spice{background:#111;color:#fff;border-radius:2px;box-shadow:0 0 0 2px #fff,3px 5px 0 1px #a5201a}.spice small{color:#ffe14a}
.bar button{background:#fff;color:#111;border-radius:0;box-shadow:inset 0 0 0 2px #111,2px 3px 0 #111}.bar button:nth-child(even){transform:rotate(1deg)}.bar button[aria-expanded=true]{background:#ffe14a}
.cap.rec{background:#d5362c;color:#fff}#btnCatch,#btnPlay.on{background:#ffe14a;color:#111;box-shadow:inset 0 0 0 3px #111,3px 4px 0 #111}
.panel{border-radius:0;box-shadow:inset 0 0 0 3px #111}.opt,select,.card{border-radius:0;box-shadow:inset 0 0 0 2px #111}.opt.go,.opt.out{background:#111;color:#ffe14a}.opt.out.on{background:#ffe14a;color:#111}.opt.idea{background:#e6e2d6;color:#111}.card small{color:#444}.card.sel{background:#ffe14a}
.stick .ring{background:#fff;box-shadow:inset 0 0 0 3px #111,3px 4px 0 #111}.stick span{color:#333}.stick span.good{color:#a5201a}.stick span.on{color:#111}.stick .knob{background:repeating-radial-gradient(circle,#111 0 5px,#fff 5px 8px);box-shadow:0 0 0 3px #111}.dpad i{background:#111}
#mod{background:#fff;border-radius:0;box-shadow:inset 0 0 0 3px #111}#mod i{background:#111;left:6px;right:6px;bottom:6px;border-radius:0}.modbox em{background:#fff;color:#111;padding:1px 2px}` },
  cassette: { name: 'Cassette', sw: ['#9fd0c8', '#fff6e6', '#ff7f66', '#33617a'], css: `
:root { --n-hi: #e0573f; --n-low: #3a7448; }
:root{--ink:#8cc2ba;--text:#21404f;--dim:#476472;--cream:#fff6e6;--cream-hi:#fff;--cream-lo:#c4a98d;--amber:#ff8a70;--violet:#33617a;--panel:#e4f1ea;--opt:#fff6e6;--well:#a9cdc5;--edge:#8fb9b1;--card:#cfe4dc}
#app{background:linear-gradient(#0000 78%,#ff7f66 78% 82%,#ffc36b 82% 86%,#fff6e6 86% 90%,#0000 90%),linear-gradient(#aed9d1,#8cc2ba)}
.tv{background:#21404f;border-radius:12px;box-shadow:0 0 0 3px #fff6e6,0 5px 0 2px #6ba39a}.lcd{color:#fff6e6}.panel{box-shadow:0 0 0 3px #fff6e6}.card small{color:#476472}
.cap{background:#fff6e6;color:#21404f;border-radius:9px;box-shadow:0 4px 0 #5b938a}.cap.pad{background:linear-gradient(#ff7f66 0 9px,#fff6e6 9px calc(100% - 13px),#ffc36b calc(100% - 13px) calc(100% - 7px),#ff7f66 calc(100% - 7px));border-radius:10px;box-shadow:0 5px 0 #5b938a}.cap.pad.top{background:linear-gradient(#33617a 0 9px,#fdeed3 9px calc(100% - 13px),#7fb8ae calc(100% - 13px) calc(100% - 7px),#33617a calc(100% - 7px))}.pad small{color:#476472}.pad .tags{color:#a83a22}.pad:not([data-hint=""])::before{background:#fff6e6;height:4px;top:2px}
.cap.pad.down{background:#ff8a70;color:#2d120b}.pad.down small{color:#55201a}
.cap.spice{background:#33617a;color:#fff6e6;border-radius:10px;box-shadow:inset 0 3px 0 #5588a2,0 4px 0 #1b3a4b}.spice small{color:#ffd79b}
.bar button{background:#fff6e6;color:#21404f;border-radius:9px;box-shadow:inset 0 -5px 0 var(--t),0 4px 0 #5b938a;padding-bottom:5px}
.cap.rec{background:#e2523c;color:#fff}#btnCatch{background:#ffc36b;color:#4a2b06;box-shadow:0 4px 0 #b57e2f}
.stick .ring{background:#21404f;box-shadow:0 0 0 3px #fff6e6}.stick span{color:#cfe4dc}.stick span.good{color:#ffc36b}.stick .knob{background:radial-gradient(circle,#21404f 0 20%,#0000 21%),repeating-conic-gradient(#21404f 0 14deg,#fff6e6 14deg 60deg);box-shadow:0 0 0 4px #fff6e6}.dpad i{background:#21404f}
#mod{background:#21404f;box-shadow:0 0 0 2px #fff6e6}#mod i{background:#ff7f66}.modbox em{color:#21404f}` },
  lava: { name: 'Lava lamp', sw: ['radial-gradient(circle at 30% 70%,#ff6a2a 30%,#4a0f3f 32%)', '#ff9a5c', '#ffe27a', '#d6246e'], css: `
:root{--ink:#3a0a35;--cream:#ffc39a;--cream-hi:#ffe3c9;--cream-lo:#a13d33;--amber:#ffd75e;--violet:#a3226e;--text:#ffe9d6;--dim:#e7a9b4;--panel:#3d0b38f7;--opt:#6b1d55;--well:#22041f;--edge:#22041f;--card:#7a2a55}
#app{background:radial-gradient(22% 34% at 12% 96%,#ff7a2e 0 98%,#0000),radial-gradient(11% 17% at 33% 66%,#ff5a3c 0 97%,#0000),radial-gradient(18% 30% at 47% 4%,#ff5a3c 0 98%,#0000),radial-gradient(20% 30% at 93% 100%,#ff7a2e 0 98%,#0000),radial-gradient(9% 15% at 78% 9%,#ff8f45 0 97%,#0000),linear-gradient(#7a1560,#3a0a35)}
.tv{background:#2a0626;border-radius:30px;box-shadow:0 0 0 3px #ffb06b}.glass{border-radius:23px}.panel{border-radius:26px}.opt{border-radius:16px}
.cap{background:#ffb98a;color:#3d0b38;border-radius:20px;box-shadow:inset 0 3px 5px #fff6,0 4px 10px #22041f99}.cap.pad{background:radial-gradient(120% 90% at 50% 0,#ffd3a8,#ff9a5c 75%);color:#3d0b38;border-radius:38px;box-shadow:inset 0 4px 8px #fff7,inset 0 -8px 12px #d6482b66,0 6px 12px #22041f99}.cap.pad.top{background:radial-gradient(120% 90% at 50% 0,#ffb79a,#f5705a 75%);border-radius:34px}.pad small,.pad .tags{color:#5e0f3a}.pad:not([data-hint=""])::before{background:#8a124a;border-radius:3px}
.cap.pad.down,.cap.spice.down{background:#ffe27a;box-shadow:0 0 30px #ffd75ecc}
.cap.spice{background:radial-gradient(120% 90% at 50% 0,#dd3b80,#ad1758 75%);color:#fff;border-radius:30px;box-shadow:inset 0 3px 6px #fff4,0 5px 10px #22041f99}.spice small{color:#ffdbe6}
.bar button{background:#5a1249;border-radius:22px;box-shadow:inset 0 0 0 2px #ffb06b88}.bar small{color:#ffcf9e}
.cap.rec{background:#e02a3c;color:#fff}#btnCatch{background:#b8dc5c;color:#23300a}#btnPlay.on{background:#b8dc5c}
.stick .ring{background:#2a0626;box-shadow:0 0 0 3px #ffb06b}.stick span{color:#ffc9b0}.stick .knob{background:radial-gradient(circle at 40% 30%,#fff0b8,#ff9a3c 40%,#e0306a 85%);box-shadow:0 0 22px #ff7a2e99}
#mod{border-radius:15px;background:#2a0626;box-shadow:0 0 0 2px #ffb06b}#mod i{border-radius:12px;background:#ff8f45}.modbox em{color:#ffe3c9}` },
  rack: { name: 'Studio rack', sw: ['#17181a', '#3b3e42', '#5dff8a', '#1f4a6b'], css: `
:root{--ink:#101113;--cream:#c9cdd2;--cream-hi:#eef1f4;--cream-lo:#53585e;--amber:#5dff8a;--violet:#1f4a6b;--text:#e4e8ec;--dim:#a2a9b1;--panel:#17191b;--opt:#30343a;--well:#060708;--edge:#060708;--card:#30343a;--onam:#04240f}
#app{background:radial-gradient(circle at 7px 14px,#8b9198 0 3px,#0000 4px),radial-gradient(circle at calc(100% - 7px) 14px,#8b9198 0 3px,#0000 4px),radial-gradient(circle at 7px calc(100% - 14px),#8b9198 0 3px,#0000 4px),radial-gradient(circle at calc(100% - 7px) calc(100% - 14px),#8b9198 0 3px,#0000 4px),repeating-linear-gradient(90deg,#ffffff05 0 1px,#0000 1px 3px),linear-gradient(#26282b,#141517)}
.tv{background:#050606;border-radius:4px;box-shadow:0 0 0 1px #4b5056}.glass{border-radius:2px}.panel{border-radius:4px;box-shadow:0 0 0 1px #4b5056}.opt,.card{border-radius:3px}
.cap{background:linear-gradient(#4a4f55,#34383d);color:#eef1f4;border-radius:4px;box-shadow:inset 0 1px 0 #7a8188,0 3px 0 #0a0b0c}.cap[aria-pressed=true]{color:#04240f}
.cap.pad{background:linear-gradient(#484d53,#33373c);color:#fff;border-radius:5px;box-shadow:inset 0 1px 0 #7a8188,inset 0 0 0 1px #0a0b0c,0 4px 0 #0a0b0c}.cap.pad.top{background:linear-gradient(#383c41,#282b2f)}.pad small{color:#b6bdc5}.pad .tags{color:#ffca5c}.pad:not([data-hint=""])::before{background:#ffb52e;box-shadow:0 0 8px #ffb52e}
.cap.pad.down{background:linear-gradient(#8bffad,#3fd86d);color:#04240f;box-shadow:0 0 26px #5dff8a88}.pad.down small{color:#0a4320}
.cap.spice{background:linear-gradient(#2c6791,#1f4a6b);border-radius:5px;box-shadow:inset 0 1px 0 #6fa9d2,0 4px 0 #0a0b0c}.spice small{color:#bfe2fb}
.bar button{background:#1c1e21;border-radius:3px;box-shadow:inset 0 0 0 1px #4b5056,inset 0 -3px 0 var(--t)}.bar small{color:#8bffad}
.cap.rec{background:linear-gradient(#e5483b,#a92a20)}#btnCatch{background:linear-gradient(#ffc65c,#d9921c);color:#2b1a02}#btnPlay.on{background:#5dff8a;color:#04240f}
.stick .ring{background:#0b0c0d;box-shadow:inset 0 0 0 1px #4b5056}.stick .knob{background:conic-gradient(#5b6066,#c4c9ce,#5b6066,#c4c9ce,#5b6066);box-shadow:0 0 0 4px #1c1e21,0 6px 10px #000}.stick span.good{color:#ffca5c}
#mod{box-shadow:inset 0 0 0 1px #4b5056}#mod i{background:linear-gradient(#8b9198 0 45%,#fff 45% 55%,#5b6066 55%)}` },
};
let sheet; export function setSkin(id) {
  if (!sheet) { sheet = document.createElement('style'); document.head.append(sheet); }
  sheet.textContent = (SKINS[id] || SKINS.workshop).css; const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(); document.querySelector('meta[name=theme-color]')?.setAttribute('content', ink);
}
