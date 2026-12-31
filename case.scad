// BP-01 wearable volume study B. Millimetres. Solid dummy only.
// Print face up. Use temporary straight bars or thread for fit only.
$fn=112;
D=40; L=46.5; W=21; H=12.5; bore=1.5; barY=L/2-1.45; aperture=31;
crownD=6.6; crownL=4; crownZ=5.9; crownA=0; guards=1; pushers=0;
module disc(z,d,h){translate([0,0,z]) cylinder(d=d,h=h);}
difference(){
union(){
disc(0,D-6,1.6);
disc(1.4,D,H-5.4);
translate([0,0,H-4.1]) cylinder(d1=D,d2=D,h=3.1);
disc( H-1.1,aperture,1.1);
rotate([0,0,crownA]){
if(guards)for(s=[-1,1])translate([D/2-2,s*(crownD/2+2.8),crownZ])scale([1,.65,1])cylinder(d=8,h=6,center=true);
translate([D/2-1,0,crownZ])rotate([0,90,0])cylinder(d=crownD,h=crownL+1);
if(pushers)for(s=[-1,1])rotate([0,0,s*asin((crownD/2+6.15)/(D/2))])translate([D/2-1,0,crownZ])rotate([0,90,0]){cylinder(d=2.5,h=4);translate([0,0,2.8])cylinder(d=3.5,h=1.7);}
}
for(a=[0,1],b=[0,1])scale([a?1:-1,b?1:-1,1])
hull(){
translate([W/2,11,1.5])cube([4.8,3,6.6]);
translate([W/2,L/2-1.9,0])cube([3.5,1.9,4.6]);
}
}
for(s=[-1,1])translate([-20,s*barY,2.55])rotate([0,90,0])cylinder(d=bore,h=40);
}
