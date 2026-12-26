from skel import *
H,T=bones(person(sex='male',race={'caucasian':1},age=.12,muscle=.66,weight=.45,height=.6,prop=.6))
leg=np.linalg.norm(H[IDX['shinL']]-H[IDX['thighL']])+np.linalg.norm(H[IDX['footL']]-H[IDX['shinL']])
