/** What stands on the shelves: real, long out-of-copyright works. `|` separates author and title. */
export const western = `Jane Austen|Pride and Prejudice
Jane Austen|Emma
Jane Austen|Persuasion
Jane Austen|Sense and Sensibility
H. D. Thoreau|Walden
Herman Melville|Moby-Dick
Charles Dickens|Bleak House
Charles Dickens|Great Expectations
Charles Dickens|David Copperfield
Charlotte Brontë|Jane Eyre
Emily Brontë|Wuthering Heights
George Eliot|Middlemarch
George Eliot|Silas Marner
Mary Shelley|Frankenstein
Bram Stoker|Dracula
Oscar Wilde|The Picture of Dorian Gray
R. L. Stevenson|Treasure Island
Lewis Carroll|Through the Looking-Glass
Daniel Defoe|Robinson Crusoe
Jonathan Swift|Gulliver’s Travels
Laurence Sterne|Tristram Shandy
W. M. Thackeray|Vanity Fair
Thomas Hardy|Far from the Madding Crowd
Thomas Hardy|Tess of the d’Urbervilles
Mark Twain|Huckleberry Finn
N. Hawthorne|The Scarlet Letter
Walt Whitman|Leaves of Grass
R. W. Emerson|Essays
R. W. Emerson|Nature
Edgar Allan Poe|Tales
Henry James|The Portrait of a Lady
Leo Tolstoy|War and Peace
Leo Tolstoy|Anna Karenina
F. Dostoevsky|Crime and Punishment
F. Dostoevsky|The Brothers Karamazov
Ivan Turgenev|Fathers and Sons
Anton Chekhov|Stories
Nikolai Gogol|Dead Souls
Victor Hugo|Les Misérables
G. Flaubert|Madame Bovary
Alexandre Dumas|The Count of Monte Cristo
Jules Verne|Twenty Thousand Leagues
Voltaire|Candide
Montaigne|Essays
Pascal|Pensées
Stendhal|The Red and the Black
Goethe|Faust
Heine|Book of Songs
Cervantes|Don Quixote
Dante|The Divine Comedy
Boccaccio|The Decameron
Homer|The Iliad
Homer|The Odyssey
Virgil|The Aeneid
Ovid|Metamorphoses
Sophocles|Tragedies
Plato|The Republic
Aristotle|Poetics
Plutarch|Lives
Herodotus|The Histories
Thucydides|The Peloponnesian War
Marcus Aurelius|Meditations
Lucretius|On the Nature of Things
John Milton|Paradise Lost
Geoffrey Chaucer|The Canterbury Tales
William Blake|Songs of Innocence
John Keats|Poems
P. B. Shelley|Poems
Lord Byron|Don Juan
Wordsworth|The Prelude
Emily Dickinson|Poems
Tennyson|Idylls of the King
Charles Darwin|On the Origin of Species
Isaac Newton|Principia
Euclid|The Elements
Michael Faraday|The Chemical History of a Candle
Alexander von Humboldt|Cosmos
Gilbert White|Natural History of Selborne
Izaak Walton|The Compleat Angler
Francis Bacon|Essays
Adam Smith|The Wealth of Nations
J. S. Mill|On Liberty
David Hume|A Treatise of Human Nature
Thomas More|Utopia
Marco Polo|Travels
John Ruskin|The Stones of Venice
Giorgio Vasari|Lives of the Artists
Samuel Pepys|Diary
James Boswell|Life of Johnson`.split('\n').map((l) => l.split('|') as [string, string]);

export const chinese = `孔子弟子|论语
孟轲|孟子
曾参|大学
子思|中庸
王守仁|传习录
老聃|道德经
庄周|庄子
荀况|荀子
左丘明|左传
先秦|诗经
先秦|尚书
先秦|易经
屈原|楚辞
孙武|孙子兵法
吕不韦|吕氏春秋
刘义庆|世说新语
刘勰|文心雕龙
萧统|昭明文选
郦道元|水经注
陶潜|陶渊明集
李白|李太白集
杜甫|杜工部集
王维|王右丞集
白居易|白氏长庆集
韩愈|昌黎先生集
柳宗元|柳河东集
苏轼|东坡乐府
苏轼|东坡志林
吴楚材等|古文观止
辛弃疾|稼轩长短句
李清照|漱玉词
沈括|梦溪笔谈
孟元老|东京梦华录
陆羽|茶经
宋应星|天工开物
徐弘祖|徐霞客游记
李时珍|本草纲目
张岱|陶庵梦忆
文震亨|长物志
计成|园冶
沈复|浮生六记
袁枚|随园食单
李渔|闲情偶寄
蒲松龄|聊斋志异
曹雪芹|红楼梦
吴承恩|西游记
施耐庵|水浒传
罗贯中|三国演义
吴敬梓|儒林外史
汤显祖|牡丹亭
王实甫|西厢记
刘鹗|老残游记
王国维|人间词话`.split('\n').map((l) => l.split('|') as [string, string]);

/** Works in several volumes, which stand together. */
export const sets: [string, string, number][] = [
  ['Edward Gibbon', 'Decline and Fall of the Roman Empire', 7],
  ['Shakespeare', 'The Works', 9],
  ['Samuel Johnson', 'Lives of the Poets', 4],
  ['Balzac', 'La Comédie humaine', 10],
  ['司马迁', '史记', 10],
  ['司马光', '资治通鉴', 12],
  ['彭定求等', '全唐诗', 8],
];
