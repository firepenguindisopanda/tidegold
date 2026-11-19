import Reveal from '../components/Reveal.jsx';
import Heading from '../components/Heading.jsx';
import { useInView } from '../hooks/index.js';
import CountUp from '../components/CountUp.jsx';
import Icon from '../components/Icon.jsx';
import { TideBand, WaveEdge } from '../components/Waves.jsx';

export function Market() {
  return (
    <section className="section section--deep" id="customers">
      <WaveEdge deep />
      <div className="wrap">
        <Reveal as="p" className="eyebrow">05 · Customers and numbers</Reveal>
        <Heading>Two customers, one resource</Heading>
        <div className="bento">
          <Reveal as="article" className="tile tile--who" data-glow>
            <Icon name="hotel" className="icon icon--lg" />
            <h3>Beach-clearing clients</h3>
            <ul>
              <li>Hotels, guest houses and villas across Tobago and on Trinidad’s east coast</li>
              <li>Beach facility operators</li>
              <li>Public authorities, later (projections don’t count on public contracts)</li>
            </ul>
            <p className="want">Want fast, planned clearing, responsible disposal and a monthly impact report.</p>
          </Reveal>
          <Reveal as="article" className="tile tile--who" delay={100} data-glow>
            <Icon name="sprout" className="icon icon--lg" />
            <h3>Product buyers</h3>
            <ul>
              <li>Small and medium farmers growing fruit and above-ground crops</li>
              <li>Home gardeners, landscapers and plant nurseries</li>
              <li>Agro-shops and garden centres that resell to them</li>
            </ul>
            <p className="want">Want a local option with test results they can check.</p>
          </Reveal>
          <Reveal className="tile tile--fig" data-glow>
            <CountUp className="figure__v" value={12000} prefix="TT$" />
            <span className="figure__l">Per beach-clearing client per month <span className="draft">Draft</span></span>
          </Reveal>
          <Reveal className="tile tile--fig" delay={100} data-glow>
            <CountUp className="figure__v" value={45300} prefix="≈ TT$" />
            <span className="figure__l">Monthly product sales to break even, with two contracts <span className="draft">Draft</span></span>
          </Reveal>
          <Reveal className="tile tile--fund" id="numbers" data-glow>
            <CountUp className="figure__v" value={500000} prefix="TT$" />
            <div>
              {/* the two parts named in the label, drawn to scale: founders 100,000 and loan 400,000 */}
              <span className="figure__bar" aria-hidden="true"><i style={{ flexGrow: 100000 }} /><i style={{ flexGrow: 400000 }} /></span>
              <span className="figure__l">Start-up funding: TT$100,000 from founders plus a TT$400,000 loan at 8% over 5 years <span className="draft">Draft</span></span>
            </div>
          </Reveal>
        </div>
        <Reveal as="p" className="muted center">Reached through direct contracts, agro-shops, farmer group meetings, fairs and WhatsApp orders.</Reveal>
        <Reveal as="p" className="source center">All figures are draft estimates from the group’s report, still to be checked against supplier quotes, agro-shop prices and customer feedback. No grants assumed.</Reveal>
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

// On large screens the heading stays put while the four risks stack up like index cards
export function Risks() {
  return (
    <section className="section risks" id="risks">
      <WaveEdge />
      <div className="wrap risks__grid">
        <div className="risks__head">
          <Reveal as="p" className="eyebrow">06 · Honest risks</Reveal>
          <Heading>Naming them is part of the plan</Heading>
        </div>
        <ol className="risks__stack">
          {RISKS.map(([k, text], i) => (
            <li className="risk" key={k} style={{ '--i': i }} data-glow>
              <div className="risk__top">
                <span className="risk__n">{String(i + 1).padStart(2, '0')}</span>
                <h3>{k}</h3>
                <Icon name={RISK_ICONS[i]} />
              </div>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// The supporting detail behind the story chapters
export function Background() {
  return (
    <section className="section section--deep" id="background">
      <WaveEdge deep />
      <div className="wrap">
        <Reveal as="p" className="eyebrow">07 · Background</Reveal>
        <Heading>Behind the story</Heading>
        <div className="notes">
          <Reveal as="article" className="note-card" data-glow>
            <span className="big-num">2011</span>
            <p>Since 2011, large sargassum blooms have drifted across the Atlantic onto Caribbean shores. In Trinidad it lands mostly on the east coast; in Tobago the whole island is exposed. Even Store Bay, rarely affected before, has been inundated in the last two years.</p>
          </Reveal>
          <Reveal as="article" className="note-card note-card--gold" delay={90} data-glow>
            <h3>Clean-up today is ad hoc.</h3>
            <p>A national task force found no budget set aside for it. In Tobago, the THA clears beaches with its own staff and URP workers, while hotels pay for their own: the president of the Tobago Hotel and Tourism Association reported spending over a quarter of a million dollars clearing Blue Waters Inn. The collected seaweed is usually dumped.</p>
          </Reveal>
          <Reveal as="article" className="note-card" data-glow>
            <h3>Not the first, and not alone.</h3>
            <p>Caribbean Chemicals has piloted a sargassum liquid biostimulant, Spargassum makes sargassum skincare in Tobago, and UWI is building a free early-warning app. We see them as possible partners. Our difference is the connected model: acting on early warnings, paid clearing contracts, tested products and QR traceability.</p>
          </Reveal>
          <Reveal as="article" className="note-card" delay={90} data-glow>
            <h3>Tools, not hype</h3>
            <p>The technology is deliberately simple: satellite alerts and drone checks tell us where to send people, a dashboard plans crews, low-cost sensors watch temperature and moisture in the dryer and compost, and QR codes link each batch to its lab results. We don’t claim to predict exact landing spots. Technology supports the people doing the work.</p>
          </Reveal>
        </div>
        <p className="source">Sources: Gittens (2026), UWI Today; Trinidad Guardian (2025a, 2025b, 2026a).</p>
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
  const [markRef, markIn] = useInView({ once: true, threshold: 0.4 });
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
      <p ref={markRef} className={`footer__mark ${markIn ? 'is-in' : ''}`} aria-hidden="true">
        {[...'TIDEGOLD'].map((c, i) => <span key={i} style={{ '--i': i }}>{c}</span>)}
      </p>
    </footer>
  );
}
