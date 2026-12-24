/** A book that can be opened. */
export interface Book {
  id: string;
  lang: 'zh-CN' | 'en';
  book: string;
  author: string;
  /** Colour of the binding. */
  cloth: string;
  /** Where the public-domain text was taken from; empty for the reader's own books. */
  source: string;
}

/**
 * Every book in the library that can be opened, in the order they stand on the shelves:
 * Chinese ones on the left, the classics nearest the desk, and English ones on the right.
 * Their full texts are in public/books, made by scripts/books.
 */
export const library: Book[] = [
  { id: 'lun-yu', lang: 'zh-CN', book: '论语', author: '孔子弟子', cloth: '#5a1f1a', source: 'https://zh.wikisource.org/wiki/論語' },
  { id: 'yi-jing', lang: 'zh-CN', book: '易经', author: '先秦', cloth: '#1f2f4a', source: 'https://zh.wikisource.org/wiki/周易' },
  { id: 'dao-de-jing', lang: 'zh-CN', book: '道德经', author: '老聃', cloth: '#2c3a3c', source: 'https://www.gutenberg.org/ebooks/24039' },
  { id: 'zhuang-zi', lang: 'zh-CN', book: '庄子', author: '庄周', cloth: '#24505a', source: 'https://zh.wikisource.org/wiki/莊子' },
  { id: 'meng-zi', lang: 'zh-CN', book: '孟子', author: '孟轲', cloth: '#5c3a22', source: 'https://zh.wikisource.org/wiki/孟子' },
  { id: 'da-xue', lang: 'zh-CN', book: '大学', author: '曾参', cloth: '#3a2a24', source: 'https://zh.wikisource.org/wiki/四書章句集註_(維基文庫點校本)/大學章句' },
  { id: 'zhong-yong', lang: 'zh-CN', book: '中庸', author: '子思', cloth: '#2f4438', source: 'https://zh.wikisource.org/wiki/四書章句集註_(維基文庫點校本)/中庸章句' },
  { id: 'shi-jing', lang: 'zh-CN', book: '诗经', author: '佚名', cloth: '#6a5a34', source: 'https://www.gutenberg.org/ebooks/23873' },
  { id: 'sun-zi', lang: 'zh-CN', book: '孙子兵法', author: '孙武', cloth: '#4a1c1c', source: 'https://zh.wikisource.org/wiki/孫子兵法' },
  { id: 'zhan-guo-ce', lang: 'zh-CN', book: '战国策', author: '刘向编', cloth: '#4f4420', source: 'https://zh.wikisource.org/wiki/戰國策_(士禮居叢書本)' },
  { id: 'huai-nan-zi', lang: 'zh-CN', book: '淮南子', author: '刘安等', cloth: '#1f4a52', source: 'https://zh.wikisource.org/wiki/淮南子' },
  { id: 'chuan-xi-lu', lang: 'zh-CN', book: '传习录', author: '王守仁', cloth: '#34405c', source: 'https://zh.wikisource.org/wiki/傳習錄' },
  { id: 'shi-shuo', lang: 'zh-CN', book: '世说新语', author: '刘义庆', cloth: '#27433f', source: 'https://zh.wikisource.org/wiki/世說新語' },
  { id: 'tang-shi', lang: 'zh-CN', book: '唐诗三百首', author: '蘅塘退士编', cloth: '#6e2f3a', source: 'https://zh.wikisource.org/wiki/唐詩三百首' },
  { id: 'gu-wen', lang: 'zh-CN', book: '古文观止', author: '吴楚材等', cloth: '#23344c', source: 'https://zh.wikisource.org/wiki/古文觀止' },
  { id: 'dongpo', lang: 'zh-CN', book: '东坡志林', author: '苏轼', cloth: '#3d4a35', source: 'https://zh.wikisource.org/wiki/東坡志林' },
  { id: 'tao-an', lang: 'zh-CN', book: '陶庵梦忆', author: '张岱', cloth: '#3f3150', source: 'https://zh.wikisource.org/wiki/陶庵夢憶' },
  { id: 'fu-sheng', lang: 'zh-CN', book: '浮生六记', author: '沈复', cloth: '#7a4a3a', source: 'https://www.gutenberg.org/ebooks/25192' },
  { id: 'hong-lou', lang: 'zh-CN', book: '红楼梦', author: '曹雪芹', cloth: '#7a1f22', source: 'https://zh.wikisource.org/wiki/紅樓夢' },
  { id: 'lao-can', lang: 'zh-CN', book: '老残游记', author: '刘鹗', cloth: '#4a4a2c', source: 'https://zh.wikisource.org/wiki/老殘遊記' },
  { id: 'pride-and-prejudice', lang: 'en', book: 'Pride and Prejudice', author: 'Jane Austen', cloth: '#6b2433', source: 'https://www.gutenberg.org/ebooks/1342' },
  { id: 'walden', lang: 'en', book: 'Walden', author: 'H. D. Thoreau', cloth: '#33503a', source: 'https://www.gutenberg.org/ebooks/205' },
  { id: 'jane-eyre', lang: 'en', book: 'Jane Eyre', author: 'Charlotte Brontë', cloth: '#4a2030', source: 'https://www.gutenberg.org/ebooks/1260' },
  { id: 'looking-glass', lang: 'en', book: 'Through the Looking-Glass', author: 'Lewis Carroll', cloth: '#7a2a20', source: 'https://www.gutenberg.org/ebooks/12' },
  { id: 'moby-dick', lang: 'en', book: 'Moby-Dick', author: 'Herman Melville', cloth: '#1d3350', source: 'https://www.gutenberg.org/ebooks/2701' },
  { id: 'great-expectations', lang: 'en', book: 'Great Expectations', author: 'Charles Dickens', cloth: '#5a3a1c', source: 'https://www.gutenberg.org/ebooks/1400' },
  { id: 'odyssey', lang: 'en', book: 'The Odyssey', author: 'Homer', cloth: '#1f4a4a', source: 'https://www.gutenberg.org/ebooks/1727' },
  { id: 'meditations', lang: 'en', book: 'Meditations', author: 'Marcus Aurelius', cloth: '#50321f', source: 'https://www.gutenberg.org/ebooks/2680' },
  { id: 'nature', lang: 'en', book: 'Nature', author: 'R. W. Emerson', cloth: '#2a3d5c', source: 'https://www.gutenberg.org/ebooks/29433' },
  { id: 'origin', lang: 'en', book: 'On the Origin of Species', author: 'Charles Darwin', cloth: '#2f4a2a', source: 'https://www.gutenberg.org/ebooks/1228' },
];
