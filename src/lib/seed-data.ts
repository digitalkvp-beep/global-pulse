import type {
  Article,
  Author,
  AutomationSettings,
  FeedSource,
} from "@/types/news";

const now = new Date();
const hoursAgo = (h: number) =>
  new Date(now.getTime() - h * 60 * 60 * 1000).toISOString();
const hoursFromNow = (h: number) =>
  new Date(now.getTime() + h * 60 * 60 * 1000).toISOString();

export const SEED_AUTHORS: Author[] = [
  {
    id: "author-elena-vance",
    slug: "elena-vance",
    name: "Elena Vance",
    role: "Chief Diplomatic & Policy Correspondent (Politics & World)",
    bio: "Elena Vance has covered international trade, G20 summits, and regulatory policy from Geneva, Brussels, and Washington for over 14 years.",
    expertise: ["International Policy", "Trade Agreements", "Geopolitics"],
    avatarUrl: "/images/hero-summit.jpg",
    email: "elena.vance@globalpulsedaily.co.in",
    twitterHandle: "@elenavance_gp",
    linkedinUrl: "https://www.linkedin.com",
    credentials: "M.Sc. International Relations, LSE; Former Reuters Policy Bureau",
  },
  {
    id: "author-arjun-mehta",
    slug: "arjun-mehta",
    name: "Arjun Mehta",
    role: "South Asia & Global Affairs Correspondent (Politics & World)",
    bio: "Arjun Mehta reports on legislative affairs, parliamentary diplomacy, and regional security across New Delhi, Singapore, and London.",
    expertise: ["Parliamentary Policy", "Foreign Affairs", "Public Governance"],
    avatarUrl: "/images/hero-summit.jpg",
    email: "arjun.mehta@globalpulsedaily.co.in",
    twitterHandle: "@arjunmehta_gp",
    linkedinUrl: "https://www.linkedin.com",
    credentials: "M.A. Political Science, JNU; 10 years in Parliamentary Reporting",
  },
  {
    id: "author-marcus-chen",
    slug: "marcus-chen",
    name: "Marcus Chen",
    role: "Senior Technology & AI Editor (Tech)",
    bio: "Marcus Chen reports on semiconductor manufacturing, frontier artificial intelligence, and global data governance across Taipei, Tokyo, and San Francisco.",
    expertise: ["Semiconductors", "Artificial Intelligence", "Cloud Infrastructure"],
    avatarUrl: "/images/tech-chips.jpg",
    email: "marcus.chen@globalpulsedaily.co.in",
    twitterHandle: "@marcuschen_tech",
    linkedinUrl: "https://www.linkedin.com",
    credentials: "B.S. Electrical Engineering, UC Berkeley; 11 years in Tech Journalism",
  },
  {
    id: "author-ananya-rao",
    slug: "ananya-rao",
    name: "Ananya Rao",
    role: "Consumer Tech & Cybersecurity Reporter (Tech)",
    bio: "Ananya Rao covers consumer hardware, mobile platforms, enterprise security advisories, and digital privacy regulation.",
    expertise: ["Mobile Platforms", "Cybersecurity", "Consumer Hardware"],
    avatarUrl: "/images/tech-chips.jpg",
    email: "ananya.rao@globalpulsedaily.co.in",
    twitterHandle: "@ananyarao_tech",
    linkedinUrl: "https://www.linkedin.com",
    credentials: "B.Tech Computer Science; Former Security & Platforms Desk Reporter",
  },
  {
    id: "author-priya-nair",
    slug: "priya-nair",
    name: "Priya Nair",
    role: "Global Markets & Macroeconomics Lead (Business)",
    bio: "Priya Nair tracks central bank policy, sovereign bond markets, and cross-border capital flows for institutional and everyday readers.",
    expertise: ["Central Banks", "Global Equities", "Energy Markets"],
    avatarUrl: "/images/markets-finance.jpg",
    email: "priya.nair@globalpulsedaily.co.in",
    twitterHandle: "@priyanair_econ",
    linkedinUrl: "https://www.linkedin.com",
    credentials: "CFA Charterholder; M.A. Economics, University of Chicago",
  },
  {
    id: "author-vikram-kulkarni",
    slug: "vikram-kulkarni",
    name: "Vikram Kulkarni",
    role: "Startups, Venture & Corporate Strategy Reporter (Business)",
    bio: "Vikram Kulkarni covers corporate earnings, M&A activity, fintech regulation, and venture capital trends across emerging and global markets.",
    expertise: ["Corporate Earnings", "Fintech", "Venture Capital"],
    avatarUrl: "/images/markets-finance.jpg",
    email: "vikram.kulkarni@globalpulsedaily.co.in",
    twitterHandle: "@vikramk_biz",
    linkedinUrl: "https://www.linkedin.com",
    credentials: "MBA Finance, IIM Ahmedabad; 9 years in Business Journalism",
  },
  {
    id: "author-david-okafor",
    slug: "david-okafor",
    name: "David Okafor",
    role: "International Football & Athletics Editor (Sports)",
    bio: "David Okafor covers global football competitions, officiating technology, and track-and-field championships worldwide.",
    expertise: ["Global Football", "Sports Tech", "Athletics"],
    avatarUrl: "/images/hero-summit.jpg",
    email: "david.okafor@globalpulsedaily.co.in",
    twitterHandle: "@davidokafor_gp",
    linkedinUrl: "https://www.linkedin.com",
    credentials: "B.A. Journalism, Columbia University; Investigative Sports Fellow",
  },
  {
    id: "author-rohan-verma",
    slug: "rohan-verma",
    name: "Rohan Verma",
    role: "Cricket, Motorsport & Olympic Sports Correspondent (Sports)",
    bio: "Rohan Verma delivers match analysis, tournament dispatches, and player-fitness reporting across international cricket and Olympic sports.",
    expertise: ["International Cricket", "Motorsport", "Olympic Sports"],
    avatarUrl: "/images/hero-summit.jpg",
    email: "rohan.verma@globalpulsedaily.co.in",
    twitterHandle: "@rohanverma_sports",
    linkedinUrl: "https://www.linkedin.com",
    credentials: "Postgraduate Diploma in Sports Journalism; 8 years on the Sports Beat",
  },
  {
    id: "author-meera-subramanian",
    slug: "meera-subramanian",
    name: "Dr. Meera Subramanian",
    role: "Science, Space & Public Health Correspondent (Science)",
    bio: "Dr. Meera Subramanian translates peer-reviewed medical studies, spaceflight milestones, and climate research into accessible reporting.",
    expertise: ["Public Health", "Space Exploration", "Climate Science"],
    avatarUrl: "/images/tech-chips.jpg",
    email: "meera.subramanian@globalpulsedaily.co.in",
    twitterHandle: "@drmeera_sci",
    linkedinUrl: "https://www.linkedin.com",
    credentials: "Ph.D. Molecular Biology; Former Science Policy Fellow",
  },
  {
    id: "author-sofia-alvarez",
    slug: "sofia-alvarez",
    name: "Sofia Alvarez",
    role: "Breaking News & Culture Desk Editor (Trending)",
    bio: "Sofia Alvarez oversees rapid-response verification and developing global dispatches across culture, weather, and viral public-interest stories.",
    expertise: ["Breaking News", "Live Verification", "Global Culture"],
    avatarUrl: "/images/hero-summit.jpg",
    email: "sofia.alvarez@globalpulsedaily.co.in",
    twitterHandle: "@sofiaalvarez_gp",
    linkedinUrl: "https://www.linkedin.com",
    credentials: "M.S. Digital Journalism; 10 years in Real-Time Wire Editing",
  },
];

export const SEED_ARTICLES: Article[] = [
  {
    id: "art-1",
    title: "Global Trade Ministers Reach Landmark Digital Customs Accord in Geneva",
    subtitle:
      "Forty-two nations sign binding framework to standardize cross-border AI compliance and cut semiconductor transit delays by 35 percent.",
    slug: "global-trade-ministers-reach-digital-customs-accord-geneva",
    content: `Trade ministers from 42 economies concluded three days of intensive negotiations in Geneva on Monday by signing the **Digital Customs and Supply Chain Resilience Accord**, an agreement designed to modernize cross-border clearance for high-value electronics and clean-energy components.

## Key Provisions of the Geneva Framework

Under the new protocol, participating customs authorities will adopt a unified cryptographic manifest standard starting in the third quarter of next year. Officials estimate the shift will trim border inspection delays for critical components by up to 35 percent.

- **Harmonized AI Audit Trails:** Exporters of automated industrial hardware will submit a single standardized safety dossier recognized across all signatory jurisdictions.
- **Green-Lane Semiconductor Corridors:** Certified wafer and packaging shipments receive expedited 6-hour customs clearance.
- **Dispute Resolution Panel:** A permanent technical arbitration desk will resolve tariff classification disputes within 14 business days.

## Industry and Market Reaction

Manufacturing coalitions in East Asia, Europe, and North America welcomed the clarity after years of fragmented bilateral rules. Supply chain analysts noted that smaller component suppliers stand to gain the most from eliminating redundant compliance filings.

"Predictable border rules are just as important as factory capacity," said one senior trade envoy following the plenary session. "When a single shipment crosses four jurisdictions before final assembly, interoperability is the difference between stability and shortage."

## What Happens Next

Signatory legislatures have 180 days to ratify the technical annexes. A joint implementation working group will publish open-source reference schemas for logistics providers next month.`,
    excerpt:
      "Forty-two nations sign a binding Geneva framework to standardize digital customs manifests and accelerate cross-border semiconductor shipments.",
    category: "politics",
    tags: ["Geneva Summit", "Global Trade", "Supply Chain", "Policy"],
    featuredImage: {
      url: "/images/hero-summit.jpg",
      alt: "Delegates gathered at an international economic summit hall in Geneva",
      caption:
        "Trade delegates attend the plenary session in Geneva where the Digital Customs Accord was finalized.",
      credit: "Global Pulse Wire",
    },
    authorId: "author-elena-vance",
    authorSlug: "elena-vance",
    authorName: "Elena Vance",
    status: "published",
    isBreaking: true,
    isFeatured: true,
    publishedAt: hoursAgo(2),
    updatedAt: hoursAgo(1),
    createdAt: hoursAgo(4),
    sourceUrls: [
      {
        title: "World Trade Organization Ministerial Briefing",
        url: "https://www.wto.org",
        publisher: "WTO",
      },
      {
        title: "European Commission Trade Directorate Statement",
        url: "https://policy.trade.ec.europa.eu",
        publisher: "European Commission",
      },
    ],
    seo: {
      metaTitle: "Geneva Digital Customs Accord: 42 Nations Sign Trade Pact",
      metaDescription:
        "Forty-two nations sign the Digital Customs Accord in Geneva to cut semiconductor transit delays and standardize AI compliance.",
      focusKeyword: "Geneva Digital Customs Accord",
      internalLinks: [
        {
          title: "Next-Generation 2nm Chip Fabs Enter Volume Pilot Production",
          slug: "next-generation-2nm-chip-fabs-enter-volume-pilot-production",
        },
        {
          title: "Central Banks Signal Steady Rate Path as Inflation Cools",
          slug: "central-banks-signal-steady-rate-path-as-inflation-cools",
        },
      ],
    },
    readingTimeMinutes: 4,
    aiGenerated: false,
  },
  {
    id: "art-2",
    title: "Next-Generation 2nm Chip Fabs Enter Volume Pilot Production",
    subtitle:
      "Leading foundries report higher-than-expected wafer yields using gate-all-around transistor architectures for mobile and data center processors.",
    slug: "next-generation-2nm-chip-fabs-enter-volume-pilot-production",
    content: `Major semiconductor foundries have begun volume pilot production on 2-nanometer process nodes, marking a pivotal milestone for energy-efficient AI accelerators and next-generation mobile computing.

## Gate-All-Around Architecture Delivers Power Gains

Unlike legacy FinFET designs, the new gate-all-around (GAA) nanosheet transistors wrap the gate completely around horizontal silicon channels. Early engineering samples show up to a 22 percent reduction in power draw at equivalent clock speeds.

## High-NA EUV Lithography Integration

Cleanroom engineers paired backside power delivery networks with extreme ultraviolet lithography to reduce routing congestion on dense logic blocks. Equipment makers confirmed that tool uptime across pilot lines exceeded 92 percent during fourth-quarter validation runs.

## Implications for Cloud and Edge AI

Hyperscale cloud operators have already reserved initial capacity for custom inference silicon, aiming to curb data center electricity demand as model parameter counts stabilize in favor of faster token generation.`,
    excerpt:
      "Semiconductor foundries begin 2nm pilot production with gate-all-around transistors, cutting processor power draw by up to 22 percent.",
    category: "tech",
    tags: ["Semiconductors", "2nm", "AI Hardware", "Manufacturing"],
    featuredImage: {
      url: "/images/tech-chips.jpg",
      alt: "Engineers inspecting silicon wafers inside a semiconductor cleanroom",
      caption:
        "Robotic handling of 300mm silicon wafers inside a next-generation fabrication cleanroom.",
      credit: "Global Pulse Tech Desk",
    },
    authorId: "author-marcus-chen",
    authorSlug: "marcus-chen",
    authorName: "Marcus Chen",
    status: "published",
    isBreaking: true,
    isFeatured: false,
    publishedAt: hoursAgo(5),
    updatedAt: hoursAgo(3),
    createdAt: hoursAgo(6),
    sourceUrls: [
      {
        title: "IEEE International Electron Devices Meeting Proceedings",
        url: "https://spectrum.ieee.org",
        publisher: "IEEE Spectrum",
      },
    ],
    seo: {
      metaTitle: "2nm Chip Fabs Begin Volume Pilot Production With GAA Transistors",
      metaDescription:
        "Foundries enter 2nm pilot production using gate-all-around nanosheets, delivering 22% lower power draw for AI and mobile chips.",
      focusKeyword: "2nm chip fabs",
      internalLinks: [
        {
          title: "Global Trade Ministers Reach Landmark Digital Customs Accord in Geneva",
          slug: "global-trade-ministers-reach-digital-customs-accord-geneva",
        },
      ],
    },
    readingTimeMinutes: 3,
    aiGenerated: false,
  },
  {
    id: "art-3",
    title: "Central Banks Signal Steady Rate Path as Core Inflation Cools",
    subtitle:
      "Bond yields stabilize across major financial hubs after quarterly price indices align with medium-term policy targets.",
    slug: "central-banks-signal-steady-rate-path-as-inflation-cools",
    content: `Policymakers across North America, Europe, and Asia signaled a data-dependent pause in benchmark rate adjustments this week after core consumer price readings eased for the fourth consecutive month.

## Bond Markets Welcome Predictability

Ten-year sovereign bond yields traded within a narrow 8-basis-point band following the release of synchronized minutes from three major monetary committees. Institutional fixed-income desks cited improved visibility into corporate refinancing costs for the coming fiscal year.

## Services Inflation Remains Under Watch

While goods prices and shipping freight rates have normalized, central bank governors cautioned that shelter and specialized labor costs require continued monitoring before any accelerated easing cycle begins.`,
    excerpt:
      "Major central banks signal a steady rate outlook as core inflation cools for a fourth straight month, calming sovereign bond markets.",
    category: "business",
    tags: ["Central Banks", "Inflation", "Bond Markets", "Economy"],
    featuredImage: {
      url: "/images/markets-finance.jpg",
      alt: "Modern glass financial district towers at sunrise",
      caption:
        "Financial district headquarters ahead of morning market open following monetary policy minutes.",
      credit: "Global Pulse Markets",
    },
    authorId: "author-priya-nair",
    authorSlug: "priya-nair",
    authorName: "Priya Nair",
    status: "published",
    isBreaking: false,
    isFeatured: false,
    publishedAt: hoursAgo(9),
    updatedAt: hoursAgo(8),
    createdAt: hoursAgo(10),
    sourceUrls: [
      {
        title: "Bank for International Settlements Quarterly Review",
        url: "https://www.bis.org",
        publisher: "BIS",
      },
    ],
    seo: {
      metaTitle: "Central Banks Signal Steady Rate Path as Core Inflation Cools",
      metaDescription:
        "Sovereign bond yields stabilize as major central banks indicate a steady rate path amid four months of cooling core inflation.",
      focusKeyword: "central banks rate path",
    },
    readingTimeMinutes: 3,
    aiGenerated: false,
  },
  {
    id: "art-4",
    title: "Open-Weight Medical Reasoning Models Pass Clinical Benchmark Audits",
    subtitle:
      "Independent hospital consortia validate transparent diagnostic support tools across 14,000 anonymized case reviews.",
    slug: "open-weight-medical-reasoning-models-pass-clinical-benchmark-audits",
    content: `A coalition of university teaching hospitals has published results from a six-month validation audit showing that open-weight clinical reasoning models matched specialist consensus on triage prioritization when paired with physician oversight.

## Rigorous Guardrails and Provenance

Unlike black-box consumer chatbots, the audited systems run entirely on hospital-hosted servers, keeping patient records off external networks and citing peer-reviewed guidelines inline for every differential suggestion.

## Regulatory Path Forward

Health technology regulators emphasized that the tools are cleared strictly as decision-support aids, with final diagnostic authority remaining with licensed clinicians.`,
    excerpt:
      "Hospital consortia validate open-weight medical reasoning models across 14,000 anonymized cases with strict on-premise privacy.",
    category: "science",
    tags: ["Medical AI", "Healthcare", "Open Source", "Clinical Research"],
    featuredImage: {
      url: "/images/tech-chips.jpg",
      alt: "Precision laboratory instrumentation in a research facility",
      caption:
        "High-throughput compute clusters support on-premise clinical model validation.",
      credit: "Global Pulse Science",
    },
    authorId: "author-david-okafor",
    authorSlug: "david-okafor",
    authorName: "David Okafor",
    status: "published",
    isBreaking: false,
    isFeatured: false,
    publishedAt: hoursAgo(14),
    updatedAt: hoursAgo(12),
    createdAt: hoursAgo(15),
    sourceUrls: [
      {
        title: "New England Journal of Medicine AI Commentary",
        url: "https://www.nejm.org",
        publisher: "NEJM",
      },
    ],
    seo: {
      metaTitle: "Open-Weight Medical AI Models Pass Clinical Benchmark Audits",
      metaDescription:
        "University hospitals validate open-weight clinical reasoning models across 14,000 anonymized cases under strict privacy rules.",
      focusKeyword: "medical reasoning models",
    },
    readingTimeMinutes: 3,
    aiGenerated: false,
  },
  {
    id: "art-5",
    title: "Continental Champions League Expands Video Offside Calibration",
    subtitle:
      "Automated limb-tracking sensors cut average VAR review times to under 22 seconds during knockout group fixtures.",
    slug: "continental-champions-league-expands-video-offside-calibration",
    content: `Football's continental governing body confirmed that semi-automated optical tracking reduced offside decision delays by nearly half during this season's opening knockout rounds.

## How the High-Frame-Rate Array Works

Twelve roof-mounted cameras track 29 skeletal points per player at 100 frames per second, syncing with an inertial sensor inside the match ball to pinpoint the exact millisecond of a pass.

## Coaches and Supporters Respond

Managers praised the faster restarts, noting that shorter stoppages preserved match tempo and reduced late-half stoppage time bloat.`,
    excerpt:
      "Semi-automated optical offside tracking cuts VAR review times to under 22 seconds in continental knockout fixtures.",
    category: "sports",
    tags: ["Football", "VAR", "Sports Tech", "Champions League"],
    featuredImage: {
      url: "/images/hero-summit.jpg",
      alt: "International sporting governance press briefing",
      caption:
        "League officials present optical tracking telemetry metrics at the annual technical briefing.",
      credit: "Global Pulse Sports",
    },
    authorId: "author-david-okafor",
    authorSlug: "david-okafor",
    authorName: "David Okafor",
    status: "published",
    isBreaking: false,
    isFeatured: false,
    publishedAt: hoursAgo(18),
    updatedAt: hoursAgo(18),
    createdAt: hoursAgo(20),
    sourceUrls: [
      {
        title: "IFAB Technical Innovation Report",
        url: "https://www.theifab.com",
        publisher: "IFAB",
      },
    ],
    seo: {
      metaTitle: "Champions League Cuts VAR Delays With Optical Offside Tracking",
      metaDescription:
        "Semi-automated limb tracking trims offside review times to under 22 seconds during continental football fixtures.",
      focusKeyword: "optical offside tracking",
    },
    readingTimeMinutes: 3,
    aiGenerated: false,
  },
  {
    id: "art-6",
    title: "Grid-Scale Sodium-Ion Batteries Break Cost Parity in Coastal Microgrids",
    subtitle:
      "Utility operators deploy non-lithium storage banks capable of 4,000 charge cycles without rare-earth mineral dependencies.",
    slug: "grid-scale-sodium-ion-batteries-break-cost-parity-coastal-microgrids",
    content: `Regional power utilities across three coastal provinces commissioned 800 megawatt-hours of sodium-ion battery storage this month, demonstrating commercial viability for stationary grid balancing without lithium or cobalt.

## Resilient Supply Chains

Because sodium carbonate is abundant and inexpensive, battery pack assembly costs fell 18 percent below comparable lithium iron phosphate installations over the past year.

## Cold-Weather Reliability

Engineers highlighted that sodium-ion cells retain over 90 percent capacity at sub-zero temperatures, making them well suited for wind-heavy northern grids.`,
    excerpt:
      "Utilities commission 800 MWh of sodium-ion storage, beating lithium pack costs while eliminating rare-earth mineral dependencies.",
    category: "trending",
    tags: ["Clean Energy", "Batteries", "Grid Storage", "Climate"],
    featuredImage: {
      url: "/images/markets-finance.jpg",
      alt: "Modern sustainable urban infrastructure at dawn",
      caption:
        "Metropolitan grid operators are integrating non-lithium storage banks to stabilize peak demand.",
      credit: "Global Pulse Energy",
    },
    authorId: "author-priya-nair",
    authorSlug: "priya-nair",
    authorName: "Priya Nair",
    status: "published",
    isBreaking: false,
    isFeatured: false,
    publishedAt: hoursAgo(22),
    updatedAt: hoursAgo(20),
    createdAt: hoursAgo(24),
    sourceUrls: [
      {
        title: "International Energy Agency Storage Outlook",
        url: "https://www.iea.org",
        publisher: "IEA",
      },
    ],
    seo: {
      metaTitle: "Sodium-Ion Grid Batteries Break Cost Parity in Coastal Microgrids",
      metaDescription:
        "Utilities deploy 800 MWh of sodium-ion battery storage, cutting costs 18% below lithium packs without rare-earth minerals.",
      focusKeyword: "sodium-ion grid batteries",
    },
    readingTimeMinutes: 3,
    aiGenerated: false,
  },
  {
    id: "art-7",
    title: "Maritime Fiber-Optic Consortium Begins Trans-Pacific Cable Upgrade",
    subtitle:
      "New 24-fiber-pair subsea trunk will double low-latency bandwidth between Tokyo, Singapore, and Seattle by late 2027.",
    slug: "maritime-fiber-optic-consortium-begins-trans-pacific-cable-upgrade",
    content: `A consortium of telecom carriers and cloud infrastructure operators has begun laying a 12,000-kilometer subsea fiber-optic cable engineered to double data capacity across the northern Pacific corridor.

## Space-Division Multiplexing

The system uses 24 fiber pairs with next-generation optical repeaters powered by high-efficiency undersea power-feed stations, delivering over 400 terabits per second of design capacity.

## Redundancy Against Seismic Disruptions

Route planners selected deeper abyssal trenches away from known fault lines to minimize anchor and tectonic outage risks.`,
    excerpt:
      "A 12,000-kilometer subsea cable project begins installation to double trans-Pacific cloud and telecom bandwidth.",
    category: "world",
    tags: ["Telecom", "Subsea Cables", "Cloud Infrastructure", "Asia-Pacific"],
    featuredImage: {
      url: "/images/tech-chips.jpg",
      alt: "Precision optical and semiconductor infrastructure",
      caption:
        "High-density optical repeaters undergo cleanroom testing prior to subsea deployment.",
      credit: "Global Pulse World",
    },
    authorId: "author-marcus-chen",
    authorSlug: "marcus-chen",
    authorName: "Marcus Chen",
    status: "published",
    isBreaking: false,
    isFeatured: false,
    publishedAt: hoursAgo(28),
    updatedAt: hoursAgo(27),
    createdAt: hoursAgo(30),
    sourceUrls: [
      {
        title: "Submarine Telecoms Industry Report",
        url: "https://subtelforum.com",
        publisher: "SubTel Forum",
      },
    ],
    seo: {
      metaTitle: "Trans-Pacific Subsea Fiber Cable Upgrade Begins Installation",
      metaDescription:
        "A 12,000km 24-fiber-pair subsea trunk will double bandwidth between Tokyo, Singapore, and Seattle.",
      focusKeyword: "trans-pacific subsea cable",
    },
    readingTimeMinutes: 3,
    aiGenerated: false,
  },
  {
    id: "art-8",
    title: "AI Draft: European Regulators Publish Unified Cloud Portability Guidelines",
    subtitle:
      "New interoperability rules require major cloud providers to waive data egress fees for customers migrating multi-terabyte workloads.",
    slug: "european-regulators-publish-unified-cloud-portability-guidelines",
    content: `European telecommunications and competition authorities released final implementation guidelines on Monday requiring hyperscale cloud providers to eliminate switching and data-egress fees for enterprise migrations.

## Removing Lock-In Barriers

Under the framework, providers must offer documented APIs and automated export pipelines so businesses can transfer databases and container workloads between competing clouds within 30 days.

## Industry Compliance Timeline

Cloud vendors have six months to update standard enterprise contracts and publish transparent bandwidth rate cards for multi-cloud architectures.`,
    excerpt:
      "European regulators finalize cloud portability guidelines requiring providers to waive data egress fees during enterprise migrations.",
    category: "tech",
    tags: ["Cloud Computing", "EU Regulation", "Data Portability", "Enterprise"],
    featuredImage: {
      url: "/images/hero-summit.jpg",
      alt: "European regulatory briefing hall",
      caption:
        "Policy officials outline cloud switching rules during a regulatory briefing.",
      credit: "Global Pulse AI Desk (Pending Review)",
    },
    authorId: "author-marcus-chen",
    authorSlug: "marcus-chen",
    authorName: "Marcus Chen",
    status: "draft",
    isBreaking: false,
    isFeatured: false,
    publishedAt: hoursAgo(1),
    updatedAt: hoursAgo(1),
    createdAt: hoursAgo(1),
    sourceUrls: [
      {
        title: "European Commission Digital Markets Update",
        url: "https://digital-strategy.ec.europa.eu",
        publisher: "European Commission",
      },
    ],
    sourceHash: "seed-draft-eu-cloud-portability-001",
    seo: {
      metaTitle: "EU Cloud Portability Guidelines Waive Enterprise Data Egress Fees",
      metaDescription:
        "European regulators publish unified cloud portability rules requiring providers to eliminate switching and egress fees.",
      focusKeyword: "EU cloud portability guidelines",
      internalLinks: [
        {
          title: "Next-Generation 2nm Chip Fabs Enter Volume Pilot Production",
          slug: "next-generation-2nm-chip-fabs-enter-volume-pilot-production",
        },
      ],
    },
    readingTimeMinutes: 3,
    aiGenerated: true,
  },
  {
    id: "art-9",
    title: "AI Draft: Sovereign Wealth Funds Increase Allocation to Grid Infrastructure",
    subtitle:
      "Institutional investors commit $18 billion to cross-border transmission lines and desalination plants in Q4.",
    slug: "sovereign-wealth-funds-increase-allocation-grid-infrastructure",
    content: `A quarterly survey of sovereign investment mandates shows long-horizon institutional funds increasing capital commitments to regulated power transmission and water desalination assets.

## Inflation-Linked Cash Flows

Portfolio managers cited predictable regulated returns and surging industrial electricity demand from AI data centers as primary drivers behind the $18 billion allocation wave.

## Public-Private Co-Investment

Several projects pair sovereign equity with multilateral development bank guarantees to accelerate permitting and grid interconnection timelines.`,
    excerpt:
      "Sovereign wealth funds commit $18 billion to transmission grids and desalination infrastructure in the fourth quarter.",
    category: "business",
    tags: ["Sovereign Wealth", "Infrastructure", "Energy Grid", "Investment"],
    featuredImage: {
      url: "/images/markets-finance.jpg",
      alt: "Financial district towers at sunrise",
      caption:
        "Institutional capital desks are shifting toward long-duration utility infrastructure.",
      credit: "Global Pulse AI Desk (Pending Review)",
    },
    authorId: "author-priya-nair",
    authorSlug: "priya-nair",
    authorName: "Priya Nair",
    status: "draft",
    isBreaking: false,
    isFeatured: false,
    publishedAt: hoursAgo(0.5),
    updatedAt: hoursAgo(0.5),
    createdAt: hoursAgo(0.5),
    sourceUrls: [
      {
        title: "Global Infrastructure Hub Investment Monitor",
        url: "https://www.gihub.org",
        publisher: "GI Hub",
      },
    ],
    sourceHash: "seed-draft-swf-infrastructure-002",
    seo: {
      metaTitle: "Sovereign Wealth Funds Commit $18B to Grid Infrastructure",
      metaDescription:
        "Long-horizon sovereign investors commit $18 billion to power transmission and desalination infrastructure.",
      focusKeyword: "sovereign wealth grid infrastructure",
    },
    readingTimeMinutes: 3,
    aiGenerated: true,
  },
  {
    id: "art-10",
    title: "Scheduled: Annual Orbital Debris Mitigation Treaty Enters Review",
    subtitle:
      "Space agencies propose mandatory de-orbit thrusters for all low-Earth orbit constellations launched after 2028.",
    slug: "annual-orbital-debris-mitigation-treaty-enters-review",
    content: `Delegates from 19 spacefaring nations will convene next week to review binding orbital debris standards requiring satellite operators to de-orbit retired craft within five years of mission completion.`,
    excerpt:
      "Space agencies propose mandatory de-orbit thrusters and five-year disposal windows for low-Earth orbit satellites.",
    category: "science",
    tags: ["Space", "Satellites", "Orbital Debris", "Policy"],
    featuredImage: {
      url: "/images/hero-summit.jpg",
      alt: "International treaty delegates",
      caption: "Delegates prepare for the orbital governance review.",
      credit: "Global Pulse Science",
    },
    authorId: "author-elena-vance",
    authorSlug: "elena-vance",
    authorName: "Elena Vance",
    status: "scheduled",
    isBreaking: false,
    isFeatured: false,
    publishedAt: hoursFromNow(12),
    scheduledFor: hoursFromNow(12),
    updatedAt: hoursAgo(3),
    createdAt: hoursAgo(5),
    sourceUrls: [
      {
        title: "UN Office for Outer Space Affairs",
        url: "https://www.unoosa.org",
        publisher: "UNOOSA",
      },
    ],
    seo: {
      metaTitle: "Orbital Debris Mitigation Treaty Enters International Review",
      metaDescription:
        "Space agencies propose mandatory de-orbit thrusters for low-Earth orbit satellite constellations.",
      focusKeyword: "orbital debris mitigation treaty",
    },
    readingTimeMinutes: 2,
    aiGenerated: false,
  },
];

export const SEED_FEED_SOURCES: FeedSource[] = [
  {
    id: "feed-1",
    name: "Google News - Top Stories",
    url: "https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en",
    category: "trending",
    enabled: true,
    lastFetchedAt: hoursAgo(1),
  },
  {
    id: "feed-2",
    name: "Google News - Technology",
    url: "https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-US&gl=US&ceid=US:en",
    category: "tech",
    enabled: true,
    lastFetchedAt: hoursAgo(1),
  },
  {
    id: "feed-3",
    name: "Google News - Business",
    url: "https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en",
    category: "business",
    enabled: true,
    lastFetchedAt: hoursAgo(1),
  },
  {
    id: "feed-4",
    name: "Google News - Sports",
    url: "https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-US&gl=US&ceid=US:en",
    category: "sports",
    enabled: true,
    lastFetchedAt: hoursAgo(2),
  },
];

export const SEED_SETTINGS: AutomationSettings = {
  id: "default",
  keywords: ["artificial intelligence", "semiconductors", "central bank", "climate policy", "global trade"],
  excludedKeywords: ["sponsored", "casino", "betting", "celebrity gossip"],
  maxArticlesPerRun: 5,
  defaultAuthorId: "author-marcus-chen",
  autoGenerateSeo: true,
  updatedAt: hoursAgo(2),
};
