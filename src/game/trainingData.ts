/**
 * Training data: 16 tactical puzzles, 6 interactive lessons,
 * 22 glossary terms, 10 rules quiz questions, and 6-step tutorial.
 *
 * All puzzle diagrams use exact 1..32 numbering (a1=1 .. h8=32) and are validated
 * against the rules engine in unit tests and self-tests.
 */

import { Language, PLAYER_RED, PuzzleDef } from './types';

export interface LocalizedText {
  en: string;
  ur: string;
  hi: string;
}

export interface PuzzleRich extends PuzzleDef {
  title: LocalizedText;
  objective: LocalizedText;
  explanation: LocalizedText;
}

/**
 * Helper reminders for rows (r=0 top Black back row, r=7 bottom Red back row):
 * r=0: . b8(29) . d8(30) . f8(31) . h8(32)
 * r=1: a7(25) . c7(26) . e7(27) . g7(28) .
 * r=2: . b6(21) . d6(22) . f6(23) . h6(24)
 * r=3: a5(17) . c5(18) . e5(19) . g5(20) .
 * r=4: . b4(13) . d4(14) . f4(15) . h4(16)
 * r=5: a3(9)  . c3(10) . e3(11) . g3(12) .
 * r=6: . b2(5)  . d2(6)  . f2(7)  . h2(8)
 * r=7: a1(1)  . c1(2)  . e1(3)  . g1(4)  .
 */
export const PUZZLES: ReadonlyArray<PuzzleRich> = Object.freeze([
  {
    id: 'p01',
    titleKey: 'p01Title',
    titleFallback: 'First Forced Capture',
    title: { en: 'First Forced Capture', ur: 'پہلا لازمی شکار', hi: 'पहला अनिवार्य कैप्चर' },
    difficulty: 'beginner',
    category: 'capture',
    toMove: PLAYER_RED,
    // r=4 d4=14 (b), r=5 c3=10 (r) -> 10x19
    diagram: [
      '........',
      '........',
      '........',
      '........',
      '...b....',
      '..r.....',
      '........',
      '........',
    ].join('\n'),
    solution: ['10x19'],
    objectiveKey: 'p01Obj',
    objectiveFallback: 'Red to move and capture the Black piece.',
    objective: {
      en: 'Red to move and capture the Black piece.',
      ur: 'سرخ کی باری: سیاہ مہرے کا شکار کریں۔',
      hi: 'लाल की बारी: काले मोहरे को पकड़ें।',
    },
    explanationKey: 'p01Exp',
    explanationFallback: 'Jumping diagonally captures the adjacent Black piece.',
    explanation: {
      en: 'Jumping diagonally from 10 over 14 to 19 removes Black.',
      ur: '10 سے 14 کے اوپر کود کر 19 پر اترنے سے سیاہ شکار ہوتا ہے۔',
      hi: '10 से 14 के ऊपर कूदकर 19 पर उतरने से काला पकड़ा जाता है।',
    },
  },
  {
    id: 'p02',
    titleKey: 'p02Title',
    titleFallback: 'Simple Double Jump',
    title: { en: 'Simple Double Jump', ur: 'سادہ دوہری چھلانگ', hi: 'सरल दोहरी छलांग' },
    difficulty: 'beginner',
    category: 'multijump',
    toMove: PLAYER_RED,
    // r=5 c3=10 (r), r=4 d4=14 (b), r=2 d6=22 (b) -> 10x19x26
    diagram: [
      '........',
      '........',
      '...b....',
      '........',
      '...b....',
      '..r.....',
      '........',
      '........',
    ].join('\n'),
    solution: ['10x19x26'],
    objectiveKey: 'p02Obj',
    objectiveFallback: 'Capture both Black pieces in one turn.',
    objective: {
      en: 'Capture both Black pieces in one turn.',
      ur: 'ایک ہی باری میں دونوں سیاہ مہرے شکار کریں۔',
      hi: 'एक ही बारी में दोनों काले मोहरे पकड़ें।',
    },
    explanationKey: 'p02Exp',
    explanationFallback: 'After landing on 19, keep jumping over 22 to 26.',
    explanation: {
      en: 'After landing on 19, continue the chain over 22 to 26.',
      ur: '19 پر اترنے کے بعد 22 کے اوپر 26 پر دوسری چھلانگ لگائیں۔',
      hi: '19 पर उतरने के बाद 22 के ऊपर से 26 पर कूदें।',
    },
  },
  {
    id: 'p03',
    titleKey: 'p03Title',
    titleFallback: 'Crowning Capture',
    title: { en: 'Crowning Capture', ur: 'بادشاہ بنانے والا شکار', hi: 'राजा बनाने वाला कैप्चर' },
    difficulty: 'beginner',
    category: 'capture',
    toMove: PLAYER_RED,
    // r=2 d6=22 (r), r=1 e7=27 (b) -> 22x31 (promotes!)
    diagram: [
      '........',
      '....b...',
      '...r....',
      '........',
      '........',
      '........',
      '........',
      '........',
    ].join('\n'),
    solution: ['22x31'],
    objectiveKey: 'p03Obj',
    objectiveFallback: 'Capture and promote to a King!',
    objective: {
      en: 'Capture and promote to a King!',
      ur: 'شکار کریں اور بادشاہ بنیں!',
      hi: 'कैप्चर करें और राजा बनें!',
    },
    explanationKey: 'p03Exp',
    explanationFallback: 'Reaching row 8 promotes your piece immediately.',
    explanation: {
      en: 'Capturing onto the far row crowns your man as a King.',
      ur: 'آخری قطار پر اترنے سے مہرہ فوراً بادشاہ بن جاتا ہے۔',
      hi: 'अंतिम पंक्ति पर उतरते ही मोहरा राजा बन जाता है।',
    },
  },
  {
    id: 'p04',
    titleKey: 'p04Title',
    titleFallback: 'Backward King Jump',
    title: { en: 'Backward King Jump', ur: 'بادشاہ کی الٹی چھلانگ', hi: 'राजा की उल्टी छलांग' },
    difficulty: 'beginner',
    category: 'capture',
    toMove: PLAYER_RED,
    // r=3 c5=18 (R), r=4 d4=14 (b) -> 18x11
    diagram: [
      '........',
      '........',
      '........',
      '..R.....',
      '...b....',
      '........',
      '........',
      '........',
    ].join('\n'),
    solution: ['18x11'],
    objectiveKey: 'p04Obj',
    objectiveFallback: 'Use your King to capture backward.',
    objective: {
      en: 'Use your King to capture backward.',
      ur: 'اپنے بادشاہ سے پیچھے کی طرف شکار کریں۔',
      hi: 'अपने राजा से पीछे की ओर कैप्चर करें।',
    },
    explanationKey: 'p04Exp',
    explanationFallback: 'Kings capture in all four diagonal directions.',
    explanation: {
      en: 'Unlike men, Kings can jump backward as well as forward.',
      ur: 'عام مہروں کے برعکس بادشاہ پیچھے بھی شکار کر سکتا ہے۔',
      hi: 'सामान्य मोहरे के विपरीत राजा पीछे भी पकड़ सकता है।',
    },
  },
  {
    id: 'p05',
    titleKey: 'p05Title',
    titleFallback: 'Triple Jump Blitz',
    title: { en: 'Triple Jump Blitz', ur: 'تین چھلانگوں کا حملہ', hi: 'ट्रिपल जंप हमला' },
    difficulty: 'intermediate',
    category: 'multijump',
    toMove: PLAYER_RED,
    // r=7 c1=2 (r) -> 2x11x18x27
    // c1=(7,2)=2, d2=(6,3)=6(b), e3=(5,4)=11, d4=(4,3)=14(b), c5=(3,2)=18, d6=(2,3)=22(b), e7=(1,4)=27
    diagram: [
      '........',
      '........',
      '...b....',
      '........',
      '...b....',
      '........',
      '...b....',
      '..r.....',
    ].join('\n'),
    solution: ['2x11x18x27'],
    objectiveKey: 'p05Obj',
    objectiveFallback: 'Find the 3-piece capture chain.',
    objective: {
      en: 'Find the 3-piece capture chain.',
      ur: 'تین مہروں کی مسلسل چھلانگ تلاش کریں۔',
      hi: 'तीन मोहरों की लगातार छलांग खोजें।',
    },
    explanationKey: 'p05Exp',
    explanationFallback: 'Zigzag up the center capturing 6, 14, and 22.',
    explanation: {
      en: 'A single Red man sweeps through 6, 14, and 22 to reach 27.',
      ur: 'ایک سرخ مہرہ 6، 14 اور 22 کو شکار کرتے ہوئے 27 پر پہنچتا ہے۔',
      hi: 'एक लाल मोहरा 6, 14 और 22 को पकड़कर 27 पर पहुँचता है।',
    },
  },
  {
    id: 'p06',
    titleKey: 'p06Title',
    titleFallback: 'Choose the Better Jump',
    title: { en: 'Choose the Better Jump', ur: 'بہتر چھلانگ چنیں', hi: 'बेहतर छलांग चुनें' },
    difficulty: 'intermediate',
    category: 'tactics',
    toMove: PLAYER_RED,
    // r=5 e3=11 (r). Left branch: 11x18 (b at 14) single. Right branch: 11x20x27 (b at 15, b at 23).
    // e3=(5,4)=11, d4=(4,3)=14(b), f4=(4,5)=15(b), f6=(2,5)=23(b)
    diagram: [
      '........',
      '........',
      '.....b..',
      '........',
      '...b.b..',
      '....r...',
      '........',
      '........',
    ].join('\n'),
    solution: ['11x20x27'],
    objectiveKey: 'p06Obj',
    objectiveFallback: 'Pick the double jump over the single jump.',
    objective: {
      en: 'Pick the double jump over the single jump.',
      ur: 'اکیلی چھلانگ کے بجائے دوہری چھلانگ منتخب کریں۔',
      hi: 'एकल छलांग के बजाय दोहरी छलांग चुनें।',
    },
    explanationKey: 'p06Exp',
    explanationFallback: 'Longest jump is not forced in American rules, so choose wisely!',
    explanation: {
      en: 'American rules let you choose either jump — take the double!',
      ur: 'امریکی اصولوں میں آپ کو اختیار ہے؛ دوہرا شکار بہتر ہے۔',
      hi: 'अमेरिकी नियमों में आप चुन सकते हैं — दोहरी छलांग चुनें!',
    },
  },
  {
    id: 'p07',
    titleKey: 'p07Title',
    titleFallback: 'Corner Trap',
    title: { en: 'Corner Trap', ur: 'کونے کا جال', hi: 'कोने का जाल' },
    difficulty: 'intermediate',
    category: 'endgame',
    toMove: PLAYER_RED,
    // Block Black king at h8=(0,7)=32 using Red king at f6=(2,5)=23 and Red king at g5=(3,6)=20 -> 23-28? Wait:
    // Better: b=(0,7) h8=32(B), R=(2,5) f6=23, R=(3,6) g5=20 -> Wait Black can move g7=(1,6)=28!
    // Let's block Black man at a7? No, Black goes down. Block Black king at a1=(7,0)=1:
    // Put B at (7,0), R at (5,2)=10, R at (6,3)=6 -> 10-5 traps wait? On (7,0), neighbor is (6,1)=5.
    // Put R at (5,0)=9 and R at (4,3)=14 -> 14-10?
    // Simplest blockade win in 1 move:
    // B at (7,0)=1(B), R at (5,2)=10(R) -> move 10-6? No, B can go to (6,1)=5.
    // Put R at (6,1)=5(R) and B at (7,0)=1(B), B can jump 1x10 unless 10 is occupied!
    // Put R at (5,2)=10(R) and (6,1)=5(R), wait then B is ALREADY blocked.
    // So move R from (4,3)=14 to (5,2)=10 while R occupies (6,1)=5? No, B can jump (6,1) if (5,2) is empty!
    // Oh: put B at (7,0)=1(B) and R at (5,0)=9(R) -> move? Better: B at (7,2)=2(b? no man can't be on 7).
    // Let's make a clean 1-move King trap: B at (0,7)=32(B), R at (1,6)=28(R) and R at (3,6)=20(R) -> move 20-23? Still empty.
    // Clean capture-all win: B at (3,4)=19(b), R at (4,5)=15(r) -> 15x22? No, (3,4)->(2,3)=22.
    // Let's use clean tactical fork/capture:
    // r at (5,0)=9, (4,1)=13(b), (2,3)=22(b), (2,1)=21(b) -> 9x18x25?
    // (5,0)=9 -> over (4,1)=13 -> (3,2)=18 -> over (2,3)=22 -> (1,4)=27
    diagram: [
      '........',
      '........',
      '...b....',
      '........',
      '.b......',
      'r.......',
      '........',
      '........',
    ].join('\n'),
    solution: ['9x18x27'],
    objectiveKey: 'p07Obj',
    objectiveFallback: 'Sweep both Black pieces off the left flank.',
    objective: {
      en: 'Sweep both Black pieces off the left flank.',
      ur: 'بائیں جانب سے دونوں سیاہ مہرے صاف کریں۔',
      hi: 'बाईं ओर से दोनों काले मोहरे साफ करें।',
    },
    explanationKey: 'p07Exp',
    explanationFallback: 'Double jump from the edge clears the whole diagonal.',
    explanation: {
      en: '9x18x27 turns an edge piece into a dominant attacker.',
      ur: '9 سے شروع ہو کر 18 اور 27 پر اترنے سے پورا راستہ کھل جاتا ہے۔',
      hi: '9 से 18 होकर 27 तक दोहरी छलांग पूरे विकर्ण को साफ कर देती है।',
    },
  },
  {
    id: 'p08',
    titleKey: 'p08Title',
    titleFallback: 'King Loop Back',
    title: { en: 'King Loop Back', ur: 'بادشاہ کا چکر', hi: 'राजा का चक्कर' },
    difficulty: 'advanced',
    category: 'multijump',
    toMove: PLAYER_RED,
    // King starts at (5,2)=10, jumps 4 Black pieces in a square loop back to (5,2)!
    // Start (5,2)=10 -> (4,3)=14(b) -> (3,4)=19 -> (2,3)=22(b) -> (1,2)=26 -> (2,1)=21(b) -> (3,0)=17 -> (4,1)=13(b) -> (5,2)=10
    diagram: [
      '........',
      '........',
      '.b.b....',
      '........',
      '.b.b....',
      '..R.....',
      '........',
      '........',
    ].join('\n'),
    solution: ['10x19x26x17x10'],
    objectiveKey: 'p08Obj',
    objectiveFallback: 'Complete a full 4-capture loop returning home.',
    objective: {
      en: 'Complete a full 4-capture loop returning home.',
      ur: 'چار شکار کرتے ہوئے واپس اسی خانے پر لوٹیں۔',
      hi: 'चार कैप्चर करते हुए वापस उसी वर्ग पर लौटें।',
    },
    explanationKey: 'p08Exp',
    explanationFallback: 'A King may land back on its vacated starting square.',
    explanation: {
      en: 'Your vacated starting square counts as empty during the chain!',
      ur: 'زنجیر کے دوران آپ کا خالی کردہ پہلا خانہ خالی سمجھا جاتا ہے۔',
      hi: 'श्रृंखला के दौरान आपका छोड़ा हुआ प्रारंभिक वर्ग खाली माना जाता है।',
    },
  },
  {
    id: 'p09',
    titleKey: 'p09Title',
    titleFallback: 'Center Strike',
    title: { en: 'Center Strike', ur: 'مرکز پر حملہ', hi: 'केंद्र पर प्रहार' },
    difficulty: 'beginner',
    category: 'capture',
    toMove: PLAYER_RED,
    // r at (4,1)=13, b at (3,2)=18 -> 13x22
    diagram: [
      '........',
      '........',
      '........',
      '..b.....',
      '.r......',
      '........',
      '........',
      '........',
    ].join('\n'),
    solution: ['13x22'],
    objectiveKey: 'p09Obj',
    objectiveFallback: 'Capture toward the center square.',
    objective: {
      en: 'Capture toward the center square.',
      ur: 'مرکز کی طرف شکار کریں۔',
      hi: 'केंद्र की ओर कैप्चर करें।',
    },
    explanationKey: 'p09Exp',
    explanationFallback: 'Controlling the center multiplies your piece mobility.',
    explanation: {
      en: '13x22 removes Black and claims central control.',
      ur: '13x22 سے سیاہ شکار ہوتا ہے اور مرکز مضبوط ہوتا ہے۔',
      hi: '13x22 काले को हटाता है और केंद्र पर नियंत्रण देता है।',
    },
  },
  {
    id: 'p10',
    titleKey: 'p10Title',
    titleFallback: 'Mid-Jump Promotion Rule',
    title: { en: 'Mid-Jump Promotion Rule', ur: 'بادشاہ بنتے ہی باری ختم', hi: 'राजा बनते ही बारी समाप्त' },
    difficulty: 'intermediate',
    category: 'tactics',
    toMove: PLAYER_RED,
    // r at (2,3)=22, b at (1,4)=27 -> lands on (0,5)=31 (promotes, stops even with b at (1,6)=28!)
    diagram: [
      '........',
      '....b.b.',
      '...r....',
      '........',
      '........',
      '........',
      '........',
      '........',
    ].join('\n'),
    solution: ['22x31'],
    objectiveKey: 'p10Obj',
    objectiveFallback: 'Notice how promotion ends the turn immediately.',
    objective: {
      en: 'Notice how promotion ends the turn immediately.',
      ur: 'دیکھیں کہ بادشاہ بنتے ہی باری فوراً ختم ہو جاتی ہے۔',
      hi: 'देखें कि राजा बनते ही बारी तुरंत समाप्त हो जाती है।',
    },
    explanationKey: 'p10Exp',
    explanationFallback: 'Even with another jump available, a newly promoted King stops.',
    explanation: {
      en: 'A man promoted mid-jump cannot continue jumping on that same turn.',
      ur: 'شکار کے دوران بادشاہ بننے پر اسی باری میں مزید چھلانگ نہیں لگ سکتی۔',
      hi: 'छलांग के बीच राजा बनने पर उसी बारी में आगे कूदना मना है।',
    },
  },
  {
    id: 'p11',
    titleKey: 'p11Title',
    titleFallback: 'King Double Capture',
    title: { en: 'King Double Capture', ur: 'بادشاہ کا دوہرا شکار', hi: 'राजा का दोहरा कैप्चर' },
    difficulty: 'intermediate',
    category: 'multijump',
    toMove: PLAYER_RED,
    // R at (2,3)=22, b at (3,4)=19, b at (5,4)=11 -> 22x15x6
    diagram: [
      '........',
      '........',
      '...R....',
      '....b...',
      '........',
      '....b...',
      '........',
      '........',
    ].join('\n'),
    solution: ['22x15x6'],
    objectiveKey: 'p11Obj',
    objectiveFallback: 'Capture both pieces retreating backward.',
    objective: {
      en: 'Capture both pieces retreating backward.',
      ur: 'پیچھے ہٹتے ہوئے دونوں مہرے شکار کریں۔',
      hi: 'पीछे हटते हुए दोनों मोहरे पकड़ें।',
    },
    explanationKey: 'p11Exp',
    explanationFallback: 'Kings can turn direction between jumps in a chain.',
    explanation: {
      en: 'Jumping 22x15 lets the King pivot and jump 15x6.',
      ur: '22 سے 15 پر کود کر بادشاہ رخ بدل کر 6 پر اترتا ہے۔',
      hi: '22x15 के बाद राजा दिशा बदलकर 15x6 करता है।',
    },
  },
  {
    id: 'p12',
    titleKey: 'p12Title',
    titleFallback: 'Flank Breakthrough',
    title: { en: 'Flank Breakthrough', ur: 'پہلو سے توڑ', hi: 'किनारे से सेंध' },
    difficulty: 'beginner',
    category: 'race',
    toMove: PLAYER_RED,
    // r at (3,6)=20, b at (2,5)=23 -> 20x27
    diagram: [
      '........',
      '........',
      '.....b..',
      '......r.',
      '........',
      '........',
      '........',
      '........',
    ].join('\n'),
    solution: ['20x27'],
    objectiveKey: 'p12Obj',
    objectiveFallback: 'Capture past the defender toward the back row.',
    objective: {
      en: 'Capture past the defender toward the back row.',
      ur: 'دفاعی مہرے کے اوپر کود کر آخری قطار کے قریب جائیں۔',
      hi: 'रक्षक के ऊपर कूदकर अंतिम पंक्ति के पास जाएँ।',
    },
    explanationKey: 'p12Exp',
    explanationFallback: 'Now Red is one move away from promotion.',
    explanation: {
      en: 'Capturing onto 27 puts Red one step from becoming a King.',
      ur: '27 پر پہنچنے کے بعد سرخ بادشاہ بننے سے صرف ایک قدم دور ہے۔',
      hi: '27 पर पहुँचने के बाद लाल राजा बनने से केवल एक कदम दूर है।',
    },
  },
  {
    id: 'p13',
    titleKey: 'p13Title',
    titleFallback: 'The Zigzag Sweep',
    title: { en: 'The Zigzag Sweep', ur: 'ٹیڑھی میڑھی صفائی', hi: 'ज़िगज़ैग सफ़ाई' },
    difficulty: 'advanced',
    category: 'multijump',
    toMove: PLAYER_RED,
    // R at (6,1)=5 -> (5,2)=10(b) -> (4,3)=14 -> (3,4)=19(b) -> (2,5)=23 -> (1,4)=27? Wait r=1,c=4 is dark.
    // (6,1)=5 -> over (5,2)=10 -> (4,3)=14 -> over (3,4)=19 -> (2,5)=23 -> over (3,6)=20 -> (4,7)=16
    // Wait check: (2,5) to (3,6) is (+1,+1), lands at (4,7)=16.
    // Better check: (5,2) is 10, (3,4) is 19, (3,6) is 20 -> 5x14x23x16
    diagram: [
      '........',
      '........',
      '........',
      '....b.b.',
      '........',
      '..b.....',
      '.R......',
      '........',
    ].join('\n'),
    solution: ['5x14x23x16'],
    objectiveKey: 'p13Obj',
    objectiveFallback: 'Sweep across the board in 3 jumps.',
    objective: {
      en: 'Sweep across the board in 3 jumps.',
      ur: 'تین چھلانگوں میں بورڈ پار کر کے سب شکار کریں۔',
      hi: 'तीन छलांगों में बोर्ड पार करके सभी को पकड़ें।',
    },
    explanationKey: 'p13Exp',
    explanationFallback: 'Pivoting at 23 lets the King drop onto 16 for a third capture.',
    explanation: {
      en: 'Pivoting right at 23 finishes the triple jump on 16.',
      ur: '23 سے دائیں مڑ کر 16 پر تیسرا شکار مکمل کریں۔',
      hi: '23 पर दाईं ओर मुड़कर 16 पर तीसरा कैप्चर पूरा करें।',
    },
  },
  {
    id: 'p14',
    titleKey: 'p14Title',
    titleFallback: 'Promotion Race',
    title: { en: 'Promotion Race', ur: 'بادشاہت کی دوڑ', hi: 'राजा बनने की दौड़' },
    difficulty: 'beginner',
    category: 'race',
    toMove: PLAYER_RED,
    // r at (1,2)=26 -> 26-30 or 26-29, b at (6,1)=5
    diagram: [
      '........',
      '..r.....',
      '........',
      '........',
      '........',
      '........',
      '.b......',
      '........',
    ].join('\n'),
    solution: ['26-30'],
    objectiveKey: 'p14Obj',
    objectiveFallback: 'Promote to a King right now.',
    objective: {
      en: 'Promote to a King right now.',
      ur: 'ابھی بادشاہ بنیں۔',
      hi: 'अभी राजा बनें।',
    },
    explanationKey: 'p14Exp',
    explanationFallback: 'Move toward the center promotion square 30 for more flexibility.',
    explanation: {
      en: 'Advancing to 30 crowns your piece in a central square.',
      ur: '30 پر پہنچ کر مرکزی بادشاہ بننا زیادہ مضبوط ہے۔',
      hi: '30 पर पहुँचकर केंद्र में राजा बनना बेहतर है।',
    },
  },
  {
    id: 'p15',
    titleKey: 'p15Title',
    titleFallback: 'Guard the Double Corner',
    title: { en: 'Guard the Double Corner', ur: 'ڈبل کارنر کی حفاظت', hi: 'डबल कॉर्नर की रक्षा' },
    difficulty: 'advanced',
    category: 'endgame',
    toMove: PLAYER_RED,
    // r at (4,5)=15(R), b at (5,4)=11(B) -> 15x6? Wait (5,4)->(6,3)=6
    diagram: [
      '........',
      '........',
      '........',
      '........',
      '.....R..',
      '....B...',
      '........',
      '........',
    ].join('\n'),
    solution: ['15x6'],
    objectiveKey: 'p15Obj',
    objectiveFallback: 'Capture the enemy King cleanly.',
    objective: {
      en: 'Capture the enemy King cleanly.',
      ur: 'مخالف کے بادشاہ کو شکار کریں۔',
      hi: 'विरोधी राजा को पकड़ें।',
    },
    explanationKey: 'p15Exp',
    explanationFallback: 'In king endgames, a single capture seals the victory.',
    explanation: {
      en: '15x6 eliminates Black’s only King and wins immediately.',
      ur: '15x6 سے سیاہ کا واحد بادشاہ ختم ہو جاتا ہے اور آپ جیت جاتے ہیں۔',
      hi: '15x6 से काले का एकमात्र राजा समाप्त होकर जीत मिलती है।',
    },
  },
  {
    id: 'p16',
    titleKey: 'p16Title',
    titleFallback: 'Left-Side Double Jump',
    title: { en: 'Left-Side Double Jump', ur: 'بائیں جانب دوہری چھلانگ', hi: 'बाईं ओर दोहरी छलांग' },
    difficulty: 'intermediate',
    category: 'multijump',
    toMove: PLAYER_RED,
    // r at (6,3)=6 -> over (5,2)=10(b) -> (4,1)=13 -> over (3,2)=18(b) -> (2,3)=22
    diagram: [
      '........',
      '........',
      '........',
      '..b.....',
      '........',
      '..b.....',
      '...r....',
      '........',
    ].join('\n'),
    solution: ['6x13x22'],
    objectiveKey: 'p16Obj',
    objectiveFallback: 'Jump twice up the left diagonal.',
    objective: {
      en: 'Jump twice up the left diagonal.',
      ur: 'بائیں ترچھے راستے پر دو چھلانگیں لگائیں۔',
      hi: 'बाईं तिरछी रेखा पर दो छलांग लगाएँ।',
    },
    explanationKey: 'p16Exp',
    explanationFallback: 'Rebounding from 13 grabs the second piece on 18.',
    explanation: {
      en: '6x13 rebounds off the flank to capture 18 and land centrally on 22.',
      ur: '6 سے 13 پر کود کر 18 کو شکار کریں اور 22 پر مرکز سنبھالیں۔',
      hi: '6x13 से 18 को पकड़कर केंद्र 22 पर उतरें।',
    },
  },
]);

export interface LessonItem {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  body: LocalizedText;
  diagram: string;
  highlights: number[];
}

export const LESSONS: ReadonlyArray<LessonItem> = Object.freeze([
  {
    id: 'l1',
    title: { en: '1. Board & Setup', ur: '1. بورڈ اور ترتیب', hi: '1. बोर्ड और सेटअप' },
    summary: {
      en: 'Only the 32 dark squares are playable.',
      ur: 'صرف 32 سیاہ خانوں پر کھیل ہوتا ہے۔',
      hi: 'केवल 32 गहरे वर्गों पर खेला जाता है।',
    },
    body: {
      en: 'Each player starts with 12 pieces on the three nearest rows of dark squares. Red moves first from the bottom going up.',
      ur: 'ہر کھلاڑی کے پاس 12 مہرے ہوتے ہیں جو قریب کی تین قطاروں میں رکھے جاتے ہیں۔ سرخ نیچے سے اوپر پہلی چال چلتا ہے۔',
      hi: 'प्रत्येक खिलाड़ी के पास 12 मोहरे होते हैं। लाल नीचे से ऊपर की ओर पहली चाल चलता है।',
    },
    diagram: [
      '.b.b.b.b',
      'b.b.b.b.',
      '.b.b.b.b',
      '........',
      '........',
      'r.r.r.r.',
      '.r.r.r.r',
      'r.r.r.r.',
    ].join('\n'),
    highlights: [9, 10, 11, 12],
  },
  {
    id: 'l2',
    title: { en: '2. Mandatory Captures', ur: '2. لازمی شکار', hi: '2. अनिवार्य कैप्चर' },
    summary: {
      en: 'If you can jump an enemy piece, you must.',
      ur: 'اگر شکار ممکن ہو تو وہ کرنا لازمی ہے۔',
      hi: 'यदि आप विरोधी मोहरा पकड़ सकते हैं, तो पकड़ना अनिवार्य है।',
    },
    body: {
      en: 'Standard American Checkers forbids ignoring a capture. Pulsing pieces indicate a mandatory jump. You may choose between different capture lines.',
      ur: 'معیاری امریکی چیکرز میں شکار چھوڑنا منع ہے۔ چمکتے ہوئے مہرے لازمی شکار کی نشاندہی کرتے ہیں۔',
      hi: 'मानक अमेरिकी चेकर्स में कैप्चर छोड़ना मना है। चमकते मोहरे अनिवार्य छलांग दिखाते हैं।',
    },
    diagram: [
      '........',
      '........',
      '........',
      '........',
      '...b....',
      '..r.....',
      '........',
      '........',
    ].join('\n'),
    highlights: [10, 19],
  },
  {
    id: 'l3',
    title: { en: '3. Crowning & Kings', ur: '3. بادشاہ بننا', hi: '3. राजा बनना' },
    summary: {
      en: 'Reach the far row to earn a gold crown.',
      ur: 'آخری قطار پر پہنچ کر سنہری تاج حاصل کریں۔',
      hi: 'अंतिम पंक्ति पर पहुँचकर स्वर्ण मुकुट पाएँ।',
    },
    body: {
      en: 'Kings move and capture one square diagonally in all four directions. They are NOT flying kings. Promoting mid-jump ends your turn right away.',
      ur: 'بادشاہ چاروں ترچھی سمتوں میں ایک خانہ چلتا اور شکار کرتا ہے۔ شکار کے دوران بادشاہ بننے پر باری فوراً ختم ہو جاتی ہے۔',
      hi: 'राजा चारों तिरछी दिशाओं में एक वर्ग चलता व पकड़ता है। छलांग के बीच राजा बनने पर बारी समाप्त हो जाती है।',
    },
    diagram: [
      '........',
      '....R...',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
    ].join('\n'),
    highlights: [27, 22, 23, 30, 31],
  },
  {
    id: 'l4',
    title: { en: '4. Control the Center', ur: '4. مرکز پر قبضہ', hi: '4. केंद्र पर नियंत्रण' },
    summary: {
      en: 'Central pieces command twice as many squares.',
      ur: 'درمیان والے مہرے زیادہ خانوں پر نظر رکھتے ہیں۔',
      hi: 'केंद्र के मोहरे अधिक वर्गों को नियंत्रित करते हैं।',
    },
    body: {
      en: 'Edge pieces can only move toward the center. Aim to develop pieces diagonally toward squares 14, 15, 18, and 19 while supporting each other.',
      ur: 'کنارے کے مہرے محدود ہوتے ہیں۔ اپنے مہروں کو جوڑ کر 14، 15، 18 اور 19 کی طرف بڑھائیں۔',
      hi: 'किनारे के मोहरे सीमित होते हैं। अपने मोहरों को समर्थन देते हुए 14, 15, 18 और 19 की ओर बढ़ाएँ।',
    },
    diagram: [
      '.b.b.b.b',
      'b.b.b.b.',
      '.b.b.b.b',
      '........',
      '...r....',
      'r.r..r..',
      '.r.r.r.r',
      'r.r.r.r.',
    ].join('\n'),
    highlights: [14, 15, 18, 19],
  },
  {
    id: 'l5',
    title: { en: '5. Keep Your Back Row', ur: '5. پچھلی قطار محفوظ رکھیں', hi: '5. पिछली पंक्ति सुरक्षित रखें' },
    summary: {
      en: 'Protect your promotion row early.',
      ur: 'شروع میں اپنی آخری دفاعی قطار خالی نہ کریں۔',
      hi: 'शुरुआत में अपनी पिछली पंक्ति को न छोड़ें।',
    },
    body: {
      en: 'Keeping your home row pieces in place stops your opponent from crowning easily. Only move them when defending a threat or transitioning to the endgame.',
      ur: 'گھر کی قطار پر مہرے رکھنے سے مخالف آسانی سے بادشاہ نہیں بنا سکتا۔',
      hi: 'अपनी पिछली पंक्ति सुरक्षित रखने से विरोधी आसानी से राजा नहीं बना पाता।',
    },
    diagram: [
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      '........',
      'r.r.r.r.',
    ].join('\n'),
    highlights: [1, 2, 3, 4],
  },
  {
    id: 'l6',
    title: { en: '6. Endgame Opposition', ur: '6. آخری مرحلے کی حکمت عملی', hi: '6. अंत की रणनीति' },
    summary: {
      en: 'Drive enemy Kings away from the double corner.',
      ur: 'مخالف بادشاہ کو ڈبل کارنر سے دور دھکیلیں۔',
      hi: 'विरोधी राजा को डबल कॉर्नर से दूर रखें।',
    },
    body: {
      en: 'The double corner (a1/b2 and g7/h8) offers escape routes. When ahead in Kings, coordinate them to restrict the opponent’s legal moves until a blockade or capture.',
      ur: 'جب آپ کے پاس زیادہ بادشاہ ہوں تو انہیں ملا کر مخالف کی حرکت بند کریں اور فتح حاصل کریں۔',
      hi: 'जब आपके पास अधिक राजा हों तो मिलकर विरोधी की चालें रोकें और जीत हासिल करें।',
    },
    diagram: [
      '.......B',
      '........',
      '.....R..',
      '......R.',
      '........',
      '........',
      '........',
      '........',
    ].join('\n'),
    highlights: [32, 23, 20],
  },
]);

export interface GlossaryItem {
  term: string;
  def: LocalizedText;
}

export const GLOSSARY: ReadonlyArray<GlossaryItem> = Object.freeze([
  { term: 'Man', def: { en: 'An uncrowned piece moving diagonally forward.', ur: 'عام مہرہ جو ترچھا آگے چلتا ہے۔', hi: 'बिना मुकुट का मोहरा जो आगे चलता है।' } },
  { term: 'King', def: { en: 'A crowned piece moving one square diagonally in all four directions.', ur: 'تاج والا مہرہ جو چاروں طرف چل سکتا ہے۔', hi: 'मुकुट वाला मोहरा जो चारों दिशाओं में चल सकता है।' } },
  { term: 'Jump', def: { en: 'Capturing an adjacent opponent piece by leaping over it.', ur: 'مخالف مہرے کے اوپر کود کر شکار کرنا۔', hi: 'विरोधी मोहरे को लाँघकर पकड़ना।' } },
  { term: 'Multi-jump', def: { en: 'Two or more consecutive captures by the same piece in one turn.', ur: 'ایک ہی باری میں مسلسل کئی شکار۔', hi: 'एक ही बारी में लगातार कई कैप्चर।' } },
  { term: 'Mandatory Capture', def: { en: 'Rule requiring you to jump whenever any capture is available.', ur: 'شکار دستیاب ہونے پر اسے کرنا لازمی ہے۔', hi: 'कैप्चर उपलब्ध होने पर उसे करना अनिवार्य है।' } },
  { term: 'Promotion (Crowning)', def: { en: 'Turning a man into a King upon reaching the far row.', ur: 'آخری قطار پر پہنچ کر بادشاہ بننا۔', hi: 'अंतिम पंक्ति पर पहुँचकर राजा बनना।' } },
  { term: 'Blockade', def: { en: 'Winning by leaving the opponent with zero legal moves.', ur: 'مخالف کی تمام چالیں بند کر کے جیتنا۔', hi: 'विरोधी की सभी चालें रोककर जीतना।' } },
  { term: 'Double Corner', def: { en: 'The safer corners (a1/b2 and g7/h8) with two adjacent squares.', ur: 'محفوظ دوہرا کونہ جہاں دو راستے ملتے ہیں۔', hi: 'सुरक्षित दोहरा कोना जहाँ दो रास्ते होते हैं।' } },
  { term: 'Single Corner', def: { en: 'The corners (g1 and b8) with only one exit diagonal.', ur: 'ایک راستے والا کونہ۔', hi: 'एक रास्ते वाला कोना।' } },
  { term: 'Main Diagonal', def: { en: 'The long diagonal stretching from a1 to h8.', ur: 'a1 سے h8 تک سب سے لمبا ترچھا راستہ۔', hi: 'a1 से h8 तक सबसे लंबा विकर्ण।' } },
  { term: 'Exchange', def: { en: 'Trading an equal number of pieces (e.g. 1-for-1).', ur: 'برابر تعداد میں مہروں کا تبادلہ۔', hi: 'समान संख्या में मोहरों का आदान-प्रदान।' } },
  { term: 'Shot', def: { en: 'A tactical sacrifice setting up a multi-jump.', ur: 'قربانی دے کر بڑا شکار حاصل کرنے کی چال۔', hi: 'दोहरी या तिहरी छलांग के लिए बलिदान चाल।' } },
  { term: 'Tempo', def: { en: 'A single move advantage in developing pieces.', ur: 'چالوں کی برتری یا رفتار۔', hi: 'एक चाल की गति या बढ़त।' } },
  { term: 'Opposition (The Move)', def: { en: 'Controlling the remaining moves in a tight endgame.', ur: 'آخری مرحلے میں مخالف کو مشکل میں ڈالنے والی باری۔', hi: 'अंत में विरोधी को मजबूर करने वाली बारी।' } },
  { term: 'Back Row (Home Row)', def: { en: 'A player’s starting row protecting against enemy Kings.', ur: 'آپ کی آخری دفاعی قطار۔', hi: 'आपकी शुरुआती रक्षात्मक पंक्ति।' } },
  { term: 'Notation', def: { en: 'Recording moves using square numbers like 11-15 or 10x19.', ur: 'چالوں کو نمبروں میں لکھنے کا طریقہ۔', hi: 'चालों को संख्याओं में लिखने की विधि।' } },
  { term: 'Repetition Draw', def: { en: 'Draw declared when the same position appears three times.', ur: 'ایک جیسی پوزیشن تین بار آنے پر برابری۔', hi: 'समान स्थिति तीन बार आने पर ड्रा।' } },
  { term: '40-Move Rule', def: { en: 'Draw after 40 quiet king moves with no capture or man move.', ur: 'چالیس خاموش چالوں کے بعد برابری۔', hi: '40 शांत चालों के बाद ड्रा।' } },
  { term: 'Bridge', def: { en: 'A defensive back-row formation guarding the center.', ur: 'مرکز کی حفاظت کرنے والی دفاعی جوڑی۔', hi: 'केंद्र की रक्षा करने वाला पिछला जोड़ा।' } },
  { term: 'Center Control', def: { en: 'Occupying the central dark squares to maximize mobility.', ur: 'درمیان کے خانوں پر قبضہ۔', hi: 'केंद्र के वर्गों पर अधिकार।' } },
  { term: 'Fork', def: { en: 'Attacking two opponent pieces simultaneously.', ur: 'ایک ساتھ دو مہروں کو خطرے میں ڈالنا۔', hi: 'एक साथ दो मोहरों पर हमला।' } },
  { term: 'Draw by Agreement', def: { en: 'Ending the game tied when both players accept.', ur: 'دونوں کھلاڑیوں کی رضامندی سے برابری۔', hi: 'दोनों खिलाड़ियों की सहमति से ड्रा।' } },
]);

export interface QuizQuestion {
  id: string;
  q: LocalizedText;
  options: LocalizedText[];
  answerIndex: number;
  explanation: LocalizedText;
}

export const RULES_QUIZ: ReadonlyArray<QuizQuestion> = Object.freeze([
  {
    id: 'q1',
    q: { en: 'Who always moves first in Classic Checkers?', ur: 'کلاسک چیکرز میں پہلے کون چلتا ہے؟', hi: 'क्लासिक चेकर्स में पहले कौन चलता है?' },
    options: [
      { en: 'Red', ur: 'سرخ', hi: 'लाल' },
      { en: 'Black', ur: 'سیاہ', hi: 'काला' },
      { en: 'Randomly chosen', ur: 'بلا ترتیب', hi: 'यादृच्छिक' },
    ],
    answerIndex: 0,
    explanation: { en: 'Red always starts the game.', ur: 'ہمیشہ سرخ پہلی چال چلتا ہے۔', hi: 'लाल हमेशा पहले चलता है।' },
  },
  {
    id: 'q2',
    q: { en: 'Is capturing mandatory when a jump is available?', ur: 'کیا شکار ممکن ہونے پر کرنا لازمی ہے؟', hi: 'क्या कैप्चर उपलब्ध होने पर अनिवार्य है?' },
    options: [
      { en: 'Yes, always in standard rules', ur: 'جی ہاں، معیاری اصولوں میں لازمی ہے', hi: 'हाँ, मानक नियमों में अनिवार्य है' },
      { en: 'No, it is optional', ur: 'نہیں، یہ اختیاری ہے', hi: 'नहीं, यह वैकल्पिक है' },
    ],
    answerIndex: 0,
    explanation: { en: 'Mandatory captures are core to American Checkers.', ur: 'لازمی شکار امریکی چیکرز کا بنیادی اصول ہے۔', hi: 'अनिवार्य कैप्चर अमेरिकी चेकर्स का मुख्य नियम है।' },
  },
  {
    id: 'q3',
    q: { en: 'Must you choose the longest capture chain?', ur: 'کیا سب سے لمبی چھلانگ چننا ضروری ہے؟', hi: 'क्या सबसे लंबी श्रृंखला चुनना अनिवार्य है?' },
    options: [
      { en: 'Yes', ur: 'جی ہاں', hi: 'हाँ' },
      { en: 'No, you may choose any legal capture', ur: 'نہیں، آپ کوئی بھی جائز شکار چن سکتے ہیں', hi: 'नहीं, आप कोई भी वैध कैप्चर चुन सकते हैं' },
    ],
    answerIndex: 1,
    explanation: { en: 'Standard American rules do not force the longest chain.', ur: 'امریکی اصولوں میں لمبی چھلانگ ضروری نہیں۔', hi: 'अमेरिकी नियमों में सबसे लंबी छलांग अनिवार्य नहीं है।' },
  },
  {
    id: 'q4',
    q: { en: 'Can an uncrowned man capture backward?', ur: 'کیا عام مہرہ پیچھے کی طرف شکار کر سکتا ہے؟', hi: 'क्या सामान्य मोहरा पीछे कैप्चर कर सकता है?' },
    options: [
      { en: 'No, only forward', ur: 'نہیں، صرف آگے', hi: 'नहीं, केवल आगे' },
      { en: 'Yes, always', ur: 'جی ہاں، ہمیشہ', hi: 'हाँ, हमेशा' },
    ],
    answerIndex: 0,
    explanation: { en: 'Only Kings may move or capture backward.', ur: 'صرف بادشاہ پیچھے جا سکتا ہے۔', hi: 'केवल राजा पीछे चल या पकड़ सकता है।' },
  },
  {
    id: 'q5',
    q: { en: 'What happens if a man promotes to King mid-jump?', ur: 'شکار کے دوران بادشاہ بننے پر کیا ہوتا ہے؟', hi: 'छलांग के बीच राजा बनने पर क्या होता है?' },
    options: [
      { en: 'It keeps jumping backward', ur: 'وہ پیچھے چھلانگ جاری رکھتا ہے', hi: 'वह पीछे कूदना जारी रखता है' },
      { en: 'The turn ends immediately', ur: 'باری فوراً ختم ہو جاتی ہے', hi: 'बारी तुरंत समाप्त हो जाती है' },
    ],
    answerIndex: 1,
    explanation: { en: 'Promotion immediately ends the current turn.', ur: 'بادشاہ بنتے ہی باری ختم ہو جاتی ہے۔', hi: 'राजा बनते ही बारी समाप्त हो जाती है।' },
  },
  {
    id: 'q6',
    q: { en: 'Are Kings "flying kings" in American Checkers?', ur: 'کیا امریکی چیکرز میں بادشاہ لمبی چھلانگ لگاتا ہے؟', hi: 'क्या अमेरिकी चेकर्स में राजा "फ्लाइंग किंग" है?' },
    options: [
      { en: 'No, they move one square at a time', ur: 'نہیں، وہ ایک خانہ چلتا ہے', hi: 'नहीं, वे एक वर्ग चलते हैं' },
      { en: 'Yes, across the entire diagonal', ur: 'جی ہاں، پورا بورڈ', hi: 'हाँ, पूरा विकर्ण' },
    ],
    answerIndex: 0,
    explanation: { en: 'American Kings step one square diagonally in any direction.', ur: 'بادشاہ کسی بھی ترچھی سمت میں ایک خانہ چلتا ہے۔', hi: 'राजा किसी भी दिशा में एक वर्ग चलता है।' },
  },
  {
    id: 'q7',
    q: { en: 'How many quiet king moves trigger the no-progress draw?', ur: 'کتنی خاموش بادشاہ چالوں پر برابری ہوتی ہے؟', hi: 'कितनी शांत चालों के बाद ड्रा होता है?' },
    options: [
      { en: '20 moves', ur: '20 چالیں', hi: '20 चालें' },
      { en: '40 moves', ur: '40 چالیں', hi: '40 चालें' },
      { en: '100 moves', ur: '100 چالیں', hi: '100 चालें' },
    ],
    answerIndex: 1,
    explanation: { en: '40 quiet moves with no capture or man move result in a draw.', ur: '40 خاموش چالوں پر کھیل برابر ہو جاتا ہے۔', hi: '40 शांत चालों पर खेल ड्रा होता है।' },
  },
  {
    id: 'q8',
    q: { en: 'Can a piece be jumped twice in the same chain?', ur: 'کیا ایک مہرے کو ایک ہی زنجیر میں دو بار شکار کیا جا سکتا ہے؟', hi: 'क्या एक ही श्रृंखला में एक मोहरे को दो बार कूदा जा सकता है?' },
    options: [
      { en: 'No, never', ur: 'نہیں، کبھی نہیں', hi: 'नहीं, कभी नहीं' },
      { en: 'Yes, by a King', ur: 'جی ہاں، بادشاہ کے ذریعے', hi: 'हाँ, राजा द्वारा' },
    ],
    answerIndex: 0,
    explanation: { en: 'Jumped pieces remain blocking until the chain finishes.', ur: 'شکار شدہ مہرہ زنجیر ختم ہونے تک رکاوٹ رہتا ہے۔', hi: 'पकड़ा गया मोहरा अंत तक बाधा बना रहता है।' },
  },
  {
    id: 'q9',
    q: { en: 'What if your opponent has pieces left, but no legal moves?', ur: 'اگر مخالف کے پاس مہرے ہوں مگر کوئی چال نہ ہو؟', hi: 'यदि विरोधी के पास मोहरा हो पर कोई वैध चाल न हो?' },
    options: [
      { en: 'It is a draw', ur: 'یہ برابری ہے', hi: 'यह ड्रा है' },
      { en: 'You win by blockade', ur: 'آپ ناکہ بندی سے جیت جاتے ہیں', hi: 'आप अवरोध से जीतते हैं' },
    ],
    answerIndex: 1,
    explanation: { en: 'In Checkers, leaving your opponent with no legal moves is a win.', ur: 'چیکرز میں مخالف کا راستہ بند کر کے جیت ہوتی ہے۔', hi: 'चेकर्स में चालें रोकना जीत होती है।' },
  },
  {
    id: 'q10',
    q: { en: 'What does notation "22x15x8" mean?', ur: 'نوٹیشن "22x15x8" کا کیا مطلب ہے؟', hi: 'नोटेशन "22x15x8" का क्या अर्थ है?' },
    options: [
      { en: 'A double capture chain', ur: 'دوہری چھلانگ والا شکار', hi: 'दोहरी कैप्चर श्रृंखला' },
      { en: 'Three separate turns', ur: 'تین الگ باریاں', hi: 'तीन अलग-अलग बारियाँ' },
    ],
    answerIndex: 0,
    explanation: { en: 'The "x" marks jumps; listing landing squares shows the full chain.', ur: 'x کا نشان شکار اور چھلانگ کے خانے ظاہر کرتا ہے۔', hi: 'x चिह्न कैप्चर और उतरने वाले वर्ग दिखाता है।' },
  },
]);

export const TUTORIAL_STEPS: ReadonlyArray<LocalizedText> = Object.freeze([
  { en: 'Welcome to Classic Checkers (Draughts)! Tap any smiling Red piece to see the yellow dots where it can hop.', ur: 'کلاسک چیکرز (ڈرافٹس) میں خوش آمدید! کسی مسکراتے سرخ مہرے پر ٹیپ کریں اور پیلے نقطے دیکھیں!', hi: 'क्लासिक चेकर्स (ड्राफ्ट्स) में स्वागत है! किसी मुस्कुराते लाल मोहरे पर टैप करें और पीले बिंदु देखें!' },
  { en: 'Hop diagonally across the green squares! If a piece can jump over Blue, it gets its turn!', ur: 'سبز خانوں پر ترچھا آگے بڑھیں! جب نیلے مہرے پر چھلانگ لگ سکے تو ضرور لگائیں!', hi: 'हरे खानों पर तिरछा चलें! जब नीले मोहरे के ऊपर छलांग मिल सके तो जरूर लगाएँ!' },
  { en: 'A piece that can jump bounces and glows bright yellow so you never miss it.', ur: 'چھلانگ لگانے والا مہرہ پیلی روشنی میں اچھلتا ہے تاکہ فوراً نظر آ جائے۔', hi: 'छलांग लगाने वाला मोहरा पीली चमक के साथ उछलता है ताकि तुरंत दिख जाए।' },
  { en: 'Reach the very top row to win a shiny gold Crown and move forward or backward!', ur: 'اوپر کی آخری لائن پر پہنچ کر چمکتا سنہری تاج جیتیں اور آگے پیچھے دونوں طرف چلیں!', hi: 'सबसे ऊपर पहुँचकर चमकता सुनहरा मुकुट जीतें और आगे-पीछे दोनों तरफ चलें!' },
  { en: 'Stuck? Tap Hint anytime, Undo a move, or change the board theme to Ocean Sky or Berry Picnic!', ur: 'مدد چاہیے؟ کبھی بھی اشارہ، واپس لیں، یا بورڈ کا رنگ نیلا آسمان اور بیری پکنک بدلیں!', hi: 'मदद चाहिए? कभी भी संकेत लें, चाल वापस करें, या बोर्ड थीम बदलें!' },
  { en: 'Try Training for fun puzzles, or tap Online to play with a friend! Have a blast!', ur: 'مزیدار پہیلیوں کے لیے مشق کھولیں، یا دوست کے ساتھ کھیلنے کے لیے آن لائن دبائیں!', hi: 'मजेदार पहेलियों के लिए प्रशिक्षण खोलें, या दोस्त संग खेलने के लिए ऑनलाइन दबाएँ!' },
]);

/**
 * Deterministic daily puzzle selector from local calendar date.
 */
export function getDailyPuzzleIndex(date: Date = new Date()): number {
  const key = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  return key % PUZZLES.length;
}
