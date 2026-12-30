from mh import *
m='macrodetails/'
def mac(g,mus,wei,anc):
    T={}
    for a,k in anc.items(): T[m+f'{a}-{g}-young']=k
    for mu,a in mus.items():
        for w,b in wei.items(): T[m+f'universal-{g}-young-{mu}muscle-{w}weight']=a*b
    return T
SARAH={**mac('female',{'average':.4,'max':.6},{'average':.6,'min':.4},{'caucasian':1}),
 'head/head-oval':.4,'eyes/*-eye-scale-incr':.15,'eyes/*-eye-height2-decr':.3,'eyes/*-eye-height1-decr':.2,'head/head-fat-decr':.15,'chin/chin-triangle':.25,'nose/nose-scale-depth-decr':.2,'nose/nose-point-up':.2,'nose/nose-scale-horiz-decr':.3,'mouth/mouth-angles-up':.35,'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-upperlip-volume-incr':.3,'cheek/*-cheek-bones-incr':.4}
ALEX={**mac('male',{'average':.55,'max':.45},{'average':.35,'min':.65},{'caucasian':.75,'african':.12,'asian':.13}),
 'head/head-rectangular':.35,'head/head-fat-decr':.45,'head/head-scale-horiz-decr':.25,'nose/nose-scale-depth-incr':.35,'nose/nose-hump-incr':.25,'nose/nose-scale-horiz-decr':.2,'cheek/*-cheek-bones-incr':.5,'cheek/*-cheek-volume-decr':.4,'mouth/mouth-angles-up':.4,'chin/chin-prominent-incr':.2,'eyes/*-eye-height2-decr':.25}
# two friends. Dr. Schmutz: tall and lean, long face, dark blond hair tied to a bun, reddish beard, blue eyes. T-Bro: broader face, short greying hair and beard
SCHMUTZ={**mac('male',{'average':.6,'max':.4},{'average':.45,'min':.55},{'caucasian':1}),
 'head/head-oval':.25,'head/head-rectangular':.25,'head/head-fat-decr':.35,'head/head-scale-horiz-decr':.18,'head/head-scale-vert-incr':.20,'nose/nose-scale-depth-incr':.30,'nose/nose-scale-horiz-decr':.10,'nose/nose-hump-incr':.10,'cheek/*-cheek-bones-incr':.35,'cheek/*-cheek-volume-decr':.25,'mouth/mouth-angles-up':.4,'chin/chin-prominent-incr':.25,'eyes/*-eye-height2-decr':.35,'eyes/*-eye-height1-decr':.15}
TBRO={**mac('male',{'average':.5,'max':.5},{'average':.75,'min':.25},{'caucasian':1}),
 'head/head-rectangular':.45,'head/head-fat-decr':.10,'nose/nose-scale-depth-incr':.25,'nose/nose-scale-horiz-incr':.10,'nose/nose-hump-incr':.12,'cheek/*-cheek-bones-incr':.25,'cheek/*-cheek-volume-decr':.10,'mouth/mouth-angles-up':.3,'chin/chin-prominent-incr':.20,'eyes/*-eye-height2-decr':.35}
MEN={'alex':ALEX,'schmutz':SCHMUTZ,'tbro':TBRO}
