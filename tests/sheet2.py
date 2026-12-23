import sys,glob; from PIL import Image
f=sorted(glob.glob('/home/user/horroric-dream-mansion/screenshots/*.png')); S=Image.new('RGB',(1920,540*((len(f)+1)//2)))
for i,k in enumerate(f): S.paste(Image.open(k).convert('RGB').resize((960,540),3),((i%2)*960,(i//2)*540))
S.save('/home/user/horroric-dream-mansion/tests/shots/sheet.png')
