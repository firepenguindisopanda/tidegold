import Reveal from '../components/Reveal.jsx';
import CountUp from '../components/CountUp.jsx';
import Icon from '../components/Icon.jsx';
import { TideBand, WaveEdge } from '../components/Waves.jsx';

export function Customers() {
  return (
    <section className="section section--deep" id="customers">
      <WaveEdge deep />
      <div className="wrap">
        <Reveal as="p" className="eyebrow">05 · Customers</Reveal>
        <Reveal as="h2" className="h2">Two customers, one resource</Reveal>
        <div className="split">
          <Reveal as="article" className="split__col">
            <Icon name="hotel" className="icon icon--lg" />
            <h3>Beach-clearing clients</h3>
            <ul>
              <li>Hotels, guest houses and villas across Tobago and on Trinidad’s east coast</li>
              <li>Beach facility operators</li>
              <li>Public authorities, later (projections don’t count on public contracts)</li>
            </ul>
            <p className="want">Want fast, planned clearing, responsible disposal and a monthly impact report.</p>
          </Reveal>
          <Reveal as="article" className="split__col" delay={120}>
            <Icon name="sprout" className="icon icon--lg" />
            <h3>Product buyers</h3>
            <ul>
              <li>Small and medium farmers growing fruit and above-ground crops</li>
              <li>Home gardeners, landscapers and plant nurseries</li>
              <li>Agro-shops and garden centres that resell to them</li>
            </ul>
            <p className="want">Want a local option with test results they can check.</p>
          </Reveal>
        </div>
        <Reveal as="p" className="muted center">Reached through direct contracts, agro-shops, farmer group meetings, fairs and WhatsApp orders.</Reveal>
      </div>
    </section>
  );
}

const FIGURES = [
  // `split` draws the two parts named in the label as a bar: founders 100,000 and loan 400,000
  { value: 500000, prefix: 'TT$', label: 'Start-up funding: TT$100,000 from founders plus a TT$400,000 loan at 8% over 5 years', split: [100000, 400000] },
  { value: 12000, prefix: 'TT$', label: 'Per beach-clearing client per month' },
  { value: 45300, prefix: '≈ TT$', label: 'Monthly product sales to break even, with two contracts' },
];

export function Numbers() {
  return (
    <section className="section" id="numbers">
      <WaveEdge />
      <div className="wrap">
        <Reveal as="p" className="eyebrow">06 · The numbers</Reveal>
        <Reveal as="h2" className="h2">Draft estimates, out in the open</Reveal>
        <div className="figures">
          {FIGURES.map((f, i) => (
            <Reveal className="figure" key={f.label} delay={i * 90}>
              <CountUp className="figure__v" value={f.value} prefix={f.prefix} />
              {f.split && (
                <span className="figure__bar" aria-hidden="true">
                  {f.split.map((part) => <i key={part} style={{ flexGrow: part }} />)}
                </span>
              )}
              <span className="figure__l">{f.label}</span>
            </Reveal>
          ))}
        </div>
        <Reveal as="p" className="source">All figures are draft estimates from the group’s report, still to be checked against supplier quotes, agro-shop prices and customer feedback. No grants assumed.</Reveal>
      </div>
    </section>
  );
}

const RISK_ICONS = ['flask', 'supply', 'sprout', 'permit'];
const RISKS = [
  ['Arsenic + heavy metals', 'Sargassum can contain arsenic and other heavy metals. Every batch would be tested at an accredited lab, overseas if local capacity is lacking. Only safe batches are sold; no root vegetables until trials.'],
  ['Uneven supply', 'The biggest financial risk. Landings now come almost all year, but volumes vary, so dried sargassum would be stored for light months. A low-volume month is still to be modelled.'],
  ['Product performance', 'Field trials and farm demonstrations first, with extension officers and farmer groups. Growth claims only after.'],
  ['Permits + adoption', 'Requirements still to be confirmed with the EMA and the Bureau of Standards. “Try before you buy” samples to build trust.'],
];

export function Risks() {
  return (
    <section className="section section--deep" id="risks">
      <WaveEdge deep />
      <div className="wrap">
        <Reveal as="p" className="eyebrow">07 · Honest risks</Reveal>
        <Reveal as="h2" className="h2">Naming them is part of the plan</Reveal>
        <div className="cards cards--2">
          {RISKS.map(([k, text], i) => (
            <Reveal as="article" className="card card--risk card--icon" key={k} delay={(i % 2) * 90}>
              <Icon name={RISK_ICONS[i]} />
              <h3 className="card__k">{k}</h3>
              <p>{text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Close() {
  return (
    <section className="close" id="close">
      <div className="close__sun" aria-hidden="true" />
      <TideBand className="tide--close" />
      <div className="wrap close__inner">
        <Reveal as="span" className="clock__time clock__time--sm">6:00</Reveal>
        <Reveal as="h2" className="display display--md">Same tide. Same 6 a.m.</Reveal>
        <Reveal as="p" className="lede">This time, a crew is already on the beach. Cleaner beaches. Local work. Local products.</Reveal>
        <Reveal className="cta-row cta-row--center">
          <a className="btn btn--gold" href="#top">Back to the top</a>
          <a className="btn btn--ghost" href="#process">How it works</a>
        </Reveal>
        <Reveal as="p" className="muted small">Hotel or grower interested in a pilot? Contact details will be added before launch.</Reveal>
      </div>
    </section>
  );
}

const SOURCES = [
  ['https://sta.uwi.edu/uwitoday/archive/march_2026/article6.asp', 'Gittens (2026), UWI Today'],
  ['https://www.crfm.int/~uwohxjxf/images/CRFM_Tech__Advisory_Doc._No._2026-06_Sargassum_Project_Outcome_Summary_Report_1.pdf', 'CRFM (2026), Sargassum Project report'],
  ['https://doi.org/10.3390/phycology5030044', 'Haye et al. (2025), Phycology'],
  ['https://tobagoupdates.com/lack-of-testing-capacity-in-tt-is-a-challenge-for-entrepreneurs-and-farmers-utilizing-sargassum-seaweed', 'Tobago Updates (2025)'],
  ['https://guardian.co.tt/news/sargassum-crisis-worries-tobago-hotel-stakeholders-6.2.2311987.6ef19c54ea', 'Trinidad Guardian (2025a)'],
  ['https://www.guardian.co.tt/news/tobagos-western-beaches-overrun-by-sargassum-6.2.2356599.b98711eeea', 'Trinidad Guardian (2025b)'],
  ['https://www.guardian.co.tt/article/tts-national-sargassum-management-plan-6.2.2555628.013fb7d2dd', 'Trinidad Guardian (2026a)'],
  ['https://guardian.co.tt/article/sargassum-skincare-products-6.2.2185676.5f0d8875c6', 'Trinidad Guardian (2024)'],
];

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer__grid">
        <div>
          <p className="footer__brand">TIDEGOLD BIOPRODUCTS</p>
          <p className="muted small">Turning the tide into gold.</p>
          <p className="small">TideGold Bioproducts is a proposed business developed for COMP 6501 Entrepreneurship at The University of the West Indies. It is not an operating company. All figures are draft estimates. Product images and 3D renders are concept mockups. The products are not certified, organic or proven to improve yields.</p>
        </div>
        <div>
          <p className="footer__h">Sources</p>
          <ul className="refs small">
            {SOURCES.map(([href, label]) => (
              <li key={href}><a href={href} rel="noopener noreferrer" target="_blank">{label}</a></li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
