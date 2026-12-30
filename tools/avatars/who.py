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
