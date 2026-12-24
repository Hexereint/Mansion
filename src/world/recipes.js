// What stands in every room. One line per room:
//   name | wallpaper[/wainscot] | floor[+rug] | light | against the walls | in the middle | hung on the walls | on the floor
// light: p pendant  b bare bulb  f strip light  c chandelier  x fitting that no longer works  - none;  ~ after it flickers
// item:argument picks a variant (what is on a shelf, lamp lit or dead). A number prefix ("4:Study") limits a line to one floor.
const T = `
Conservatory|plaster/wood_paint|tile_terra|x|sofa:throw fireplace plants plants|plantbig|tree|plantbig i:pot i:pot
Garden store|brick|stone|b|wardrobe shelf:pots rack:tools sacks|barrel|calendar|tub i:pot i:pot i:tool
Breakfast room|wp_floral/wood_paint|floor_oak+rug_red|p|armchair sideboard:china chair|dining:tea|still plates clock|i:shoes
Pantry|plaster|tile_terra|b~|shelf:food shelf:jars rack:food sacks|crates|calendar|i:basket i:box
Staff bedroom|wp_cream|floor_worn+rug_green|-|bed:iron wardrobe night:lamp chest|chair|hooks small calendar|i:shoes i:book suitcases
Scullery|tile_white|tile_check|f~|sink counter:kitchen washtub shelf:china|table:kitchen|pans towel|mop i:basket
Larder|tile_white|tile_terra|b|rack:food shelf:jars sacks counter:food|barrel|calendar|i:box crates
Flower room|wp_ivy|tile_terra|x|plants counter:pots plants sink|table:pots|still|plantbig i:pot tub
Potting room|brick|stone|b|counter:pots rack:pots sacks shelf:tools|barrel|board|plantbig i:pot i:tool tub
Laundry|tile_green|tile_white|f|washtub sink rack:linen ironing|table:linen|towel hooks|basketL basketL mop i:shoes
Boot room|plaster/wood_paint|tile_terra|b|rack:boots coatrack umbrellas chair shelf:boots|crates|hooks|i:boots i:boots i:basket
Wine store|stone_dark|stone|x|rack:wine rack:wine shelf:wine|barrel|calendar|crates i:bottle i:bottle
Cold store|tile_white|tile_white|f~|fridge rack:food shelf:food|crates|calendar|i:box mop
Main lounge|wp_green/wood_dark|floor_oak+rug_red|-|fireplace:lit sofa:throw armchair sidetable:lamp bookcase|table:tea|land clock face|magazines i:books i:shoes
Washroom|tile_green|tile_check|f|bath wardrobe basin toilet basketL|chair|mirror towel|mop i:shoes
Kitchen|tile_white|tile_check|p|counter:kitchen stove sink fridge|dining:kitchen|pans calendar shelf:spices|i:basket
Serving room|wp_cream/wood_dark|floor_oak|x|sideboard:plates sideboard:silver shelf:china counter:china|table:china|bells still|i:basket i:plate
Billiard room|wp_green/wood_dark|carpet_green|l|armchair:leather sideboard:bottles chair bookcase|billiard|board antlers land|magazines i:cup
Music room|wp_red/wood_dark|parquet+rug_red|-|piano cello musicstand sofa sidetable:lamp shelf:instruments|musicstand chair chair|face shelf:instruments clock|cello i:paper i:paper
Sun parlour|plaster/wood_paint|tile_terra|x|chaise plants plants armchair|table:tea|tree|plantbig plantbig i:pot
Card room|wp_red/wood_dark|carpet_red|p|sideboard:bottles armchair:leather case:curios|cardtable|land face|i:cup i:bottle
Reading room|wp_green/wood_dark|floor_dark+rug_blue|-|bookcase armchair:leather sidetable:lamp bookcase bookcase|table:books|face|i:books i:books magazines
Sitting room|wp_rose|floor_oak+rug_blue|-|sofa armchair sidetable:lamp chest|table:tea|land cluster|basketL i:yarn i:shoes
Drawing room|wp_gold/wood_paint|parquet+rug_red|c|sofa armchair vitrine:curios gramophone|table:tea|facebig land|i:book magazines
Writing room|wp_blue|floor_oak|-|desk:papers+lamp bookcase chest armchair|table:papers|map small|i:paper i:paper i:books
1.5:Gallery|wp_red/wood_dark|parquet|x|vitrine:frames chair easel|table:frames|facebig land face land face|i:frame i:frame crates
Cloak room|plaster/wood_paint|floor_worn|b|coatrack furs umbrellas wardrobe|chair|hooks mirror|i:boots i:hatbox i:gloves
Trophy room|wp_green/wood_dark|floor_dark+rug_green|x|case:silver case:silver vitrine:silver armchair:leather|table:silver|heads antlers|rugs i:silver
Map room|wp_cream/wood_dark|floor_oak+rug_blue|-|desk:papers+lamp globe case:papers chest:papers|table:papers|map map|i:paper i:paper i:books
Linen room|plaster/wood_paint|floor_worn|b|shelf:linen rack:linen shelf:linen ironing|table:linen|calendar|basketL i:linen i:linen
Study|wp_green/wood_dark|floor_dark+rug_red|-|desk:papers+lamp bookcase armchair:leather bookcase case:curios|globe|face clock|i:books i:paper
Sewing store|wp_cream|floor_worn|b|shelf:yarn sewing mannequin rack:linen|table:thread|board|basketL i:yarn mannequin
1.5:Portraits|wp_red/wood_dark|carpet_red|x|easel chair chest:frames|table:frames|facebig face facebig face cluster|i:frame i:frame i:frame crates
China room|wp_blue|floor_oak|x|case:china case:china sideboard:china vitrine:china|table:china|plates plates|i:plate crates
Coat room|plaster/wood_paint|floor_worn|b~|furs coatrack rack:boots wardrobe|chair|hooks|i:hat i:gloves umbrellas i:boots
Record room|wp_cream/wood_dark|floor_worn|x|shelf:reels shelf:papers gramophone rack:papers desk:papers|table:reels chair|board clock|i:reel i:reel cartons i:paper
Drinks room|wp_red/wood_dark|floor_dark|-|sideboard:bottles case:bottles rack:wine sofa:leather sidetable:lamp|table:bottles barrel|land mirror|i:bottle i:bottle crates
Dining hall|wp_gold/wood_dark|parquet|c~|fireplace sideboard:silver sideboard:plates clock case:china plantbig|dining:candles dining:china|facebig land facebig|i:plate
Guest room|wp_floral|carpet_blue|-|bed:made night:lamp wardrobe chest chair|-|land small|suitcases i:shoes i:book
Linen store|plaster/wood_paint|floor_worn|b|shelf:linen rack:linen|table:linen|calendar|basketL i:linen mop
2:Trunk room|plaster|floor_worn|x|trunk trunk shelf:boxes suitcases|crates|board|cartons i:box suitcases
Attendant|wp_cream|tile_check|f~|desk:keys+dead tv chair shelf:mixed|-|keys calendar clock|magazines i:cup i:cup i:shoes
Ironing room|plaster/wood_paint|tile_white|b|ironing rack:linen washtub shelf:linen|table:linen|calendar|basketL basketL mop
Bath 3|tile_green|tile_white|f~|bath basin toilet|chair|mirror towel|basketL i:shoes mop
Prayer nook|plaster/wood_dark|floor_dark|-|altar pew|-|small|i:candles i:books
Music nursery|wp_nursery|floor_oak+rug_red|x|piano drums shelf:toys|musicstand|cluster|i:toy i:toy i:instrument
2:Toy room|wp_nursery|floor_oak+rug_blue|p|dollhouse horse shelf:toys rack:toys|table:toys|cluster|i:toy i:toy i:toy i:toy
Tutor's room|wp_cream|floor_oak|-|desk:papers+lamp globe bookcase chair|desk:books|map clock|i:book i:paper i:paper
Dressing|wp_rose|carpet_red|-|vanity:lamp gowns wardrobe screen|chair|small|i:shoes i:hatbox i:shoes
Bath 2|tile_white|tile_mosaic|x|bath basin toilet chest:medicine|chair|mirror towel|basketL i:toy
Cot store|plaster|floor_worn|b~|cot cot shelf:toys horse|cot|cluster|i:toy cartons i:linen
Powder room|wp_rose|tile_mosaic|x|vanity:dead basin chest:perfume chaise|chair|mirror small|i:hatbox i:shoes
Reading nook|wp_green|carpet_green|-|armchair sidetable:lamp bookcase bookcase|table:books|land|i:books i:books magazines
Nanny's room|wp_cream|floor_worn+rug_green|-|bed:iron night:lamp chest sewing|-|small calendar|i:shoes i:yarn satchel
2:Cloak room|plaster/wood_paint|floor_worn|x|coatrack wardrobe umbrellas chair|-|hooks mirror|i:boots i:gloves suitcases
Washstand|tile_white|tile_white|f|sink basin rack:linen|chair|mirror towel towel|mop basketL
Night pantry|plaster|tile_terra|b|shelf:food fridge counter:tea|table:tea|calendar|i:cup i:box
Bathroom|tile_green|tile_check|f~|bath basin toilet chest:medicine washtub|chair|mirror towel towel|basketL mop i:shoes
Nursery|wp_nursery|floor_oak+rug_blue|-|cot horse dollhouse shelf:toys armchair sidetable:lamp chest:toys|table:toys|cluster land|i:toy i:toy i:toy i:book
Family room|wp_gold/wood_dark|floor_oak+rug_red|-|tv sofa:throw armchair sidetable:dead sideboard:frames|table:tea|cluster land|i:toy magazines i:shoes i:cup
2:Linen room|plaster/wood_paint|floor_worn|b|rack:linen rack:linen shelf:linen ironing|table:linen|calendar|basketL i:linen mop
Child's room 1|wp_nursery|floor_oak+rug_red|-|bed night:lamp dollhouse shelf:toys chest:toys horse|chess|cluster map|i:toy i:toy i:shoes i:book
Sewing room|wp_floral|floor_oak|p|sewing mannequin rack:linen mannequin sewing chest:yarn|table:thread|board clock|basketL i:yarn i:yarn mannequin
Child's room 2|wp_blue|floor_oak+rug_blue|x|bed:iron night:dead globe shelf:books drums desk:toys|table:toys|map cluster|i:toy i:toy satchel i:shoes
Governess|wp_cream/wood_dark|floor_dark+rug_green|-|bed:made night:lamp desk:papers wardrobe bookcase chest|chair|small clock face|suitcases i:shoes i:book
Weapon room|wp_green/wood_dark|floor_dark|x|guns guns chest:tools case:tools|table:tools|guns antlers|crates i:tool
Hunting room|wood_dark|floor_dark+rug_green|x|guns armchair:leather rack:boots case:birds|table:bottles|heads|rugs i:boots
Fur store|plaster/wood_paint|floor_worn|b~|furs furs trunk|mannequin|hooks|i:hatbox cartons
Stamp room|wp_cream|floor_oak|-|desk:stamps+lamp shelf:stamps chest:stamps|table:stamps|map|i:paper i:box
Globe room|wp_blue|floor_oak|x|globe globe case:curios chest:papers|globe|map|i:paper crates
Cabinet room|wp_red/wood_dark|floor_dark|x|case:curios case:frames case:birds vitrine:coins|table:curios|small|crates i:curio
Night nursery|wp_nursery|floor_worn|-|cot night:lamp chest:toys armchair|-|cluster|i:toy i:toy
Sick room|plaster|tile_white|-|bed:iron night:lamp chest:medicine basin|chair|calendar|i:medicine i:cup mop
Quiet room|wp_green|carpet_green|x|chaise armchair sidetable:books|table:tea|tree|i:books i:shoes
Saddle room|wood_dark|floor_worn|b|saddle saddle shelf:boots|barrel|hooks antlers|i:boots sacks
Drum room|wp_red|floor_worn|x|drums drums shelf:instruments|musicstand|shelf:bells|drums i:paper
Mask store|plaster|floor_worn|x|shelf:masks chest:masks case:masks|mannequin|masks masks|crates i:mask
Trunk store|plaster|floor_worn|b~|trunk trunk suitcases rack:boxes|trunk|calendar|suitcases cartons i:box
Frame store|plaster|floor_worn|x|easel rack:frames shelf:frames|crates|facebig land|i:frame i:frame i:frame
Clock store|plaster/wood_paint|floor_worn|b|clock clock shelf:clocks|table:clocks|clocks|i:clock i:clock crates
Rug room|plaster/wood_paint|floor_worn|x|rugs rugs rack:linen|chair|tapestry|rugs i:basket
Glass room|plaster|tile_white|x|case:bottles shelf:jars vitrine:perfume|table:bottles|mirror|crates i:jar
Key room|wp_green/wood_dark|floor_dark|-|desk:keys+lamp chest:keys safe|chair|keys keys|i:box i:paper
Weaving room|plaster|floor_worn|x|loom shelf:yarn chair|table:yarn|tapestry|basketL i:yarn i:yarn
Candle store|stone_dark|stone|-|shelf:candles rack:candles altar|table:candles|calendar|i:candles crates
Old study|wp_green/wood_dark|floor_dark|x|desk:papers+dead bookcase dustchair|dusttable|face|i:books i:paper cartons
Curio room|wp_red/wood_dark|carpet_red|x|case:curios vitrine:curios chest:specimens|table:curios|masks|crates i:curio
Ledger room|wp_cream|floor_worn|b|shelf:papers rack:papers desk:papers|chair|board|cartons i:paper i:books
3:Letter room|wp_floral|floor_oak|-|desk:papers+lamp chest:papers shelf:papers|chair|small calendar|i:paper i:paper i:paper
Closet|plaster/wood_paint|floor_worn|b|wardrobe rack:boxes furs shelf:hats trunk|crates|hooks|cartons i:hatbox i:shoes suitcases
Storage|plaster|floor_worn|x|rack:boxes stackchairs dusttall cartons crates rack:mixed ladderless dustsofa|dusttable crates|board|cartons brokenfan i:box trunk
Portrait room|wp_red/wood_dark|carpet_red|x|easel chair chest:frames dusttall|table:frames|facebig face facebig cluster facebig|i:frame i:frame crates
3:Trophy room|wp_green/wood_dark|floor_dark+rug_green|x|case:silver case:birds armchair:leather vitrine:silver|table:silver|heads antlers heads|rugs i:silver
Pipe room|wp_green/wood_dark|floor_dark|x|armchair:leather chest:jars sideboard:jars|table:tea|pipes|magazines i:cup
Cigar store|wood_dark|floor_dark|b|shelf:boxes case:boxes chest:boxes|-|calendar pipes|crates i:box
Match store|plaster|floor_worn|b~|shelf:boxes rack:candles chest:candles|-|calendar|cartons i:candles
Brandy room|stone_dark|stone|x|rack:wine case:bottles sideboard:bottles|barrel|land|i:bottle crates
3:Sewing store|wp_cream|floor_worn|x|sewing shelf:yarn mannequin rack:linen|table:thread|board|basketL i:yarn mannequin
3:Map room|wp_cream/wood_dark|floor_oak+rug_blue|-|desk:papers+lamp globe rack:papers case:papers|table:papers|map map|i:paper i:paper i:paper
China store|wp_blue|floor_oak|x|case:china shelf:china sideboard:china|-|plates|crates i:plate
Silver room|wp_gold/wood_dark|floor_dark|x|case:silver sideboard:silver safe vitrine:silver|table:silver|mirror|crates i:silver
Spice store|plaster|tile_terra|b|shelf:spices shelf:jars counter:spices|-|shelf:spices calendar|sacks i:basket
Kettle room|tile_white|tile_check|b|stove counter:tea shelf:tea|-|pans|i:pan i:basket
Gun room|wood_dark|floor_dark+rug_red|x|guns guns safe case:tools armchair:leather|table:tools|guns guns antlers|crates i:boots
Clock room|wp_red/wood_dark|floor_dark|-|clock clock clock shelf:clocks case:clocks sidetable:lamp|table:clocks|clocks clocks|i:clock i:clock
3:Toy room|wp_nursery|floor_oak|x|horse shelf:toys dollhouse|table:toys|cluster|i:toy i:toy i:toy
Puppet room|wp_red|floor_worn|-|shelf:puppets rack:puppets chest:puppets|chair|shelf:puppets|i:puppet i:puppet trunk
Costume room|wp_rose|floor_worn|x|gowns furs mannequin|mannequin|masks|i:hatbox i:shoes trunk
Music box room|wp_floral|carpet_red|-|case:curios chest:clocks sidetable:lamp|table:curios|small|i:box i:toy
Chess room|wp_green/wood_dark|parquet|p|armchair:leather bookcase sideboard:bottles chair|chess chess|land clock|i:books magazines
Ink store|plaster|floor_worn|x|shelf:bottles rack:bottles shelf:papers desk:papers|crates|board|i:bottle cartons
Music store|wp_cream|floor_worn|x|shelf:instruments cello rack:papers musicstand|chair|shelf:instruments|cello i:paper i:paper
Rope store|brick|floor_worn|b|ropes ropes rack:tools|barrel|hooks|sacks i:tool
Reliquary|stone_dark|stone|-|altar case:relics vitrine:relics|-|small|i:candle i:relic
Scriptorium|plaster/wood_dark|floor_dark|-|desk:papers+lamp desk:books bookcase|-|board|i:paper i:paper i:books
Map annex|wp_cream|floor_worn|x|chest:papers rack:papers globe|table:papers|map map|i:paper cartons
Herbarium|plaster|tile_terra|x|shelf:herbs plants counter:herbs|table:pots|still|plantbig i:pot
Lamp room|brick|floor_worn|b~|shelf:lamps rack:lamps counter:lamps|table:lamps|hooks|crates i:lampoff
Printing room|plaster|floor_worn|f~|press rack:papers shelf:bottles|table:papers|board printsline|cartons i:paper i:paper
Ledger vault|stone_dark|stone|x|safe shelf:papers rack:papers|desk:papers|board|cartons i:paper
Alchemy room|stone_dark|stone|-|shelf:specimens counter:bottles case:jars|table:scales|shelf:bottles|barrel i:bottle
Cipher room|wp_green|floor_worn|-|desk:papers+lamp shelf:papers|chair|board board|i:paper i:paper
Relic store|stone_dark|stone|x|case:relics rack:relics crates|-|small|trunk i:curio
Masks room|wp_red|floor_dark|-|vitrine:masks chest:masks sidetable:lamp|mannequin|masks masks masks|i:mask crates
Music archive|wp_cream|floor_worn|x|rack:papers shelf:reels gramophone|chair|board|cello i:paper i:reel
Film room|wood_dark|floor_worn|-|projector shelf:reels rack:reels|chair chair|-|i:reel i:reel cartons
Bone cabinet|wp_green/wood_dark|floor_dark|x|case:specimens case:birds vitrine:curios|table:specimens|antlers|crates i:curio
Taxidermy|wp_green/wood_dark|floor_dark|-|case:birds case:birds shelf:birds sidetable:lamp|table:birds|heads heads|i:bird crates
Mirror store|plaster|floor_worn|x|mirrorstand mirrorstand vanity|-|mirrorbig mirror mirror|crates i:frame
Prayer cell|stone_dark|stone|-|altar pew|-|small|i:candles i:books
Locked study|wp_green/wood_dark|floor_dark|-|desk:papers+lamp bookcase armchair:leather|-|face|i:books
Dust room|plaster|floor_worn|x|dustsofa dusttall dustchair|dusttable|facebig|brokenfan cartons
Wax room|plaster|floor_worn|-|shelf:candles rack:candles counter:candles|mannequin|calendar|i:candles crates
Cradle room|wp_nursery|floor_worn|x|cot cot chest:toys|cot|cluster|i:toy i:linen
Silent room|dustsheet|carpet_grey|x|chaise dustchair|chair|-|i:shoes
Ink room|plaster|floor_worn|x|shelf:bottles desk:bottles rack:papers|chair|board|i:bottle i:paper
Coin room|wp_gold/wood_dark|floor_dark|-|vitrine:coins safe desk:coins+lamp|table:coins|small|i:box
Moth room|wp_cream|floor_worn|x|furs wardrobe case:specimens|table:specimens|board cluster|cartons i:hatbox
Salt room|stone|stone|x|sacks shelf:jars barrel|barrel|calendar|sacks i:jar
Chapel|stone/wood_dark|stone|-|altar pew pew clock|pew pew|tapestry facebig|i:candles i:books
Vestry|plaster/wood_dark|floor_dark|x|wardrobe gowns chest:candles altar:dark|table:silver|hooks small|i:shoes trunk
Observatory|wp_blue|floor_dark|-|telescope desk:papers+lamp globe bookcase|table:papers|map map|i:paper i:books stackchairs
Archive|plaster|floor_worn|b~|rack:papers rack:boxes shelf:papers desk:papers rack:papers|crates table:papers|board|cartons cartons i:paper
Vault|stone_dark|stone|x|safe safe rack:boxes vitrine:coins shelf:silver|crates|small|trunk i:box
Library|wp_green/wood_dark|floor_dark+rug_red|-|bookcase bookcase bookcase bookcase armchair:leather sidetable:lamp desk:books+dead|table:books|face|i:books i:books i:books
Map vault|stone_dark|stone|x|rack:papers globe chest:papers shelf:papers|table:papers|map map|i:paper i:paper cartons
4:Study|wp_green/wood_dark|floor_dark+rug_red|-|desk:papers+lamp bookcase armchair:leather|globe|face clock|i:books i:paper
Office|wp_cream|floor_worn|f~|desk:papers+dead shelf:papers rack:papers|chair|board calendar|cartons i:cup i:paper
Records|wp_cream/wood_dark|floor_worn|-|shelf:papers desk:papers+lamp rack:papers safe|table:papers|board board|cartons i:paper i:paper
Darkroom|plaster|tile_check|r|counter:bottles sink shelf:bottles|table:medicine|printsline board|tub i:paper i:bottle
Seance room|wp_red/wood_dark|carpet_red|-|sideboard:candles clock case:curios chaise|cardtable|facebig tapestry|i:candle i:candles
Specimens|tile_white|tile_white|f~|shelf:specimens rack:specimens case:birds counter:specimens|table:specimens|board|crates i:jar
4:Gallery|wp_red/wood_dark|parquet|x|easel vitrine:frames chair dusttall|dusttable|facebig land facebig land face cluster|i:frame i:frame crates
Workshop|brick|floor_worn|b|counter:tools rack:tools shelf:tools ropes easel|table:tools barrel|board hooks|i:tool i:tool tub brokenfan
Herb store|plaster|tile_terra|x|shelf:herbs rack:herbs counter:jars|-|still|sacks i:basket
Coil room|brick|floor_worn|b~|ropes rack:tools shelf:reels|crates|board|i:reel i:tool
Slide room|wood_dark|floor_worn|x|projector shelf:reels chest:boxes|chair chair|-|i:box i:reel
Plate room|wp_blue|floor_worn|x|case:plates shelf:plates sideboard:plates|table:plates|plates plates|crates i:plate
Bell room|plaster|floor_worn|x|shelf:bells vitrine:bells chest:bells|table:bells|bells bells|i:bell crates
Cage room|brick|floor_worn|x|cage cage shelf:birds|cage|hooks|sacks i:basket
Tool store|brick|stone|b|rack:tools shelf:tools ropes|barrel|board|tub i:tool i:tool mop
Scale room|plaster|floor_worn|x|counter:scales shelf:jars case:scales|table:scales|calendar|sacks i:scale
Maid's room|wp_cream|floor_worn+rug_green|-|bed:iron night:lamp chest|chair|small calendar|i:shoes basketL
Wardrobe hall|plaster/wood_paint|floor_oak|x|wardrobe wardrobe furs|mannequin|mirrorbig|i:hatbox i:shoes
Jewel room|wp_gold/wood_dark|carpet_red|-|vitrine:coins case:perfume safe|table:perfume|mirror|i:box
5:Chapel|stone/wood_dark|stone|-|altar pew|pew|small|i:candles
Heirlooms|wp_red/wood_dark|floor_dark|x|case:relics clock trunk|table:frames|face|i:frame crates
5:Letter room|wp_floral|floor_oak|-|desk:papers+lamp chest:papers|chair|small|i:paper i:paper
Bath house|tile_green|tile_mosaic|f|bath basin chest:linen|chair|mirror towel towel|basketL i:shoes
Fitting room|wp_rose|carpet_blue|-|mannequin mirrorstand screen sidetable:lamp|mannequin|hooks|i:shoes i:hatbox
Shoe room|plaster/wood_paint|floor_oak|x|rack:shoes shelf:shoes chair|-|mirror|i:shoes i:shoes i:shoes
Fan room|wp_floral|floor_worn|x|case:curios chest:hats brokenfan|table:gloves|cluster|brokenfan i:hatbox
Perfumery|wp_rose|tile_mosaic|-|vanity:lamp shelf:perfume case:perfume|table:perfume|still|i:bottle
5:Portraits|wp_red/wood_dark|carpet_red|x|easel chest:frames|table:frames|facebig face facebig cluster|i:frame i:frame
Sewing nook|wp_cream|floor_oak|-|sewing mannequin sidetable:lamp|-|board|basketL i:yarn i:yarn
Valet|wp_green/wood_dark|floor_dark|-|valetstand wardrobe night:lamp|-|mirror hooks|i:shoes i:shoes suitcases
Lace room|wp_rose|floor_oak|x|loom chest:thread shelf:linen|table:thread|small|basketL i:yarn
Hat room|wp_blue|floor_oak|x|shelf:hats rack:hats chair|table:hats|mirror|i:hatbox i:hatbox i:hat
Tea nook|wp_floral|floor_oak+rug_red|-|armchair sidetable:lamp sideboard:tea|table:tea|still|i:book i:cup
Gown store|wp_rose|carpet_blue|x|gowns gowns mannequin|mannequin|mirrorbig|i:hatbox i:shoes
Vigil room|stone_dark|stone|-|altar chair|-|small|i:candle i:candles
Night linen|plaster/wood_paint|floor_worn|b|shelf:linen rack:linen ironing|table:linen|calendar|basketL i:linen
Letter desk|wp_cream|floor_oak|-|desk:papers+lamp chest:papers bookcase|-|small map|i:paper i:paper
5:Powder room|wp_rose|tile_mosaic|x|vanity:dead basin chaise|-|mirror|i:hatbox
Linen press|plaster/wood_paint|floor_worn|x|shelf:linen rack:linen ironing|table:linen|calendar|basketL
Candle closet|stone_dark|stone|-|shelf:candles altar chest:candles|-|small|i:candles
Music parlour|wp_gold/wood_dark|parquet+rug_red|-|piano sofa:throw cello armchair sidetable:lamp gramophone bookcase musicstand|table:tea musicstand chair|facebig land cluster|i:paper i:paper cello
Master bedchamber|ph_wall/wood_dark|ph_floor+rug_red|-||||i:shoes i:book basketL i:hatbox
Master bath|tile_mosaic|tile_mosaic|x|bath basin toilet chest:medicine|chair|mirror towel towel|basketL i:shoes
Dressing room|wp_rose|carpet_blue|-|vanity:lamp gowns wardrobe mirrorstand screen mannequin|chaise|small mirrorbig|i:shoes i:shoes i:hatbox
Lady's chamber|wp_floral|carpet_blue|-|bed2 night:lamp wardrobe vanity:dead chest chaise|table:perfume|facebig small cluster|i:shoes i:book basketL i:hatbox
Private study|wp_green/wood_dark|floor_dark+rug_red|-|desk:papers+lamp bookcase bookcase armchair:leather globe case:curios|table:books|face map clock|i:books i:paper i:paper
Private sitting room|wp_gold/wood_dark|floor_oak+rug_blue|-|fireplace sofa:throw armchair sidetable:lamp tv:off bookcase|table:tea|facebig cluster|magazines i:cup i:books
Private dining|wp_red/wood_dark|parquet|c~|sideboard:silver case:china clock chair|dining:candles|land still|i:plate i:cup
Lady's bath|tile_green|tile_mosaic|x|bath basin toilet screen chest:perfume|chair|mirror towel towel|basketL i:shoes
Boudoir|wp_rose|carpet_red|-|vanity:lamp chaise screen wardrobe|table:perfume|mirror small|i:shoes i:gloves
Sun room|plaster/wood_paint|tile_terra|x|chaise plants plants|table:tea|tree|plantbig i:pot
Shawl room|wp_floral|floor_oak|x|gowns chest:linen shelf:linen|chair|small|i:linen basketL
5:Trunk room|plaster|floor_worn|x|trunk trunk rack:boxes suitcases|crates|board|cartons suitcases
Study annex|wp_green/wood_dark|floor_dark|-|desk:papers+lamp bookcase shelf:papers chair|table:books|map|i:paper i:books cartons
Glove room|plaster/wood_paint|floor_oak|x|case:gloves chest:gloves|-|small|i:gloves i:gloves
Snug|wp_green|carpet_green|-|armchair sidetable:lamp bookcase|-|tree|i:books magazines
5:Silver room|wp_gold/wood_dark|floor_dark|x|case:silver safe sideboard:silver|-|mirror|i:silver
Broken chamber|plaster|floor_worn|-|||
`;
const map = new Map(); for (const l of T.trim().split('\n')) { const [n, wp, floor, light, wall = '', mid = '', hung = '', loose = ''] = l.split('|'); const w = s => s.split(' ').filter(q => q && q !== '-'); map.set(n, { wp: wp.split('/'), floor: floor.split('+'), light, wall: w(wall), mid: w(mid), hung: w(hung), loose: w(loose) }); }
// this one is furnished by hand with real antiques (antiques.js)
Object.assign(map.get('Master bedchamber'), { set: 'master', swap: { wood_dark: 'ph_wood', ceiling: 'ph_ceiling' } });
export function recipe(floor, name) { return map.get(`${floor}:${name}`) || map.get(name) || (name.startsWith('Guest room') ? map.get('Guest room') : null); }
// the corridors of each floor
export const HALLS = [
  { wp: ['wp_green', 'wood_dark'], floor: ['tile_check'], light: ['b'], wall: 'radiator clock sidetable:vase coatrack chair umbrellas sideboard:mail bookcase plantbig sidetable:phone case:china chair chest radiator'.split(' '), hung: 'land face facebig still face clock land cluster'.split(' '), every: 7 },
  { wp: ['wp_red', 'wood_dark'], floor: ['parquet'], light: ['b'], wall: 'sidetable:vase chair radiator case:curios plantbig sidetable:phone bookcase chest vitrine:curios armchair'.split(' '), hung: 'facebig land face land cluster face'.split(' '), every: 8 },
  { wp: ['wp_floral', 'wood_paint'], floor: ['carpet_red'], light: ['b'], wall: 'sidetable:vase radiator chair chest:toys sidetable:lamp basketL plantbig horse'.split(' '), hung: 'mirror small land face cluster land'.split(' '), every: 7 },
  { wp: ['wp_blue', 'wood_dark'], floor: ['floor_dark'], light: ['x'], wall: 'radiator sidetable:phone chair radiator trunk plantbig dusttall'.split(' '), hung: 'p face face face face face'.split(' '), every: 9 },
  { wp: ['wp_ivy', 'wood_dark'], floor: ['floor_worn'], light: ['x', 'x', 'b~'], wall: 'cartons dustchair crates brokenfan satchel dusttable stackchairs cartons trunk dusttall suitcases radiator mannequin'.split(' '), hung: 'land face small facebig clock'.split(' '), every: 7 },
  { wp: ['wp_rose', 'wood_paint'], floor: ['carpet_blue'], light: ['x', 'b'], wall: 'sidetable:lamp chair vitrine:perfume chest radiator plantbig sidetable:vase clock armchair'.split(' '), hung: 'facebig land mirrorbig cluster face still'.split(' '), every: 7 },
];
