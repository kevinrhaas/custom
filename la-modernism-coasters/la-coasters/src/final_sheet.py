"""Contact sheet of just the final set -> final-set/final-set.png"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from contact import tile, R, S, G, f0, f1, f2
from PIL import Image, ImageDraw
F=[('northrop-grumman','A','Northrop Grumman'),('hollywood-riviera','D','Hollywood Riviera'),('hall-of-records','B','LA County Hall of Records'),
   ('theme-building','C','Theme Building, LAX'),('norwalk-civic-center','F','Norwalk Civic Center'),('santa-monica-civic','A','Santa Monica Civic Auditorium'),
   ('stuart-building','C3','The Stuart Building')]
COLS=4; rows=2
sheet=Image.new('RGB',(COLS*S+(COLS+1)*G,90+rows*(S+70+G)),'white'); d=ImageDraw.Draw(sheet)
d.text((G,18),'LA landmark lattice coasters: the final set',fill=(20,20,20),font=f0)
d.text((G,60),'100 x 100 mm, 12 mm corners, 4 mm border, 4 mm TPU, 4 corner nubs. Print drink face down, no supports.',fill=(100,100,100),font=f2)
for i,(slug,o,name) in enumerate(F):
    x=G+(i%COLS)*(S+G); y=90+(i//COLS)*(S+70+G)
    d.text((x+2,y+4),name,fill=(20,20,20),font=f1)
    d.text((x+2,y+34),f'{slug}-{o}.stl',fill=(31,111,139),font=f2)
    sheet.paste(tile(f'{R}{slug}/{slug}-{o}_top.png'),(x,y+60))
sheet.save(R+'final-set/final-set.png'); print(sheet.size)
