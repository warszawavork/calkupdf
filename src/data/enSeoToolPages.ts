export interface EnSeoFaqItem {
  question: string;
  answer: string;
}

export interface EnSeoStep {
  title: string;
  description: string;
}

export interface EnSeoToolPage {
  slug: string;
  plPath: string;
  launchPath: string;
  launchLabel: string;
  badge: string;
  title: string;
  h1: string;
  metaDescription: string;
  keywords: string[];
  heroLead: string;
  trustPills: string[];
  steps: EnSeoStep[];
  features: EnSeoStep[];
  useCasesTitle: string;
  useCases: string[];
  faqs: EnSeoFaqItem[];
  shortName: string;
  shortTag: string;
}

export const EN_SEO_TOOL_PAGES: readonly EnSeoToolPage[] = [
  {
    slug: "free-invoice-generator",
    plPath: "/generator-faktur",
    launchPath: "/generator-faktur",
    launchLabel: "Launch Free Invoice Generator",
    badge: "No Sign-Up Required",
    shortName: "Free Invoice Generator",
    shortTag: "PDF & Tax Ready",
    title: "Free Invoice Generator PDF Online - No Sign-Up (US & EU) | CalcuPDF",
    h1: "Free Online Invoice Generator - Clean PDF in Seconds",
    metaDescription:
      "Create and download professional PDF invoices free online with no account required. Supports USD, EUR, GBP, custom logo, stamp, payment terms, and tax breakdowns for US freelancers, LLCs, and small businesses.",
    keywords: [
      "free invoice generator",
      "free invoice maker pdf",
      "online invoice generator no sign up",
      "freelance invoice template pdf",
      "small business invoice creator usa",
      "proforma invoice generator",
    ],
    heroLead:
      "Build crisp, client-ready invoices directly in your browser with zero registration wall. Add your logo, payment terms (Net 15 / Net 30), line items, discounts, and taxes - then export straight to print-ready PDF or JPG.",
    trustPills: [
      "100% Free to Download",
      "No Credit Card or Login",
      "Local-First Privacy",
      "USD, EUR, GBP & PLN",
    ],
    steps: [
      {
        title: "1. Enter business & client details",
        description:
          "Add your LLC or freelance name, address, EIN/VAT ID, and client billing info. Saved locally in your browser so you never retype it.",
      },
      {
        title: "2. Add line items, tax & terms",
        description:
          "List services or products with quantity, unit price, tax rate, and optional discount. Totals calculate automatically in real time.",
      },
      {
        title: "3. Customize & export PDF",
        description:
          "Upload your logo, stamp, or handwritten signature, preview every A4 page live, and download a sharp vector-ready PDF or JPG instantly.",
      },
    ],
    features: [
      {
        title: "9 Invoice Types in One Tool",
        description:
          "Switch seamlessly between standard invoices, proforma, advance/deposit, credit memo/correction, reverse charge, and tax-exempt layouts.",
      },
      {
        title: "Live Brand Styling & Watermark",
        description:
          "Match your company colors, add a custom watermark, and save your default style template for repeatable client billing.",
      },
      {
        title: "Multi-Page A4 Pagination",
        description:
          "Long itemized invoices automatically break cleanly across pages without slicing rows or totals in half.",
      },
      {
        title: "Instant Email & WhatsApp Sharing",
        description:
          "Prepare a polite client message containing your exact invoice number, total due, and due date right after export.",
      },
    ],
    useCasesTitle: "Built for US Freelancers, Contractors & Global Teams",
    useCases: [
      "Independent contractors & consultants (1099 / LLC)",
      "Construction, remodeling & home service pros",
      "Designers, developers & digital agencies",
      "Cross-border EU/US B2B billing (multi-currency)",
    ],
    faqs: [
      {
        question: "Is this free invoice generator really free with no watermarks?",
        answer:
          "Yes. You can create, preview, and download unlimited PDF and JPG invoices at zero cost with no forced account creation or CalcuPDF ads stamped on your final file.",
      },
      {
        question: "What details should be included on a standard US business invoice?",
        answer:
          "Include the word 'Invoice', a unique invoice number, issue and due dates (e.g., Net 30), your business and client contact details, itemized descriptions with prices, tax if applicable, total amount due, and payment instructions.",
      },
      {
        question: "Are my client and invoice amounts uploaded to a server?",
        answer:
          "No. CalcuPDF runs local-first in your browser. Your drafts, logo, and company details remain on your device unless you explicitly choose to enable optional cloud backup.",
      },
    ],
  },
  {
    slug: "free-quote-generator",
    plPath: "/generator-ofert",
    launchPath: "/generator-ofert",
    launchLabel: "Create Free Quote PDF",
    badge: "Estimate & Proposal Tool",
    shortName: "Free Quote Generator",
    shortTag: "Estimates & Proposals",
    title: "Free Quote Generator & Estimate Maker PDF Online | CalcuPDF",
    h1: "Free Quote & Estimate Generator - Win Clients Faster",
    metaDescription:
      "Turn rough pricing into clean, branded PDF quotes and estimates in under 60 seconds. Add photos, floor plans, logo, stamp, watermark, and multi-page A4 layouts with zero signup.",
    keywords: [
      "free quote generator",
      "free estimate maker pdf",
      "online price quote template",
      "contractor estimate generator usa",
      "business proposal pdf builder",
      "commercial quote template free",
    ],
    heroLead:
      "Present your pricing like a top agency or contractor. Build structured estimates with live profit/VAT math, custom brand colors, attachments, and one-click PDF/JPG export - completely free in your browser.",
    trustPills: [
      "Brand Logo & Stamp",
      "Live Side-by-Side Preview",
      "Multi-Page Auto-Fit",
      "Instant PDF & JPG",
    ],
    steps: [
      {
        title: "1. Choose quick or custom mode",
        description:
          "Start with a fast itemized quote or open the full branded layout editor with custom header, accent color, and watermark.",
      },
      {
        title: "2. Add scope, quantities & rates",
        description:
          "Enter labor, materials, packages, or optional add-ons. See net, tax, and gross totals update instantaneously on the preview sheet.",
      },
      {
        title: "3. Attach sketch & send",
        description:
          "Drop in a floor plan, photo, or scope drawing if needed, export to crisp PDF, and copy your ready-to-send client message.",
      },
    ],
    features: [
      {
        title: "Custom Branded Style Presets",
        description:
          "Save your company palette, typography, stamp, and terms so every quote looks consistent and builds immediate buyer trust.",
      },
      {
        title: "Auto-Paginated Multi-Page Sheets",
        description:
          "Switch between 1-page compact fit and automatic multi-page pagination when a project includes many line items.",
      },
      {
        title: "Clear Validity & Legal Notes",
        description:
          "Display expiration dates, payment milestones, warranty notes, and signature lines cleanly at the bottom of the sheet.",
      },
      {
        title: "Works on Desktop & Mobile",
        description:
          "Send accurate estimates straight from the job site on your phone or polish detailed proposals on a wide monitor.",
      },
    ],
    useCasesTitle: "Popular Ways Teams Use CalcuPDF Quotes",
    useCases: [
      "Home renovation & modular building estimates",
      "Agency retainers & software project proposals",
      "Auto repair, fabrication & trade service bids",
      "Event, catering & B2B equipment quotes",
    ],
    faqs: [
      {
        question: "What is the difference between a quote and an invoice?",
        answer:
          "A quote (or estimate) is sent before work begins to outline expected scope and pricing for client approval. An invoice is sent after approval or delivery to request actual payment.",
      },
      {
        question: "Can I add my own logo, stamp, and custom watermark?",
        answer:
          "Yes. Both standard and custom quote modes let you upload your logo, digital stamp, handwritten signature, and subtle background watermark.",
      },
      {
        question: "Can I attach a floor plan or image to the quote PDF?",
        answer:
          "Yes. You can attach project sketches, photos, or reference layouts and they will render neatly right inside the exported PDF.",
      },
    ],
  },
  {
    slug: "free-contract-filler",
    plPath: "/wypelniacz-umow",
    launchPath: "/wypelniacz-umow",
    launchLabel: "Open AI Contract Filler",
    badge: "Beta - Smart Q&A Wizard",
    shortName: "AI Contract Filler",
    shortTag: "DOCX/PDF -> Q&A -> PDF",
    title: "Free AI Contract Filler - Turn PDF & DOCX Templates into Q&A | CalcuPDF",
    h1: "Smart Contract Filler - Fill Legal PDF & DOCX Templates Fast",
    metaDescription:
      "Upload any PDF, DOCX, or TXT contract template. Automatically detect blank fields, dates, IDs, and repeated amounts, answer each question once, and download a clean paginated A4 PDF with signature.",
    keywords: [
      "ai contract filler",
      "fill pdf contract template online",
      "docx to pdf contract wizard",
      "smart contract template builder",
      "auto fill agreement free",
      "legal document filler no sign up",
    ],
    heroLead:
      "Stop manually hunting for blanks across 20-page agreements. Upload your PDF or DOCX contract, let the engine group every field by section with zero duplicate typing, answer once in a calm Q&A wizard, and export a cleanly paginated signed PDF.",
    trustPills: [
      "Zero Duplicate Inputs",
      "DOCX, PDF & TXT Upload",
      "Live A4 Pagination",
      "Handwritten Signature Pad",
    ],
    steps: [
      {
        title: "1. Upload template or pick starter",
        description:
          "Drop your own PDF/DOCX/TXT contract or choose a ready-to-use agreement template inside Studio AI.",
      },
      {
        title: "2. Answer each unique field once",
        description:
          "Identical values across the document are linked together automatically so typing a company name or amount once updates every matching spot.",
      },
      {
        title: "3. Sign & export crisp PDF",
        description:
          "Toggle optional clauses with automatic section renumbering, draw your signature, add a custom watermark, and download clean A4 sheets.",
      },
    ],
    features: [
      {
        title: "Smart Context-Aware Grouping",
        description:
          "Fields are automatically sorted into Date & Meta, Parties, Scope & Terms, and Finance so long agreements feel effortless.",
      },
      {
        title: "Conditional Clauses & Auto-Numbering",
        description:
          "Turn optional legal sections on or off and watch paragraph numbers update automatically without gaps.",
      },
      {
        title: "Custom Watermark & Brand Accent",
        description:
          "Style draft or final copies with your own color accent and subtle diagonal watermark saved locally in My Desk.",
      },
      {
        title: "100% Client-Side Privacy",
        description:
          "Sensitive contracts stay right inside your browser during parsing, filling, and PDF generation.",
      },
    ],
    useCasesTitle: "Save Hours on Repetitive Business Paperwork",
    useCases: [
      "Independent contractor & freelance service agreements",
      "NDAs, rental leases & handover protocols",
      "Sales orders, design contracts & construction agreements",
      "Internal HR & onboarding document templates",
    ],
    faqs: [
      {
        question: "Do I have to type the same client name or amount multiple times?",
        answer:
          "No. CalcuPDF deduplicates identical placeholders automatically so filling a field once updates every occurrence across the entire contract.",
      },
      {
        question: "What file formats can I upload?",
        answer:
          "You can upload PDF, DOCX, and TXT files directly, or paste raw text. Uploaded text is cleaned up and reflowed into neat, printable A4 pages.",
      },
      {
        question: "Can I save my filled drafts and reuse templates later?",
        answer:
          "Yes. Save templates locally for instant reuse and store completed drafts in My Desk so you can reopen and edit them anytime.",
      },
    ],
  },
  {
    slug: "cmr-generator",
    plPath: "/generator-cmr",
    launchPath: "/generator-cmr",
    launchLabel: "Create CMR Waybill PDF",
    badge: "International Freight",
    shortName: "CMR Consignment Note",
    shortTag: "4-Copy Freight PDF",
    title: "Free CMR Consignment Note Generator PDF Online (4 Copies) | CalcuPDF",
    h1: "Free CMR Consignment Note Generator - 4 Ready Copies",
    metaDescription:
      "Fill and download standard international CMR consignment notes (waybills) in PDF and JPG. Generates all 4 color-coded copies for sender, consignee, carrier, and control with zero sign-up.",
    keywords: [
      "free cmr generator",
      "cmr consignment note pdf",
      "international waybill template online",
      "cmr transport document generator",
      "4 copy cmr form pdf",
    ],
    heroLead:
      "Built for dispatchers, freight forwarders, and carriers. Fill in sender, consignee, loading address, cargo weight, and license plates once - and export a crisp, compliant 4-copy CMR PDF in seconds.",
    trustPills: [
      "All 4 Official Copies",
      "Sender / Carrier / Receiver",
      "Instant PDF & JPG",
      "Zero Registration",
    ],
    steps: [
      {
        title: "1. Enter sender & consignee",
        description:
          "Add pickup, delivery, carrier company details, and VAT/tax numbers with clean auto-formatting.",
      },
      {
        title: "2. Add cargo & vehicle details",
        description:
          "Specify goods description, package count, gross weight, volume, and truck/trailer plates.",
      },
      {
        title: "3. Export 4-copy PDF packet",
        description:
          "Download the full color-coded CMR document ready for printing, email, or driver handoff.",
      },
    ],
    features: [
      {
        title: "Color-Coded 4-Copy Output",
        description:
          "Produces the complete set for sender, consignee, carrier, and administrative copy with aligned standard box numbers.",
      },
      {
        title: "Fast Browser-Native Editing",
        description:
          "No clunky Word templates or misaligned tables - every box fits the standard A4 print area cleanly.",
      },
      {
        title: "Reusable Company Defaults",
        description:
          "Keep frequent carrier or warehouse addresses stored locally for rapid repeat dispatches.",
      },
      {
        title: "Pair with Freight Calculators",
        description:
          "Check trip cost, fuel consumption, and margin in seconds before confirming the load.",
      },
    ],
    useCasesTitle: "Ideal for Cross-Border Logistics & Dispatch",
    useCases: [
      "Road freight carriers & owner-operators",
      "International logistics & freight brokers",
      "Export warehouses & manufacturing dispatch",
      "EU/UK/EEA commercial cargo shipments",
    ],
    faqs: [
      {
        question: "What is a CMR consignment note?",
        answer:
          "A CMR note is the standardized international waybill used for cross-border road freight across Europe and partner countries under the CMR Convention.",
      },
      {
        question: "Does this generator create all 4 copies?",
        answer:
          "Yes. You fill the shipment details once and generate all 4 copies automatically in clean A4 PDF format.",
      },
    ],
  },
  {
    slug: "tile-calculator",
    plPath: "/kalkulator-plytek",
    launchPath: "/kalkulator-plytek",
    launchLabel: "Open 3D Tile Calculator",
    badge: "Interactive 3D Estimator",
    shortName: "3D Tile Calculator",
    shortTag: "Tiles, Grout & PDF",
    title: "Free 3D Tile Calculator & Bathroom Estimator (PDF Export) | CalcuPDF",
    h1: "Free 3D Tile Calculator - Walls, Floors, Grout & PDF Estimate",
    metaDescription:
      "Calculate exact tile quantity, waste factor, boxes, adhesive, grout, and total cost with an interactive 3D bathroom preview. Export a labeled PDF quote for your client.",
    keywords: [
      "3d tile calculator",
      "free bathroom tile calculator",
      "tile and grout estimator pdf",
      "floor tile waste calculator",
      "tile cost estimator online",
    ],
    heroLead:
      "Visualize walls and floors in 3D, account for doors, windows, and cutting waste automatically, and calculate adhesive, grout, and labor in one place - then export a client-ready PDF estimate.",
    trustPills: [
      "Live 3D Room Preview",
      "Auto Grout & Adhesive",
      "Waste Factor Included",
      "Direct PDF Quote Export",
    ],
    steps: [
      {
        title: "1. Enter room & tile dimensions",
        description:
          "Set length, width, height, tile size, and subtract doors or windows effortlessly.",
      },
      {
        title: "2. Review 3D layout & materials",
        description:
          "Inspect each wall visually, tweak cutting waste percentage, and see exact tile boxes, adhesive, and grout quantities.",
      },
      {
        title: "3. Print 3D sheet & PDF quote",
        description:
          "Export a crisp PDF featuring labeled wall dimensions plus an itemized pricing table for your client.",
      },
    ],
    features: [
      {
        title: "Labeled 3D Wall Breakdown",
        description:
          "Give installers and homeowners a visual reference sheet right inside the exported PDF.",
      },
      {
        title: "Built-in Adhesive & Grout Math",
        description:
          "Avoid surprise mid-project runs by estimating mortar bags and grout weight alongside tile boxes.",
      },
      {
        title: "Instant Material + Labor Totals",
        description:
          "Add per-square-meter installation rates and push the final bill directly into a branded CalcuPDF quote.",
      },
      {
        title: "Zero Account Needed",
        description:
          "Run quick bathroom, kitchen, or hallway estimates straight from the showroom or job site.",
      },
    ],
    useCasesTitle: "Made for Contractors, Designers & Homeowners",
    useCases: [
      "Bathroom & shower remodeling bids",
      "Kitchen backsplash & floor tile planning",
      "Tile showroom quick client quotes",
      "DIY renovation budgeting without overbuying",
    ],
    faqs: [
      {
        question: "How much extra tile waste should I add?",
        answer:
          "For standard straight layouts, 10% waste is common. For diagonal patterns, large-format tiles, or rooms with many corners, 12% to 15% is recommended.",
      },
      {
        question: "Can I include the 3D bathroom view in the PDF?",
        answer:
          "Yes. You can export the visual layout along with labeled wall details and the full cost breakdown directly to PDF.",
      },
    ],
  },
  {
    slug: "markup-margin-calculator",
    plPath: "/kalkulator-marzy-vat",
    launchPath: "/kalkulator-marzy-vat",
    launchLabel: "Open Margin & Markup Calc",
    badge: "Pricing & Profit Tool",
    shortName: "Margin & Markup Calc",
    shortTag: "Profit & Tax Math",
    title: "Free Profit Margin & Markup Calculator (Net, Tax & Gross) | CalcuPDF",
    h1: "Free Margin vs. Markup Calculator - Price Every Job Profitably",
    metaDescription:
      "Instantly calculate gross profit margin, markup percentage, net price, tax/VAT, and selling price. Compare margin vs markup side-by-side for retail, e-commerce, and B2B quotes.",
    keywords: [
      "margin vs markup calculator",
      "profit margin calculator free",
      "markup percentage calculator",
      "net to gross vat calculator",
      "b2b pricing calculator online",
    ],
    heroLead:
      "Never confuse a 30% markup with a 30% profit margin again. Check exact unit profit, breakeven price, net/tax/gross figures, and export your pricing sheet in one click.",
    trustPills: [
      "Margin vs Markup Clear",
      "Instant Profit Per Unit",
      "Tax / VAT Breakdown",
      "100% Free Online",
    ],
    steps: [
      {
        title: "1. Enter your unit cost",
        description:
          "Type your wholesale cost, materials, or direct labor expense for the item or service.",
      },
      {
        title: "2. Set target margin or markup",
        description:
          "Adjust margin or markup percentage and watch selling price, tax, and net profit update simultaneously.",
      },
      {
        title: "3. Copy straight into a quote",
        description:
          "Move verified selling prices directly into CalcuPDF's quote or invoice generator.",
      },
    ],
    features: [
      {
        title: "Exact Side-by-Side Comparison",
        description:
          "See how markup and margin differ on the exact same transaction so pricing mistakes vanish.",
      },
      {
        title: "Net / Tax / Gross Conversion",
        description:
          "Convert seamlessly forward or backward across tax rates for international B2B deals.",
      },
      {
        title: "Zero Lag, Instant Math",
        description:
          "Pure browser calculation with no ads blocking inputs and no sign-up walls.",
      },
      {
        title: "Built for Real Small Businesses",
        description:
          "Ideal for quoting wholesale goods, contractor materials, and SaaS/agency retainers.",
      },
    ],
    useCasesTitle: "Who Uses This Pricing Calculator Daily",
    useCases: [
      "E-commerce sellers & Amazon/Shopify merchants",
      "Contractors marking up materials & equipment",
      "B2B sales reps quoting custom packages",
      "Agencies calculating service profitability",
    ],
    faqs: [
      {
        question: "What is the difference between margin and markup?",
        answer:
          "Markup is the percentage added on top of your cost to get the selling price. Margin is the percentage of the final selling price that you keep as profit. For example, a $100 cost sold for $150 is a 50% markup, but a 33.3% gross margin.",
      },
      {
        question: "Is this calculator free for commercial use?",
        answer:
          "Yes, use it as often as you need for internal pricing, quoting, or client budgeting.",
      },
    ],
  },
  {
    slug: "hourly-rate-calculator",
    plPath: "/kalkulator-stawki-godzinowej",
    launchPath: "/kalkulator-stawki-godzinowej",
    launchLabel: "Calculate Your Hourly Rate",
    badge: "Freelance & Consulting",
    shortName: "Hourly Rate Calculator",
    shortTag: "Billable Target Math",
    title: "Free Freelance Hourly Rate Calculator (2026/2027) | CalcuPDF",
    h1: "Free Freelance & Contractor Hourly Rate Calculator",
    metaDescription:
      "Calculate the exact hourly and daily rate you need to hit your income goal after taxes, non-billable hours, overhead, and vacation time. Export your rate card to PDF.",
    keywords: [
      "freelance hourly rate calculator",
      "contractor rate calculator usa",
      "consulting fee calculator",
      "billable hours calculator",
      "daily rate calculator free",
    ],
    heroLead:
      "Stop undercharging by dividing your target salary by 2,080 hours. Factor in taxes, software, insurance, PTO, and non-billable admin time to find your real sustainable hourly rate.",
    trustPills: [
      "Non-Billable Hours Aware",
      "Overhead & Taxes Included",
      "Daily & Monthly Targets",
      "Free Instant Result",
    ],
    steps: [
      {
        title: "1. Set income & monthly overhead",
        description:
          "Enter your desired take-home income plus recurring business expenses like software, insurance, and accounting.",
      },
      {
        title: "2. Adjust billable hours & PTO",
        description:
          "Account realistically for sales, emails, invoicing, and vacation weeks each year.",
      },
      {
        title: "3. Get your target rate",
        description:
          "See your required minimum and recommended hourly/daily rate immediately and save it for future quotes.",
      },
    ],
    features: [
      {
        title: "Realistic Utilization Ratio",
        description:
          "Shows why 25 to 30 billable hours per week beats assuming 40 when quoting solo projects.",
      },
      {
        title: "Daily & Project Rate Conversion",
        description:
          "Quickly translate your hourly target into flat day rates or fixed-fee proposals.",
      },
      {
        title: "Private Local Calculation",
        description:
          "Your personal income goals and overhead stay strictly inside your browser.",
      },
      {
        title: "Connected to Quote Generator",
        description:
          "Drop your calculated rate directly into a polished PDF estimate or invoice.",
      },
    ],
    useCasesTitle: "Great for Solo Pros & Small Agencies",
    useCases: [
      "Software engineers, designers & marketers",
      "Independent consultants & coaches",
      "Trade contractors setting labor rates",
      "Small studios building retainer pricing",
    ],
    faqs: [
      {
        question: "How many billable hours should a freelancer expect per week?",
        answer:
          "Most experienced freelancers realistically bill 20 to 30 hours per week after accounting for sales, client calls, bookkeeping, and admin work.",
      },
      {
        question: "Should I charge a higher rate for urgent projects?",
        answer:
          "Yes. Rush turnarounds typically carry a 20% to 50% multiplier on top of your base hourly rate.",
      },
    ],
  },
  {
    slug: "ai-studio",
    plPath: "/asystenci-ai",
    launchPath: "/asystenci-ai",
    launchLabel: "Open Studio AI (Beta)",
    badge: "Beta - Business AI Workspace",
    shortName: "AI Studio (Beta)",
    shortTag: "Replies, Calc & Flows",
    title: "CalcuPDF Studio AI - Business Reply Assistants, BLN FLOW & Contracts",
    h1: "Studio AI - Replies, Estimates, Workflows & Smart Contracts",
    metaDescription:
      "Calm Scandinavian AI workspace for small businesses: build reply assistants trained on your price lists and PDFs, run conditional BLN FLOW pipelines with human approval, and fill contracts fast.",
    keywords: [
      "business ai assistant studio",
      "ai reply assistant email whatsapp",
      "ai quote assistant from pdf",
      "human in the loop ai workflow",
      "ai contract filler workspace",
    ],
    heroLead:
      "Everything your business needs to respond faster without handing over control. Train custom assistants on your PDFs and pricing rules, route inquiries with BLN FLOW, and approve every reply before it goes out.",
    trustPills: [
      "Human Approval First",
      "Your PDFs & Price Rules",
      "Email & WhatsApp Ready",
      "Account-Isolated Data",
    ],
    steps: [
      {
        title: "1. Add your knowledge & rules",
        description:
          "Upload price lists, PDF guides, or short IF -> THEN rules so assistants answer accurately in your brand voice.",
      },
      {
        title: "2. Draft replies & estimates",
        description:
          "Switch seamlessly between Reply Assistant, Calculation Assistant, BLN FLOW, and Smart Contract Filler in one minimalist sidebar.",
      },
      {
        title: "3. Review & send in one click",
        description:
          "Nothing leaves your workspace automatically - verify the draft and send via Gmail, Outlook, or WhatsApp.",
      },
    ],
    features: [
      {
        title: "Minimalist Scandinavian Sidebar",
        description:
          "Collapsible workspace shell keeps chats, workflows, contracts, and knowledge cleanly separated without clutter.",
      },
      {
        title: "BLN FLOW Conditional Routing",
        description:
          "Paste an inquiry and route automatically with or without calculation before generating a clean draft for approval.",
      },
      {
        title: "Integrated Smart Contract Filler",
        description:
          "Turn uploaded PDF/DOCX agreements into guided Q&A forms right inside Studio AI.",
      },
      {
        title: "Strict Cost & Safety Control",
        description:
          "Zero background AI usage before you explicitly click Run, with strict per-account data isolation.",
      },
    ],
    useCasesTitle: "Designed for Owner-Operators & Sales Teams",
    useCases: [
      "Fast, consistent first responses to new leads",
      "Quote drafting grounded in your real price sheets",
      "Contract preparation without repetitive copy-pasting",
      "Standardizing tone across up to 3 specialized team bots",
    ],
    faqs: [
      {
        question: "Does Studio AI send messages to clients automatically?",
        answer:
          "No. Studio AI uses a strict human-in-the-loop model: it drafts the answer and waits for your explicit approval before opening email or WhatsApp.",
      },
      {
        question: "Is my company knowledge base kept private?",
        answer:
          "Yes. Your uploaded rules, documents, and team bots are strictly isolated to your authenticated account.",
      },
    ],
  },
];

export function getEnSeoToolBySlug(slug: string): EnSeoToolPage | undefined {
  return EN_SEO_TOOL_PAGES.find((p) => p.slug === slug);
}
