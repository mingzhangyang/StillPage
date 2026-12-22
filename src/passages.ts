export interface Passage {
  id: string;
  lang: 'zh-CN' | 'en';
  book: string;
  heading: string;
  /** Set when the excerpt starts mid-chapter, so no chapter title is printed above it. */
  midChapter?: true;
  /** Number printed on the left-hand page; always even, as in a real book. */
  page: number;
  /** Where the public-domain text was taken from. */
  source: string;
  /** Plain text; _underscores_ mark italics. */
  paragraphs: string[];
}

export const passages: Passage[] = [
  {
    "id": "xue-er",
    "lang": "zh-CN",
    "book": "论语",
    "heading": "学而第一",
    "page": 2,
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
    "id": "walden",
    "lang": "en",
    "book": "Walden",
    "heading": "Where I Lived, and What I Lived For",
    "midChapter": true,
    "page": 98,
    "source": "https://www.gutenberg.org/ebooks/205",
    "paragraphs": [
      "I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived. I did not wish to live what was not life, living is so dear; nor did I wish to practise resignation, unless it was quite necessary. I wanted to live deep and suck out all the marrow of life, to live so sturdily and Spartan-like as to put to rout all that was not life, to cut a broad swath and shave close, to drive life into a corner, and reduce it to its lowest terms, and, if it proved to be mean, why then to get the whole and genuine meanness of it, and publish its meanness to the world; or if it were sublime, to know it by experience, and be able to give a true account of it in my next excursion. For most men, it appears to me, are in a strange uncertainty about it, whether it is of the devil or of God, and have _somewhat hastily_ concluded that it is the chief end of man here to “glorify God and enjoy him forever.”",
      "Still we live meanly, like ants; though the fable tells us that we were long ago changed into men; like pygmies we fight with cranes; it is error upon error, and clout upon clout, and our best virtue has for its occasion a superfluous and evitable wretchedness. Our life is frittered away by detail. An honest man has hardly need to count more than his ten fingers, or in extreme cases he may add his ten toes, and lump the rest. Simplicity, simplicity, simplicity! I say, let your affairs be as two or three, and not a hundred or a thousand; instead of a million count half a dozen, and keep your accounts on your thumb nail. In the midst of this chopping sea of civilized life, such are the clouds and storms and quicksands and thousand-and-one items to be allowed for, that a man has to live, if he would not founder and go to the bottom and not make his port at all, by dead reckoning, and he must be a great calculator indeed who succeeds. Simplify, simplify. Instead of three meals a day, if it be necessary eat but one; instead of a hundred dishes, five; and reduce other things in proportion. Our life is like a German Confederacy, made up of petty states, with its boundary forever fluctuating, so that even a German cannot tell you how it is bounded at any moment. The nation itself, with all its so called internal improvements, which, by the way, are all external and superficial, is just such an unwieldy and overgrown establishment, cluttered with furniture and tripped up by its own traps, ruined by luxury and heedless expense, by want of calculation and a worthy aim, as the million households in the land; and the only cure for it as for them is in a rigid economy, a stern and more than Spartan simplicity of life and elevation of purpose. It lives too fast. Men think that it is essential that the _Nation_ have commerce, and export ice, and talk through a telegraph, and ride thirty miles an hour, without a doubt, whether _they_ do or not; but whether we should live like baboons or like men, is a little uncertain. If we do not get out sleepers, and forge rails, and devote days and nights to the work, but go to tinkering upon our _lives_ to improve _them_, who will build railroads? And if railroads are not built, how shall we get to heaven in season? But if we stay at home and mind our business, who will want railroads? We do not ride on the railroad; it rides upon us. Did you ever think what those sleepers are that underlie the railroad? Each one is a man, an Irish-man, or a Yankee man. The rails are laid on them, and they are covered with sand, and the cars run smoothly over them. They are sound sleepers, I assure you. And every few years a new lot is laid down and run over; so that, if some have the pleasure of riding on a rail, others have the misfortune to be ridden upon. And when they run over a man that is walking in his sleep, a supernumerary sleeper in the wrong position, and wake him up, they suddenly stop the cars, and make a hue and cry about it, as if this were an exception. I am glad to know that it takes a gang of men for every five miles to keep the sleepers down and level in their beds as it is, for this is a sign that they may sometime get up again."
    ]
  },
  {
    "id": "wei-zheng",
    "lang": "zh-CN",
    "book": "论语",
    "heading": "为政第二",
    "page": 12,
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
    "id": "pride-and-prejudice",
    "lang": "en",
    "book": "Pride and Prejudice",
    "heading": "Chapter I",
    "page": 2,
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
  }
];
