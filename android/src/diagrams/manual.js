// Original numbers, not assumed current order numbers. Index position is the printed reference.
const whirlpoolHQ=(()=>{
 const source={id:'W10832209-A',provider:'Whirlpool',revision:'A',published:'2015-08-27',checkedAt:'2026-12-19',cacheArtwork:false}
 const model={number:'WTW5000DW1',brand:'Whirlpool',type:'Top-load washer',description:'White automatic washer',source}
 const sections=[
 [2,'Top & cabinet',`1 W10682737 Installation guide
1 W10740624 Service sheet
1 W10783951 Owner handbook
1 W10063044 Energy label
1 W10783949 Quick guide
2 W10768768 White washer top
3 W10027624 White lid
4 9724509 Lid stop
5 9740848 Screw
6 91770 Left lid hinge
6 54583 Right lid hinge
7 W10119872 Screw
8 W10714899 White lock strike
9 W10273971 Screw
10 W10192089 Bleach cup
11 W10688364 Cushion
12 21258 Hinge bearing
13 90016 Wiring clip
14 W10682535 Lid latch
15 8281163 Stainless screw
16 W10339879 Cable fastener
17 W10676680 White housing
18 W10724131 Front channel
19 W10512626 Rear cabinet brace
20 1157158 Screw
21 W10786886 Internal drain line
22 W10687506 Adjustable foot
23 W10612644 Back panel
24 356138 Hose clamp
25 W10142728 Screw
26 W10648853 Wiring cover
27 3400076 Screw
28 W10684258 Hinge pad
29 W10221546 External drain line
30 W10280024 Drain elbow
31 W10142630 Hose clamp
32 8564458 Cushion`],
 [4,'Console & water inlet',`1 W10607406 Front console
2 8536939 Spring retainer
3 W10520782 Left console cap
4 W10520780 Right console cap
5 8312709 Console fastener
6 W10803586 Main controller
7 W10641340 Console back
8 1157158 Screw
9 W10285512 Temperature selector
10 90767 Screw
11 W10737739 Supply cord
12 3400076 Screw
13 W10576634 Timer dial
14 W10576636 Control dial
15 W10285518 Five-position selector
16 W10694680 Upper wiring
17 W10701459 Fill valve assembly
18 W10678671 Valve wiring
19 W10596298 Start button
20 W10598040 Button grommet
21 W10285511 Two-position selector
22 W10786100 Jumper wiring`],
 [6,'Basket & tub',`1 W10609549 Washplate cap
2 W10625252 Screw
3 W10005430 Wire clamp
4 W10578859 Tub rim
5 8533943 Screw
6 W10609476 Washplate
7 8533953 Screw
8 W10396887 Basket hub
9 W10402178 Drive retainer
10 W10267532 Cable fastener
11 W10586077 Inner basket
12 W10512161 Outer tub
13 W10236981 Pressure tube
14 W10215093 Pump filter
15 8533928 Stainless screw
16 W10748956 Suspension dampers
17 W10583768 Suspension ball set
18 W10256551 Upper bushing set
19 W10777952 Lower wiring`],
 [8,'Gearcase, motor & pump',`1 W10727777 Drain pump
2 W10004910 Screw
3 W10763259 Pump inlet hose
4 8317496 Hose clamp
5 W10006481 Transmission
6 W10249633 Screw
7 W10006487 Drive motor
8 W10094780 Screw
9 W10721967 Splutch
10 W10604214 Nut
11 W10006384 Drive belt
12 W10597177 Shifter
13 9741052 Screw
14 W10625046 Run capacitor
15 357640 Screw
16 W10427633 Pulley guard
17 W10637932 Heat guard`]]
 const parts=new Map(),diagrams=sections.map(([page,name,table])=>({
  page,name,id:source.id+'-'+page,verified:true,refs:table.split('\n').map(line=>{
   const [ref,sku,...description]=line.split(' ')
   parts.set(sku,{sku,description:description.join(' '),source:source.id})
   return {ref,sku}
  })
 }))
 return {model,parts,diagrams,offers:new Map(),replacements:new Map(),images:new Map()}
})()
