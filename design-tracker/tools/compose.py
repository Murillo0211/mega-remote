from PIL import Image, ImageDraw, ImageFont
import os
W='/home/claude/tr/out/w/'; N='/home/claude/tr/out/n/'; O='/mnt/project-files/tracker-2-look/'; os.makedirs(O, exist_ok=True)
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 24); B=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',34)
def pill(im):
    im=im.convert('RGBA'); w,h=im.size; ov=Image.new('RGBA',im.size,(0,0,0,0)); d=ImageDraw.Draw(ov)
    d.rounded_rectangle((40,h-112,w-40,h-24),radius=44,fill=(58,62,72,215),outline=(110,116,130,255),width=2)
    t='Safari address bar'; tw=d.textlength(t,font=F); d.text(((w-tw)/2,h-80),t,fill=(200,205,215,255),font=F)
    return Image.alpha_composite(im,ov).convert('RGB')
def combo(fs, out, base, title, wide=True, suffix=''):
    ims=[(pill if wide and not suffix else (lambda x: x))(Image.open(base+f+suffix+'.png')) for f in fs]
    pad=40; top=90; w=sum(i.size[0] for i in ims)+pad*(len(ims)+1); h=max(i.size[1] for i in ims)+top+pad
    o=Image.new('RGB',(w,h),(8,10,14)); d=ImageDraw.Draw(o); d.text((pad,28),title,fill=(235,238,245),font=B); x=pad
    for i in ims: o.paste(i,(x,top)); x+=i.size[0]+pad
    o.save(O+out); print(out,o.size)
combo(['1-today','2-guides','5-guide-search','4-guide-page'],'1-today-and-guides.png',W,"Today · Guides · Find · A Guide   (your phone's shape, 380 x 678)")
combo(['6-tiers','7-tiers-mega','8-tiers-rare','9-tiers-ug'],'2-tier-lists.png',W,"Tier Lists: Legendaries · Megas · Rare · Underground   (destryyy, Dec 25)")
combo(['3-guide-ug','13-guide-ug-page','10-mons','11-mon','12-setup'],'3-underground-pokemon-setup.png',W,"Underground Guides · Pokémon · Setup")
combo(['1-today','2-guides','6-tiers','4-guide-page'],'4-normal-iphone.png',N,"Same screens on a normal iPhone (390 x 844)",wide=False)
combo(['2-guides','6-tiers','7-tiers-mega','9-tiers-ug'],'5-full-length.png',W,"Whole screens, scrolled (Guides · Legendaries · Megas · Underground)",suffix='-long')
