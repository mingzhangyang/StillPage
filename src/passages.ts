import type { Mark } from './notebooks';

/** One open spread of a book. */
export interface Passage {
  id: string;
  lang: 'zh-CN' | 'en';
  book: string;
  author: string;
  heading: string;
  /** Set when the excerpt starts mid-chapter, so no chapter title is printed above it. */
  midChapter?: boolean;
  /** Where the type is enlarged and less fits, the spread begins at this paragraph. */
  near?: number;
  /** Verse: every line keeps to itself. */
  verse?: boolean;
  /** Number printed on the left-hand page; always even, as in a real book. 0 prints none. */
  page: number;
  /** Colour of the binding. */
  cloth: string;
  /** Where the public-domain text was taken from. */
  source: string;
  /** Plain text; _underscores_ mark italics, a leading `# ` a heading, and a lone form feed starts the right-hand page. */
  paragraphs: string[];
  /** The reader's own highlights and thoughts, printed in place of a passage. */
  marks?: Mark[];
}

/**
 * Every book in the library that can be opened, in the order they stand on the shelves:
 * Chinese ones on the left, the classics nearest the desk, and English ones on the right.
 * A book listed more than once opens at another place each time.
 */
export const passages: Passage[] = [
  {
    "id": "xue-er",
    "lang": "zh-CN",
    "book": "论语",
    "author": "孔子弟子",
    "heading": "学而第一",
    "page": 2,
    "cloth": "#5a1f1a",
    "source": "https://www.gutenberg.org/ebooks/23839",
    "paragraphs": [
      "子曰：“学而时习之，不亦说乎？有朋自远方来，不亦乐乎？人不知而不愠，不亦君子乎？”",
      "有子曰：“其为人也孝弟，而好犯上者，鲜矣；不好犯上，而好作乱者，未之有也。君子务本，本立而道生。孝弟也者，其为仁之本与！”",
      "子曰：“巧言、令色，鲜矣仁！”",
      "曾子曰：“吾日三省吾身，为人谋而不忠乎？与朋友交而不信乎？传不习乎？”",
      "子曰：“道千乘之国，敬事而信，节用而爱人，使民以时。”",
      "子曰：“弟子入则孝，出则弟，谨而信，泛爱众，而亲仁。行有余力，则以学文。”",
      "子夏曰：“贤贤易色，事父母能竭其力，事君能致其身，与朋友交言而有信，虽曰未学，吾必谓之学矣。”",
      "子曰：“君子不重，则不威，学则不固。主忠信，无友不如己者，过则勿惮改。”",
      "曾子曰：“慎终追远，民德归厚矣。”",
      "子禽问于子贡曰：“夫子至于是邦也，必闻其政，求之与？抑与之与？”子贡曰：“夫子温良恭俭让以得之，夫子之求之也，其诸异乎人之求之与？”",
      "子曰：“父在观其志，父没观其行，三年无改于父之道，可谓孝矣。”",
      "有子曰：“礼之用，和为贵。先王之道，斯为美，小大由之，有所不行，知和而和，不以礼节之，亦不可行也。”",
      "有子曰：“信近于义，言可复也。恭近于礼，远耻辱也。因不失其亲，亦可宗也。”",
      "子曰：“君子食无求饱，居无求安，敏于事而慎于言，就有道而正焉，可谓好学也已。”",
      "子贡曰：“贫而无谄，富而无骄，何如？”子曰：“可也，未若贫而乐，富而好礼者也。”子贡曰：“诗云：‘如切如磋，如琢如磨’，其斯之谓与？”子曰：“赐也，始可与言诗已矣，告诸往而知来者。”",
      "子曰：“不患人之不己知，患不知人也。”"
    ]
  },
  {
    "id": "wei-zheng",
    "lang": "zh-CN",
    "book": "论语",
    "author": "孔子弟子",
    "heading": "为政第二",
    "page": 12,
    "cloth": "#5a1f1a",
    "source": "https://www.gutenberg.org/ebooks/23839",
    "paragraphs": [
      "子曰：“为政以德，譬如北辰，居其所而众星共之。”",
      "子曰：“诗三百，一言以蔽之，曰：思无邪。”",
      "子曰：“道之以政，齐之以刑，民免而无耻；道之以德，齐之以礼，有耻且格。”",
      "子曰：“吾十有五而志于学，三十而立，四十而不惑，五十而知天命，六十而耳顺，七十而从心所欲，不逾矩。”",
      "孟懿子问孝。子曰：“无违。”樊迟御，子告之曰：“孟孙问孝于我，我对曰，‘无违。’”樊迟曰：“何谓也？”子曰：“生，事之以礼；死，葬之以礼，祭之以礼。”",
      "孟武伯问孝。子曰：“父母唯其疾之忧。”",
      "子游问孝。子曰：“今之孝者，是谓能养。至于犬马，皆能有养；不敬，何以别乎。”",
      "子夏问孝。子曰：“色难。有事，弟子服其劳；有酒食，先生馔，曾是以为孝乎？”",
      "子曰：“吾与回言终日，不违如愚。退而省其私，亦足以发，回也不愚。”",
      "子曰：“视其所以，观其所由，察其所安。人焉廋哉？人焉廋哉？”",
      "子曰：“温故而知新，可以为师矣。”",
      "子曰：“君子不器。”",
      "子贡问君子。子曰：“先行其言，而后从之。”",
      "子曰：“君子周而不比，小人比而不周。”",
      "子曰：“学而不思则罔，思而不学则殆。”",
      "子曰：“攻乎异端，斯害也已。”",
      "子曰：“由！诲女知之乎！知之为知之，不知为不知，是知也。”",
      "子张学干禄。子曰：“多闻阙疑，慎言其余，则寡尤。多见阙殆，慎行其余，则寡悔。言寡尤，行寡悔，禄在其中矣。”",
      "哀公问曰：“何为则民服？”孔子对曰：“举直错诸枉，则民服；举枉错诸直，则民不服。”",
      "季康子问：“使民敬忠以劝，如之何？”子曰：“临之以庄则敬，孝慈则忠，举善而教不能则劝。”",
      "或谓孔子曰：“子奚不为政？”子曰：“书云：‘孝乎惟孝，友于兄弟，施于有政。’是亦为政，奚其为为政？”",
      "子曰：“人而无信，不知其可也。大车无𫐐，小车无𫐄，其何以行之哉？”",
      "子张问：“十世可知也？”子曰：“殷因于夏礼，所损益可知也；周因于殷礼，所损益可知也。其或继周者，虽百世，可知也。”",
      "子曰：“非其鬼而祭之，谄也。见义不为，无勇也。”"
    ]
  },
  {
    "id": "yi-jing",
    "lang": "zh-CN",
    "book": "易经",
    "author": "先秦",
    "heading": "上经　乾",
    "midChapter": true,
    "page": 2,
    "cloth": "#1f2f4a",
    "source": "https://www.gutenberg.org/ebooks/25501",
    "paragraphs": [
      "# 乾卦第一",
      "乾：元，亨，利，贞。",
      "初九：潜龙，勿用。",
      "九二：见龙在田，利见大人。",
      "九三：君子终日乾乾，夕惕，若厉，无咎。",
      "九四：或跃在渊，无咎。",
      "九五：飞龙在天，利见大人。",
      "上九：亢龙有悔。",
      "用九：见群龙无首，吉。",
      "\f",
      "彖曰：大哉乾元，万物资始，乃统天。云行雨施，品物流形。",
      "大明终始，六位时成，时乘六龙以御天。",
      "乾道变化，各正性命，保合太和，乃利贞。首出庶物，万国咸宁。",
      "象曰：天行健，君子以自强不息。",
      "潜龙勿用，阳在下也。",
      "见龙在田，德施普也。",
      "终日乾乾，反复道也。",
      "或跃在渊，进无咎也。",
      "飞龙在天，大人造也。",
      "亢龙有悔，盈不可久也。",
      "用九，天德不可为首也。"
    ]
  },
  {
    "id": "dao-de-jing",
    "lang": "zh-CN",
    "book": "道德经",
    "author": "老聃",
    "heading": "上篇",
    "midChapter": true,
    "near": 10,
    "page": 2,
    "cloth": "#2c3a3c",
    "source": "https://www.gutenberg.org/ebooks/24039",
    "paragraphs": [
      "# 第一章",
      "道可道，非常道。名可名，非常名。无名天地之始，有名万物之母。故常无欲，以观其妙；常有欲，以观其徼。此两者同出而异名，同谓之玄，玄之又玄，众妙之门。",
      "# 第二章",
      "天下皆知美之为美，斯恶已。皆知善之为善，斯不善已。故有无相生，难易相成，长短相较，高下相倾，音声相和，前后相随。是以圣人处无为之事，行不言之教；万物作焉而不辞，生而不有，为而不恃，功成而弗居。夫唯弗居，是以不去。",
      "# 第三章",
      "不尚贤，使民不争；不贵难得之货，使民不为盗；不见可欲，使民心不乱。是以圣人之治，虚其心，实其腹，弱其志，强其骨。常使民无知无欲。使夫智者不敢为也。为无为，则无不治。",
      "# 第四章",
      "道冲而用之或不盈，渊兮似万物之宗；挫其锐，解其纷，和其光，同其尘，湛兮似或存。吾不知谁之子，象帝之先。",
      "# 第五章",
      "天地不仁，以万物为刍狗；圣人不仁，以百姓为刍狗。天地之间，其犹橐籥乎？虚而不屈，动而愈出。多言数穷，不如守中。",
      "# 第六章",
      "谷神不死，是谓玄牝。玄牝之门，是谓天地根。绵绵若存，用之不勤。",
      "# 第七章",
      "天长地久。天地所以能长且久者，以其不自生，故能长生。是以圣人后其身而身先；外其身而身存。非以其无私邪，故能成其私。",
      "# 第八章",
      "上善若水。水善利万物而不争，处众人之所恶，故几于道。居善地，心善渊，与善仁，言善信，正善治，事善能，动善时。夫唯不争，故无尤。",
      "# 第九章",
      "持而盈之，不如其已；揣而棁之，不可长保。金玉满堂，莫之能守；富贵而骄，自遗其咎。功成身退，天之道也。",
      "# 第十章",
      "载营魄抱一，能无离乎？专气致柔，能婴儿乎？涤除玄览，能无疵乎？爱国治民，能无知乎？天门开阖，能为雌乎？明白四达，能无为乎？生之，畜之。生而不有，为而不恃，长而不宰，是谓玄德。"
    ]
  },
  {
    "id": "zhuang-zi",
    "lang": "zh-CN",
    "book": "庄子",
    "author": "庄周",
    "heading": "逍遥游第一",
    "page": 2,
    "cloth": "#24505a",
    "source": "https://zh.wikisource.org/wiki/莊子/逍遙遊",
    "paragraphs": [
      "北冥有鱼，其名为鲲。鲲之大，不知其几千里也，化而为鸟，其名为鹏。鹏之背，不知其几千里也，怒而飞，其翼若垂天之云。是鸟也，海运，则将徙于南冥。南冥者，天池也。齐谐者，志怪者也。谐之言曰：“鹏之徙于南冥也，水击三千里，抟扶摇而上者九万里，去以六月息者也。”野马也，尘埃也，生物之以息相吹也。天之苍苍，其正色邪？其远而无所至极邪？其视下也，亦若是则已矣。且夫水之积也不厚，则负大舟也无力。覆杯水于坳堂之上，则芥为之舟，置杯焉则胶，水浅而舟大也。风之积也不厚，则其负大翼也无力，故九万里，则风斯在下矣，而后乃今培风，背负青天，而莫之夭阏者，而后乃今将图南。",
      "蜩与学鸠笑之曰：“我决起而飞，抢榆枋，时则不至，而控于地而已矣，奚以之九万里而南为？”适莽苍者，三餐而反，腹犹果然；适百里者，宿舂粮；适千里者，三月聚粮。之二虫，又何知？小知不及大知，小年不及大年。奚以知其然也？朝菌不知晦朔，蟪蛄不知春秋。此小年也。楚之南有冥灵者，以五百岁为春，五百岁为秋；上古有大椿者，以八千岁为春，八千岁为秋。而彭祖乃今以久特闻，众人匹之，不亦悲乎！",
      "汤之问棘也是已。穷发之北，有冥海者，天池也。有鱼焉，其广数千里，未有知其修者，其名为鲲。有鸟焉，其名为鹏，背若泰山，翼若垂天之云，抟扶摇羊角而上者九万里，绝云气，负青天，然后图南，且适南冥也。斥鴳笑之曰：“彼且奚适也？我腾跃而上，不过数仞而下，翱翔蓬蒿之间，此亦飞之至也。而彼且奚适也？”此小大之辩也。故夫知效一官，行比一乡，德合一君，而征一国者，其自视也，亦若此矣，而宋荣子犹然笑之。且举世而誉之，而不加劝，举世而非之，而不加沮，定乎内外之分，辩乎荣辱之境，斯已矣。彼其于世，未数数然也，虽然，犹有未树也。夫列子御风而行，泠然善也，旬有五日而后反。彼于致福者，未数数然也。此虽免乎行，犹有所待者也。若夫乘天地之正，而御六气之辩，以游无穷者，彼且恶乎待哉？故曰：“至人无己，神人无功，圣人无名。”"
    ]
  },
  {
    "id": "meng-zi",
    "lang": "zh-CN",
    "book": "孟子",
    "author": "孟轲",
    "heading": "公孙丑　告子",
    "midChapter": true,
    "page": 86,
    "cloth": "#5c3a22",
    "source": "https://www.gutenberg.org/ebooks/24178",
    "paragraphs": [
      "# 公孙丑下",
      "孟子曰：“天时不如地利，地利不如人和。三里之城，七里之郭，环而攻之而不胜。夫环而攻之，必有得天时者矣；然而不胜者，是天时不如地利也。城非不高也，池非不深也，兵革非不坚利也，米粟非不多也；委而去之，是地利不如人和也。故曰：域民不以封疆之界，固国不以山溪之险，威天下不以兵革之利。得道者多助，失道者寡助。寡助之至，亲戚畔之；多助之至，天下顺之。以天下之所顺，攻亲戚之所畔；故君子有不战，战必胜矣。”",
      "# 告子上",
      "孟子曰：“鱼，我所欲也；熊掌，亦我所欲也，二者不可得兼，舍鱼而取熊掌者也。生，亦我所欲也；义，亦我所欲也，二者不可得兼，舍生而取义者也。生亦我所欲，所欲有甚于生者，故不为苟得也；死亦我所恶，所恶有甚于死者，故患有所不辟也。如使人之所欲莫甚于生，则凡可以得生者，何不用也？使人之所恶莫甚于死者，则凡可以辟患者，何不为也？由是则生而有不用也，由是则可以辟患而有不为也。是故所欲有甚于生者，所恶有甚于死者，非独贤者有是心也，人皆有之，贤者能勿丧耳。一箪食，一豆羹，得之则生，弗得则死。呼尔而与之，行道之人弗受；蹴尔而与之，乞人不屑也。万钟则不辨礼义而受之。万钟于我何加焉？为宫室之美、妻妾之奉、所识穷乏者得我与？乡为身死而不受，今为宫室之美为之；乡为身死而不受，今为妻妾之奉为之；乡为身死而不受，今为所识穷乏者得我而为之，是亦不可以已乎？此之谓失其本心。”",
      "孟子曰：“仁，人心也；义，人路也。舍其路而弗由，放其心而不知求，哀哉！人有鸡犬放，则知求之；有放心，而不知求。学问之道无他，求其放心而已矣。”"
    ]
  },
  {
    "id": "da-xue",
    "lang": "zh-CN",
    "book": "大学",
    "author": "曾参",
    "heading": "大学",
    "page": 2,
    "cloth": "#3a2a24",
    "source": "https://www.gutenberg.org/ebooks/24048",
    "paragraphs": [
      "大学之道，在明明德，在亲民，在止于至善。知止而后有定，定而后能静，静而后能安，安而后能虑，虑而后能得。物有本末，事有终始，知所先后，则近道矣。",
      "古之欲明明德于天下者，先治其国；欲治其国者，先齐其家；欲齐其家者，先修其身；欲修其身者，先正其心；欲正其心者，先诚其意；欲诚其意者，先致其知，致知在格物。物格而后知至，知至而后意诚，意诚而后心正，心正而后身修，身修而后家齐，家齐而后国治，国治而后天下平。",
      "自天子以至于庶人，壹是皆以修身为本。其本乱而末治者否矣，其所厚者薄，而其所薄者厚，未之有也！此谓知本，此谓知之至也。",
      "所谓诚其意者，毋自欺也，如恶恶臭，如好好色，此之谓自谦，故君子必慎其独也！小人闲居为不善，无所不至，见君子而后厌然，掩其不善，而著其善。人之视己，如见其肺肝然，则何益矣！此谓诚于中，形于外，故君子必慎其独也。曾子曰：“十目所视，十手所指，其严乎！”富润屋，德润身，心广体胖，故君子必诚其意。《诗》云：“瞻彼淇澳，菉竹猗猗。有斐君子，如切如磋，如琢如磨。瑟兮?兮，赫兮喧兮。有斐君子，终不可諠兮！”“如切如磋”者，道学也；“如琢如磨”者，自修也；“瑟兮諠兮”者，恂栗也；“赫兮喧兮”者，威仪也；“有斐君子，终不可諠兮”者，道盛德至善，民之不能忘也。《诗》云：“於戏前王不忘！”君子贤其贤而亲其亲，小人乐其乐而利其利，此以没世不忘也。《康诰》曰：“克明德。”《太甲》曰：“顾諟天之明命。”《帝典》曰：“克明峻德。”皆自明也。汤之盘铭曰：“茍日新，日日新，又日新。”《康诰》曰：“作新民。”《诗》曰：“周虽旧邦，其命惟新。”是故君子无所不用其极。《诗》云：“邦畿千里，惟民所止。”《诗》云：“缗蛮黄鸟，止于丘隅。”子曰：“于止，知其所止，可以人而不如鸟乎？”《诗》云：“穆穆文王，于缉熙敬止！”为人君，止于仁；为人臣，止于敬；为人子，止于孝；为人父，止于慈；与国人交，止于信。子曰：“听讼，吾犹人也，必也使无讼乎！”无情者不得尽其辞，大畏民志。此谓知本。",
      "所谓修身在正其心者：身有所忿懥，则不得其正；有所恐惧，则不得其正；有所好乐，则不得其正；有所忧患，则不得其正。心不在焉，视而不见，听而不闻，食而不知其味。此谓修身在正其心。",
      "所谓齐其家在修其身者：人之其所亲爱而辟焉，之其所贱恶而辟焉，之其所畏敬而辟焉，之其所哀矜而辟焉，之其所敖惰而辟焉。故好而知其恶，恶而知其美者，天下鲜矣！故谚有之曰：“人莫知其子之恶，莫知其苗之硕。”此谓身不修不可以齐其家。"
    ]
  },
  {
    "id": "zhong-yong",
    "lang": "zh-CN",
    "book": "中庸",
    "author": "子思",
    "heading": "中庸",
    "page": 2,
    "cloth": "#2f4438",
    "source": "https://www.gutenberg.org/ebooks/24048",
    "paragraphs": [
      "天命之谓性，率性之谓道，修道之谓教。道也者，不可须臾离也，可离非道也。是故君子戒慎乎其所不睹，恐惧乎其所不闻。莫见乎隐，莫显乎微。故君子慎其独也。喜怒哀乐之未发，谓之中；发而皆中节，谓之和；中也者，天下之大本也；和也者，天下之达道也。致中和，天地位焉，万物育焉。",
      "仲尼曰：“君子中庸，小人反中庸。君子之中庸也，君子而时中；小人之中庸也，小人而无忌惮也。”",
      "子曰：“中庸其至矣乎！民鲜能久矣！”",
      "子曰：“道之不行也，我知之矣：知者过之，愚者不及也。道之不明也，我知之矣：贤者过之，不肖者不及也。人莫不饮食也，鲜能知味也。”",
      "子曰：“道其不行矣夫。”",
      "子曰：“舜其大知也与！舜好问而好察迩言，隐恶而扬善，执其两端，用其中于民，其斯以为舜乎！”",
      "子曰：“人皆曰‘予知’，驱而纳诸罟擭陷阱之中，而莫之知辟也。人皆曰‘予知’，择乎中庸，而不能期月守也。”",
      "子曰：“回之为人也，择乎中庸，得一善，则拳拳服膺而弗失之矣。”",
      "子曰：“天下国家可均也，爵禄可辞也，白刃可蹈也，中庸不可能也。”",
      "子路问强。子曰：“南方之强与？北方之强与？抑而强与？宽柔以教，不报无道，南方之强也，君子居之。衽金革，死而不厌，北方之强也，而强者居之。故君子和而不流，强哉矫！中立而不倚，强哉矫！国有道，不变塞焉，强哉矫！国无道，至死不变，强哉矫！”",
      "子曰：“素隐行怪，后世有述焉，吾弗为之矣。君子遵道而行，半涂而废，吾弗能已矣。君子依乎中庸，遁世不见知而不悔，唯圣者能之。君子之道费而隐。夫妇之愚，可以与知焉，及其至也，虽圣人亦有所不知焉；夫妇之不肖，可以能行焉，及其至也，虽圣人亦有所不能焉。天地之大也，人犹有所憾，故君子语大，天下莫能载焉；语小，天下莫能破焉。《诗》云：‘鸢飞戾天，鱼跃于渊。’言其上下察也。君子之道，造端乎夫妇，及其至也，察乎天地。”",
      "子曰：“道不远人。人之为道而远人，不可以为道。《诗》云：‘伐柯伐柯，其则不远。’执柯以伐柯，睨而视之，犹以为远。故君子以人治人，改而止。忠恕违道不远，施诸己而不愿，亦勿施于人。君子之道四，丘未能一焉：所求乎子以事父，未能也；所求乎臣以事君，未能也；所求乎弟以事兄，未能也；所求乎朋友先施之，未能也。庸德之行，庸言之谨，有所不足，不敢不勉，有余不敢尽；言顾行，行顾言，君子胡不慥慥尔！君子素其位而行，不愿乎其外。素富贵，行乎富贵；素贫贱，行乎贫贱；素夷狄，行乎夷狄；素患难，行乎患难：君子无入而不自得焉。在上位不陵下，在下位不援上，正己而不求于人，则无怨。上不怨天，下不尤人。故君子居易以俟命，小人行险以徼幸。”"
    ]
  },
  {
    "id": "shi-jing",
    "lang": "zh-CN",
    "book": "诗经",
    "author": "佚名",
    "heading": "国风",
    "midChapter": true,
    "verse": true,
    "page": 2,
    "cloth": "#6a5a34",
    "source": "https://www.gutenberg.org/ebooks/23873",
    "paragraphs": [
      "# 关雎",
      "关关雎鸠，在河之洲。\n窈窕淑女，君子好逑。",
      "参差荇菜，左右流之。\n窈窕淑女，寤寐求之。\n求之不得，寤寐思服。\n悠哉悠哉，辗转反侧。",
      "参差荇菜，左右采之。\n窈窕淑女，琴瑟友之。\n参差荇菜，左右芼之。\n窈窕淑女，钟鼓乐之。",
      "\f",
      "# 蒹葭",
      "蒹葭苍苍，白露为霜。\n所谓伊人，在水一方。\n溯洄从之，道阻且长。\n溯游从之，宛在水中央。",
      "蒹葭凄凄，白露未晞。\n所谓伊人，在水之湄。\n溯洄从之，道阻且跻。\n溯游从之，宛在水中坻。",
      "蒹葭采采，白露未已。\n所谓伊人，在水之涘。\n溯洄从之，道阻且右。\n溯游从之，宛在水中沚。"
    ]
  },
  {
    "id": "sun-zi",
    "lang": "zh-CN",
    "book": "孙子兵法",
    "author": "孙武",
    "heading": "始计第一",
    "page": 2,
    "cloth": "#4a1c1c",
    "source": "https://www.gutenberg.org/ebooks/23864",
    "paragraphs": [
      "孙子曰：兵者，国之大事，死生之地，存亡之道，不可不察也。",
      "故经之以五事，校之以计，而索其情：一曰道，二曰天，三曰地，四曰将，五曰法。",
      "道者，令民与上同意，可与之死，可与之生，而不畏危也；天者，阴阳、寒暑、时制也；地者，远近、险易、广狭、死生也；将者，智、信、仁、勇、严也；法者，曲制、官道、主用也。凡此五者，将莫不闻，知之者胜，不知者不胜。",
      "故校之以计，而索其情，曰：主孰有道？将孰有能？天地孰得？法令孰行？兵众孰强？士卒孰练？赏罚孰明？吾以此知胜负矣。",
      "将听吾计，用之必胜，留之；将不听吾计，用之必败，去之。",
      "计利以听，乃为之势，以佐其外。势者，因利而制权也。",
      "兵者，诡道也。故能而示之不能，用而示之不用，近而示之远，远而示之近。利而诱之，乱而取之，实而备之，强而避之，怒而挠之，卑而骄之，佚而劳之，亲而离之，攻其无备，出其不意。此兵家之胜，不可先传也。",
      "夫未战而庙算胜者，得算多也；未战而庙算不胜者，得算少也。多算胜，少算不胜，而况无算乎！吾以此观之，胜负见矣。",
      "# 作战第二",
      "孙子曰：凡用兵之法，驰车千驷，革车千乘，带甲十万，千里馈粮。则内外之费，宾客之用，胶漆之材，车甲之奉，日费千金，然后十万之师举矣。",
      "其用战也，贵胜，久则钝兵挫锐，攻城则力屈，久暴师则国用不足。夫钝兵挫锐，屈力殚货，则诸侯乘其弊而起，虽有智者，不能善其后矣。故兵闻拙速，未睹巧之久也。夫兵久而国利者，未之有也。故不尽知用兵之害者，则不能尽知用兵之利也。",
      "善用兵者，役不再籍，粮不三载，取用于国，因粮于敌，故军食可足也。国之贫于师者远输，远输则百姓贫；近于师者贵卖，贵卖则百姓竭，财竭则急于丘役。力屈财殚，中原内虚于家，百姓之费，十去其七；公家之费，破军罢马，甲胄矢弩，戟楯矛橹，丘牛大车，十去其六。",
      "故智将务食于敌，食敌一钟，当吾二十钟；萁秆一石，当吾二十石。故杀敌者，怒也；取敌之利者，货也。故车战，得车十乘以上，赏其先得者，而更其旌旗。车杂而乘之，卒善而养之，是谓胜敌而益强。",
      "故兵贵胜，不贵久。故知兵之将，民之司命。国家安危之主也。"
    ]
  },
  {
    "id": "chuan-xi-lu",
    "lang": "zh-CN",
    "book": "传习录",
    "author": "王守仁",
    "heading": "卷上　徐爱录",
    "midChapter": true,
    "near": 2,
    "page": 8,
    "cloth": "#34405c",
    "source": "https://zh.wikisource.org/wiki/傳習錄/卷上",
    "paragraphs": [
      "爱曰：“如今人尽有知得父当孝、兄当弟者，却不能孝、不能弟，便是知与行分明是两件。”",
      "先生曰：“此已被私欲隔断，不是知行的本体了。未有知而不行者；知而不行，只是未知。圣贤教人知行，正是安复那本体，不是着你只恁的便罢。故《大学》指个真知行与人看，说‘如好好色，如恶恶臭’。见好色，属知；好好色，属行。只见那好色时，已自好了；不是见了后，又立个心去好。闻恶臭，属知；恶恶臭，属行。只闻那恶臭时，已自恶了；不是闻了后，别立个心去恶。如鼻塞人虽见恶臭在前，鼻中不曾闻得，便亦不甚恶，亦只是不曾知臭。就如称某人知孝、某人知弟，必是其人已曾行孝、行弟，方可称他知孝、知弟。不成只是晓得说些孝、弟的话，便可称为知孝、弟？又如知痛，必已自痛了，方知痛；知寒，必已自寒了；知饥，必已自饥了。知行如何分得开？此便是知行的本体，不曾有私意隔断的。圣人教人必要是如此，方可谓之知；不然，只是不曾知。此却是何等紧切着实的工夫？如今苦苦定要说知行做两个，是甚么意？某要说做一个，是什么意？若不知立言宗旨，只管说一个、两个，亦有甚用？”",
      "爱曰：“古人说知行做两个，亦是要人见个分晓。一行做知的功夫，一行做行的功夫，即功夫始有下落。”",
      "先生曰：“此却失了古人宗旨也。某尝说：知是行的主意，行是知的功夫；知是行之始，行是知之成。若会得时，只说一个知，已自有行在；只说一个行，已自有知在。古人所以既说一个知，又说一个行者：只为世间有一种人，懵懵懂懂地任意去做，全不解思惟省察，也只是个冥行妄作，所以必说个知，方才行得是；又有一种人，茫茫荡荡悬空去思索，全不肯着实躬行，也只是个揣摸影响，所以必说一个行，方才知得真。此是古人不得已补偏救弊的说话，若见得这个意时，即一言而足。今人却就将知行分作两件去做，以为必先知了，然后能行。我如今且去讲习、讨论做知的工夫，待知得真了，方去做行的工夫；故遂终身不行，亦遂终身不知。此不是小病痛，其来已非一日矣。某今说个知行合一，正是对病的药。又不是某凿空杜撰，知行本体原是如此。今若知得宗旨时，即说两个亦不妨，亦只是一个。若不会宗旨，便说一个，亦济得甚事？只是闲说话。”"
    ]
  },
  {
    "id": "shi-shuo",
    "lang": "zh-CN",
    "book": "世说新语",
    "author": "刘义庆",
    "heading": "任诞第二十三",
    "midChapter": true,
    "page": 418,
    "cloth": "#27433f",
    "source": "https://www.gutenberg.org/ebooks/24047",
    "paragraphs": [
      "王子猷尝暂寄人空宅住，便令种竹。或问：“暂住何烦尔？”王啸咏良久，直指竹曰：“何可一日无此君？”",
      "王子猷居山阴，夜大雪，眠觉，开室，命酌酒。四望皎然，因起彷徨，咏左思招隐诗。忽忆戴安道，时戴在剡，即便夜乘小船就之。经宿方至，造门不前而返。人问其故，王曰：“吾本乘兴而行，兴尽而返，何必见戴？”",
      "王卫军云：“酒正自引人着胜地。”",
      "王子猷出都，尚在渚下。旧闻桓子野善吹笛，而不相识。遇桓于岸上过，王在船中，客有识之者云：“是桓子野。”王便令人与相闻云：“闻君善吹笛，试为我一奏。”桓时已贵显，素闻王名，即便回下车，踞胡床，为作三调。弄毕，便上车去。客主不交一言。",
      "桓南郡被召作太子洗马，船泊荻渚。王大服散后已小醉，往看桓。桓为设酒，不能冷饮，频语左右：“令温酒来！”桓乃流涕呜咽，王便欲去。桓以手巾掩泪，因谓王曰：“犯我家讳，何预卿事？”王叹曰：“灵宝故自达。”",
      "王孝伯问王大：“阮籍何如司马相如？”王大曰：“阮籍胸中垒块，故须酒浇之。”",
      "王佛大叹言：“三日不饮酒，觉形神不复相亲。”",
      "王孝伯言：“名士不必须奇才。但使常得无事，痛饮酒，熟读离骚，便可称名士。”",
      "王长史登茅山，大恸哭曰：“琅邪王伯舆，终当为情死。”"
    ]
  },
  {
    "id": "gu-wen",
    "lang": "zh-CN",
    "book": "古文观止",
    "author": "吴楚材等",
    "heading": "前赤壁赋",
    "near": 3,
    "page": 312,
    "cloth": "#23344c",
    "source": "https://www.gutenberg.org/ebooks/25225",
    "paragraphs": [
      "壬戌之秋，七月既望，苏子与客泛舟游于赤壁之下。清风徐来，水波不兴。举酒属客，诵明月之诗，歌窈窕之章。少焉，月出于东山之上，徘徊于斗牛之间。白露横江，水光接天。纵一苇之所如，凌万顷之茫然。浩浩乎如冯虚御风而不知其所止，飘飘乎如遗世独立，羽化而登仙。",
      "于是饮酒乐甚，扣舷而歌之。歌曰：“桂棹兮兰桨，击空明兮溯流光。渺渺兮予怀，望美人兮天一方。”客有吹洞箫者，倚歌而和之，其声呜呜然：如怨、如慕、如泣、如诉；余音袅袅，不绝如缕；舞幽壑之潜蛟，泣孤舟之嫠妇。",
      "苏子愀然，正襟危坐而问客曰：“何为其然也？”",
      "客曰：“‘月明星稀，乌鹊南飞’，此非曹孟德之诗乎？西望夏口，东望武昌；山川相缪，郁乎苍苍。此非孟德之困于周郎者乎？方其破荆州，下江陵，顺流而东也，舳舻千里，旌旗蔽空，酾酒临江，横槊赋诗，固一世之雄也，而今安在哉！况与子渔樵于江渚之上，侣鱼虾而友麋鹿；驾一叶之扁舟，举匏樽以相属；寄蜉蝣于天地，渺沧海之一粟。哀吾生之须臾，羡长江之无穷；挟飞仙以遨游，抱明月而长终；知不可乎骤得，托遗响于悲风。”",
      "苏子曰：“客亦知夫水与月乎？逝者如斯，而未尝往也；盈虚者如彼，而卒莫消长也，盖将自其变者而观之，则天地曾不能以一瞬；自其不变者而观之，则物与我皆无尽也。而又何羡乎？且夫天地之间，物各有主，苟非吾之所有，虽一毫而莫取；惟江上之清风，与山间之明月，耳得之而为声，目遇之而成色。取之无禁，用之不竭。是造物者之无尽藏也，而吾与子之所共适。”",
      "客喜而笑，洗盏更酌。肴核既尽，杯盘狼藉。相与枕藉乎舟中，不知东方之既白。"
    ]
  },
  {
    "id": "dongpo",
    "lang": "zh-CN",
    "book": "东坡志林",
    "author": "苏轼",
    "heading": "记游",
    "midChapter": true,
    "page": 6,
    "cloth": "#3d4a35",
    "source": "https://www.gutenberg.org/ebooks/24114",
    "paragraphs": [
      "# 记承天寺夜游",
      "元丰六年十月十二日夜，解衣欲睡，月色入户，欣然起行。念无与乐者，遂至承天寺寻张怀民。怀民亦未寝，相与步于中庭。庭下如积水空明，水中藻荇交横，盖竹柏影也。何夜无月，何处无竹柏，但少闲人如吾两人耳。",
      "\f",
      "# 游沙湖",
      "黄州东南三十里为沙湖，亦曰螺师店，予买田其间。因往相田得疾，闻麻桥人庞安常善医而聋，遂往求疗。安常虽聋，而颖悟绝人，以纸画字，书不数字，辄深了人意。余戏之曰：“余以手为口，君以眼为耳，皆一时异人也。”疾愈，与之同游清泉寺。寺在蕲水郭门外二里许，有王逸少洗笔泉，水极甘，下临兰溪，溪水西流。余作歌云：“山下兰芽短浸溪，松间沙路净无泥，萧萧暮雨子规啼。谁道人生无再少？君看流水尚能西，休将白发唱黄鸡。”是日剧饮而归。"
    ]
  },
  {
    "id": "tao-an",
    "lang": "zh-CN",
    "book": "陶庵梦忆",
    "author": "张岱",
    "heading": "西湖七月半",
    "page": 94,
    "cloth": "#3f3150",
    "source": "https://www.gutenberg.org/ebooks/25401",
    "paragraphs": [
      "西湖七月半，一无可看，止可看看七月半之人。看七月半之人，以五类看之。其一，楼船箫鼓，峨冠盛筵，灯火优傒，声光相乱，名为看月而实不见月者，看之。其一，亦船亦楼，名娃闺秀，携及童娈，笑啼杂之，环坐露台，左右盼望，身在月下而实不看月者，看之。其一，亦船亦声歌，名妓闲僧，浅斟低唱，弱管轻丝，竹肉相发，亦在月下，亦看月，而欲人看其看月者，看之。其一，不舟不车，不衫不帻，酒醉饭饱，呼群三五，跻入人丛，昭庆、断桥，嘄呼嘈杂，装假醉，唱无腔曲，月亦看，看月者亦看，不看月者亦看，而实无一看者，看之。其一，小船轻幌，净几暖炉，茶铛旋煮，素瓷静递，好友佳人，邀月同坐，或匿影树下，或逃嚣里湖，看月而人不见其看月之态，亦不作意看月者，看之。杭人游湖，巳出酉归，避月如仇，是夕好名，逐队争出，多犒门军酒钱，轿夫擎燎，列俟岸上。一入舟，速舟子急放断桥，赶入胜会。以故二鼓以前，人声鼓吹，如沸如撼，如魇如呓，如聋如哑，大船小船一齐凑岸，一无所见，止见篙击篙，舟触舟，肩摩肩，面看面而已。少刻兴尽，官府席散，皂隶喝道去，轿夫叫船上人，怖以关门，灯笼火把如列星，一一簇拥而去。岸上人亦逐队赶门，渐稀渐薄，顷刻散尽矣。吾辈始舣舟近岸，断桥石磴始凉，席其上，呼客纵饮。此时，月如镜新磨，山复整妆，湖复颒面。向之浅斟低唱者出，匿影树下者亦出，吾辈往通声气，拉与同坐。韵友来，名妓至，杯箸安，竹肉发。月色苍凉，东方将白，客方散去。吾辈纵舟，酣睡于十里荷花之中，香气拍人，清梦甚惬。"
    ]
  },
  {
    "id": "fu-sheng",
    "lang": "zh-CN",
    "book": "浮生六记",
    "author": "沈复",
    "heading": "卷一　闺房记乐",
    "midChapter": true,
    "page": 18,
    "cloth": "#7a4a3a",
    "source": "https://www.gutenberg.org/ebooks/25192",
    "paragraphs": [
      "中秋日，余病初愈。以芸半年新妇，未尝一至间壁之沧浪亭，先令老仆约守者勿放闲人，于将晚时，偕芸及余幼妹，一妪一婢扶焉，老仆前导，过石桥，进门折东，曲径而入。叠石成山，林木葱翠，亭在土山之巅。循级至亭心，周望极目可数里，炊烟四起，晚霞灿然。隔岸名“近山林”，为大宪行台宴集之地，时正谊书院犹未启也。携一毯设亭中，席地环坐，守者烹茶以进。少焉，一轮明月已上林梢，渐觉风生袖底，月到波心，俗虑尘怀，爽然顿释。芸曰：“今日之游乐矣！若驾一叶扁舟，往来亭下，不更快哉！”时已上灯，忆及七月十五夜之惊，相扶下亭而归。吴俗，妇女是晚不拘大家小户皆出，结队而游，名曰“走月亮”。沧浪亭幽雅清旷，反无一人至者。",
      "吾父稼夫公喜认义子，以故余异姓弟兄有二十六人。吾母亦有义女九人，九人中王二姑、俞六姑与芸最和好。王痴憨善饮，俞豪爽善谈。每集，必逐余居外，而得三女同榻，此俞六姑一人计也。余笑曰：“俟妹于归后，我当邀妹丈来，一住必十日。”俞曰：“我亦来此，与嫂同榻，不大妙耶？”芸与王微笑而已。",
      "时为吾弟启堂娶妇，迁居饮马桥之仓米巷，屋虽宏畅，非复沧浪亭之幽雅矣。吾母诞辰演剧，芸初以为奇观。吾父素无忌讳，点演《惨别》等剧，老伶刻画，见者情动。余窥帘见芸忽起去，良久不出，入内探之；俞与王亦继至。见芸一人支颐独坐镜奁之侧，余曰：“何不快乃尔？”芸曰：“观剧原以陶情，今日之戏徒令人断肠耳。”俞与王皆笑之。余曰：“此深于情者也。”俞曰：“嫂将竟日独坐于此耶？”芸曰：“俟有可观者再往耳。”王闻言先出，请吾母点《刺梁》、《后索》等剧，劝芸出观，始称快。"
    ]
  },
  {
    "id": "hong-lou",
    "lang": "zh-CN",
    "book": "红楼梦",
    "author": "曹雪芹",
    "heading": "第二十三回",
    "midChapter": true,
    "page": 258,
    "cloth": "#7a1f22",
    "source": "https://www.gutenberg.org/ebooks/24264",
    "paragraphs": [
      "那一日正当三月中浣，早饭后，宝玉携了一套《会真记》，走到沁芳闸桥边桃花底下一块石上坐着，展开《会真记》，从头细玩。正看到“落红成阵”，只见一阵风过，把树头上桃花吹下一大半来，落的满身满书满地皆是。宝玉要抖将下来，恐怕脚步践踏了，只得兜了那花瓣，来至池边，抖在池内。那花瓣浮在水面，飘飘荡荡，竟流出沁芳闸去了。",
      "回来只见地下还有许多，宝玉正踟蹰间，只听背后有人说道：“你在这里作什么？”宝玉一回头，却是林黛玉来了，肩上担着花锄，锄上挂着花囊，手内拿着花帚。宝玉笑道：“好，好，来把这个花扫起来，撂在那水里。我才撂了好些在那里呢。”林黛玉道：“撂在水里不好。你看这里的水干净，只一流出去，有人家的地方脏的臭的混倒，仍旧把花遭塌了。那畸角上我有一个花冢，如今把他扫了，装在这绢袋里，拿土埋上，日久不过随土化了，岂不干净。”",
      "宝玉听了喜不自禁，笑道：“待我放下书，帮你来收拾。”黛玉道：“什么书？”宝玉见问，慌的藏之不迭，便说道：“不过是《中庸》《大学》。”黛玉笑道：“你又在我跟前弄鬼。趁早儿给我瞧，好多着呢。”宝玉道：“好妹妹，若论你，我是不怕的。你看了，好歹别告诉别人去。真真这是好书！你要看了，连饭也不想吃呢。”一面说，一面递了过去。林黛玉把花具且都放下，接书来瞧，从头看去，越看越爱看，不到一顿饭工夫，将十六出俱已看完，自觉词藻警人，余香满口。虽看完了书，却只管出神，心内还默默记诵。",
      "宝玉笑道：“妹妹，你说好不好？”林黛玉笑道：“果然有趣。”宝玉笑道：“我就是个‘多愁多病身’，你就是那‘倾国倾城貌’。”林黛玉听了，不觉带腮连耳通红，登时直竖起两道似蹙非蹙的眉，瞪了两只似睁非睁的眼，微腮带怒，薄面含嗔，指宝玉道：“你这该死的胡说！好好的把这淫词艳曲弄了来，还学了这些混话来欺负我。我告诉舅舅舅母去。”说到“欺负”两个字上，早又把眼睛圈儿红了，转身就走。宝玉着了急，向前拦住说道：“好妹妹，千万饶我这一遭，原是我说错了。若有心欺负你，明儿我掉在池子里，教个癞头鼋吞了去，变个大忘八，等你明儿做了‘一品夫人’病老归西的时候，我往你坟上替你驮一辈子的碑去。”说的林黛玉嗤的一声笑了，揉着眼睛，一面笑道：“一般也唬的这个调儿，还只管胡说。‘呸，原来是苗而不秀，是个银样镴枪头。’”宝玉听了，笑道：“你这个呢？我也告诉去。”林黛玉笑道：“你说你会过目成诵，难道我就不能一目十行么？”"
    ]
  },
  {
    "id": "lao-can",
    "lang": "zh-CN",
    "book": "老残游记",
    "author": "刘鹗",
    "heading": "第二回",
    "midChapter": true,
    "page": 14,
    "cloth": "#4a4a2c",
    "source": "https://www.gutenberg.org/ebooks/23850",
    "paragraphs": [
      "一路秋山红叶，老圃黄花，颇不寂寞。到了济南府，进得城来，家家泉水，户户垂杨，比那江南风景，觉得更为有趣。到了小布政司街，觅了一家客店，名叫高升店，将行李卸下，开发了车价酒钱，胡乱吃点晚饭，也就睡了。",
      "次日清晨起来，吃点儿点心，便摇着串铃满街踅了一趟，虚应一应故事。午后便步行至鹊华桥边，雇了一只小船，荡起双桨，朝北不远，便到历下亭前。下船进去，入了大门，便是一个亭子，油漆已大半剥蚀。亭子上悬了一副对联，写的是“历下此亭古，济南名士多”，上写着“杜工部句”，下写着“道州何绍基书”。亭子旁边虽有几间房屋，也没有甚么意思。复行下船，向西荡去，不甚远，又到了铁公祠畔。你道铁公是谁？就是明初与燕王为难的那个铁铉。后人敬他的忠义，所以至今春秋时节，土人尚不断的来此进香。",
      "到了铁公祠前，朝南一望，只见对面千佛山上，梵宇僧楼，与那苍松翠柏，高下相间，红的火红，白的雪白，青的靛青，绿的碧绿，更有那一株半株的丹枫夹在里面，仿佛宋人赵千里的一幅大画，做了一架数十里长的屏风。正在叹赏不绝，忽听一声渔唱，低头看去，谁知那明湖业已澄净的同镜子一般。那千佛山的倒影映在湖里，显得明明白白，那楼台树木，格外光彩，觉得比上头的一个千佛山还要好看，还要清楚。这湖的南岸，上去便是街市，却有一层芦苇，密密遮住。现在正是开花的时候，一片白花映着带水气的斜阳，好似一条粉红绒毯，做了上下两个山的垫子，实在奇绝。",
      "老残心里想道：“如此佳景，为何没有甚么游人？”看了一会儿，回转身来，看那大门里面楹柱上有副对联，写的是“四面荷花三面柳，一城山色半城湖”，暗暗点头道：“真正不错！”进了大门，正面便是铁公享堂，朝东便是一个荷池。绕着曲折的回廊，到了荷池东面，就是个圆门。圆门东边有三间旧房，有个破匾，上题“古水仙祠”四个字。祠前一副破旧对联，写的是“一盏寒泉荐秋菊，三更画舫穿藕花”。过了水仙祠，仍旧上了船，荡到历下亭的后面。两边荷叶荷花将船夹住，那荷叶初枯，擦的船嗤嗤价响；那水鸟被人惊起，格格价飞；那已老的莲蓬，不断的蹦到船窗里面来。老残随手摘了几个莲蓬，一面吃着，一面船已到了鹊华桥畔了。",
      "到了鹊华桥，才觉得人烟稠密，也有挑担子的，也有推小车子的，也有坐二人抬小蓝呢轿子的。轿子后面，一个跟班的戴个红缨帽子，膀子底下夹个护书，拼命价奔，一面用手中擦汗，一面低着头跑。街上五六岁的孩子不知避人，被那轿夫无意踢倒一个，他便哇哇的哭起。他的母亲赶忙跑来问：“谁碰倒你的？谁碰倒你的？”那个孩子只是哇哇的哭，并不说话。问了半天，才带哭说了一句道：“抬轿子的！”他母亲抬头看时，轿子早已跑的有二里多远了。那妇人牵了孩子，嘴里不住咭咭咕咕的骂着，就回去了。"
    ]
  },
  {
    "id": "pride-and-prejudice",
    "lang": "en",
    "book": "Pride and Prejudice",
    "author": "Jane Austen",
    "heading": "Chapter I",
    "page": 2,
    "cloth": "#6b2433",
    "source": "https://www.gutenberg.org/ebooks/1342",
    "paragraphs": [
      "It is a truth universally acknowledged, that a single man in possession of a good fortune must be in want of a wife.",
      "However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered as the rightful property of some one or other of their daughters.",
      "“My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let at last?”",
      "Mr. Bennet replied that he had not.",
      "“But it is,” returned she; “for Mrs. Long has just been here, and she told me all about it.”",
      "Mr. Bennet made no answer.",
      "“Do not you want to know who has taken it?” cried his wife, impatiently.",
      "“_You_ want to tell me, and I have no objection to hearing it.”",
      "This was invitation enough.",
      "“Why, my dear, you must know, Mrs. Long says that Netherfield is taken by a young man of large fortune from the north of England; that he came down on Monday in a chaise and four to see the place, and was so much delighted with it that he agreed with Mr. Morris immediately; that he is to take possession before Michaelmas, and some of his servants are to be in the house by the end of next week.”",
      "“What is his name?”",
      "“Bingley.”",
      "“Is he married or single?”",
      "“Oh, single, my dear, to be sure! A single man of large fortune; four or five thousand a year. What a fine thing for our girls!”",
      "“How so? how can it affect them?”",
      "“My dear Mr. Bennet,” replied his wife, “how can you be so tiresome? You must know that I am thinking of his marrying one of them.”",
      "“Is that his design in settling here?”",
      "“Design? Nonsense, how can you talk so! But it is very likely that he _may_ fall in love with one of them, and therefore you must visit him as soon as he comes.”",
      "“I see no occasion for that. You and the girls may go—or you may send them by themselves, which perhaps will be still better; for as you are as handsome as any of them, Mr. Bingley might like you the best of the party.”",
      "“My dear, you flatter me. I certainly _have_ had my share of beauty, but I do not pretend to be anything extraordinary now. When a woman has five grown-up daughters, she ought to give over thinking of her own beauty.”",
      "“In such cases, a woman has not often much beauty to think of.”",
      "“But, my dear, you must indeed go and see Mr. Bingley when he comes into the neighbourhood.”",
      "“It is more than I engage for, I assure you.”",
      "“But consider your daughters. Only think what an establishment it would be for one of them. Sir William and Lady Lucas are determined to go, merely on that account; for in general, you know, they visit no new comers. Indeed you must go, for it will be impossible for _us_ to visit him, if you do not.”",
      "“You are over scrupulous, surely. I dare say Mr. Bingley will be very glad to see you; and I will send a few lines by you to assure him of my hearty consent to his marrying whichever he chooses of the girls—though I must throw in a good word for my little Lizzy.”",
      "“I desire you will do no such thing. Lizzy is not a bit better than the others: and I am sure she is not half so handsome as Jane, nor half so good-humoured as Lydia. But you are always giving _her_ the preference.”",
      "“They have none of them much to recommend them,” replied he: “they are all silly and ignorant like other girls; but Lizzy has something more of quickness than her sisters.”"
    ]
  },
  {
    "id": "walden",
    "lang": "en",
    "book": "Walden",
    "author": "H. D. Thoreau",
    "heading": "Where I Lived, and What I Lived For",
    "midChapter": true,
    "page": 98,
    "cloth": "#33503a",
    "source": "https://www.gutenberg.org/ebooks/205",
    "paragraphs": [
      "I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived. I did not wish to live what was not life, living is so dear; nor did I wish to practise resignation, unless it was quite necessary. I wanted to live deep and suck out all the marrow of life, to live so sturdily and Spartan-like as to put to rout all that was not life, to cut a broad swath and shave close, to drive life into a corner, and reduce it to its lowest terms, and, if it proved to be mean, why then to get the whole and genuine meanness of it, and publish its meanness to the world; or if it were sublime, to know it by experience, and be able to give a true account of it in my next excursion. For most men, it appears to me, are in a strange uncertainty about it, whether it is of the devil or of God, and have _somewhat hastily_ concluded that it is the chief end of man here to “glorify God and enjoy him forever.”",
      "Still we live meanly, like ants; though the fable tells us that we were long ago changed into men; like pygmies we fight with cranes; it is error upon error, and clout upon clout, and our best virtue has for its occasion a superfluous and evitable wretchedness. Our life is frittered away by detail. An honest man has hardly need to count more than his ten fingers, or in extreme cases he may add his ten toes, and lump the rest. Simplicity, simplicity, simplicity! I say, let your affairs be as two or three, and not a hundred or a thousand; instead of a million count half a dozen, and keep your accounts on your thumb nail. In the midst of this chopping sea of civilized life, such are the clouds and storms and quicksands and thousand-and-one items to be allowed for, that a man has to live, if he would not founder and go to the bottom and not make his port at all, by dead reckoning, and he must be a great calculator indeed who succeeds. Simplify, simplify. Instead of three meals a day, if it be necessary eat but one; instead of a hundred dishes, five; and reduce other things in proportion. Our life is like a German Confederacy, made up of petty states, with its boundary forever fluctuating, so that even a German cannot tell you how it is bounded at any moment. The nation itself, with all its so called internal improvements, which, by the way, are all external and superficial, is just such an unwieldy and overgrown establishment, cluttered with furniture and tripped up by its own traps, ruined by luxury and heedless expense, by want of calculation and a worthy aim, as the million households in the land; and the only cure for it as for them is in a rigid economy, a stern and more than Spartan simplicity of life and elevation of purpose. It lives too fast. Men think that it is essential that the _Nation_ have commerce, and export ice, and talk through a telegraph, and ride thirty miles an hour, without a doubt, whether _they_ do or not; but whether we should live like baboons or like men, is a little uncertain. If we do not get out sleepers, and forge rails, and devote days and nights to the work, but go to tinkering upon our _lives_ to improve _them_, who will build railroads? And if railroads are not built, how shall we get to heaven in season? But if we stay at home and mind our business, who will want railroads? We do not ride on the railroad; it rides upon us. Did you ever think what those sleepers are that underlie the railroad? Each one is a man, an Irish-man, or a Yankee man. The rails are laid on them, and they are covered with sand, and the cars run smoothly over them. They are sound sleepers, I assure you. And every few years a new lot is laid down and run over; so that, if some have the pleasure of riding on a rail, others have the misfortune to be ridden upon. And when they run over a man that is walking in his sleep, a supernumerary sleeper in the wrong position, and wake him up, they suddenly stop the cars, and make a hue and cry about it, as if this were an exception. I am glad to know that it takes a gang of men for every five miles to keep the sleepers down and level in their beds as it is, for this is a sign that they may sometime get up again."
    ]
  },
  {
    "id": "jane-eyre",
    "lang": "en",
    "book": "Jane Eyre",
    "author": "Charlotte Brontë",
    "heading": "Chapter I",
    "page": 2,
    "cloth": "#4a2030",
    "source": "https://www.gutenberg.org/ebooks/1260",
    "paragraphs": [
      "There was no possibility of taking a walk that day. We had been wandering, indeed, in the leafless shrubbery an hour in the morning; but since dinner (Mrs. Reed, when there was no company, dined early) the cold winter wind had brought with it clouds so sombre, and a rain so penetrating, that further outdoor exercise was now out of the question.",
      "I was glad of it: I never liked long walks, especially on chilly afternoons: dreadful to me was the coming home in the raw twilight, with nipped fingers and toes, and a heart saddened by the chidings of Bessie, the nurse, and humbled by the consciousness of my physical inferiority to Eliza, John, and Georgiana Reed.",
      "The said Eliza, John, and Georgiana were now clustered round their mama in the drawing-room: she lay reclined on a sofa by the fireside, and with her darlings about her (for the time neither quarrelling nor crying) looked perfectly happy. Me, she had dispensed from joining the group; saying, “She regretted to be under the necessity of keeping me at a distance; but that until she heard from Bessie, and could discover by her own observation, that I was endeavouring in good earnest to acquire a more sociable and childlike disposition, a more attractive and sprightly manner—something lighter, franker, more natural, as it were—she really must exclude me from privileges intended only for contented, happy, little children.”",
      "“What does Bessie say I have done?” I asked.",
      "“Jane, I don’t like cavillers or questioners; besides, there is something truly forbidding in a child taking up her elders in that manner. Be seated somewhere; and until you can speak pleasantly, remain silent.”",
      "A breakfast-room adjoined the drawing-room, I slipped in there. It contained a bookcase: I soon possessed myself of a volume, taking care that it should be one stored with pictures. I mounted into the window-seat: gathering up my feet, I sat cross-legged, like a Turk; and, having drawn the red moreen curtain nearly close, I was shrined in double retirement.",
      "Folds of scarlet drapery shut in my view to the right hand; to the left were the clear panes of glass, protecting, but not separating me from the drear November day. At intervals, while turning over the leaves of my book, I studied the aspect of that winter afternoon. Afar, it offered a pale blank of mist and cloud; near a scene of wet lawn and storm-beat shrub, with ceaseless rain sweeping away wildly before a long and lamentable blast."
    ]
  },
  {
    "id": "looking-glass",
    "lang": "en",
    "book": "Through the Looking-Glass",
    "author": "Lewis Carroll",
    "heading": "Looking-Glass House",
    "midChapter": true,
    "page": 6,
    "cloth": "#7a2a20",
    "source": "https://www.gutenberg.org/ebooks/12",
    "paragraphs": [
      "“Do you hear the snow against the window-panes, Kitty? How nice and soft it sounds! Just as if some one was kissing the window all over outside. I wonder if the snow _loves_ the trees and fields, that it kisses them so gently? And then it covers them up snug, you know, with a white quilt; and perhaps it says, ‘Go to sleep, darlings, till the summer comes again.’ And when they wake up in the summer, Kitty, they dress themselves all in green, and dance about—whenever the wind blows—oh, that’s very pretty!” cried Alice, dropping the ball of worsted to clap her hands. “And I do so _wish_ it was true! I’m sure the woods look sleepy in the autumn, when the leaves are getting brown.",
      "“Kitty, can you play chess? Now, don’t smile, my dear, I’m asking it seriously. Because, when we were playing just now, you watched just as if you understood it: and when I said ‘Check!’ you purred! Well, it _was_ a nice check, Kitty, and really I might have won, if it hadn’t been for that nasty Knight, that came wiggling down among my pieces. Kitty, dear, let’s pretend—” And here I wish I could tell you half the things Alice used to say, beginning with her favourite phrase “Let’s pretend.” She had had quite a long argument with her sister only the day before—all because Alice had begun with “Let’s pretend we’re kings and queens;” and her sister, who liked being very exact, had argued that they couldn’t, because there were only two of them, and Alice had been reduced at last to say, “Well, _you_ can be one of them then, and _I’ll_ be all the rest.” And once she had really frightened her old nurse by shouting suddenly in her ear, “Nurse! Do let’s pretend that I’m a hungry hyaena, and you’re a bone.”",
      "But this is taking us away from Alice’s speech to the kitten. “Let’s pretend that you’re the Red Queen, Kitty! Do you know, I think if you sat up and folded your arms, you’d look exactly like her. Now do try, there’s a dear!” And Alice got the Red Queen off the table, and set it up before the kitten as a model for it to imitate: however, the thing didn’t succeed, principally, Alice said, because the kitten wouldn’t fold its arms properly. So, to punish it, she held it up to the Looking-glass, that it might see how sulky it was—“and if you’re not good directly,” she added, “I’ll put you through into Looking-glass House. How would you like _that_?”",
      "“Now, if you’ll only attend, Kitty, and not talk so much, I’ll tell you all my ideas about Looking-glass House. First, there’s the room you can see"
    ]
  },
  {
    "id": "moby-dick",
    "lang": "en",
    "book": "Moby-Dick",
    "author": "Herman Melville",
    "heading": "Loomings",
    "page": 2,
    "cloth": "#1d3350",
    "source": "https://www.gutenberg.org/ebooks/2701",
    "paragraphs": [
      "Call me Ishmael. Some years ago—never mind how long precisely—having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world. It is a way I have of driving off the spleen and regulating the circulation. Whenever I find myself growing grim about the mouth; whenever it is a damp, drizzly November in my soul; whenever I find myself involuntarily pausing before coffin warehouses, and bringing up the rear of every funeral I meet; and especially whenever my hypos get such an upper hand of me, that it requires a strong moral principle to prevent me from deliberately stepping into the street, and methodically knocking people’s hats off—then, I account it high time to get to sea as soon as I can. This is my substitute for pistol and ball. With a philosophical flourish Cato throws himself upon his sword; I quietly take to the ship. There is nothing surprising in this. If they but knew it, almost all men in their degree, some time or other, cherish very nearly the same feelings towards the ocean with me.",
      "There now is your insular city of the Manhattoes, belted round by wharves as Indian isles by coral reefs—commerce surrounds it with her surf. Right and left, the streets take you waterward. Its extreme downtown is the battery, where that noble mole is washed by waves, and cooled by breezes, which a few hours previous were out of sight of land. Look at the crowds of water-gazers there.",
      "Circumambulate the city of a dreamy Sabbath afternoon. Go from Corlears Hook to Coenties Slip, and from thence, by Whitehall, northward. What do you see?—Posted like silent sentinels all around the town, stand thousands upon thousands of mortal men fixed in ocean reveries. Some leaning against the spiles; some seated upon the pier-heads; some looking over the bulwarks of ships from China; some high aloft in the rigging, as if striving to get a still better seaward peep. But these are all landsmen; of week days pent up in lath and plaster—tied to counters, nailed to benches, clinched to desks. How then is this? Are the green fields gone? What do they here?",
      "But look! here come more crowds, pacing straight for the water, and seemingly bound for a dive. Strange! Nothing will content them but the extremest limit of the land; loitering under the shady lee of yonder warehouses will not suffice. No. They must get just as nigh the water as they possibly can without falling in. And there they"
    ]
  },
  {
    "id": "great-expectations",
    "lang": "en",
    "book": "Great Expectations",
    "author": "Charles Dickens",
    "heading": "Chapter I",
    "page": 2,
    "cloth": "#5a3a1c",
    "source": "https://www.gutenberg.org/ebooks/1400",
    "paragraphs": [
      "My father’s family name being Pirrip, and my Christian name Philip, my infant tongue could make of both names nothing longer or more explicit than Pip. So, I called myself Pip, and came to be called Pip.",
      "I give Pirrip as my father’s family name, on the authority of his tombstone and my sister,—Mrs. Joe Gargery, who married the blacksmith. As I never saw my father or my mother, and never saw any likeness of either of them (for their days were long before the days of photographs), my first fancies regarding what they were like were unreasonably derived from their tombstones. The shape of the letters on my father’s, gave me an odd idea that he was a square, stout, dark man, with curly black hair. From the character and turn of the inscription, “_Also Georgiana Wife of the Above_,” I drew a childish conclusion that my mother was freckled and sickly. To five little stone lozenges, each about a foot and a half long, which were arranged in a neat row beside their grave, and were sacred to the memory of five little brothers of mine,—who gave up trying to get a living, exceedingly early in that universal struggle,—I am indebted for a belief I religiously entertained that they had all been born on their backs with their hands in their trousers-pockets, and had never taken them out in this state of existence.",
      "Ours was the marsh country, down by the river, within, as the river wound, twenty miles of the sea. My first most vivid and broad impression of the identity of things seems to me to have been gained on a memorable raw afternoon towards evening. At such a time I found out for certain that this bleak place overgrown with nettles was the churchyard; and that Philip Pirrip, late of this parish, and also Georgiana wife of the above, were dead and buried; and that Alexander, Bartholomew, Abraham, Tobias, and Roger, infant children of the aforesaid, were also dead and buried; and that the dark flat wilderness beyond the churchyard, intersected with dikes and mounds and gates, with scattered cattle feeding on it, was the marshes; and that the low leaden line beyond was the river; and that the distant savage lair from which the wind was rushing was the sea; and that the small bundle of shivers growing afraid of it all and beginning to cry, was Pip.",
      "“Hold your noise!” cried a terrible voice, as a man started up from among the graves at the side of the church porch. “Keep still, you little devil, or I’ll cut your throat!”"
    ]
  },
  {
    "id": "odyssey",
    "lang": "en",
    "book": "The Odyssey",
    "author": "Homer",
    "heading": "Book I",
    "page": 2,
    "cloth": "#1f4a4a",
    "source": "https://www.gutenberg.org/ebooks/1727",
    "paragraphs": [
      "Tell me, O Muse, of that ingenious hero who travelled far and wide after he had sacked the famous town of Troy. Many cities did he visit, and many were the nations with whose manners and customs he was acquainted; moreover he suffered much by sea while trying to save his own life and bring his men safely home; but do what he might he could not save his men, for they perished through their own sheer folly in eating the cattle of the Sun-god Hyperion; so the god prevented them from ever reaching home. Tell me, too, about all these things, oh daughter of Jove, from whatsoever source you may know them.",
      "So now all who escaped death in battle or by shipwreck had got safely home except Ulysses, and he, though he was longing to return to his wife and country, was detained by the goddess Calypso, who had got him into a large cave and wanted to marry him. But as years went by, there came a time when the gods settled that he should go back to Ithaca; even then, however, when he was among his own people, his troubles were not yet over; nevertheless all the gods had now begun to pity him except Neptune, who still persecuted him without ceasing and would not let him get home.",
      "Now Neptune had gone off to the Ethiopians, who are at the world’s end, and lie in two halves, the one looking West and the other East. He had gone there to accept a hecatomb of sheep and oxen, and was enjoying himself at his festival; but the other gods met in the house of Olympian Jove, and the sire of gods and men spoke first. At that moment he was thinking of Aegisthus, who had been killed by Agamemnon’s son Orestes; so he said to the other gods:",
      "“See now, how men lay blame upon us gods for what is after all nothing but their own folly. Look at Aegisthus; he must needs make love to Agamemnon’s wife unrighteously and then kill Agamemnon, though he knew it would be the death of him; for I sent Mercury to warn him not to do either of these things, inasmuch as Orestes would be sure to take his revenge when he grew up and wanted to return home. Mercury told him this in all good will but he would not listen, and now he has paid for everything in full.”",
      "Then Minerva said, “Father, son of Saturn, King of kings, it served Aegisthus right, and so it would any one else who does as he did; but Aegisthus is neither here nor there; it is for Ulysses that my heart bleeds, when I think of his sufferings in that lonely sea-girt island, far away, poor man, from all his friends. It is an island covered with forest,"
    ]
  },
  {
    "id": "meditations",
    "lang": "en",
    "book": "Meditations",
    "author": "Marcus Aurelius",
    "heading": "The Fourth Book",
    "midChapter": true,
    "page": 36,
    "cloth": "#50321f",
    "source": "https://www.gutenberg.org/ebooks/2680",
    "paragraphs": [
      "They seek for themselves private retiring places, as country villages, the sea-shore, mountains; yea thou thyself art wont to long much after such places. But all this thou must know proceeds from simplicity in the highest degree. At what time soever thou wilt, it is in thy power to retire into thyself, and to be at rest, and free from all businesses. A man cannot any whither retire better than to his own soul; he especially who is beforehand provided of such things within, which whensoever he doth withdraw himself to look in, may presently afford unto him perfect ease and tranquillity. By tranquillity I understand a decent orderly disposition and carriage, free from all confusion and tumultuousness. Afford then thyself this retiring continually, and thereby refresh and renew thyself. Let these precepts be brief and fundamental, which as soon as thou dost call them to mind, may suffice thee to purge thy soul throughly, and to send thee away well pleased with those things whatsoever they be, which now again after this short withdrawing of thy soul into herself thou dost return unto. For what is it that thou art offended at? Can it be at the wickedness of men, when thou dost call to mind this conclusion, that all reasonable creatures are made one for another? and that it is part of justice to bear with them? and that it is against their wills that they offend? and how many already, who once likewise prosecuted their enmities, suspected, hated, and fiercely contended, are now long ago stretched out, and reduced unto ashes? It is time for thee to make an end. As for those things which among the common chances of the world happen unto thee as thy particular lot and portion, canst thou be displeased with any of them, when thou dost call that our ordinary dilemma to mind, either a providence, or Democritus his atoms; and with it, whatsoever we brought to prove that the whole world is as it were one city? And as for thy body, what canst thou fear, if thou dost consider that thy mind and understanding, when once it hath recollected itself, and knows its own power, hath in this life and breath (whether it run smoothly and gently, or whether harshly and rudely), no interest at all, but is altogether indifferent: and whatsoever else thou hast heard and assented unto concerning either pain or pleasure? But the care of thine honour and reputation will perchance distract thee? How can that be, if thou dost look back, and consider both how quickly all things that are,"
    ]
  },
  {
    "id": "nature",
    "lang": "en",
    "book": "Nature",
    "author": "R. W. Emerson",
    "heading": "Chapter I",
    "page": 8,
    "cloth": "#2a3d5c",
    "source": "https://www.gutenberg.org/ebooks/29433",
    "paragraphs": [
      "To go into solitude, a man needs to retire as much from his chamber as from society. I am not solitary whilst I read and write, though nobody is with me. But if a man would be alone, let him look at the stars. The rays that come from those heavenly worlds, will separate between him and what he touches. One might think the atmosphere was made transparent with this design, to give man, in the heavenly bodies, the perpetual presence of the sublime. Seen in the streets of cities, how great they are! If the stars should appear one night in a thousand years, how would men believe and adore; and preserve for many generations the remembrance of the city of God which had been shown! But every night come out these envoys of beauty, and light the universe with their admonishing smile.",
      "The stars awaken a certain reverence, because though always present, they are inaccessible; but all natural objects make a kindred impression, when the mind is open to their influence. Nature never wears a mean appearance. Neither does the wisest man extort her secret, and lose his curiosity by finding out all her perfection. Nature never became a toy to a wise spirit. The flowers, the animals, the mountains, reflected the wisdom of his best hour, as much as they had delighted the simplicity of his childhood.",
      "When we speak of nature in this manner, we have a distinct but most poetical sense in the mind. We mean the integrity of impression made by manifold natural objects. It is this which distinguishes the stick of timber of the wood-cutter, from the tree of the poet. The charming landscape which I saw this morning, is indubitably made up of some twenty or thirty farms. Miller owns this field, Locke that, and Manning the woodland beyond. But none of them owns the landscape. There is a property in the horizon which no man has but he whose eye can integrate all the parts, that is, the poet. This is the best part of these men's farms, yet to this their warranty-deeds give no title.",
      "To speak truly, few adult persons can see nature. Most persons do not see the sun. At least they have a very superficial seeing. The sun illuminates only the eye of the man, but shines into the eye and the heart of the child. The lover of nature is he whose inward and outward senses are still truly adjusted to each other; who has retained the spirit of infancy even into the era of manhood. His intercourse with heaven and earth, becomes part of his daily food. In the presence of nature, a wild delight runs through"
    ]
  },
  {
    "id": "origin",
    "lang": "en",
    "book": "On the Origin of Species",
    "author": "Charles Darwin",
    "heading": "Recapitulation and Conclusion",
    "midChapter": true,
    "near": 1,
    "page": 488,
    "cloth": "#2f4a2a",
    "source": "https://www.gutenberg.org/ebooks/1228",
    "paragraphs": [
      "As all the living forms of life are the lineal descendants of those which lived long before the Silurian epoch, we may feel certain that the ordinary succession by generation has never once been broken, and that no cataclysm has desolated the whole world. Hence we may look with some confidence to a secure future of equally inappreciable length. And as natural selection works solely by and for the good of each being, all corporeal and mental endowments will tend to progress towards perfection.",
      "It is interesting to contemplate an entangled bank, clothed with many plants of many kinds, with birds singing on the bushes, with various insects flitting about, and with worms crawling through the damp earth, and to reflect that these elaborately constructed forms, so different from each other, and dependent on each other in so complex a manner, have all been produced by laws acting around us. These laws, taken in the largest sense, being Growth with Reproduction; Inheritance which is almost implied by reproduction; Variability from the indirect and direct action of the external conditions of life, and from use and disuse; a Ratio of Increase so high as to lead to a Struggle for Life, and as a consequence to Natural Selection, entailing Divergence of Character and the Extinction of less-improved forms. Thus, from the war of nature, from famine and death, the most exalted object which we are capable of conceiving, namely, the production of the higher animals, directly follows. There is grandeur in this view of life, with its several powers, having been originally breathed into a few forms or into one; and that, whilst this planet has gone cycling on according to the fixed law of gravity, from so simple a beginning endless forms most beautiful and most wonderful have been, and are being, evolved."
    ]
  }
];
