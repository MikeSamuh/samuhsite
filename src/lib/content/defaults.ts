// The site's words, page by page. This is what the admin's Content tab
// edits: the defaults here are the copy as it stands in the working draft,
// and whatever the team saves in the admin is merged over them at render
// (src/lib/content/content.ts). Reset in the admin brings a page back here.
//
// Rules carried from CLAUDE.md: nothing here is a figure SAMUH did not
// supply, no em dashes, and the markers *words* (primary colour) and
// ~words~ (secondary) are the only markup, parsed by rich() in sections.tsx.
// The schema that labels each field for the editor is in schema.ts; keep
// the two in step.

import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_VANITY } from "@/lib/contact-details";

/** the address, for the policies' words: never typed into a string here,
 *  so no script holds it as plain text (src/lib/email-guard.ts) */
const EMAIL = CONTACT_EMAIL ?? "";
import { REPORT } from "@/lib/report";

export const DEFAULTS = {
  global: {
    brand: {
      partnerLine: "In partnership with\nSapien Labs",
      navCta: "Let’s talk",
    },
    forms: {
      nameRequired: "Enter your name.",
      emailRequired: "Enter your email address.",
      workEmailRequired: "Enter your work email.",
      emailShape: "Enter an email address like name@company.com.",
      interestRequired: "Choose what you are interested in.",
      phoneShape: "Enter a phone number with the country code.",
      consentRequired: "Tick the box so we can contact you.",
      messageRequired: "Write a few lines.",
      companyRequired: "Enter your company.",
      teamSizeRequired: "Pick a team size.",
      optional: "(optional)",
      sending: "Sending",
      failed: "That did not go through. Please try again",
      failedMessage: "Your message was not sent. Please try again",
      failedDetails: "Your details were not sent. Please try again",
      orEmail: "or email us at",
      change: "Change",
      cont: "Continue",
      send: "Send",
      step: "Step {n} of 3",
      workEmail: "Work email",
      name: "Name",
      role: "Role",
      rolePlaceholder: "Head of People, Team Lead, CEO",
      phone: "Phone",
      company: "Company",
      teamSize: "Team size",
      teamSizeChoose: "Choose",
      teamSizeMax: "More than 200",
      hoping: "What are you hoping to change?",
      bookInstead: "Or book a time",
    },
    // the cookie banner and its settings (Consent.tsx), editable since 7 Dec 2026
    consent: {
      text: "We use cookies to measure visits to this site and how our ads perform. Nothing is set unless you accept, and you can change your mind at any time under Cookies in the footer.",
      policy: "Cookie policy",
      settings: "Cookie settings",
      decline: "Decline",
      accept: "Accept all",
      title: "Cookie settings",
      intro: "Choose what this site may set on your device. You can come back here at any time from Cookies in the footer.",
      necessary: "Necessary",
      necessaryNote: "Remembers this choice, on your own browser. Nothing here tracks you.",
      alwaysOn: "Always on",
      analytics: "Analytics",
      analyticsNote: "Google Analytics: how visitors find and use the site.",
      marketing: "Marketing",
      marketingNote: "Meta Pixel: how our ads on Facebook and Instagram perform.",
      declineAll: "Decline all",
      save: "Save choices",
    },
    notFound: {
      kicker: "Not found",
      title: "That page is not here.",
      lede: "The address may have changed. Everything on the site is one of these.",
      home: "Home",
      insights: "Insights",
      contact: "Contact",
    },
    deck: {
      // the metaphor cards page's head
      kicker: "Start a thought exercise",
      title: "Metaphor cards",
      shuffle: "Shuffle",
      pick: "Pick a card",
      question: "How does this relate to your team?",
      thanks: "Shared, thank you. A person reads these. If this one hit home, *talk to us*.",
      failed: "That did not send. Try again in a moment.",
      share: "Share anonymously",
      view: "View responses",
      back: "Back to the card",
      next: "View another card",
      loading: "Fetching what others said.",
      empty: "Nothing shared on this card yet. Yours could be the first.",
    },
    people: {
      more: "Read more",
      less: "Read less",
    },
    figures: {
      one: "Figure 1",
      two: "Figure 2",
    },
    nav: {
      home: "Home",
      solutions: "Solutions",
      process: "The Science",
      insights: "Insights",
      about: "About",
      contact: "Contact",
      sprints: "Team Sprints",
      assess: "Assessments",
      workshops: "Workshops & Keynotes",
      explore: "Explore",
      menu: "Menu",
      // the Insights list (the client, 4 Dec 2026)
      research: "Research",
      articles: "Articles",
      videos: "Videos",
      caseStudies: "Case Studies",
    },
    footer: {
      line: "High performance *without* the cost to people.",
      // off under the line (Calina, 9 Dec 2026); it still describes SAMUH to search
      // engines in the site's structured data
      about: "",
      talkHeading: "Talk to us",
      bookCall: "Request Call Back",
      reportLabel: "Work Culture Report",
      youtubeLabel: "Human Expansion on YouTube",
      youtubeUrl: "https://www.youtube.com/@HumanExpansion-ACorePurpose",
      partnerCap: "In partnership with",
      companyHeading: "Company",
      resourcesHeading: "Resources",
      careersLabel: "Careers",
      teamqLabel: "TeamQ",
      rights: "All rights reserved.",
      privacy: "Privacy",
      terms: "Terms",
      cookies: "Cookies",
      backToTop: "Back to top",
    },
    contact: {
      email: CONTACT_EMAIL ?? "",
      phone: CONTACT_PHONE ?? "",
      // the number as letters, under it in the footer; empty for none
      vanity: CONTACT_PHONE_VANITY ?? "",
    },
    report: {
      tag: "Research · in partnership with Sapien Labs",
      line: "The environment inside a team shapes how much capacity its people can bring to the work. What was previously inferred can now be measured.",
      kicker: REPORT.kicker,
      download: "Download the report",
      onSite: "On sapienlabs.org",
      page: REPORT.page,
      pdf: REPORT.pdf,
    },
    testimonials: {
      // the photos from the client's Testimonial Photos folder (Rahul, 5 Dec
      // 2026: "use all of them now alongside the testimonials"), each from the
      // engagement its quote comes from. Fortune 500 v2 is Wilfred's copy with the
      // client's logo taken off the vest (7 Dec 2026); v3 is spare
      items: [
        // the seven SAMUH supplied in the site map, 2 Dec 2026: a title and
        // a kind of company, no names. The second was said six months on;
        // its dash became a comma (CLAUDE.md rule 7). Santosh's email of
        // 2 Nov and the two samples went with this list
        // the first is the one the client wants up first (3 Dec 2026)
        { quote: "The impact of that work is still very much felt today. At last week’s fiscal year kickoff, we reflected on how we’ve continued to build on that work, strengthening how we give one another feedback and creating a team environment grounded in context and respect. You gave us something that has lasted well beyond the time we spent together.", who: "President", role: "Fortune 10 Healthcare Company, six months later", photo: "/testimonials/f10-1.jpg" },
        { quote: "I have always believed that culture beats strategy, and everyone at Samuh brought that principle to life for us. Transforming an organization that had not achieved high performance for several years requires considerable skill, persistence, and commitment. Samuh demonstrated all these qualities, and the results are clearly beginning to show.", who: "President", role: "Fortune 500 Tech Services Company", photo: "/testimonials/f500-2.jpg" },
        { quote: "Three months ago we were a group of strong individuals. Now we’ve done the hard training together, and we’re better prepared for whatever comes next.", who: "Leader", role: "Fortune 10 Healthcare Company", photo: "/testimonials/f10-2.jpg" },
        { quote: "We wanted a concentration on goal alignment, and what Samuh did was clear that headspace for us. Now we’re able to better understand each others’ perspectives, and it ultimately became clearer that we all are working towards the same goal. The pace of Samuh’s work was slow enough to force us to reflect, but fast enough to get us where we need to be.", who: "Leader", role: "Fortune 500 Tech Services Company", photo: "/testimonials/f500-1.jpg" },
        { quote: "If you asked us to draw our team today, it would look nothing like the picture we drew at the start, and I mean that in a good way! That’s how far we’ve moved.", who: "Leader", role: "Fortune 10 Healthcare Company", photo: "/testimonials/f10-3.jpg" },
        { quote: "I’m excited that Samuh is bringing hard science to things that were once considered soft issues. The work the Samuh team did with us broke those large company grooves. It found the balance between looking at people individually and designing performance in a team environment. And I don’t need to give opinions about it. We ran a TeamQ survey when we started and again when we finished three or four months later. The results were remarkable.", who: "Founder", role: "Professional Services Firm", photo: "/testimonials/psf-1.jpg" },
        { quote: "Performance is not happening by one person. Performance happens as a team sport. What you are bringing to the world is a category which is unique, and nobody’s really thinking about it. Many things we talked about a year and a half ago are coming to fruition now. Feedback has become a habit that is embedded. You started the journey for us.", who: "Founder", role: "Professional Services Firm", photo: "/testimonials/psf-2.jpg" },
      ],
    },
  },

  home: {
    meta: {
      title: "SAMUH · High performance without the cost to people.",
      description: "Better teams create better performance. In partnership with Sapien Labs, SAMUH brings a scientifically validated approach to improving the way teams work together.",
    },
    hero: {
      eyebrow: "Organizational and high-performance consulting",
      // the client's words, site map, 2 Dec 2026 (docs/decisions.md)
      title: "Better teams create better performance.",
      lede: "A scientifically validated approach to improving the way teams work together.",
      ctaPrimary: "Get started",
      ctaSecondary: "Talk to us",
    },
    thesis: {
      // below the circles since 2 Nov, as the bridge into TeamQ. One colour
      // on the page: no ~cyan~ here
      text: "When the team environment is right, people thrive and results follow. Most teams pay a hidden performance tax instead, through their environment, not their effort. TeamQ shows where yours is.",
    },
    dictionary: {
      word: "Samuh",
      pronunciation: "/səˈmuː/",
      origin: "noun · Sanskrit समूह, samūha",
      definition: "A group of people who come together *for a purpose.*",
    },
    // the client's words, copy review of 2 Nov 2026. "Enterprise" is theirs
    // for that one line (CLAUDE.md rule 6 otherwise). The four capacities
    // went with the Venn
    focus: {
      eyebrow: "Overlooked Performance Driver",
      titleOthers: "Where *organizations* focus",
      titleWe: "Where *performance* happens",
      // the call-out between the circles and the people (Wilfred, 16 Nov
      // 2026): ~words~ take the cyan. The client's words, site map, 2 Dec 2026
      callout: "Built in partnership with ~Sapien Labs~, ~TeamQ~ measures your team environment, shows what to build on, and pinpoints where you’ll see the biggest gains.",
      // a beat of its own after the call-out, before the people: the client's
      // section, notes of 4 Dec 2026
      stepsTitle: "From insight to sustained performance.",
      stepsLede: "In 90-day sprints, teams apply Samuh's methodology to co-create a high-performance practice and ritualize it in the flow of work.",
      steps: [
        { name: "Discover", line: "Understand your team environment and current practices." },
        { name: "Align", line: "Choose where to make the biggest difference." },
        { name: "Co-create", line: "Build a better way of working together." },
        { name: "Ritualize", line: "Embed the practice and measure the change." },
      ],
      stepsFoot: "One practice. 90 days. Measurable change.",
      // the impact figures, in the sprint beat under its closing line (the
      // client's, notes of 4 Dec 2026; out of the hero, Calina, 9 Dec 2026)
      proof: [
        { n: "+39%", label: "feedback practice in 90 days", who: "Fortune 10 healthcare company" },
        { n: "+30%", label: "in goal alignment and managing conflict", who: "Fortune 500 technology company" },
        { n: "+23%", label: "recovered performance days", who: "Global professional services firm" },
      ],
      titleHow: "How teams reach their *best*",
      // the fourth beat: the team as three people, who fill up as the dial
      // sweeps from one end to the other. Its two ends alone are tagged,
      // and it reads the work environment, not capacity (site map, 2 Dec 2026)
      howLabel: "Work environment",
      dialLow: "Toxic",
      dialHigh: "Thriving",
      // around each live figure; the numbers are in src/lib/performance-tax.ts.
      // The client's words, notes of 3 Dec 2026; "recoverable days" is
      // their working label
      daysUnit: "recoverable performance days",
      // "per team" is the client's word, notes of 4 Dec 2026
      daysLine: "per team, each month, compared to a fully Thriving team",
      moneyLine: "annual payroll cost, for a team of ten",
      moneyNote: "Calculated for a team of 10 in a typical Fortune 500 company in the USA.",
      // in the cost's place when the dial rests on thriving
      doneLine: "Congratulations! Your team is fully Thriving!",
      // the citation, the client's words (notes of 4 Dec 2026): the line, the
      // report's title as the link, then what follows it
      source: "Source: Author’s analysis of data from Thiagarajan, T. and Newson, J. (2024)",
      reportLine: "Work culture & mental wellbeing",
      reportUrl: "https://sapienlabs.org/work-culture-mental-wellbeing-report",
      reportAfter: ", Sapien Labs.",
      // top to bottom, in the order the circles arrive
      levels: [
        { name: "Enterprise", label: "Driving change through enterprise-wide transformations", note: "Often many at a time." },
        { name: "Individual", label: "Managing and rewarding performance", note: "One person at a time." },
        { name: "Team", label: "People reside in organizations but they perform in teams", note: "That’s where goals are set, people collaborate, and results are delivered." },
      ],
    },
    tool: {
      kicker: "TeamQ",
      // the ask at the end of the dial: the client's words, site map, 2 Dec 2026
      title: "Want to explore your team’s performance?",
      pitch: "",
      callout: "Ready to take your free assessment?",
      // every ask lands on Let's talk for now (the client, 3 Dec 2026)
      cta: "Let’s talk",
    },
    voices: {
      kicker: "In their words",
      title: "Testimonials",
    },
    case: {
      kicker: "In practice",
      title: "Case Studies",
      tag: "Case study · Senior leadership team, Fortune 10 healthcare company",
      line: "1 high-performance ritual. 90 days. Measurable change.",
      stats: [
        { n: "+39%", label: "most improved practice" },
        { n: "12/13", label: "team practices improved" },
        { n: "Embedded", label: "a new way of working that has stuck" },
      ],
      cta: "Download the case study",
      // the file itself (3 Dec 2026): the PDF in public/, Wilfred's. The link
      // on the page goes through /download/case-study, which counts it
      url: "/samuh-leadership-team-performance-case-study.pdf",
    },
    // 16 Nov 2026: the FAQ is split by page, each question on one page
    // only (here, The Science, Solutions). The words are from the FAQ
    // SAMUH supplied that day; each answer names its subject so it reads
    // on its own when quoted
    faq: {
      kicker: "FAQ",
      title: "Questions we get asked",
      items: [
        { q: "Does Samuh tell us what to change?", a: "Samuh shows you what the data says. Your team decides what to change, because practices a team designs for itself are the ones most likely to last." },
        { q: "Where do we start with Samuh?", a: "Start with an assessment. TeamQ or OrgQ on its own gives you the data and the ranked levers for performance gains. If you go on to a 90 day team sprint, that baseline becomes your starting point." },
        { q: "What do we get from TeamQ?", a: "TeamQ compares your team with Sapien Labs benchmarks, calculates recoverable performance days, and ranks the change levers by expected gain." },
        { q: "How soon will we know if it is working?", a: "As early as day 90! The team retakes TeamQ, and the comparison with its baseline shows what improved and where the next gains are." },
      ],
    },
    // home section 3 since 2 Dec 2026 (the site map, and Calina's notes of
    // that week): the team states a leader recognizes, each in the
    // leader's own voice, in place of the people and their rings. Calina's
    // words for the quotes; the headlines are Wilfred's, 2 Dec 2026, and
    // sit in three floating circles. Three of her four, the problems; her fourth,
    // "Sustain what's working", is a row away in the admin. Her line on what
    // is ahead came off the same day (Wilfred). TODO(content): the eyebrow is a draft, and the
    // title is the first of her three
    states: {
      kicker: "Teams we work with",
      title: "Sound familiar?",
      items: [
        { name: "We’re performing, but at a cost.", quote: "We hit our numbers, but people are running on empty. I’m worried about who we’ll lose next." },
        { name: "We have untapped potential and have plateaued.", quote: "Good people, good intentions. Somehow we add up to less than the sum of our parts." },
        { name: "We’re stuck in team friction.", quote: "Tension, silos and the same conversations on repeat. Too much energy goes into each other instead of the work." },
      ],
    },
    // the section as it was until then, kept for the "who-morph" variant
    // who we work with, on the home ahead of the circles (Wilfred, 11 Nov
    // 2026; it was Solutions' section 02). Two beats since 16 Nov 2026,
    // Wilfred's words: leaders, on one person, then teams and
    // organizations, on the whole org. Each beat's title is its line, the
    // part in asterisks in the accent
    who: {
      kicker: "Who we work with",
      items: [
        // the cyan line under it points on to the next beat
        { name: "Leaders", title: "*Leaders* seeking to accelerate their performance.\n~and…~" },
        { name: "Teams and organizations", title: "*Teams and organizations* looking for scaled solutions for high-performance organizations." },
      ],
      coaches: "" /* TODO(content): the coaches and consultants line, what Samuh offers them, from Jake. Empty: no line on the page */,
      coachesLink: "Talk to us",
    },
    // the closing block above the footer (call of 6 Nov 2026): what Samuh
    // offers in three lines, each a link into a Solutions section, the same
    // three the nav dropdown names. Draft, from the three-pager of Oct 2026,
    // pages 1 and 2; it says nothing on workshops, so that line waits
    offer: {
      kicker: "What we offer",
      title: "Where to start",
      items: [
        { name: "Assessments", line: "Samuh measures the team environment and practices, guiding the team to the levers with the highest expected performance gain.", hash: "assess" },
        { name: "Sprints", line: "Samuh uses 90-day sprints to turn evidence into a better way of working.", hash: "sprints" },
        { name: "Workshops", line: "" /* TODO(content): one line on keynotes and workshops, from Jake */, hash: "workshops" },
      ],
    },
    start: {
      title: "What could stronger performance look like for your team?",
      sub: "",
      placeholder: "How many people are on your team?",
      startLabel: "Start",
      ctaPrimary: "Take LeadQ, free",
      ctaSecondary: "Talk to us",
    },
  },

  about: {
    meta: {
      title: "About",
      description: "A group of people who come together for a purpose larger than themselves. That is what Samuh means in Sanskrit, and it is the standard the work is held to. The team, what we believe, and the Sapien Labs research behind the work.",
    },
    head: {
      kicker: "About",
      title: "A group of people who come together for a purpose larger than themselves.",
      lede: "That is what Samuh means in Sanskrit, and it is the standard the work is held to.",
    },
    believe: {
      kicker: "What we believe",
      title: "Performance is created in teams",
      big: "High performance without the cost to people. Sustained performance, where people thriving and results thriving reinforce each other rather than trading off.",
      p1: "Most organizations invest above the team, in transformations and organization-wide programs, and below it, in individual evaluation and development. The work itself gets done in teams: information flows, trust builds, feedback happens and decisions get made there.",
      p2: "The environment inside a team shapes how much capacity its people can bring to the work. Samuh shows a team where its capacity is leaking, the team chooses one practice to close the gap, and the change is measured.",
    },
    partner: {
      kicker: "In partnership with Sapien Labs",
      title: "The research behind the work",
      p1: "Sapien Labs is the primary partner and the source of the research the site leans on. The Work Culture Report is the research spine, and the intake assessment is built on Sapien Labs team environment factors.",
      p2: "Sapien Labs’ MHQ measures mental wellbeing across aspects of functioning and feeling, gathered through the Global Mind Project. TeamQ reads the team environment through it, so what was previously inferred about a team can now be measured.",
    },
    team: {
      kicker: "The people you would be working with",
      title: "Team",
      // the bios are the client's, notes of 4 Dec 2026: the first paragraph
      // shows, Read more opens the rest. bio is the one line; about is the full bio, paragraphs
      // separated by a blank line. The page shows about where there is one, else bio
      members: [
        { name: "Rahul Varma", role: "Co-Founder & CEO", bio: "Former CHRO, Accenture Technology.",
          about: "Rahul has spent three decades leading HR at a scale few executives ever see. As Chief HR Officer for Accenture Technology, he was responsible for more than 375,000 people in Accenture's largest business. Earlier, as Accenture's first HR Director in India, he shepherded its growth from 200 people to almost 40,000 in seven years. He co-founded Samuh on the conviction that organizations prosper when their people thrive. He previously served on the Board of Sapien Labs, whose research underpins Samuh's work.\n\nOver his Accenture career, Rahul held roles including Global Head of Talent, Chief Learning Officer, Global Head of HR Strategy and Head of HR, India, working from India, Singapore and now New York. He built a new approach to leadership development, introduced AI-based skills measurement, helped launch and integrate Accenture's platform business, led one of the largest reinventions of performance management anywhere, and created a series of innovations in digital learning and global learning centers.\n\nHis work has earned eight patents across the U.S., Canada, Australia, South Africa and India, two first-place CLO Learning Elite Awards, and a Harvard Business School case study on hyper-growth in India. He speaks regularly at conferences and leading academic institutions worldwide.\n\nRahul has served on the boards of Covenant House International, which works to end youth homelessness, and Madura Microfinance, which provided micro-loans across rural India. He holds a master's in Human Resources from Symbiosis Institute of Business Management, Pune, and a bachelor's in Economics from the University of Delhi.",
          photo: "/team/rahul-varma.webp" },
        { name: "Dr. Tara Thiagarajan", role: "Chief Scientific Advisor", bio: "Founder, Sapien Labs. Ph.D., Stanford.",
          about: "Tara is a Stanford-trained neuroscientist who has also built and run a large organization. She founded Sapien Labs, whose global research on mental wellbeing and work culture is the scientific foundation of Samuh's assessments. She also led Madura Microfinance from its founding to 3,000 people, serving more than a million borrowers a year across 25,000 villages and towns in India. That combination of rigorous science and hard operating experience shapes how Samuh measures what happens inside teams.\n\nTara has studied the brain and mind across species and from many perspectives. She takes a complex-systems view, guided by two insights: an integrated system is far more than the sum of its parts, and our changing environment is driving a growing divergence in brain physiology, with health and societal consequences more profound than we have recognized. She created Sapien Labs to bring disciplines together around that question, in ways that improve individual and societal wellbeing.\n\nAt Madura, which she led until March 2021, she pioneered data and analytical frameworks to understand economic outcomes in data-dark communities. She built an organization spanning the full breadth of society, from the poorest and off-grid to the wealthy and tech-savvy, which grounded her science in real-world implementation.\n\nTara holds a PhD in Neuroscience from Stanford University, an MBA from the Kellogg School of Management at Northwestern University, and a BA in Mathematics from Brandeis University. She was a postdoctoral fellow at the National Institutes of Health in the Section on Critical Brain Dynamics, a Visiting Scientist at India's National Centre for Biological Sciences, and worked in Strategic Scientific Planning at Bristol Myers Squibb.",
          photo: "/team/tara-thiagarajan.webp" },
        { name: "Calina Mircea", role: "Co-Founder & Methodology Lead", bio: "Systemic coach, learning and leadership expert.",
          about: "Calina has spent two decades helping teams work better together, both inside large organizations, including Hilton and Accenture, and as a systemic coach, facilitator and talent consultant to start-ups, NGOs and multinationals. At Samuh she leads the methodology: the practices a team uses to turn what the assessment reveals into lasting change in how it works. She also coaches executive leaders and founders. She co-founded Samuh to help organizations build energizing environments where people feel they belong and do their best work.\n\nAt Hilton and Accenture, Calina worked in agile teams on high-impact initiatives. Much of her work is with small, close-knit teams, guiding them from a promising idea to collective impact, in partnership with Ashoka, Stockholm Innovation Bootcamp, Teach for Romania, TEDx Bucharest, Steps for Change and Training Cafe.\n\nWith individuals, she helps people find their place in the systems they belong to, draw on their own resources, and step into their authority as they see the systemic dynamics shaping their work. Her coaching clients include executive leaders, entrepreneurs, founders and TEDx speakers.\n\nCalina holds a bachelor's degree in Law from the University of Bucharest. She is an EMCC Practitioner Coach, a Design Thinking Practitioner and an accredited Trainer, and has completed the Systemic Coaching & Constellations Program. She mentors emerging coaches and facilitators through structured programs, and has helped shape coaching communities that develop talent across organizations. She believes work should be an energizing, enjoyable way to spend the better part of the day.",
          photo: "/team/calina-mircea.webp" },
        { name: "Mike Gabour", role: "Co-Founder & CTO", bio: "Global analytics strategy and design leader.",
          about: "Mike builds the data and AI that make workforce decisions measurable. As Global Analytics Strategy & Design Lead at Accenture, he led a team shaping the employee experience for professionals worldwide. He created the Next Horizon Skills and Demand Driven Skilling products, which guided where the enterprise invested in future skills, and co-authored patents with MIT and the University of Chicago. At Samuh, he leads the technology and analytics behind the team assessments.\n\nMike has spent nearly two decades applying data science, AI and analytics to organizational transformation. His patented work changed how organizations recruit and how employees navigate career moves as roles shift. It has earned multiple Brandon Hall Group Human Capital Management Excellence Awards, including Gold for Future of Work, Excellence in Talent Management and Excellence in Technology. He has guest-lectured at Harvard and speaks at business intelligence and HR tech conferences.\n\nOutside his corporate work, Mike founded Koinonia Ventures, a micro-lending organization backing marginalized entrepreneurs in Egypt. He serves on the boards of The Littlest Lamb, an orphanage near Cairo that provides care and education for orphaned and at-risk children, and Lila, which exists to preserve, reimagine and celebrate the devotional arts. A sailor and craftsman, he built his own wooden boat from mahogany and red cedar, then invented Sona, an app that lets blind sailors race and navigate independently, and aspires to sail around the world.\n\nMike holds a BS in Electrical/Biomedical Engineering from Northeastern University and professional certifications in Strategic Workforce Planning and Design Thinking.",
          photo: "/team/mike-gabour.webp" },
        { name: "Jake DeBerry", role: "Lead, Enterprise Growth", bio: "CEB/Gartner, Deloitte, NeuroLeadership Institute.",
          // his own, the 17 September 2026 version, forwarded 6 Nov 2026, word for
          // word (Reference material, jake-bio.md). Harvard Business Review was
          // italic in his email; the page sets plain paragraphs
          about: "Jake has spent more than twenty years helping organizations turn research into results. At CEB, now Gartner, he opened markets across Asia and grew a business more than fivefold, for a time the company's fastest-growing. Later, at Mentora, his work contributed to a leadership framework featured on the cover of Harvard Business Review. At Samuh, he leads enterprise growth, building the operations, relationships and partnerships that put Samuh's approach into action.\n\nJake spent eight years at CEB in commercial, business leadership and executive advisory roles. He was the first member of its new team on the ground in Singapore, later moved to Hong Kong, helped Western multinationals adapt global strategies to regional realities, and launched new advisory programs. Between his two chapters at CEB, he served as a Peace Corps Business Development Volunteer in the Peruvian Andes, helping artisan associations grow and supporting community programs in business, health and education.\n\nHe went on to build the North American commercial function at the NeuroLeadership Institute, design and facilitate executive labs at Deloitte's Greenhouse, and build the go-to-market function at Mentora, bringing a leadership approach developed by a Columbia Business School professor into large organizations.\n\nJake holds a BA in Economics and Psychology from the University of Virginia, with further training in sales, management, organizational design, neuroscience, finance and facilitation, plus a stand-up comedy course at the Washington DC Improv. Married to a Peruvian, he returns to Peru regularly and invests in projects there. He aims to run a marathon and climb at least one mountain every year, and at home is usually at his son's soccer games or hosting friends and family.",
          photo: "/team/jake-deberry.webp" },
      ],
    },
  },

  // Methodology, /methodology (was Process, call of 6 Nov 2026). The key
  // stays "process" so saved content survives. docs/sprint-solutions.md.
  // The head is a draft for Calina, who owns this page's copy and was not
  // on the call: Jake's sentence of 29 Oct on what the approach draws on,
  // Theory U credited to Otto Scharmer, "systemic coaching" as he wrote it
  // until she says which term she wants
  process: {
    meta: {
      title: "The Science",
      description: "The science behind SAMUH, in partnership with Sapien Labs: TeamQ, built on the MHQ, and the research on team environment and human capacity.",
    },
    head: {
      kicker: "The Science",
      title: "The evidence guides where to focus. The team decides what to change.",
      lede: "Built on Sapien Labs’ research into human capacity. Samuh uses 90-day sprints to turn evidence into a better way of working. The approach mainly draws on Otto Scharmer’s Theory U, systemic coaching, and design thinking.",
    },
    // every figure is in the spec's claims table: the three-pager, page 1,
    // and Jake's email of 29 Oct
    science: {
      kicker: "In partnership with Sapien Labs",
      title: "The science",
      p1: "TeamQ was developed with Sapien Labs and builds on their MHQ, a scientifically validated measure of human capacity. It takes about five minutes and covers 13 team environment factors and 13 team practices. A team’s results are placed within Sapien Labs’ data on tens of thousands of employees, which estimates the team’s collective capacity as productive days gained or lost each month.",
      // the client's words, notes of 3 Dec 2026
      p2: "Even leadership teams in successful companies lose up to 20% each month.",
      stats: [
        { n: "3 million+", label: "people in the Global Mind Project, in 130+ countries, about 2,000 more every day" },
        { n: "55,000", label: "employed people in 64 countries, in the work culture research" },
        { n: "About 9.5", label: "recoverable performance days a month in a Toxic team, compared to a fully Thriving team" },
      ],
      ctaPrimary: "Get started",
      ctaSecondary: "Ways to engage",
    },
    // the six dimensions of the MHQ and the two graphs: Jake's email of
    // 16 Nov 2026 ("Graphs / Report - Workplace Culture"), his words. The
    // graphs' bars are in src/components/science/BarChart.tsx. The copy is
    // his placeholder until Calina signs the page off
    mhq: {
      kicker: "The MHQ",
      title: "What shapes our capacity to perform",
      // the client's words, notes of 4 Dec 2026
      lede: "Performance is not just about skill. It depends on the capacity people can bring to the work. Sapien Labs’ Mind Health Quotient (MHQ) measures human capacity to perform across six dimensions.",
      items: [
        { name: "Mood & Outlook", line: "Managing emotions and maintaining a constructive view of what lies ahead." },
        { name: "Social Self", line: "How we relate to others and see ourselves among them." },
        { name: "Drive & Motivation", line: "Starting, persisting and finishing what matters." },
        { name: "Cognition", line: "Focus, memory, decision-making and seeing the longer view." },
        { name: "Adaptability & Resilience", line: "Adjusting to change and recovering from setbacks." },
        { name: "Mind-Body Connection", line: "Sleep, energy and the connection between physical and mental functioning." },
      ],
    },
    env: {
      kicker: "The research",
      title: "The environment around a team matters.",
      // the client's words, notes of 4 Dec 2026
      p1: "Sapien Labs’ workplace research shows that how people experience work is strongly associated with their capacity to perform.",
      p2: "That is where Samuh begins.",
      chart1Title: "Relationships and purpose matter most",
      // team size, type of job and remote working came off the chart, and Figure
      // 2 with them, until the client sends its replacements (notes of 4 Dec 2026)
      chart1Note: "The difference in MHQ score between people who rated each aspect of their work culture best and those who rated it worst.",
      chart2Title: "Good relationships outweigh workload",
      chart2Note: "MHQ score for combinations of colleague relationships with workload and with flexibility over time.",
      source: "Source: Sapien Labs, Work Culture and Mental Wellbeing, October 2024",
    },
    // the sprint's four stages, as on Solutions, with the client's line over
    // them (notes of 4 Dec 2026)
    sprint: {
      kicker: "90-day team sprints",
      title: "From insight to sustained performance.",
      lede: "Built on systemic change principles, Samuh’s 90-day team sprints help teams discover where they stand, align on what matters, and co-create practices they ritualize together.",
    },
    // the science questions (16 Nov 2026). Every figure is already on this
    // page or in the FAQ SAMUH supplied
    // the fifth answer is Wilfred's, 16 Nov 2026; its second sentence is
    // the note under the assessments on Solutions
    faq: {
      kicker: "FAQ",
      title: "Questions about the science",
      items: [
        { q: "Is TeamQ scientifically validated?", a: "TeamQ was developed with Sapien Labs and is built on the Mind Health Quotient (MHQ), the only scientifically validated measure of human capacity." },
        { q: "What is the MHQ?", a: "MHQ is the Mind Health Quotient which measures the emotional, social, cognitive and physical capacities and challenges that together constitute our capacity to perform." },
        { q: "What does TeamQ measure?", a: "TeamQ looks at one intact team: the environment it works in and the practices it uses. It measures 13 team environment factors to infer the team’s capacity to perform, and 13 team practices which shape the environment. It takes about five minutes to complete." },
        { q: "What is our team compared with?", a: "Sapien Labs benchmarks. A team’s TeamQ results are placed within Sapien Labs’ data on tens of thousands of employees, which is how TeamQ estimates recoverable performance days each month." },
        { q: "How are recoverable performance days calculated?", a: "Recoverable performance days are inferred using the TeamQ and OrgQ assessments. They have been built in partnership with Sapien Labs and based on the MHQ, their validated measure of human capacity." },
      ],
    },
  },

  // Prices are the whiteboard figures from Mike and Jake's session, photographed
  // 2 November 2026, on Wilfred's call. Swap them the moment a figure is
  // confirmed in writing. docs/decisions.md, 2 Nov 2026
  solutions: {
    meta: {
      title: "Solutions: assessments, sprints and workshops",
      description: "Who SAMUH works with, and how: LeadQ, TeamQ and OrgQ for a leader, a team and an organization, 90 Day Team Sprints, Guided, Supported or Self-guided, keynotes and workshops.",
    },
    head: {
      kicker: "Start by measuring",
      title: "Assess yourself, your team, or your organization.",
      lede: "Measurement first, then the practices the team owns. Three measures built with Sapien Labs, and the ways to act on what they show.",
      // the LeadQ ask under the head (notes of 4 Dec 2026). Every ask lands on
      // Let's talk for now
      ctaLine: "Want to learn more about your team and how we can help?",
      cta: "Start with the 5 minute, free LeadQ",
    },
    assess: {
      kicker: "Assessments",
      title: "One for each: you, your team, your organization.",
      lede: "",
      rowWho: "Who it is for",
      rowGet: "What you get",
      items: [
        { tag: "You", name: "LeadQ", price: "Free", what: "A first read on your team’s environment, from your own answers. About five minutes.", who: "A leader who wants to see the shape of the problem before involving the team.", get: "A high-level view of where your team environment helps or hinders performance, and what TeamQ would add.", button: "Take LeadQ", door: "leadq", more: "" /* TODO(content): what LeadQ covers and how many questions, once Jake confirms it in writing */ },
        { tag: "Your team", name: "TeamQ", price: "$99 per team", what: "Every team member answers, about five minutes each. Thirteen team environment factors and thirteen team practices.", who: "Any team that wants to make performance gains in a science-based, measurable way.", get: "Your team placed within Sapien Labs’ benchmark, recoverable performance days each month, and the levers ranked by expected gain. Baseline TeamQ and re-measure on day 90 to see what moved.", button: "Get TeamQ", door: "teamq", more: "" },
        { tag: "Your organization", name: "OrgQ", price: "Packages from $10 per employee", what: "Every team in scope, one capacity map.", who: "CHROs, Chief Talent Officers, and transformation leaders seeking to enhance performance across the organization.", get: "Specific hotspots in the organization to focus efforts and ranked levers for performance gains. Thoughtfully scoped with us.", button: "Talk to us", door: "orgq", more: "" },
      ],
      note: "All three are built on the same technology, developed with Sapien Labs on their MHQ, a validated measure of human capacity drawn from more than 3 million people in 130+ countries.",
    },
    // the sprints (call of 6 Nov 2026): on the platform, two tiers, then
    // Executive Team Sprints, which was Guided and is the main offering.
    // No price on the tiers (Wilfred, 16 Nov 2026): the two are tabs, the
    // same rows under each. Supported is the first tab (Rahul, 20 Nov 2026)
    tiers: {
      // Delivery Options since the notes of 4 Dec 2026: three ways to run a
      // 90 Day Team Sprint, the client's words. The old two-tier table went
      kicker: "Delivery Options",
      title: "",
      platform: "",
      // under each option, to /contact with that option picked (17 Nov 2026)
      button: "Talk to us about this option",
      items: [
        { tag: "Samuh in the room.", name: "Guided", what: "", who: "Leadership and mission critical teams", get: "Samuh master facilitators lead every step. They hold confidential one-to-ones with each leader, then run an opening workshop where the team reads its TeamQ results and co-creates its new practice. Over the next 90 days they coach the ritual keepers to ritualize the practice, hold a midpoint check-in, and close with a workshop at day 90." },
        { tag: "The platform, with a Samuh coach alongside.", name: "Supported", what: "", who: "Teams that want to raise their collective performance and impact.", get: "The platform walks your team through each step at your own pace. At key checkpoints, Samuh coaches the team leaders so they can take each step to their team." },
        { tag: "Our method, in your hands.", name: "Self-guided", what: "", who: "Teams that are ready to work at their own pace and organisations rolling the sprint out across many teams.", get: "The platform walks your team through each step at your own pace. The team reads its TeamQ results to understand its environment, then co-creates a new practice and makes it a ritual, led by your own ritual keepers. Optional: On-demand coaching with Samuh, at extra cost." },
      ],
      rowWhat: "",
      // the option's line, moved from over its tab into the panel (Wilfred, 9 Dec 2026)
      rowHow: "How we'll work with you",
      rowWho: "Recommended for",
      rowGet: "How we deliver it",
      rows: [] as { label: string; a: string; b: string }[],
      note: "",
    },
    // no price and no length for the pre-work on the page: both are spoken
    // only (docs/sprint-solutions.md)
    exec: {
      tag: "The main offering",
      // the eyebrow once the stages come up beside the figure (Wilfred, 16 Nov 2026)
      processTag: "Our process",
      // 90 Day Team Sprints since the notes of 4 Dec 2026 (was Executive Team Sprints)
      name: "90 Day Team Sprints",
      // to /contact, the form opening on the sprints (17 Nov 2026)
      button: "Book a Team Sprint",
      what: "Pre-work, then ninety days with two ritual keepers from the team, coached by Samuh.",
      // the client's words, 3 Dec 2026
      // the client's words, notes of 4 Dec 2026: who, what you get, what it includes
      who: "Teams seeking to increase their collective performance and impact. Delivery and pricing options to fit your needs.",
      get: "The first sprint improves team practices, the second improves the team environment, and the third extends the impact to the teams led by the leaders.",
      includesLabel: "What it includes",
      includes: "Confidential interviews, two in-person workshops, coaching for two team ritual keepers, and strategic advisory support to key leaders.",
    },
    // how a sprint runs, under the tiers (sitemap of 11 Nov 2026; it was
    // Methodology's section 02)
    // the three-pager of Oct 2026, page 2, in its words
    // 16 Nov 2026: the words are from Jake's Executive Team Sprints page,
    // each stage with its line over the verb. The length of the pre-work
    // stays off the page
    stages: {
      items: [
        { verb: "Discover", when: "Pre-work", body: "A confidential 45-minute conversation with each leader on the team, and TeamQ, run inside an existing team meeting." },
        { verb: "Align", when: "Day 1: opening workshop", body: "A full day together. The team sees its TeamQ and interview results, chooses the one practice with the greatest upside, selects two ritual keepers, and starts creating it." },
        { verb: "Co-create", when: "Weeks 2 to 12", body: "The team runs the practice in its regular meetings and adjusts it as it learns. Samuh coaches the ritual keepers every two weeks, with a check-in at the midpoint." },
        { verb: "Ritualize", when: "Day 90: closing workshop", body: "The team retakes TeamQ, sees what improved and where the next gains are, and can choose its next practice to co-create and ritualize." },
      ],
      keepers: "Samuh coaches two ritual keepers from the team so the practice keeps running after the sprint.",
    },
    // the three-pager of Oct 2026, page 3, word for word. Behind SHOW_CASES
    // in site.ts, off until Rahul clears them
    cases: {
      title: "Different teams. Different challenges. Measurable improvement.",
      lede: "Three teams. Three starting points. Each targeted one lever and measured what else moved.",
      items: [
        { who: "Fortune 10 healthcare leadership team", span: "one 90-day sprint", n1: "+39%", l1: "on feedback, the chosen practice", n2: "12 of 13", l2: "team practices improved", quote: "“You gave us something that has lasted well beyond the time we spent together.”", by: "Business Unit President" },
        { who: "Fortune 500 technology leadership team", span: "one 90-day sprint", n1: "+30%", l1: "on the practices the team chose", n2: "13 of 13", l2: "team practices improved", quote: "“The impact you and the team have made … has been remarkable … the results are clearly beginning to show.”", by: "President, Consulting & Engineering" },
        { who: "Global professional services firm", span: "6-month engagement", n1: "+1.1 (up 23%)", l1: "days gained per month across the firm", n2: "", l2: "Managing to Succeeding", quote: "The Learning Gym: a weekly rhythm the team owns, kept by a ritual keeper Samuh coached, where feedback and growth conversations happen inside live client work.", by: "The practice the team built after headcount doubled in a year" },
      ],
    },
    // Jake's Keynotes and Workshops page (16 Nov 2026). No price line: the
    // button is the way in
    workshops: {
      kicker: "In person or virtual",
      title: "Keynotes and Workshops",
      lead: "Insights on high-performing teams, grounded in Sapien Labs research.",
      body: "A keynote brings the research to a large audience: what shapes a team’s capacity to perform, and what it costs when the environment works against people. A workshop puts it to work: leaders and managers learn practical tools and design a practice for their own team. Either is a good way to experience the Samuh method before committing to a sprint.",
      formats: [
        { name: "Keynote", line: "60 to 90 minutes, for offsites, summits and all-hands meetings." },
        { name: "Virtual workshop", line: "90 minutes, for a leadership team or a group of managers." },
        { name: "In-person workshop", line: "A full day, for a leadership team that wants to go deeper." },
      ],
      button: "Discuss your event",
    },
    // the FAQ SAMUH supplied, 16 Nov 2026, in its words, with Self-guided
    // and Supported where it said Team Performance Platform (Wilfred, the
    // same day), so the names match the tiers above
    faq: {
      kicker: "FAQ",
      title: "Questions about working with Samuh",
      items: [
        { q: "How is TeamQ different from an engagement survey?", a: "Engagement surveys report how employees feel, and their likelihood to stay or leave. TeamQ looks at each intact team: it’s current environment and the practices that shape it. It compares the team with Sapien Labs benchmarks, estimates recoverable performance days each month, and ranks the change levers by expected gain." },
        { q: "How much of our time does it take?", a: "TeamQ takes about five minutes per person. In a Self-guided or Supported sprint, a team spends about 5 to 6 hours together, spread over three to four months. A Guided Team Sprint adds a 45-minute conversation with each leader, a full-day opening workshop and a closing workshop. In both, the practice itself runs inside meetings you already hold." },
        { q: "What is a ritual keeper?", a: "A ritual keeper is a team member who volunteers to iterate and embed the practice chosen by the team to enhance performance. We recommend two ritual keepers in each team, so the practice can stick long after Samuh steps back." },
        { q: "What happens when people join or leave the team?", a: "Most teams experience changes during this work, often within the first 90 days. In a Guided Team Sprint, each new member gets a one-on-one call with Samuh to get up to speed. Samuh intentionally uses these moments to infuse practices that set up new joiners for success, while honoring the contributions of those that leave the team." },
        { q: "What if nothing moves at day 90?", a: "If nothing moves by day 90, you’ll see it in the TeamQ re-measure, and so will Samuh. The closing workshop explores why: whether the practice was the right one and if it held, and what the data suggests for the team. Regardless, the team gains valuable insights to improve its performance going forward." },
        { q: "What if some of our leaders are 'not ready'?", a: "This is not unusual, especially with newly promoted managers. The work is designed to sit with the team rather than with one person: the team chooses the practice, two ritual keepers run it, and TeamQ gives everyone the same picture. If you’re unsure a manager is ready to lead this independently, choose a Guided or Supported Team Sprint." },
      ],
    },
  },

  // /start, the fork behind every Get started button. {door} in the form's
  // words becomes the door's name
  // the email box (Wilfred, 3 Nov 2026): on the home under the tool, on
  // /contact, and under the Solutions cards. The address, a magic link,
  // the platform. {email} in the thank-you becomes the address given
  start: {
    form: {
      label: "Work email",
      placeholder: "you@company.com",
      button: "Begin Free Assessment",
      thanksTitle: "Check your inbox.",
      thanksText: "Your link to LeadQ is on its way to {email}. One click signs you in.",
      talk: "Prefer to talk first?",
      talkLink: "Let’s talk",
    },
  },

  // /contact (Wilfred, 5 Nov 2026): the form, then the free assessment CTA.
  // The two lists are from Mike's Persona Journey sheet (Reference material),
  // its Persona and Needs columns; Vendor added by Wilfred, 6 Nov 2026,
  // Consultant after the call of the same day.
  // 6 Nov 2026: the form is two sentences in the display type, "I'm a [who]
  // and [what]. My email is [ ], and phone is [ ]." then the message box
  // and the button, the whole thing inside one screen
  contact: {
    meta: {
      title: "Let’s talk",
      description: "Take the free LeadQ assessment, or book a time with Jake at SAMUH. Or reach us directly by email or phone.",
    },
    head: {
      kicker: "Let’s talk",
      // TODO(content): Wilfred's stand-in, 11 Nov 2026. The client's words to come
      title: "Start a conversation",
    },
    form: {
      // 17 Nov 2026 (Wilfred): the intake is two sentences. "My name is [ ]
      // and I'm interested in [what]. You can reach me at [email], or call
      // me at [phone]." The dropdown opens on what the reader clicked from:
      // a button on Solutions links to /contact?interest=<key>. The keys are
      // what those links name, so they stay as they are; the labels are free
      // TODO(content): the labels and the consent line are Wilfred's
      // stand-ins, for SAMUH's sign-off (the consent line wants a legal read)
      myName: "My name is",
      name: "Name",
      nameHint: "your name",
      interestedIn: "and I’m interested in",
      interests: [
        { key: "executive-sprints", label: "a Guided sprint" },
        { key: "supported", label: "a Supported sprint" },
        { key: "self-guided", label: "a Self-guided sprint" },
        { key: "leadq", label: "LeadQ" },
        { key: "teamq", label: "TeamQ" },
        { key: "orgq", label: "OrgQ" },
        { key: "workshops", label: "a keynote or workshop" },
        { key: "other", label: "something else" },
      ],
      choose: "Select one",
      myEmail: "You can reach me at",
      myPhone: "or call me at",
      email: "Email",
      emailHint: "you@company.com",
      phone: "Phone",
      phoneHint: "+1 555 000 0000",
      message: "Message",
      consent: "I agree that SAMUH may contact me by email, and by phone if I have given a number, about this enquiry.",
      button: "Request Call Back",
      sending: "Sending",
      doneTitle: "Thank you.",
      doneText: "A person at SAMUH will call you back.",
    },
    assess: {
      kicker: "Or start on your own",
      title: "Take your free assessment",
      line: "LeadQ, about five minutes, for you alone. Enter your work email and we send the link.",
    },
  },

  teamq: {
    meta: {
      title: "Explore TeamQ",
      description: "Optimize your team, with science. Change what work is like for a demonstration team and watch their productive days move.",
    },
    head: {
      eyebrow: "Explore TeamQ",
      title: "Optimize your team, with science",
      ctaPrimary: "Assess your team",
      ctaSecondary: "Skip to the tool",
    },
    what: {
      kicker: "What is TeamQ",
      title: "A read on how a team works, and how its people live.",
      p1: "TeamQ is how SAMUH reads a team: what the work is like for the people doing it, and what that does to their capacity to perform. It looks at the work environment, and at how people live outside it.",
      p2: "With a real team, this is where the work starts. The team answers for itself, we read the result together, and the team chooses what to work on. Then we measure again. Capacity to perform is measured with the Mind Health Quotient (MHQ), from our partner Sapien Labs.",
      p3: "Below, you can see how different factors could positively or negatively affect a team, using example test case data: a demonstration team of {teamSize}, and eleven factors, nine in the work environment and two in how people live. First, what you are looking at.",
    },
    tour: {
      items: [
        { kicker: "Productive days per month", title: "The headline number.", text: "Of 22 working days in a month, how many this team gets full value from, as the team reported it. It is the number a leader feels first, so it is the one in colour, and it moves as the factors change." },
        { kicker: "Capacity to perform", title: "How far the team is from Thriving.", text: "The team’s average Mind Health Quotient, the measure from our partner Sapien Labs that TeamQ is built on, read on its scale from Distressed to Thriving. The meter runs from -100 to 200 and the needle moves as the factors change. The number says how many points separate this team from Thriving." },
        { kicker: "Work environment", title: "Nine factors, rated 1 to 9.", text: "What the work is like for the people doing it: flexibility, workload, purpose, learning, colleagues, manager, information and recognition. Each slider starts where this team’s average sits today. Drag it to see what happens when the whole team’s experience of that factor improves, or slips." },
        { kicker: "Lifestyle factors", title: "Beyond the team, to the individual.", text: "Two factors from outside work, on the same 1 to 9 scale: exercise, and healthy diet, which is how rarely people eat ultra-processed food. This is what sets SAMUH apart. We do not stop at the team inside the organization. We go to individual habits and rituals, because a team performs with the whole person." },
      ],
    },
    tool: {
      title: "Try it out.",
    },
    ask: {
      title: "Start here to get your team’s TeamQ assessment.",
      thanksTitle: "Thank you.",
      thanksText: "A person at SAMUH will be in touch about your team.",
    },
  },

  insights: {
    head: {
      kicker: "Insights",
      title: "Research, case studies, articles and videos",
      lede: "Perspectives guided by timeless wisdom, rooted in cutting-edge research, applied in organizations with measurable outcomes.",
    },
    research: {
      eyebrow: "Research",
      title: "The research we build on.",
    },
    // the case studies, each a PDF counted on download (the client, 7 Dec
    // 2026: Insights gets a Case Studies list; Jake sent the second)
    cases: {
      eyebrow: "Case Studies",
      title: "The work, measured.",
      cta: "Download the case study",
      items: [
        { slug: "case-study", tag: "Fortune 10 healthcare company", title: "1 high-performance practice. 90 days. Measurable change.", line: "How the leadership team within a Fortune 10 healthcare company strengthened its ability to navigate a challenging business environment by ritualizing a new team practice.", cover: "/case-study.png", url: "/samuh-leadership-team-performance-case-study.pdf" },
        { slug: "professional-services-case-study", tag: "Professional services firm", title: "The firm was growing faster than it could transfer expertise.", line: "Samuh helped embed learning into the flow of work: +23% capacity to perform at eight months, measured by TeamQ.", cover: "/case-study-professional-services.webp", url: "/samuh-professional-services-case-study.pdf" },
      ],
    },
    feed: {
      eyebrow: "The feed",
      title: "Video and articles.",
      all: "Everything",
      video: "Video",
      articles: "Articles",
      topic: "Topic",
      empty: "Nothing here yet for that mix. Try another topic.",
    },
    post: {
      video: "Video",
      article: "Article",
      research: "Research",
      episode: "Episode",
      // after a post's length: "3 min read", "3:15 watch"
      read: "read",
      watch: "watch",
      by: "By",
      date: "Date",
      time: "Time",
      topics: "Topics",
      transcript: "Transcript",
      transcriptNote: "As spoken, lightly cleaned for filler words. Meaning unchanged.",
      youtube: "Watch on YouTube",
      previous: "Previous",
      next: "Next",
      relatedKicker: "Related",
      relatedTitle: "Keep going.",
      all: "All insights",
    },
    meta: {
      title: "Insights",
      description: "Perspectives based on cutting-edge research, and guided by timeless wisdom. Video, articles and research from SAMUH, in partnership with Sapien Labs.",
    },
  },

  careers: {
    meta: {
      title: "Careers",
      description: "Open roles at SAMUH, and how to get in touch if you would like to work with us.",
    },
    head: {
      kicker: "Careers",
      title: "Work with Samuh.",
      ledeOpen: "The roles open now.",
      ledeNone: "There are no open roles right now.",
    },
    roles: {
      kicker: "Open roles",
      one: "One role",
      many: "{n} roles",
      remote: "Remote",
      posted: "Posted",
    },
    note: {
      kicker: "Collaborate",
      title: "Write to us",
      text: "If you would like to collaborate with Samuh, send a note. A person reads it.",
      nameLabel: "Your name",
      emailLabel: "Your email",
      messageLabel: "A few lines on how you would like to work with us",
      button: "Send the note",
      thanks: "Thank you. Your note is with the team.",
    },
    job: {
      where: "Where",
      type: "Type",
      posted: "Posted",
      closes: "Closes",
      tbd: "To be agreed",
      howToApply: "How to apply",
      writeTo: "Write to",
      apply: "Apply for this role",
      all: "All open roles",
    },
  },
  legal: {
    privacy: {
      title: "Privacy policy",
      updated: "3 December 2026",
      description: "How SAMUH collects, uses and protects personal information on samuh.org, and the rights you have over it.",
      body: "## Who we are\n\nSAMUH is an organizational and high-performance consulting firm. This policy explains what personal information we collect through samuh.org, why, and what you can ask us to do with it. If you have a question about it, write to " + EMAIL + ".\n\n## What we collect\n\n**What you give us.** When you fill in a form on this site, we receive what you type: your name, email address, phone number, company, role, team size and any message. Which of these we ask for depends on the form. If you use the TeamQ demonstration and then ask for an assessment, we also receive the slider settings you chose.\n\n**How you found us.** If you arrived through a link with campaign tags (for example from an email or an ad), we keep those tags with your enquiry so we know which campaigns work. They are held in your browser for that visit only.\n\n**How the site is used.** With your consent, Google Analytics measures how visitors find and use the site, and the Meta Pixel measures how our ads on Facebook and Instagram perform. Vercel Web Analytics counts page views without cookies and without identifying you. See our Cookie policy for the detail.\n\n**Anonymous notes.** If you share a line beside one of our metaphor cards, we keep the card, your words and the time. Nothing else is attached to it, and we cannot tell who wrote it.\n\nWe do not ask for sensitive information, and we ask that you do not send it.\n\n## Why we use it\n\n- To answer your enquiry, arrange a call, or send you the assessment you asked for\n- To keep a record of our conversations with prospective and current clients\n- To understand which pages and campaigns are useful, and improve them\n- To keep the site secure and free of spam\n\nOur legal bases are your consent (for analytics and marketing cookies), the steps you ask us to take before working together, and our legitimate interest in running and improving our business.\n\n## Who we share it with\n\nWe do not sell your personal information. We share it only with the services that run the site and our business on our behalf:\n\n- **Clarify**, our customer relationship management system, which holds enquiries\n- **Resend**, which delivers the emails the site sends\n- **Vercel**, which hosts the site\n- **Upstash**, which stores the site's content and the anonymous card notes\n- **Google** (Analytics) and **Meta** (the Pixel), only if you accept those cookies\n- **Cloudflare** (Turnstile), which checks that a form is sent by a person and not a bot\n\nSome of these services are based in the United States or process data there. Where the law requires it, we rely on the safeguards those providers offer for international transfers.\n\nIf you start an assessment, your email address is passed to the SAMUH assessment platform so it can send you your link.\n\nWe may also share information where the law requires it, or to protect our rights.\n\n## How long we keep it\n\nWe keep enquiries for as long as we are in conversation with you and for a reasonable period afterwards, so we have a record of what was discussed. You can ask us to delete your information at any time.\n\n## Your rights\n\nDepending on where you live, you may have the right to:\n\n- Ask for a copy of the information we hold about you\n- Ask us to correct it or delete it\n- Object to, or ask us to restrict, how we use it\n- Withdraw your consent, including for cookies, at any time\n- Complain to your data protection authority\n\nTo use any of these rights, email " + EMAIL + ". We will answer within one month. To change your cookie choices, use Cookies in the site footer.\n\n## Children\n\nThis site is meant for professionals and is not directed at children under 16. We do not knowingly collect information from them.\n\n## Changes\n\nIf we change this policy, we will update it here and change the date at the top.",
    },
    terms: {
      title: "Terms of use",
      updated: "3 December 2026",
      description: "The terms for using samuh.org.",
      body: "## About these terms\n\nThese terms apply to your use of samuh.org. By using the site you agree to them. If you do not agree, please do not use the site. Work we do with clients is covered by a separate agreement, not by these terms.\n\n## Using the site\n\nYou may use the site to learn about SAMUH and to get in touch with us. Please do not:\n\n- Use the site in a way that breaks the law or harms anyone\n- Try to get into parts of the site, or systems behind it, that are not meant for you\n- Send spam, malicious code, or automated requests through our forms\n- Copy the site's content for commercial use without our permission\n\n## The TeamQ demonstration\n\nThe TeamQ tool on this site is a demonstration of how TeamQ thinks, using a sample team. It is not an assessment of your team, and its results are not a diagnosis or professional advice.\n\n## Our content\n\nThe words, illustrations, videos, logo and design on this site belong to SAMUH or to the people who licensed them to us, including our research partner Sapien Labs. You may share links to our pages and quote short passages with credit. Anything more needs our written permission.\n\n## Information, not advice\n\nThe content on this site, including articles, videos and research summaries, is general information. It is not professional advice for your situation. Before acting on it, talk to us or to another qualified adviser.\n\n## Links to other sites\n\nWe link to sites we do not control, such as Sapien Labs, YouTube and LinkedIn. We are not responsible for their content or how they handle your information.\n\n## Availability\n\nWe work to keep the site running and accurate, but we do not promise that it will always be available, free of errors, or up to date.\n\n## Liability\n\nThe site is provided as it is. To the extent the law allows, SAMUH is not liable for any loss that comes from using the site or relying on its content. Nothing in these terms limits liability that cannot be limited by law.\n\n## Your information\n\nHow we handle personal information is described in our Privacy policy and Cookie policy.\n\n## Changes\n\nWe may update these terms. The date at the top shows when they last changed. Using the site after a change means you accept the new terms.\n\n## Contact\n\nQuestions about these terms: " + EMAIL + ".",
    },
    cookies: {
      title: "Cookie policy",
      updated: "3 December 2026",
      description: "The cookies samuh.org uses, why, and how to change your choice.",
      body: "## What cookies are\n\nCookies are small files a website saves in your browser. Similar tools, such as your browser's local storage, work the same way. This policy explains which ones samuh.org uses and how you control them.\n\n## Your choice\n\nNothing that tracks you is set until you say yes. When you first visit, you can accept, decline, or choose by category. You can change or withdraw your choice at any time with the button below or under Cookies in the site footer. When you withdraw, the cookies are deleted. We ask again after twelve months.\n\n## What we use\n\n**Necessary (always on)**\n\n- **samuh-consent** (local storage): remembers your cookie choice, on your own browser. It holds no information about you, and nothing is sent to us.\n- **Campaign tags** (session storage): if you arrived through a tagged link, keeps the tags for this visit so an enquiry you send records where you came from. Cleared when you close the tab.\n- **Cloudflare Turnstile**: checks that forms are sent by people and not bots.\n\n**Analytics (only with your consent)**\n\n- **Google Analytics** (_ga, _ga_*): how visitors find and use the site, such as pages viewed and time on site. Kept for up to two years. Google's own policy explains how it handles this information.\n\n**Marketing (only with your consent)**\n\n- **Meta Pixel** (_fbp, _fbc): how our ads on Facebook and Instagram perform, and whether someone who saw an ad later visited the site. Kept for up to 90 days. Meta's own policy explains how it handles this information.\n\n## What we do not use cookies for\n\n**Vercel Web Analytics** counts page views without cookies and without identifying you, so it is not part of the choice above.\n\n**Videos** on this site load from YouTube's privacy-enhanced service only when you press play. Once a video plays, YouTube may set its own cookies, under Google's policy.\n\n## Browser settings\n\nYou can also block or delete cookies in your browser's settings. If you block necessary storage, the site will ask for your choice on every visit.\n\n## Questions\n\nWrite to " + EMAIL + ". More about how we handle personal information is in our Privacy policy.",
      settings: "Change cookie settings",
    },
    labels: {
      kicker: "Legal",
      updated: "Last updated",
    },
  },
};

export type SiteContent = typeof DEFAULTS;
export type PageKey = keyof SiteContent;
export type GlobalContent = SiteContent["global"];
export type HomeContent = SiteContent["home"];
export type AboutContent = SiteContent["about"];
export type ProcessContent = SiteContent["process"];
export type SolutionsContent = SiteContent["solutions"];
export type StartContent = SiteContent["start"];
export type ContactContent = SiteContent["contact"];
export type TeamQContent = SiteContent["teamq"];
export type InsightsContent = SiteContent["insights"];
export type CareersContent = SiteContent["careers"];
export type LegalContent = SiteContent["legal"];
