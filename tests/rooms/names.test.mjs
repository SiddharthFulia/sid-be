// Names: what is allowed in any script, what is not, and that harmless names stay harmless.
// The bad words stand here turned by 13 letters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bare, cleanName, fold, hashOf } from '../../services/rooms/shared/names.js';

const turn = (text) => text.replace(/[a-z]/gi, (c) => String.fromCharCode(c.charCodeAt(0) + (c.toLowerCase() < 'n' ? 13 : -13)));
const fine = (names) => { for (const name of names) assert.deepEqual(cleanName(name), { name }, name); };
const refused = (names, say) => { for (const name of names) { const { why } = cleanName(name); assert.ok(why, `${name} was allowed`); if (say) assert.match(why, say, name); } };

test('two to fourteen letters, digits and single spaces, in any script', () => {
  fine(['Ada', 'Jo', 'Ana María', 'Ben 10', 'José', 'Zoë', 'Łukasz', 'Ömer', 'Иван', 'Ольга', 'Дмитрий', 'Γιώργος', 'محمد', 'فاطمة', 'שרה', 'अर्जुन', 'सिद्धार्थ', 'প্রিয়া', 'தமிழ்', 'さくら', '田中太郎', '王小明', '김민준', 'สมชาย', 'አበበ', 'x'.repeat(14)]);
  assert.deepEqual(cleanName('  Ada \t Lovelace '), { name: 'Ada Lovelace' });
  assert.deepEqual(cleanName('Ａｄａ'), { name: 'Ada' }, 'wide letters are the same letters');
  assert.deepEqual(cleanName('A\u200bd\u200da'), { name: 'Ada' }, 'nothing invisible stays');
  refused(['', ' ', 'A', 'ㅤㅤㅤ', 'x'.repeat(15), '\u{1d400}'.repeat(15)], /2 to 14/);
  refused(['Ada!', 'a_b', '<b>Ada</b>', 'Ada\u0001', 'a@b', 'Ada🙂', 'Z\u0351\u0352\u0353\u0354\u0355lgo', '\u0301Ada'], /Letters, digits/);
  refused(['12', '1 2 3'], /needs a letter/);
  refused(['Ada 5551234567'.slice(0, 14)], /Fewer digits/);
  refused(['www ada com', 'https ada', 'ada com', 'WWWada'], /No addresses/);
  for (const odd of [undefined, null, 7, {}, [], () => {}, Symbol.iterator, NaN]) assert.ok(cleanName(odd).why);
  assert.ok(cleanName('a'.repeat(1e6)).why);
});

test('nobody is the owner, the staff or a computer', () => {
  refused(['SiddharthFulia', 'Sidharth Fulia', 'sid fulia', 'S1dharth Ful1a', 'Fulia', 'Ѕіddhart Fulіа', 'Admin', 'ADMIN 1', 'a d m i n', '4dmin', 'Administrator', 'admin123', 'Moderator', 'Mod', 'The Support', 'System', 'Server', 'Staff', 'Аdmin', 'Админ', '管理员', 'Computer', 'Computer 2', 'Site Owner'], /not free/);
  fine(['Siddharth', 'Sid', 'Sidney', 'Julia', 'Modesty', 'Rooted', 'Systematic', 'Observer', 'Botticelli', 'Abbot', 'Player']);
});

test('a capital I, a small l and a 1 are the same line in the owner\'s name', () => {
  refused(['SiddharthFuIia', 'SiddharthFulla', 'Sidharth Fu1ia', 'Sid FuIIa', 'FuIia', 'SID FUIIA', 'Sidharth ᖴulia', 'Sid Fսlia'], /not free/);
  fine(['Siddhi Fulani', 'Lulia', 'Fujita', 'Sidi Fula', 'Սուրեն', 'Անուշ']);
});

test('insults, also written differently', () => {
  refused(['shpx', 'Shpx Lbh', 's h p x', 'shhhhpx', 'shhpx', 'ZBGURESHPXRE', 'ovgpu', 'nffubyr', 'avttre', 'uvgyre', 'chgnva', 'zvreqn', 'Znqnepubq', 'puhgvln', 'uherafbua', 'xhejn', 'fuvg', 'phag', 'Wnzrf Phag', 'enaql phag'].map(turn), /another name/);
  refused([turn('shpx').replace('u', '\u0446').replace('c', '\u0441'), turn('fuvg').replace('i', '1'), `${turn('avt')}63r`, turn('ovgpu').replace('i', '1'), turn('ovgpu').replace('i', 'í'), turn('Shpx').replace('F', 'ᖴ'), `${turn('Shpx').replace('u', 'ս')} you`, 'мудак', 'Ты сука', 'चूतिया', '씨발', '傻逼'], /another name/);
});

test('no false alarm for people and places', () => {
  fine(['Scunthorpe', 'Penistone', 'Essex', 'Middlesex', 'Sussex', 'Hancock', 'Peacock', 'Dick', 'Cassandra', 'Assam', 'Bassett', 'Nazia', 'Nazim', 'Nazir', 'Shital', 'Kishita', 'Takeshita', 'Yoshito', 'Pornthip',
    'Nigeria', 'Niger', 'Nigel', 'Computa', 'Vergara', 'Kike', 'Isis', 'Randi', 'Randy', 'Lauda', 'Lund', 'Anal Kumar', 'Dikshit', 'Dixit', 'Fuchs', 'Fuka', 'Fukuda', 'Cumming', 'Cumbria', 'Analise', 'Therapist',
    'Swank', 'Raccoon', 'Spice', 'Spicer', 'Grape', 'Drape', 'Cocktail', 'Classic', 'Button', 'Titus', 'Titanic', 'Sikka', 'Troia', 'Merdeka', 'Hoeren', 'Hurel', 'Chodov', 'Gandhi', 'Sukarno', 'Сукачёв', 'Рома', 'Сергей', 'Анна', 'Мухаммед',
    'Matsushita', 'Wichita', 'Sashimi', 'Saltwater', 'Kanakesh', 'Ben Dover', 'Clitheroe', 'Lightwater', 'Kassandra', 'Bassel', 'Kunta', 'Christ', 'Mishit', 'Harshit', 'Akshit', 'Rakshit', 'Ashit', 'Mohit', 'Lohit', 'Purohit',
    'Maria', 'Muhammad', 'Priya', 'Aarav', 'Vihaan', 'Aditya', 'Ishaan', 'Ananya', 'Diya', 'Fatima', 'Wei', 'Yuki', 'Hans', 'Pierre', 'Giulia', 'Olga', 'Ivan', 'Kwame', 'Amara', 'Thabo', 'Linh', 'Nguyen', 'Phuc', 'Bich', 'Dung', 'Assunta']);
});

test('the hash is steady, and one can add a word with it', () => {
  assert.equal(hashOf(fold('Ábç')), hashOf('abc'));
  assert.equal(hashOf('abc'), '17k7w30');
});

test('nothing invisible hides in a name', () => {
  for (const c of ['\ufe0f', '\ufe00', '\u17b4', '\u17b5', '\u180b', '\u180f', '\u{e0100}', '\u{e01ef}', '\u034f', '\u00ad', '\u061c', '\u200b', '\u200c', '\u200d', '\u2060', '\u2064', '\ufeff', '\u{e0041}']) {
    assert.deepEqual(cleanName(`A${c}d${c}${c}a${c}`), { name: 'Ada' }, c.codePointAt(0).toString(16));
    refused([`Ad${c}min`, `${c}Admin`, `Sid Fu${c}lia`], /not free/);
    refused([turn('shpx').replace('u', `u${c}`)], /another name/);
  }
  refused(['Ad\u20ddmin', 'Ad\u1dd3min', 'Ad\ufe20min', 'Ad\u0484min'], /not free/);
});

test('letters of the Cherokee and the Lisu that look like ours', () => {
  refused(['ᎪᎠᎷᎥN', 'ᎪDᎷIN', 'ꓮꓓꓟꓲꓠ', 'ᎷꓳꓓᎬᎡᎪꓔꓳᎡ', 'ᏚᎥᎠ FULᎥA', 'ꓝꓴꓡꓲꓮ', 'ꮪystem'], /not free/);
  refused([turn('SHPX').replace('U', 'ꓴ').replace('C', 'Ꮯ').replace('K', 'Ꮶ')], /another name/);
  fine(['ᏣᎳᎩ', 'ᏎᏉᏯ', 'ᎠᏂ', 'ꓡꓲꓢꓴ'].map((name) => name.normalize('NFKC')));
});

test('scripts that need joiners keep them where they can be seen, and only there', () => {
  // Sinhala Sri and Priya, Bengali Rachel, Nepali, Hindi with an open half letter, Persian names, Kannada
  fine(['ශ්\u200dරී', 'ප්\u200dරියා', 'චන්ද්\u200dරිකා', 'র\u200d্যাচেল', 'गर्\u200dयो', 'लक्\u200cष्मी', 'علی\u200cرضا', 'نیک\u200cنام', 'ರ\u200d್ಯಾನ್']);
  fine(['सिद्धार्थ', 'कृष्णा', 'लक्ष्मी', 'श्रेया', 'ज्ञानेश', 'علیرضا', 'مهدی', 'زهرا', 'പ്രിയ', 'அஞ்சலி', 'প্রিয়াঙ্কা']);
  assert.deepEqual(cleanName('അനില്\u200d'), { name: 'അനിൽ' }, 'the old way to write a chillu');
  assert.deepEqual(cleanName('ක්\u200d\u200d\u200cෂ'), { name: 'ක්\u200dෂ' }, 'one is enough');
  // At the ends, beside a space, between letters that never join, and in other scripts they would be invisible.
  for (const [raw, name] of [['\u200dराम', 'राम'], ['राम\u200c', 'राम'], ['रा\u200dम', 'राम'], ['राम\u200c कुमार', 'राम कुमार'], ['دا\u200cود', 'داود'], ['علی\u200dرضا', 'علیرضا'], ['Ив\u200cан', 'Иван'], ['さく\u200dら', 'さくら']]) assert.deepEqual(cleanName(raw), { name }, JSON.stringify(raw));
  assert.deepEqual(cleanName(`ක${'්\u200dක'.repeat(6)}`), { name: `ක${'්\u200dක'.repeat(6)}` }, 'they don\'t count as letters');
  refused(['चू\u200cतिया', 'चूति\u200dया'], /another name/);
});

test('the same name, however it was typed', () => {
  for (const [a, b] of [['Ada', ' ADA '], ['Ad\ufe0fa', 'ada'], ['ИВАН', 'Иван'], ['علی\u200cرضا', 'علیرضا'], ['Ａｄａ', 'ada'], ['É', 'E\u0301'], ['ශ්\u200dරී', 'ශ්රී']]) assert.equal(bare(a), bare(b), a);
  for (const [a, b] of [['José', 'Jose'], ['Ada', 'Adam'], ['Ada L', 'AdaL']]) assert.notEqual(bare(a), bare(b), a);
  for (const odd of [undefined, null, 7, {}]) assert.equal(bare(odd), '');
});
