import sys; from PIL import Image
d='/home/user/horroric-dream-mansion/tests/shots/'; n=sys.argv[1:]; I=[Image.open(d+k+'.png').convert('RGB') for k in n]; w,h=I[0].size; S=Image.new('RGB',(w*2,h*((len(n)+1)//2)))
for i,k in enumerate(I): S.paste(k,((i%2)*w,(i//2)*h))
S.save(d+'sheet.png')
