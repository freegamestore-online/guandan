import type { Lang } from './text';

const EN: readonly (readonly [string, readonly string[]])[] = [
  [
    'The aim',
    [
      'You and Mei, sitting opposite, play against Hao and Lin. Get rid of your cards first, and help your partner do the same.',
      'Everyone gets 27 cards from two decks. Turns go counterclockwise.',
    ],
  ],
  [
    'What you can play',
    [
      'A single, a pair or a triple.',
      'A full house: a triple with a pair.',
      'A straight: exactly five in a row.',
      'Three pairs in a row, like 5 5 6 6 7 7.',
      'Two triples in a row, like 8 8 8 9 9 9.',
      'Beat a play with the same kind and a higher rank, or with a bomb. Or pass: you can still come back in later.',
    ],
  ],
  [
    'Bombs, weakest first',
    [
      'Four of a kind, then five of a kind.',
      'A straight flush: five in a row in one suit.',
      'Six of a kind and up. More cards always win.',
      'All four jokers beat everything.',
    ],
  ],
  [
    'Level cards',
    [
      'The level being played ranks just above ace and below the jokers. The first hand is played at 2.',
      'The two hearts of that level are wild. They stand in for any card except a joker.',
      'In straights and other runs, level cards keep their normal place. Ace can be high or low.',
    ],
  ],
  [
    'Moving up',
    [
      'The side that finishes first climbs. First and second: 3 levels. First and third: 2. First and last: 1.',
      'If a player goes out and nobody beats that last play, their partner leads.',
      'Ace has to be won: at ace, your side needs first place, and your partner cannot be last. A side that misses three times goes back to 2.',
    ],
  ],
  [
    'Tribute',
    [
      'Before the next hand, the last player gives their highest card to the first and gets one back, 10 or lower. If one side came first and second, both losers pay.',
      'Hearts of the level are never paid. If the paying side holds both red jokers, nobody pays.',
    ],
  ],
  [
    'Picking cards',
    [
      'Tap cards, or slide over several. Sets sorts your hand into plays, and one tap picks a whole set. Hint shows a play; press it again for another.',
    ],
  ],
];

const ZH: typeof EN = [
  [
    '目标',
    [
      '你和对面的小美一队，对阿豪和琳琳。先出完牌，并帮助对家出完。',
      '两副牌，每人 27 张，逆时针轮流出牌。',
    ],
  ],
  [
    '牌型',
    [
      '单张、对子、三张。',
      '三带二：三张加一对。',
      '顺子：正好五张相连。',
      '三连对：如 5 5 6 6 7 7。',
      '钢板：两个相连的三张，如 8 8 8 9 9 9。',
      '用同牌型的更大牌或炸弹压过上家，也可以不出，之后仍可再出。',
    ],
  ],
  [
    '炸弹，从小到大',
    ['四张，再到五张相同的牌。', '同花顺：同花色五张相连。', '六张及以上，张数多的更大。', '四大天王最大。'],
  ],
  [
    '级牌',
    [
      '本局所打的级牌大于 A，小于王。第一局打 2。',
      '两张红桃级牌是逢人配，可以当作除王以外的任何牌。',
      '在顺子等连牌中，级牌按原来的点数算。A 可以作最大或最小。',
    ],
  ],
  [
    '升级',
    [
      '头游一方升级。头游和二游升 3 级，头游和三游升 2 级，头游和末游升 1 级。',
      '出完最后一手后没有人压过，由对家接风先出。',
      'A 必须打过：打 A 时本方要拿头游，且对家不能是末游。三次未过退回打 2。',
    ],
  ],
  [
    '进贡',
    [
      '下一局开始前，末游把最大的牌进贡给头游，头游还一张 10 或以下的牌。对方双下时，两家都要进贡。',
      '红桃级牌不进贡。进贡方有两张大王时抗贡。',
    ],
  ],
  ['选牌', ['点选，或手指滑过多张。点“理牌”按牌型整理，一点就选整组。“提示”会给出一手牌，再点换一手。']],
];

export function Rules({ lang }: { lang: Lang }) {
  return (
    <div lang={lang === 'zh' ? 'zh-CN' : 'en'} className="mx-auto max-w-prose text-[0.95rem] leading-relaxed text-ink">
      {(lang === 'zh' ? ZH : EN).map(([title, lines]) => (
        <section key={title} className="mb-4">
          <h2 className="m-0 mb-1 text-base font-extrabold">{title}</h2>
          <ul className="m-0 list-disc pl-5">
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
