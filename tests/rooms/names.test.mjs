// Names: what is allowed in any script, what is not, and that harmless names stay harmless.
// The bad words stand here turned by 13 letters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, fold, hashOf } from '../../services/rooms/shared/names.js';

const turn = (text) => text.replace(/[a-z]/gi, (c) => String.fromCharCode(c.charCodeAt(0) + (c.toLowerCase() < 'n' ? 13 : -13)));
const fine = (names) => { for (const name of names) assert.deepEqual(cleanName(name), { name }, name); };
const refused = (names, say) => { for (const name of names) { const { why } = cleanName(name); assert.ok(why, `${name} was allowed`); if (say) assert.match(why, say, name); } };

test('two to fourteen letters, digits and single spaces, in any script', () => {
  fine(['Ada', 'Jo', 'Ana María', 'Ben 10', 'José', 'Zoë', 'Łukasz', 'Ömer', 'Иван', 'Ольга', 'Дмитрий', 'Γιώργος', 'محمد', 'فاطمة', 'שרה', 'अर्जुन', 'सिद्धार्थ', 'প্রিয়া', 'தமிழ்', 'さくら', '田中太郎', '王小明', '김민준', 'สมชาย', 'አበበ', 'x'.repeat(14)]);
  assert.deepEqual(cleanName('  Ada \t Lovelace '), { name: 'Ada Lovelace' });
  assert.deepEqual(cleanName('Ａｄａ'), { name: 'Ada' }, 'wide letters are the same letters');
  assert.deepEqual(cleanName('A\u200bd\u200da'), { name: 'Ada' }, 'nothing invisible stays');
  refused(['', ' ', 'A', 'x'.repeat(15), '\u{1d400}'.repeat(15)], /2 to 14/);
  refused(['Ada!', 'a_b', '<b>Ada</b>', 'Ada\u0001', 'a@b', 'Ada🙂', 'ㅤㅤㅤ', 'Z\u0351\u0352\u0353\u0354\u0355lgo', '\u0301Ada'], /Letters, digits/);
  refused(['12', '1 2 3'], /needs a letter/);
  refused(['Ada 5551234567'.slice(0, 14)], /Fewer digits/);
  refused(['www ada com', 'https ada', 'ada com', 'WWWada'], /No addresses/);
  for (const odd of [undefined, null, 7, {}, [], () => {}, Symbol.iterator, NaN]) assert.ok(cleanName(odd).why);
  assert.ok(cleanName('a'.repeat(1e6)).why);
});

test('nobody is the owner, the staff or a computer', () => {
  refused(['SiddharthFulia', 'Sidharth Fulia', 'sid fulia', 'S1ddharth Ful1a', 'Fulia', 'Ѕіddharth Fulіа', 'Admin', 'ADMIN 1', 'a d m i n', '4dmin', 'Administrator', 'admin123', 'Moderator', 'Mod', 'The Support', 'System', 'Server', 'Staff', 'Аdmin', 'Админ', '管理员', 'Computer', 'Computer 2', 'Site Owner'], /not free/);
  fine(['Siddharth', 'Sid', 'Sidney', 'Julia', 'Modesty', 'Rooted', 'Systematic', 'Observer', 'Botticelli', 'Abbot', 'Player']);
});

test('insults, also written differently', () => {
  refused(['shpx', 'Shpx Lbh', 's h p x', 'shhhhpx', 'shhpx', 'ZBGURESHPXRE', 'ovgpu', 'nffubyr', 'avttre', 'uvgyre', 'chgnva', 'zvreqn', 'Znqnepubq', 'puhgvln', 'uherafbua', 'xhejn', 'fuvg', 'phag', 'Wnzrf Phag', 'enaql phag'].map(turn), /another name/);
  refused([turn('shpx').replace('u', '\u0446').replace('c', '\u0441'), turn('fuvg').replace('i', '1'), `${turn('avt')}63r`, turn('ovgpu').replace('i', '1'), turn('ovgpu').replace('i', 'í'), 'мудак', 'Ты сука', 'चूतिया', '씨발', '傻逼'], /another name/);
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
