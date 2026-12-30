import numpy as np
W={'stickL':(366,536),'dU':(240,355),'dL':(181,403),'dR':(287,409),'dD':(227,452),'create':(318,297),'apexL':(140,877),
   'stickR':(709,547),'tri':(876,360),'car':(796,430),'ron':(950,437),'cro':(872,509),'opt':(790,309),'apexR':(970,915)}
C={'stickL':(294,527),'dU':(202,365),'dL':(154,403),'dR':(240,406),'dD':(189,447),'create':(258,321),'apexL':(125,852),
   'stickR':(751,638),'tri':(897,496),'car':(828,543),'ron':(960,567),'cro':(892,620),'opt':(815,457),'apexR':(955,1035)}
def sim(names,aff=False):
    A=[];b=[]
    for n in names:
        x,y=C[n];X,Y=W[n]
        if aff:A+=[[x,y,1,0,0,0],[0,0,0,x,y,1]]
        else:A+=[[x,-y,1,0],[y,x,0,1]]
        b+=[X,Y]
    s=np.linalg.lstsq(np.array(A,float),np.array(b,float),rcond=None)[0]
    M=np.array([s[:3],s[3:]]) if aff else np.array([[s[0],-s[1],s[2]],[s[1],s[0],s[3]]])
    for n in names: print(n,np.round(M@[*C[n],1]-W[n],1),end=' ')
    print('\n',np.round(M,3)); return M
for s in 'LR':
    N=[n for n in W if n[-1]==s or (s=='L' and n in('dU','dL','dR','dD','create')) or (s=='R' and n in('tri','car','ron','cro','opt'))]
    if s=='R': N=[n for n in N if n not in('dR',)]
    else: N=['stickL','dU','dL','dR','dD','create','apexL']
    sim(N);sim(N,True)
